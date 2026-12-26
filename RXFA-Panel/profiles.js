// Profiles store preferences only; no motion or heater changes are implicit.
const materials={PLA:[210,'#35c76f'],PETG:[240,'#ff952e'],ABS:[250,'#a774f0'],ASA:[255,'#a774f0'],PA:[260,'#f5d04e'],TPU:[220,'#f5d04e']};
const profileKey='rxfa-profiles-v1-'+(globalThis.location?.host||'demo');
function validProfile(p){
 return p&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=48&&/^#[0-9a-f]{6}$/i.test(p.color)&&Number.isInteger(p.temp)&&p.temp>=170&&p.temp<=350&&Number.isFinite(p.speed)&&p.speed>=1&&p.speed<=200&&Number.isFinite(p.grip)&&p.grip>=0&&p.grip<=180&&Number.isFinite(p.purge)&&p.purge>=0&&p.purge<=50&&typeof p.unload==='string'&&(!p.unload||/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(p.unload));
}
function cleanProfiles(value){
 if(!Array.isArray(value)||value.length>50||!value.every(p=>validProfile(p)&&!Object.keys(materials).some(n=>n.toLowerCase()===p.name.toLowerCase()))||new Set(value.map(p=>p.name.toLowerCase())).size!==value.length)throw Error('Invalid profile backup.');
 return value.map(({name,color,temp,speed,grip,purge,unload})=>({name,color,temp,speed,grip,purge,unload}));
}
let savedProfiles=[],selectedProfile=null,profileColor='#ff443b',profileBusy=false,profileScope='',profileDBReady=false;
try{savedProfiles=cleanProfiles(JSON.parse(localStorage.getItem(profileKey)||'[]'))}catch{}
function presetProfile(name){
 const [temp,color]=materials[name],s=data?.stats||{};
 return {name,temp,color,speed:data?.speed||80,grip:Number.isFinite(s.grip_angle)?s.grip_angle:0,purge:Number.isFinite(s.purge_distance)?s.purge_distance:20,unload:s.unload_hook||''}
}
function chooseProfile(p){
 if(!validProfile(p))return;
 selectedProfile={...p};profileColor=p.color;
 $('strand').style.stroke=p.color;$('flow').style.stroke='#ffffff';
 drawPrintColor(data);$('routeTemp').value=p.temp;$('routePurge').value=p.purge;$('routeTemp').oninput();
 put('profileStatus',p.name+' · color & temperature selected. Apply tuning separately.');
}
function profileList(){
 $('routeProfiles').replaceChildren();
 for(const name of Object.keys(materials)){
  const b=document.createElement('button');b.textContent=name;b.style.borderColor=materials[name][1];b.style.color=materials[name][1];b.onclick=()=>chooseProfile(presetProfile(name));$('routeProfiles').append(b)
 }
 for(const p of savedProfiles){
  const b=document.createElement('button');b.textContent=p.name;b.style.borderColor=p.color;b.style.color=p.color;b.onclick=()=>chooseProfile(p);$('routeProfiles').append(b)
 }
}
profileList();
function fillProfile(p){
 for(const [id,k] of Object.entries({profileName:'name',profileColor:'color',profileTemp:'temp',profileSpeed:'speed',profileGrip:'grip',profilePurge:'purge',profileUnload:'unload'}))$(id).value=p[k];
}
function readProfile(){
 const p={name:$('profileName').value.trim(),color:$('profileColor').value,temp:Number($('profileTemp').value),speed:Number($('profileSpeed').value),grip:Number($('profileGrip').value),purge:Number($('profilePurge').value),unload:$('profileUnload').value.trim()};
 if(!validProfile(p)||Object.keys(materials).some(n=>n.toLowerCase()===p.name.toLowerCase()))throw Error('Choose a unique custom name and check the ranges.');
 return p
}
function profileDBPath(){return '/server/database/item?namespace=rxfa&key=profiles'}
async function loadProfileDB(){
 if(!live)return;
 profileDBReady=false;
 try{const r=await request(profileDBPath());savedProfiles=cleanProfiles(r.value);try{localStorage.setItem(profileKey,JSON.stringify(savedProfiles))}catch{}profileScope='Printer database';profileDBReady=true;profileList()}catch(e){profileDBReady=String(e.message).includes('HTTP 404');if(profileDBReady){savedProfiles=[];profileList()}profileScope=profileDBReady?'New printer profile library':'Printer database unavailable; retry opening profiles'}
}
async function writeProfiles(list){
 list=cleanProfiles(list);
 if(live){
  if(!profileDBReady)throw Error('Open profiles again to read the printer database before saving.');
  await request('/server/database/item',{namespace:'rxfa',key:'profiles',value:list});
  const r=await request(profileDBPath());if(JSON.stringify(cleanProfiles(r.value))!==JSON.stringify(list))throw Error('Printer database read-back differs.');
  profileScope='Printer database';
 }else{
  try{localStorage.setItem(profileKey,JSON.stringify(list));profileScope='Demo browser'}catch{throw Error('Browser storage unavailable. Export the profile file.')}
 }
 savedProfiles=list;try{localStorage.setItem(profileKey,JSON.stringify(list))}catch{}profileList()
}
$('editProfiles').onclick=async()=>{
 if(profileBusy)return;profileBusy=true;
 try{await loadProfileDB();fillProfile(selectedProfile||{...presetProfile('PLA'),name:'My PLA'});put('profileMessage',profileScope||'Demo browser');$('profilesDialog').showModal()}finally{profileBusy=false}
};
$('closeProfiles').onclick=()=>$('profilesDialog').close();
$('profileColor').oninput=()=>{if(/^#[0-9a-f]{6}$/i.test($('profileColor').value)){profileColor=$('profileColor').value;$('strand').style.stroke=profileColor;drawPrintColor(data)}};
$('saveProfile').onclick=async()=>{
 if(profileBusy)return;profileBusy=true;
 try{const p=readProfile(),i=savedProfiles.findIndex(x=>x.name.toLowerCase()===p.name.toLowerCase()),list=[...savedProfiles];if(i>=0)list[i]=p;else list.push(p);await writeProfiles(list);chooseProfile(p);put('profileMessage','Saved · '+profileScope)}catch(e){put('profileMessage',e.message)}finally{profileBusy=false}
};
$('exportProfiles').onclick=()=>downloadConfig('RXFA-materials.json',JSON.stringify({format:'rxfa-materials',version:1,profiles:savedProfiles},null,2));
$('importProfiles').onclick=()=>{$('profileFile').value='';$('profileFile').click()};
$('profileFile').onchange=async()=>{
 const f=$('profileFile').files[0];if(!f||profileBusy)return;profileBusy=true;
 try{if(f.size>100000)throw Error('Profile backup too large.');const x=JSON.parse(await f.text());if(x.format!=='rxfa-materials'||x.version!==1)throw Error('Unsupported material backup');const incoming=cleanProfiles(x.profiles), merged=new Map(savedProfiles.map(p=>[p.name.toLowerCase(),p]));for(const p of incoming)merged.set(p.name.toLowerCase(),p);await writeProfiles([...merged.values()]);put('profileMessage','Imported · '+profileScope)}catch(e){put('profileMessage',e.message)}finally{profileBusy=false}
};
$('applyProfile').onclick=async()=>{
 if(profileBusy||pending||!live||!selectedProfile||!idle(data)||data.stats?.rxfa_profiles!==1)return put('profileStatus','Select a profile and upgrade RXFA.cfg; tuning requires an idle printer.');
 const p={...selectedProfile};
 if(!await confirmAction('Apply '+p.name+' tuning?', 'Check grip angle '+p.grip+'°, speed '+p.speed+' mm/s, purge '+p.purge+' mm and unload macro '+(p.unload||'built-in')+'. No movement or heating. Runtime values reset on Klipper restart.','Apply'))return;
 if(pending)return;pending=true;session++;polling=false;render();
 try{
  const d=await read();if(!idle(d)||d.stats?.rxfa_profiles!==1||document.hidden)throw Error('Printer state changed.');
  await request('/printer/gcode/script',{script:'RXFA_APPLY_PROFILE SPEED='+p.speed+' GRIP='+p.grip+' PURGE='+p.purge+' UNLOAD='+(p.unload||'NONE')});
  put('profileStatus','Applied runtime tuning · '+p.name);
 }catch(e){put('profileStatus',e.message)}finally{pending=false;poll()}
};
$('spoolColor').onclick=async()=>{
 if(!live)return put('profileStatus','Connect a printer with Spoolman.');
 try{const s=await request('/server/spoolman/status');if(!Number.isInteger(s.spool_id)||s.spool_id<=0)throw Error('Select a spool in Spoolman first.');
 const r=await request('/server/spoolman/proxy',{request_method:'GET',path:'/v1/spool/'+s.spool_id,use_v2_response:true});
 const raw=(r.response||r)?.filament?.color_hex; if(!/^[0-9a-f]{6}$/i.test(raw||''))throw Error('No single filament color available.');
 profileColor='#'+raw;$('strand').style.stroke=profileColor;$('flow').style.stroke='#ffffff';drawPrintColor(data);put('profileStatus','Color from active Spoolman spool');
 }catch(e){put('profileStatus',e.message)}
};
