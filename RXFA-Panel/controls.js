let strandX=null, strandFrame=null, strandGoal=24, strandSpeed=100, strandLast=0, strandFlow=false;
function paintStrand(){
 for(const id of ['strand','flow']){
  $(id).setAttribute('x2',strandX);
  $(id).style.opacity=strandX>24&&(id==='strand'||strandFlow)?1:0
 }
}
function advanceStrand(now){
 strandFrame=null;
 const step=strandSpeed*Math.min(.08,Math.max(0,(now-strandLast)/1000));
 strandLast=now;
 strandX+=Math.sign(strandGoal-strandX)*Math.min(step,Math.abs(strandGoal-strandX));
 paintStrand();
 if(strandX!==strandGoal)strandFrame=requestAnimationFrame(advanceStrand)
}
function moveStrand(goal,speed,flow,reset){
 strandGoal=goal;strandSpeed=speed;strandFlow=flow;
 if(reset||strandX===null||typeof requestAnimationFrame!=='function'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  if(strandFrame!==null)cancelAnimationFrame(strandFrame);
  strandFrame=null;strandX=reset?null:goal;
  if(reset){$('strand').style.opacity=$('flow').style.opacity=0;return}
 }
 paintStrand();
 if(strandFrame===null&&strandX!==goal){strandLast=performance.now();strandFrame=requestAnimationFrame(advanceStrand)}
}
let jogDirection=0, motionIntent='', motionStart=0;
function canJog(d){
 return !!(d&&!pending&&!busy&&!writing&&!motorBusy&&d.entry&&!d.tool&&d.enabled&&d.hot&&
   (live?d.stats?.rxfa_controls===1&&idle(d):!d.running&&!d.service&&!d.a))
}
// Each observed firmware retry gets one reverse/forward pair. Never infer retries
// from the configured limit, and stop immediately on arrival or abort.
function retryAnimation(state,d,now){
 if(!d||d.a!==4||d.tool||d.running||d.paused){
  return {seen:d?.retries||0,queue:0,leg:0,end:0};
 }
 const count=Math.max(0,d.retries||0);
 let r={...state};
 if(count<r.seen)r={seen:0,queue:0,leg:0,end:0};
 r.queue+=Math.max(0,count-r.seen);r.seen=count;
 const s=d.stats||{},speed=Math.max(1,s.retry_speed||20);
 const back=Math.max(350,Math.min(2500,1000*(s.retry_retract||10)/speed));
 const forward=Math.max(350,Math.min(3500,1000*(s.retry_advance||30)/speed));
 if(r.leg&&now>=r.end){
  if(r.leg===-1){r.leg=1;r.end=now+forward}
  else {r.leg=0;r.end=0}
 }
 if(!r.leg&&r.queue){r.queue--;r.leg=-1;r.end=now+back}
 return r;
}
let retryVisual={seen:0,queue:0,leg:0,end:0},retryTimer=null;
function drawMotion(d){
 if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null}
 retryVisual=retryAnimation(retryVisual,d,Date.now());
 const retryLeg=retryVisual.leg;
 if(retryLeg&&live)retryTimer=setTimeout(()=>{retryTimer=null;render()},Math.max(20,retryVisual.end-Date.now()));

 const phase=d?.a,printing=!!d?.running,paused=!!d?.paused||d?.print==='paused';
 const sign=retryLeg||(phase===2||motionIntent==='back'||motionIntent==='unload'||jogDirection<0||d?.stats?.jog_dir<0?-1:1);
 const engaged=d?.grip??(d?.stats?.rxfa_controls===1?!!d?.clamped:!!(d?.clamped||[1,2,3,4].includes(phase)));
 const gripping=!!d&&engaged&&!printing;
 const turning=!!(gripping&&(phase===1||phase===2||retryLeg||jogDirection||d?.stats?.jog_dir||['feed','back'].includes(motionIntent)));
 const head=!!(d?.tool&&((printing&&!paused)||([1,2].includes(phase)&&!d.stats?.cold_retract&&!d.feederRetracting)));
 const rotate=(id,active,reverse)=>$(id).setAttribute('class',active?'spin'+(reverse?' reverse':''):'');
 rotate('drive',turning,sign>0);rotate('idler',turning,sign<0);
 rotate('hotUpper',head,sign>0);rotate('hotLower',head,sign<0);
 $('roller').classList.toggle('closed',gripping);
 $('gripBracket').setAttribute('stroke',gripping?'#4cde87':'#566272');
 if(d&&d.grip==null)put('grip',gripping?'Grip commanded':'No switch');
 const movingLine=turning||head;
 const retract=phase===2||motionIntent==='unload';
 let tip=d?.tip??(d?.tool?630:d?.stats?.parked?555:d?.entry?180:24);
 let speed=live?185:320;
 if(live&&retract){
  const mm=d?.stats?.unload_distance||d?.limit||540;
  speed=Math.max(25,Math.min(220,450*(d?.stats?.cold_retract?20:d?.stats?.unload_speed||80)/mm));
  tip=d?.tool?Math.min(strandX??630,578):d?.entry?(d?.stats?.park_only?555:120):24
 }else if(live&&turning&&d?.entry&&!d.tool){
  tip=sign>0?570:125;speed=450*(d.speed||80)/(d.limit||620)
 }
 if(retryLeg){
  const span=Math.max(35,Math.min(140,450*(d.stats?.retry_retract||10)/(d.limit||620)));
  tip=retryLeg<0?570-span:570;
  speed=Math.max(20,Math.abs((strandX??570)-tip)/Math.max(.1,(retryVisual.end-Date.now())/1000));
 }else if(phase===4&&!d.tool)tip=570;
 if(d||!pending)moveStrand(tip,speed,movingLine,!d);
 $('flow').setAttribute('class',movingLine?'moving'+(sign<0?' reverse':''):'');
 $('quickFeed').disabled=$('quickBack').disabled=$('quickMM').disabled=!canJog(d);
 put('quickNote',!d?'Waiting for printer':live&&d.stats?.rxfa_controls!==1?'Missing RXFA_JOG support · Settings → Macros & pins → upgrade RXFA.cfg':d.running||paused?'Manual travel requires an idle printer':d.tool?'Toolhead occupied · use Unload':!d.entry?'Entry sensor clear':!d.hot?'Heat nozzle first':'Stops at toolhead or entry clearance');
 $('setHeat').disabled=!d||pending||!!d.service||!!d.running||![0,3,5,6].includes(phase)
}
async function sendMotion(script,intent){
 motionIntent=intent;motionStart=Date.now();let active=true,reading=false;
 const watch=setInterval(async()=>{
  if(reading||!active||document.hidden)return;
  reading=true;
  try{const d=await read();if(active){data=d;stamp=Date.now();render()}}catch{}finally{reading=false}
 },320);
 try{await request('/printer/gcode/script',{script})}
 finally{active=false;motionIntent='';if(typeof clearInterval==='function')clearInterval(watch)}
}
async function quickMove(sign){
 const mm=Number($('quickMM').value);
 if(!canJog(data)||![10,20,50,100].includes(mm))return;
 if(!live){
  const preview=data;
  jogDirection=sign;pending=true;preview.grip=true;render();
  timers.push(setTimeout(()=>{
   if(data===preview){demoOperation('JOG',sign*mm);if(data.tip<=112)data.entry=false;preview.grip=false}
   jogDirection=0;pending=false;render()
  },Math.max(500,mm*14)));return
 }
 session++;pending=true;polling=false;render();
 try{
  const fresh=await read();
  if(document.hidden||!idle(fresh)||!fresh.entry||fresh.tool||!fresh.enabled||!fresh.hot||fresh.stats?.rxfa_controls!==1)throw Error('Manual move blocked. Check sensors, temperature and printer state.');
  await sendMotion('RXFA_JOG MM='+(sign*mm),sign>0?'feed':'back')
 }catch(e){log(e.message);put('msg',e.message)}
 finally{pending=false;data=null;render();poll()}
}
$('quickFeed').onclick=()=>quickMove(1);
$('quickBack').onclick=()=>quickMove(-1);
function openHeat(reason=''){
 if($('setHeat').disabled||!data||$('heatBox').open)return;
 $('heatFinish').hidden=$('stageHeat').hidden||$('stageHeat').disabled; $('heatTarget').value=Math.round(data.target);put('heatError','');
 put('heatInfo',(live?location.host:'Demo')+' · '+(reason||'Set 0 to switch off.'));$('heatBox').showModal()
}
$('nozzle').onclick=e=>{if(e.target!==$('demoHeat'))openHeat()};
$('heatCancel').onclick=()=>$('heatBox').close();
async function setTarget(value,finish=false,inline=false){
 if(pending||!data||$('setHeat').disabled)return;
 const target=Number(value);
 if(!String(value).trim()||!Number.isInteger(target)||target<0)return put(inline?'routeResult':'heatError','Enter a whole number of degrees.');
 pending=true;session++;polling=false;
 try{
  let max=300;
  const mm=Number($('routePurge').value);
  if(inline&&(!routeReady(data)||!$('routePurge').value||!Number.isFinite(mm)||mm<0||mm>50))throw Error('Use 0–50 mm purge.');
  if(live){
   const cfg=await request('/printer/objects/query?configfile=settings');
   max=Math.floor(Number(cfg.status?.configfile?.settings?.extruder?.max_temp))-1;
   const d=await read();
   if(finish&&(d.a!==6||d.paused||d.sd||!d.tool||!d.entry||!d.enabled||d.stats?.heat_goal!==0||target<170))throw Error('Stage filament and select a valid hot target.');
   if(document.hidden||(!inline&&!$('heatBox').open)||!d.ready||d.running||d.service||![0,3,5,6].includes(d.a))throw Error('Printer state changed.')
  }
  if(target&&(!Number.isFinite(max)||target>max))throw Error('Check the configured heater limit.'+(Number.isFinite(max)?' Maximum '+max+' °C.':''));
  if(live)await request('/printer/gcode/script',{script:finish?'RXFA_PREHEAT_FINISH TARGET='+target+(inline?' PURGE='+mm:''):(data.stats?.heat_goal!==undefined?'RXFA_KEEP_HOT\n':'')+'SET_HEATER_TEMPERATURE HEATER=extruder TARGET='+target});
  else data.target=target;
  $('heatBox').close()
 }catch(e){put(inline?'routeResult':'heatError',e.message)}
 finally{pending=false;render();if(live)poll()}
}
$('heatSet').onclick=()=>setTarget($('heatTarget').value);
$('heatOff').onclick=()=>setTarget(0);

