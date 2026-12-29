// Only these numeric settings can be edited. Bounds are UI limits, not calibrated travel.
const groups={
 'Feed':[
 ['max_travel','Search distance','mm',1,5000,'Hard limit for print-start travel to Sensor 2, including handoff. Normal loading uses this limit before retries.'],
 ['load_speed','Fast feed','mm/s',1,200,'Speed along the main section of the tube.'],
 ['approach_distance','Slow section','mm',1,1000,'Last part of the search, included in the total.'],
 ['approach_speed','Approach speed','mm/s',0.1,100,'Speed near the toolhead sensor.']],
 'Servo':[
 ['grip_angle','Grip angle','°',0,180,'Position that closes the drive. Check the spring compression.'],
 ['release_angle','Release angle','°',0,180,'Open position. Also updates the startup angle when edited.'],
 ['reset_ms','Signal reset','ms',0,3000,'Time with PWM off before closing.',true],
 ['settle_ms','Servo settling time','ms',50,5000,'Wait for the linkage to finish moving.',true]],
 'Retries':[
 ['retry_limit','Retry count','tries',1,10,'Maximum number of extra searches.',true],
 ['retry_retract','Back up','mm',0.1,100,'Reverse travel before each retry.'],
 ['retry_advance','Search again','mm',0.1,150,'Forward travel on each retry.'],
 ['retry_speed','Retry speed','mm/s',0.1,100,'Speed for the recovery moves.'],
 ['sensor_wait','Sensor delay','s',0.05,5,'Wait after each search before checking the switch.']],
 'Handoff':[
 ['handoff','Shared advance','mm',0.1,50,'Travel with both motors engaged.'],
 ['handoff_speed','Shared speed','mm/s',0.1,30,'Used for both loading and unloading.']],
 'Load':[
 ['load_min','Minimum load temperature','°C',170,350,'Minimum for heated loading. Klipper must also permit extrusion.',true],
 ['stable_seconds','Temperature stabilization','s',0,30,'Seconds within tolerance before print handoff or automatic heated finish. Zero skips the hold.',true],
 ['verify_second','Sensor 2 verification','',0,1,'Use the check configured in Pin setup. Without a check, Sensor 1 is used.',true],
 ['arrival_advance','Sensor 2 search distance','mm',0,50,'Extra travel after shared advance. Zero checks without extra travel. Also shown in Pin setup.'],
 ['arrival_speed','Sensor 2 approach speed','mm/s',0.1,30,'Extruder speed during the extra search after shared advance.'],
 ['purge_feedrate','Post-handoff purge speed','mm/min',1,1800,'Extruder speed after release. 300 mm/min equals 5 mm/s.'],
 ['handoff_tolerance','Print temperature tolerance','°C',0,4,'Print start and automatic heated finish. Enter 1 for ±1°C. Zero uses the standard ±4°C window.'],
 ['heat_wait_seconds','Heat timeout','s',1,1800,'Maximum wait for a hot nozzle. The macro does not heat it.',true],
 ['purge_distance','Purge after release','mm',0,50,'Extruder-only travel after handoff.']],
 'Unload':[
 ['unload_pre_distance','Initial retract','mm',0.1,50,'Extruder-only pull before the feeder engages.'],
 ['unload_shared','Shared retract','mm',0.1,50,'Distance the two motors pull together.'],
 ['park_distance','Park distance','mm',0,5000,'Extra pull toward the feeder after Sensor 1 reads clear. Keep the tip inside the PTFE tube. Zero stops at clearance.'],
 ['unload_distance','Final retract','mm',1,5000,'Maximum feeder-only pull. Stops here even if the entry sensor stays triggered.'],
 ['unload_min','Minimum target','°C',150,350,'Minimum nozzle target for heated unload. Klipper must also permit extrusion.'],
 ['unload_speed','Unload speed','mm/s',1,200,'Speed of the final retract.']]
};
const specs=Object.values(groups).flat(),defaults=DEFAULTS,storageKey='rxfa-demo-settings-v2';
let sourceText='',original={},draft={},group='Feed',busy=false,editing='demo',lock=false,cap=180;
function upgradeRX(text){
 const cr=text.includes('\r\n'), header='[gcode_macro _AUTOLOADER]\n';
 let out=text.replaceAll('\r\n','\n');
 if(!out.includes(header)||/^\s*variable_hot_load\b/im.test(out))throw Error('Check the custom hot load setting before upgrading.');
 for(const [before,after] of __PATCHES__){
  if(out.split(before).length!==2)throw Error('Custom load macros detected. Merge the v0.4 example manually. No changes saved.');
  out=out.replace(before,()=>after)
 }
 out=out.replace(header,header+'# 0 = stage at sensor (state 6), 1 = automatic hot handoff\nvariable_hot_load: 0\n');
 return cr?out.replaceAll('\n','\r\n'):out
}
function check(v,angle=180){
 if(![0,1].includes(v.hot_load))return 'Hot load must be 0 or 1.';
 for(const [k,name,u,min,max,,int] of specs)
  if(!Number.isFinite(v[k])||v[k]<min||v[k]>max||(int&&!Number.isInteger(v[k]))||Math.abs(v[k]*1000-Math.round(v[k]*1000))>1e-7)
   return name+' must be '+(int?'a whole number ':'')+'between '+min+' and '+max+' '+u+(int?'.':' (up to 3 decimal places).');
 if(v.stable_seconds>=v.heat_wait_seconds)return 'Heat timeout must exceed the stabilization time.';
 if(v.park_distance>=Math.min(v.max_travel,v.unload_distance))return 'Park distance must be shorter than Search distance and Final retract.';
 if(v.approach_distance>=v.max_travel)return 'Slow section must be shorter than the search distance.';
 if(v.approach_speed>v.load_speed)return 'Approach speed cannot exceed fast feed speed.';
 if(v.grip_angle===v.release_angle)return 'Grip and release angles must differ.';
 if(Math.max(v.grip_angle,v.release_angle)>angle)return 'Servo angle exceeds the configured maximum of '+angle+'°.';
 return ''
}
function demoValues(){
 try{const v=JSON.parse(localStorage.getItem(storageKey));if(v&&!check({...defaults,hot_load:1,handoff_tolerance:0,park_distance:0,...v}))return {...defaults,hot_load:1,handoff_tolerance:0,park_distance:0,...v}}catch{}
 return defaults
}
function useDemo(){
 const v=demoValues();Object.assign(data,{hotLoad:!!v.hot_load,...(data.a===0&&!data.tool?{hot:!!v.hot_load,temp:v.hot_load?205:25,target:v.hot_load?205:0}:{}),speed:v.load_speed,limit:v.max_travel,max:v.retry_limit})
}
function parseConfig(text,changes={}){
 if(text.includes('\0')||text.length>512000)throw Error('Unexpected file format or size.');
 const lines=text.split('\n'),fields={},found={},servo='servo filament_grip',section='gcode_macro _autoloader';
 let current='';
 lines.forEach((l,i)=>{
  const header=l.match(/^\s*\[([^\]]+)\]/);
  if(header){current=header[1].trim().toLowerCase();if([section,servo].includes(current)&&found[current])throw Error('Duplicate section '+current);found[current]=true;return}
  const m=l.match(/^([ \t]*)([\w]+)([ \t]*[:=][ \t]*)([+-]?(?:\d+\.?\d*|\.\d+))([ \t]*(?:[#;].*)?\r?)$/);
  if(!m)return;
  const key=m[2].toLowerCase();
  let k=current===section&&key.startsWith('variable_')?key.slice(9):current===servo&&['initial_angle','maximum_servo_angle'].includes(key)?key:'';
  if(!k||(!Object.hasOwn(defaults,k)&&!['initial_angle','maximum_servo_angle'].includes(k)))return;
  if(Object.hasOwn(fields,k))throw Error('Duplicate setting '+k);
  fields[k]=Number(m[4]);
  if(Object.hasOwn(changes,k)&&k!=='maximum_servo_angle')lines[i]=m[1]+m[2]+m[3]+changes[k]+m[5]
 });
 const legacy=!Object.hasOwn(fields,'hot_load');
 if(legacy)fields.hot_load=1;
 for(const k of ['load_min','stable_seconds','verify_second','arrival_advance','arrival_speed','purge_feedrate']){
  if(Object.hasOwn(fields,k))continue;
  if(Object.hasOwn(changes,k))throw Error('Update RXFA.cfg before changing Load settings.');
  fields[k]=defaults[k]
 }
 if(!Object.hasOwn(fields,'handoff_tolerance')){
  if(Object.hasOwn(changes,'handoff_tolerance'))throw Error('Update RXFA.cfg before changing Load temperature tolerance.');
  fields.handoff_tolerance=0
 }
 if(!Object.hasOwn(fields,'park_distance')){
  if(Object.hasOwn(changes,'park_distance'))throw Error('Update RXFA.cfg in Macros & pins before changing Park distance.');
  fields.park_distance=0
 }
 if(!Object.hasOwn(fields,'unload_min')){
  if(Object.hasOwn(changes,'unload_min'))throw Error('Upgrade RXFA.cfg in Macros & pins before changing the unload minimum.');
  fields.unload_min=150
 }
 for(const k of [...Object.keys(defaults),'maximum_servo_angle','initial_angle'])if(!Object.hasOwn(fields,k))throw Error('Missing or unsupported '+k+'. Use the published RXFA.cfg layout.');
 const v=Object.fromEntries(specs.map(([k])=>[k,fields[k]]));
 v.hot_load=fields.hot_load;
 const out=lines.join('\n');
 return {text:legacy&&changes.hot_load===0?upgradeRX(out):out,v,angle:fields.maximum_servo_angle,start:fields.initial_angle}
}
function diff(){
 const edits={};if(original.hot_load!==draft.hot_load)edits.hot_load=draft.hot_load;
 for(const [k] of specs)if(original[k]!==draft[k])edits[k]=draft[k];
 if(editing!=='demo'&&Object.hasOwn(edits,'release_angle'))edits.initial_angle=draft.release_angle;
 return edits
}
function describe(){
 return Object.entries(diff()).map(([k,v])=>{
 if(k==='hot_load')return 'Hot load  '+(v?'OFF → ON':'ON → OFF')+(sourceText&&!/^variable_hot_load\s*:/mi.test(sourceText)?' · Upgrade load macros to v0.4':'');
 const item=specs.find(a=>a[0]===k);
 return (item?.[1]||'Servo startup')+'  '+(k==='initial_angle'?parseConfig(sourceText).start:original[k])+' → '+v+' '+(item?.[2]||'°')
 }).join('\n')
}
function idle(d){return d&&!d.service&&d.ready&&d.a===0&&!d.running&&!d.paused&&!d.sd&&['complete','standby','cancelled'].includes(d.print)}
$('hotToggle').onclick=()=>{if(!busy&&!lock){draft.hot_load=draft.hot_load?0:1;updateSet()}};
function savable(d){return idle(d)||!!(d?.ready&&!d.service&&d.a===0&&(d.running||d.paused||d.sd||d.print==='paused'))}
function updateSet(){
 const on=!!draft.hot_load;
 for(const id of ['factory','restore','backup'])$(id).disabled=busy||lock;
 $('hotToggle').classList.toggle('edited',draft.hot_load!==original.hot_load);
 $('originalFile').hidden=!sourceText;put('compat',compatibility(sourceText));
 for(const label of Array.from($('fields').children||[]))label.classList.toggle('edited',draft[label.field]!==original[label.field]);
 $('hotToggle').disabled=busy||lock;$('hotToggle').setAttribute('aria-checked',String(on));
 put('hotToggle',on?'ON':'OFF');
 put('modeHelp',on?'Hand off and purge when hot. Heat the nozzle separately.':'Stop at the toolhead sensor and release, even when hot. With 0.7.1 macros, Unload can retract staged filament without heating. Heat and select Finish load to extrude.');
 const v=draft,err=check(v,cap),edits=describe();
 const n=x=>Number(x.toFixed(3));
 put('totals',err?'Check the highlighted settings before saving.':group==='Unload'?'Final retract '+n(v.unload_distance)+' mm   ·   Shared move '+n(v.unload_shared)+' mm   ·   Extruder retract '+n(v.unload_pre_distance+v.unload_shared)+' mm':group==='Servo'?'Calibrate with the linkage disconnected first. Avoid hard stops.':group==='Load'?'Print window ±'+(v.handoff_tolerance||4)+' °C · Heat timeout '+v.heat_wait_seconds+' s · Purge '+v.purge_distance+' mm':group==='Handoff'?'Extruder advance '+n(v.handoff+v.purge_distance)+' mm   ·   Check max_extrude_only_distance.':'Fast '+n(v.max_travel-v.approach_distance)+' mm   +   slow '+v.approach_distance+' mm   ·   Net per retry '+n(v.retry_advance-v.retry_retract)+' mm');
 put('review',edits||'No unsaved changes');
 put('warning',err||(live&&!savable(data)?'Wait until RXFA is ready.':live&&!idle(data)?'Print in progress or paused. Save only. Restart manually after the job.':''));
 $('saveSet').disabled=busy||lock||!!err||!edits||(live&&!savable(data));
 $('resetSet').disabled=busy||lock||!edits;
}
const basicFields=new Set(['load_min','stable_seconds','verify_second','arrival_advance','arrival_speed','purge_feedrate','heat_wait_seconds','handoff_tolerance','max_travel','load_speed','approach_distance','grip_angle','release_angle','retry_limit','handoff','purge_distance','park_distance','unload_distance','unload_min','unload_speed']);
$('settingSearch').oninput=drawSet;$('advancedSettings').onchange=drawSet;
function drawSet(){
 $('tabs').replaceChildren();$('fields').replaceChildren();
 for(const g of ['Feed','Retries','Handoff','Load','Unload','Cutter','Servo','Camera']){
  const b=document.createElement('button');b.textContent=g;b.setAttribute('aria-pressed',g===group);b.onclick=()=>{if(!busy){group=g;$('settingSearch').value='';drawSet();$('settingsBody').scrollTop=0}};$('tabs').append(b)
 }
 const query=String($('settingSearch').value||'').trim().toLowerCase();
 $('cameraSettings').hidden=!!query||group!=='Camera';
 $('cutterSettings').hidden=!!query||group!=='Cutter';
 $('totals').hidden=!query&&['Camera','Cutter'].includes(group);
 const rows=query?specs.filter(([k,name,,, ,help])=>(k+' '+name+' '+help).toLowerCase().includes(query)):groups[group]||[];
 for(const [k,name,u,min,max,help,int] of rows){
  if(!query&&!$('advancedSettings').checked&&!basicFields.has(k))continue;
  const l=document.createElement('label');
  l.field=k;l.title=help+' Range '+min+'–'+max+' '+u; l.innerHTML=name+'<span class="value"><input type="number" inputmode="'+(int?'numeric':'decimal')+'" min="'+min+'" max="'+max+'" step="'+(int?1:0.001)+'" aria-label="'+name+'">'+u+'</span><span class="help">'+help+'</span>';
  if(k==='verify_second'){
   const toggle=document.createElement('select');
   toggle.setAttribute('aria-label',name);
   toggle.innerHTML='<option value="1">Use if configured</option><option value="0">Off</option>';
   toggle.value=String(draft[k]);toggle.disabled=busy||lock;
   toggle.onchange=()=>{draft[k]=Number(toggle.value);updateSet()};
   l.querySelector('.value').replaceChildren(toggle);
   const reset=l.querySelector('button');reset.disabled=busy||lock;
   reset.onclick=()=>{draft[k]=original[k];toggle.value=String(original[k]);updateSet()};
   $('fields').append(l);continue
  }
  const input=l.querySelector('input');input.value=Number.isFinite(draft[k])?draft[k]:'';input.disabled=busy||lock;
  input.oninput=()=>{draft[k]=input.valueAsNumber;updateSet()};
  const reset=document.createElement('button');reset.type='button';reset.textContent='↺';reset.title='Reset '+name+' to the original value';reset.disabled=busy||lock;reset.onclick=e=>{e?.preventDefault?.();if(!busy&&!lock){draft[k]=original[k];input.value=original[k];updateSet()}};l.append(reset);$('fields').append(l)
 }
 $('importSet').hidden=live;$('importSet').disabled=busy;$('closeSet').disabled=busy;$('pinSettings').disabled=busy;
 put('source',live?'Printer / RXFA.cfg':editing==='file'?'Offline file / RXFA.cfg':'Demo / This browser');
 put('explain',live?'Save a verified backup and update RXFA.cfg on this printer. Klipper restarts after verification when idle.':editing==='file'?'Download a revised copy. The original file and the printer stay unchanged.':'Save demo values on this device, or open your own RXFA.cfg to edit a copy.');
 put('saveSet',busy?'Saving…':live?'Save config':editing==='file'?'Download .cfg':'Save demo');updateSet()
}
function initSet(mode,text=''){
 compatibility(text);const f=mode==='demo'?{v:demoValues(),angle:180}:parseConfig(text);
 original={...f.v};draft={...f.v};sourceText=text;cap=f.angle;editing=mode;lock=false;group='Feed';drawSet()
}
const configName='RXFA.cfg';
const backupDir='RXFA/backups';
const backupPath=name=>backupDir+'/'+name;
async function fileRequest(url,form,retry=!form){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);
 try{
 const res=await fetch(url,{method:form?'POST':'GET',body:form,credentials:'same-origin',cache:'no-store',redirect:'error',signal:ctl.signal});
 if(!res.ok)throw Error('Moonraker HTTP '+res.status+'. Check config access and the RXFA.cfg filename.');
 if(form){const j=await res.json();const item=(j.result||j).item;if(j.error||item?.root!=='config'||item.path!==((form.get('path')?form.get('path')+'/':'')+form.get('file').name))throw Error('Upload not confirmed.');return}
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await res.arrayBuffer())
 }catch(e){
  if(ctl.signal.aborted||e.name==='AbortError'||e.name==='TypeError'){
   if(retry&&!form&&!document.hidden)return fileRequest(url,form,false);
   throw Error(form?'Upload not confirmed.':'Could not read the configuration. Check the Moonraker connection.')
  }
  throw e
 }finally{clearTimeout(timer)}
}
const getFile=name=>fileRequest('/server/files/config/'+name.split('/').map(encodeURIComponent).join('/'));
async function writeVerified(name,text){
 const pieces=name.split('/'),filename=pieces.pop();
 const form=new FormData();form.append('root','config');if(pieces.length)form.append('path',pieces.join('/'));form.append('file',new Blob([text],{type:'application/octet-stream'}),filename);
 try{await fileRequest('/server/files/upload',form)}
 catch(e){
  // Never repeat a write when only its response may have been lost.
  if(e.message!=='Upload not confirmed.'||await getFile(name)!==text)throw e;
  return
 }
 if(await getFile(name)!==text)throw Error('Read-back mismatch for '+name+'.')
}
async function persist(text,next,backup,idleOnly=false,preferenceGate=null){
 let safe=true;
 const verify=async()=>{
  if(await getFile(configName)!==text)throw Error('File changed externally. Close and reopen settings.');
  const now=await read();
  if(preferenceGate){
   if(!preferenceGate(now)||document.hidden)throw Error('Printer no longer idle or safely staged. Save cancelled.')
  }else{
   if(!idle(now)){
    if(idleOnly)throw Error('Printer no longer idle. Save cancelled.');
    safe=false
   }
   if(!savable(now)||document.hidden)throw Error('Printer no longer idle or panel hidden. Save cancelled.')
  }
 };
 await verify();await writeVerified(backup,text);await verify();await writeVerified(configName,next);return safe
}
$('openSet').onclick=async()=>{
 if(pending||busy)return;
 const s=session;
 try{
 if(live&&!savable(data))throw Error('Wait for RXFA to finish its current operation.');
 $('openSet').disabled=true;
 const text=live?await getFile(configName):'';
 if(s!==session||pending)return;
 initSet(live?'printer':'demo',text);$('settings').showModal();$('settingsBody').scrollTop=0;loadViewPrefs();return true
 }catch(e){put('msg',e.message)}finally{$('openSet').disabled=false}
};
$('settings').oncancel=e=>{if(busy)e.preventDefault()};
$('closeSet').onclick=()=>{if(!busy)$('settings').close()};
$('resetSet').onclick=()=>{draft={...original};drawSet()};
$('importSet').onclick=()=>{$('pickCfg').value='';$('pickCfg').click()};
$('pickCfg').onchange=async()=>{
 const file=$('pickCfg').files[0];if(!file||live)return;
 try{
 if(file.size>512000)throw Error('Choose the individual RXFA.cfg file.');
 const txt=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
 if(!live&&$('settings').open)initSet('file',txt)
 }catch(e){put('warning',e.message)}
};
$('saveSet').onclick=async()=>{
 if(busy||lock||check(draft,cap)||!describe())return;
 const edits=diff();
 if(editing==='demo'&&!live){
 try{
 const value=JSON.stringify(draft);localStorage.setItem(storageKey,value);
 if(localStorage.getItem(storageKey)!==value)throw Error();
 useDemo();render();log('Demo settings saved');$('settings').close()
 }catch{put('warning','Browser storage is unavailable. Demo settings were not saved.')}return
 }
 let next,upgrade=false;
 try{
  const base=(Object.keys(edits).some(k=>groups.Load.some(row=>row[0]===k))&&!sourceText.includes('variable_stable_seconds:'))||Object.hasOwn(edits,'park_distance')&&!/^variable_park_distance:/m.test(sourceText)?migrateStock(sourceText):sourceText;
  upgrade=base!==sourceText;
  if(upgrade&&editing==='printer'&&!idle(data))throw Error('Wait until idle to upgrade the parking macros.');
  next=parseConfig(base,edits).text
 }catch(e){put('warning',e.message);return}
 if(editing==='file'&&!live){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([next],{type:'text/plain'}));a.download='RXFA.cfg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);put('warning','Download requested. Keep your original file as a backup.');return
 }
 if(!live||editing!=='printer'||!savable(data)||pending)return;
 if(!await confirmAction('Save RXFA.cfg?',location.host+'\n'+(upgrade?'Upgrade matching stock RXFA macros for adjustable parking.\n':'')+describe()+'\n\nA backup will be saved first. Klipper will restart if idle. During a job, save only.','Save config'))return;
 if(!live||!savable(data)||pending){put('warning','Printer state changed. Wait until idle and retry.');return}
 const restartAllowed=idle(data);
 const revision=Date.now(),backup=backupPath('RXFA-'+revision+'.bak');
 let verified=false;
 busy=true;drawSet();
 try{
 next=stampPinSetup({out:next,rx:sourceText},revision).out;
 if(upgrade){
  const conf=await beforeInstall();
  pinGuard(conf,rxPins(next).pins,true,linkedSwitch(next),next,sourceText)
 }
 const safe=await persist(sourceText,next,backup,upgrade);
 verified=true;
 const summary='Verified RXFA.cfg. Backup: '+backup+'. ';
 put('saveSet','Checking restart…');
 const restart=await requestRestartAfterSave(restartAllowed&&safe);
 log('Config verified');$('settings').close();
 put('saved',summary+restart.message);
 if(restart.state!=='deferred'){
  const result=await waitForPinActivation(revision,t=>put('saved',summary+t),60,undefined,edits);
  put('saved',summary+(!result.ready&&restart.state==='unconfirmed'?restart.message+' ':'')+result.message);
  if(result.ready&&live)await poll()
 }
 }catch(e){
  lock=true;
  put('saved',(verified?'Configuration saved. Check Klipper activation. ':'Save not verified. Check RXFA.cfg and '+backup+' before restarting. ')+e.message);
  put('warning',e.message+' Check the printer files before retrying.')
 }
 finally{busy=false;$('closeSet').disabled=false;$('pinSettings').disabled=false;put('saveSet','Save config');$('saveSet').disabled=true}
};