function setupArrival(){
 setupCycles();
 const select=$('arrival'),saved=prx.match(/^variable_arrival_check: '([^']*)'/m)?.[1];
 $('arrivalWrap').hidden=!hardware||saved===undefined;
 if($('arrivalWrap').hidden)return;
 const choices=[['','Off · primary switch only']];
 for(const [key,opts] of Object.entries(hardware.conf)){
  if(key!==entryKey&&key!==switchPrefix+(selectedSwitch||"material_0")&&key.startsWith(switchPrefix)&&validSwitch(key.slice(switchPrefix.length))&&opts.switch_pin)
   choices.push([key,'Switch · '+key.slice(switchPrefix.length)]);
  if(/^gcode_macro [\w-]+$/.test(key)&&opts.variable_confirmed!=null)choices.push([key,'Macro · '+key.slice(12)+' / confirmed'])
 }
 if(saved&&!choices.some(([key])=>key===saved))choices.push([saved,'Missing · '+saved]);
 presetOptions(select,choices);select.value=saved;
 select.onchange=()=>{
  $('ack').checked=false;
  put('arrivalHint',select.value?'After handoff, require the second switch or live macro confirmed = 1 before purge.':'Optional. A macro can expose variable_confirmed.');
  previewPins()
 };
 select.onchange()
}
function arrivalChoice(){return !hardware||$('arrivalWrap').hidden?null:$('arrival').value}
async function restartAfterSave(allowed){
 const deferred='Saved only. Restart Klipper manually after the job when idle.';
 if(!allowed||document.hidden)return deferred;
 try{await beforeInstall()}catch{return deferred}
 if(document.hidden)return deferred;
 try{
  await request('/printer/restart',{});
  return 'Klipper restart requested.'
 }catch{return 'Saved. Restart not confirmed. Check Klipper status before retrying.'}
}

const cycleKeys=['load_hook','unload_hook','cut_hook','park_hook'];
function setupCycles(){
 const box=$('cycleSettings');
 box.hidden=!hardware||!prx.includes('variable_load_hook:');
 if(box.hidden)return;
 const names=Object.keys(hardware.conf).filter(k=>/^gcode_macro [a-z][a-z0-9_]*$/i.test(k)).map(k=>k.slice(12).toUpperCase()).filter(n=>!/^(RXFA|AUTOLOADER|FEEDER_|FINISH_FILAMENT_LOAD|A_RELOAD)/.test(n)).sort();
 for(const key of cycleKeys){
  const saved=prx.match(new RegExp("^variable_"+key+": '([^']*)'","m"))?.[1]||'';
  presetOptions($(key),[['',['park_hook','cut_hook'].includes(key)?'Off':'Built-in'],...names.map(n=>[n,n]),...(saved&&!names.includes(saved)?[[saved,'Missing · '+saved]]:[])]);
  $(key).value=saved
 }
 $('insertOn').checked=prx.includes('variable_auto_insert: 1');
 $('insertPrepare').checked=prx.includes('variable_auto_prepare: 1');
 $('insertSec').value=prx.match(/^variable_insert_delay: ([0-9.]+)/m)?.[1]||2;
 const delay=Number(prx.match(/^variable_cool_seconds: (\d+)/m)?.[1]??120);
 $('coolOn').checked=delay>0;$('coolDelay').value=delay||120;
 box.onchange=()=>{$('ack').checked=false;previewPins()}
}
function cycleOptions(){
 if(!hardware||$('cycleSettings').hidden)return null;
 const opts={cool_seconds:$('coolOn').checked?Number($('coolDelay').value):0};
 if(prx.includes('variable_destinations:')){
  opts.auto_insert=+$('insertOn').checked;opts.insert_delay=Number($('insertSec').value);opts.auto_prepare=+$('insertPrepare').checked;
  ensure(Number.isFinite(opts.insert_delay)&&opts.insert_delay>=0.1&&opts.insert_delay<=60,'Use an insertion delay of 0.1–60 s.')
 }
 if($('coolOn').checked)ensure(Number.isInteger(opts.cool_seconds)&&opts.cool_seconds>=10&&opts.cool_seconds<=3600,'Use 10–3600 seconds.');
 for(const key of cycleKeys){
  const n=$(key).value;
  ensure(!n||(/^[A-Z][A-Z0-9_]*$/.test(n)&&Object.keys(hardware.conf).some(k=>k.toUpperCase()==='GCODE_MACRO '+n)),'Check macro '+n);
  opts[key]=n
 }
 return opts
}
for(const [name,temp] of Object.entries({TPU:220,PLA:210,PETG:240,ABS:250,ASA:255,PA:260})){
 const b=document.createElement('button');b.textContent=name+' '+temp+'°';b.onclick=()=>{$('heatTarget').value=temp};$('profiles').append(b)
}
$('stageHeat').onclick=()=>openHeat('Choose a profile and verify the target for your filament.');
$('heatFinish').onclick=()=>setTarget($('heatTarget').value,true);
$('cutNow').onclick=async()=>{
 if(pending||!hookIdle(data)||!data.stats?.cut_hook||precut(data))return;
 const name=data.stats.cut_hook;pending=true;session++;polling=false;render();
 try{
  const d=await read();
  if(document.hidden||!hookIdle(d)||d.stats?.cut_hook!==name||precut(d))throw Error('Cut cancelled. Check printer state.');
  await request('/printer/gcode/script',{script:'RXFA_CUT'});log('Cut macro returned. Verify the cut and select skip cutter before unloading.')
 }catch(e){log(e.message)}finally{pending=false;data=null;render();poll()}
};
