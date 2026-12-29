let strandX=null, strandFrame=null, strandGoal=24, strandSpeed=100, strandLast=0, strandFlow=false;
// Distance along a rest-to-rest trapezoidal move, including short triangular moves.
function feedPosition(mm,rate,accel,t){
 if(!(accel>0))return Math.min(mm,t*rate);
 const peak=Math.min(rate,Math.sqrt(mm*accel)),ramp=peak/accel,end=mm/peak+ramp;
 if(t>=end)return mm;
 if(t<ramp)return accel*t*t/2;
 return t>end-ramp?mm-accel*(end-t)**2/2:peak*(t-ramp/2)
}
let loadLeg=null;
function feedLeg(d,slow,length){
 const approach=Math.max(0,Math.min(length,d.stats?.approach_distance||0));
 const start=slow?length-approach:0,mm=slow?approach:length-approach;
 const rate=(slow?d.stats?.approach_speed:d.speed)||d.stats?.load_speed||80;
 const scale=390/length;
 if(!loadLeg||loadLeg.slow!==slow){
  loadLeg={slow,start,mm,rate,scale,accel:d.stats?.load_accel,at:performance.now()};
  strandX=180+start*scale
 }
 return 180+(start+mm)*scale
}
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
 if(loadLeg){
  const l=loadLeg;
  strandX=Math.min(strandGoal,180+l.scale*(l.start+feedPosition(l.mm,l.rate,l.accel,Math.max(0,now-l.at)/1000)))
 }else strandX+=Math.sign(strandGoal-strandX)*Math.min(step,Math.abs(strandGoal-strandX));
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
let jogDirection=0, motionIntent='', motionStart=0,lastExtrusion=null,extrusionUntil=0,extrusionSign=1;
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
// Klipper reports the commanded PWM duty cycle, not shaft position.
function servoPose(value,cfg,m){
 if(!Number.isFinite(value)||value<=0||!cfg||!m)return null;
 const lo=cfg.minimum_pulse_width??0.001,hi=cfg.maximum_pulse_width??0.002,max=cfg.maximum_servo_angle??180;
 if(![lo,hi,max,m.grip_angle,m.release_angle].every(Number.isFinite)||hi<=lo||max<=0)return null;
 const angle=(value*0.020-lo)*max/(hi-lo);
 const grip=Math.abs(angle-m.grip_angle),release=Math.abs(angle-m.release_angle);
 if(Math.min(grip,release)>1||Math.abs(grip-release)<0.01)return null;
 return grip<release
}
let servoSocket=null,servoRetry=0,servoTarget=null;
function moveRoller(closed,ms){
 const roller=$('roller');
 if(roller.style)roller.style.setProperty?.('--servo-time',(Number.isFinite(ms)&&ms>0?Math.min(ms,5000):350)+'ms');
 roller.classList.toggle('closed',closed);
 $('gripBracket').setAttribute('stroke',closed?'#4cde87':'#566272')
}
let reversePhase='', reverseTimer=null;
function reverseEvent(line){
 const match=String(line).match(/Shared unload (START|FINISHED):/);
 if(!match)return;
 reversePhase=match[1];
 if(reverseTimer!==null)clearTimeout(reverseTimer);
 reverseTimer=null;
 if(match[1]==='START')reverseTimer=setTimeout(()=>{reversePhase='FINISHED';if(data||lastReading)drawMotion(data)},Math.min(60000,2000+1000*((data||lastReading)?.stats?.unload_shared||10)/((data||lastReading)?.stats?.handoff_speed||5)));
 if(data||lastReading)drawMotion(data)
}
// One persistent socket for servo feedback, status updates and G-code phase events.
// The HTTP read remains the authority for every preflight and automatic command.
function watchServo(){
 if(!installed||!live||typeof WebSocket==='undefined'||document.hidden||servoSocket||Date.now()<servoRetry)return;
 const key='servo filament_grip';
 let ws,cfg,snapshot={},last=null,subscription='',subId=10,initialized=false;
 servoRetry=Date.now()+5000;
 try{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/websocket')}catch{return}
 servoSocket=ws;
 function subscribe(tool=queriedTool,arrival=queriedArrival){
  const next=[tool,arrival].join('/');
  if(next===subscription)return;
  subscription=next;initialized=false;snapshot={};
  const wanted=Object.fromEntries([...new Set([...objects,tool,...(arrival?[arrival]:[]),...(cfg?[key]:[])])].map(k=>[k,null]));
  ws.send(JSON.stringify({jsonrpc:'2.0',id:++subId,method:'printer.objects.subscribe',params:{objects:wanted}}))
 }
 ws.onopen=()=>ws.send(JSON.stringify({jsonrpc:'2.0',id:1,method:'printer.objects.query',params:{objects:{configfile:['settings']}}}));
 ws.onmessage=ev=>{
  if(ws!==servoSocket||!live||document.hidden)return;
  let msg;try{msg=JSON.parse(ev.data)}catch{return}
  if(['notify_klippy_shutdown','notify_klippy_disconnected','notify_klippy_ready'].includes(msg.method)){
   reversePhase='';session++;polling=false;failed(Error(msg.method==='notify_klippy_ready'?'Klipper restarted. Reconnecting.':'Klipper disconnected or shut down. Check the printer console.'));
   ws.close();return
  }
  if(msg.method==='notify_gcode_response')return reverseEvent(msg.params?.[0]);
  if(msg.id===1){
   cfg=msg.result?.status?.configfile?.settings?.[key];
   subscribe();return
  }
  if(msg.error){if(msg.id===subId)ws.close();return}
  const initial=msg.id===subId;
  const delta=initial?msg.result?.status:initialized&&msg.method==='notify_status_update'?msg.params?.[0]:null;
  if(!delta)return;
  if(initial){snapshot={};initialized=true}
  for(const [name,fields] of Object.entries(delta))if(fields&&typeof fields==='object')snapshot[name]={...snapshot[name],...fields};
  if(snapshot.webhooks?.state&&snapshot.webhooks.state!=='ready'){
   reversePhase='';session++;polling=false;failed(Error('Klipper is not ready. Check the printer console.'));ws.close();return
  }
  try{
   const tool=toolObject(snapshot),arrival=arrivalObject(snapshot);
   if([tool,arrival].join('/')!==subscription){subscribe(tool,arrival);return}
   const fresh=decode(snapshot);
   // During a preflight retain the exact snapshot that the user clicked.
   if(!pending||motionIntent)acceptReading(fresh,true)
  }catch{/* The next complete HTTP query will validate the sensor configuration. */}
  if(delta[key]?.value!==undefined)last=delta[key].value;
  const m=snapshot[macro]||{},pose=servoPose(last,cfg,m);
  if(pose!==null)servoTarget=pose;
  else if(last===0&&m.clamped===0)servoTarget=false;
  else servoTarget=null;
  if(servoTarget!==null)moveRoller(servoTarget,m.settle_ms)
 };
 ws.onclose=()=>{if(ws===servoSocket){servoSocket=null;servoTarget=null;lastSocketReading=0;servoRetry=Date.now()+2000}}
 ws.onerror=()=>ws.close()
}
if(installed)document.addEventListener('visibilitychange',()=>{
 if(document.hidden){servoSocket?.close();servoSocket=null;servoTarget=null;lastSocketReading=0;servoRetry=0}
});

function drawMotion(d){
 if(live)watchServo();
 if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null}
 retryVisual=retryAnimation(retryVisual,d,Date.now());
 const retryLeg=retryVisual.leg;
 if(retryLeg&&live)retryTimer=setTimeout(()=>{retryTimer=null;render()},Math.max(20,retryVisual.end-Date.now()));

 const phase=d?.a,printing=!!(d||lastReading)?.running,paused=!!(d||lastReading)?.paused||(d||lastReading)?.print==='paused';
 const shared=reversePhase==='START'&&!!(d||lastReading)&&!printing&&!paused;
 const sign=shared?-1:retryLeg||(phase===2||motionIntent==='back'||motionIntent==='unload'||jogDirection<0||d?.stats?.jog_dir<0?-1:1);
 const engaged=d?.grip??(d?.stats?.rxfa_controls===1?!!d?.clamped:!!(d?.clamped||[1,2,3,4].includes(phase)));
 const gripping=!!d&&engaged&&!printing;
 const approaching=phase===4&&d?.stats?.approach_pending===0&&!d.tool&&!d.retries;
 const turning=shared||!!(gripping&&(phase===1||phase===2||approaching||retryLeg||jogDirection||d?.stats?.jog_dir||['feed','back'].includes(motionIntent)));
 if(!printing||paused||!Number.isFinite(d?.extrusion)){lastExtrusion=null;extrusionUntil=0}
 else if(lastExtrusion!==d.extrusion){if(lastExtrusion!==null){extrusionSign=Math.sign(d.extrusion-lastExtrusion)||1;extrusionUntil=Date.now()+1600}lastExtrusion=d.extrusion}
 const printExtruding=printing&&!paused&&Date.now()<extrusionUntil;
 const head=shared||!!(d?.tool&&(printExtruding||((phase===1||(phase===2&&reversePhase!=='FINISHED'))&&!d.stats?.cold_retract&&!d.feederRetracting)));
 const rotate=(id,active,reverse)=>$(id).setAttribute('class',active?'spin'+(reverse?' reverse':''):'');
 rotate('drive',turning,sign>0);rotate('idler',turning,sign<0);
 rotate('hotUpper',head,(printing?extrusionSign:sign)>0);rotate('hotLower',head,(printing?extrusionSign:sign)<0);
 if(d||!live||!lastReading)moveRoller(d&&live?(servoTarget??gripping):gripping,d?.stats?.settle_ms);
 if(d&&d.grip==null)put('grip',gripping?'Grip commanded':'No switch');
 const failure=d?.stats?.last_error||(phase===5?1:0);
 const feederFault=failure&&[1,4,6,7].includes(failure);
 $('feederBody').setAttribute('stroke',feederFault?'#ff6b63':'#616b79');
 $('railFrame').setAttribute('stroke',feederFault?'#ff6b63':'#51606d');
 $('roller').classList.toggle('confirmed',d?.grip===true);
 $('toolBody').setAttribute('stroke',failure&&[1,2,3,5,8].includes(failure)?'#ff6b63':'#788392');
 const mm=d?.stats?.feed_mm;
 put('cycleProgress',d&&cycle?'Cycle · '+Math.max(0,Math.round((Date.now()-cycle.at)/1000))+' s'+(Number.isFinite(mm)?' · '+Math.max(0,Math.round(mm-(cycle.mm??mm)))+' mm commanded':''):'');
 const movingLine=turning||head;
 const arrow=$('travelArrow');
 arrow.setAttribute('visibility',movingLine&&!printing&&(phase===1||phase===2||approaching||shared||retryLeg)?'visible':'hidden');
 arrow.setAttribute('transform',sign<0?'rotate(180 440 173)':'rotate(0)');
 const retract=phase===2||shared;
 const parkX=555-245*Math.min(1,(d?.stats?.park_distance||0)/(d?.limit||620));
 let tip=d?.tip??(d?.tool?613:d?.stats?.parked?parkX:d?.entry?180:24);
 let speed=live?185:320;
 const length=d?.limit||620;
 const forwardSpeed=390*(d?.speed||80)/length;
 // Shared reverse is still at the gear nip. Only animate withdrawal after release.
 if(shared||head&&phase===2){tip=613;speed=320}
 else if(live&&retract){
  const rate=d.stats?.unload_speed||80;
  const slow=d.stats?.cold_retract&&(d.tool||d.stats.rxfa_retract_limit!==2);
  speed=493*(slow?Math.min(20,rate):rate)/length;
  tip=d.stats?.park_only?parkX:d.entry?120:24
 }else if(live&&turning&&d?.entry&&!d.tool){
  tip=sign>0?570:125;speed=forwardSpeed
 }
 const search=live&&gripping&&d.entry&&!d.tool&&!retryLeg&&!shared&&sign>0&&(phase===1||approaching)&&!d.stats?.print_seek&&typeof requestAnimationFrame==='function'&&typeof performance!=='undefined';
 if(!search)loadLeg=null;
 if(search){
  tip=feedLeg(d,approaching,length);
  speed=loadLeg.rate*loadLeg.scale
 }else if(retryLeg){
  const span=Math.max(35,Math.min(140,450*(d.stats?.retry_retract||10)/(d.limit||620)));
  tip=retryLeg<0?570-span:570;
  speed=Math.max(20,Math.abs((strandX??570)-tip)/Math.max(.1,(retryVisual.end-Date.now())/1000));
 }else if(phase===4&&!d.tool){
  tip=d.stats?.approach_pending===1?570-390*(d.stats.approach_distance||0)/length:570;
  speed=forwardSpeed
 }
 if(live&&phase===0&&d?.stats?.remove_tip&&d.entry&&!d.tool)tip=112;
 if(shared||head&&!printing){
  tip=613;strandX=613
 }
 if(d||shared||!lastReading&&!pending)moveStrand(tip,speed,movingLine,!d&&!shared);
 else if(strandX!==null)moveStrand(strandX,speed,false,false);
 $('flow').setAttribute('class',movingLine?'moving'+(sign<0?' reverse':''):'');
 $('setHeat').disabled=!d||pending||!!d.service||!!d.running||![0,3,5,6].includes(phase);
 $('coolNow').disabled=pending||!cooldownAllowed(d);$('heatUnload').disabled=pending||!autoUnloadEligible(d,300)
}
async function sendMotion(script,intent){
 // Keep the display alive while the command is in Moonraker's G-code queue.
 motionIntent=intent;motionStart=Date.now();
 if(intent==='unload'||intent==='cut-unload'){reversePhase='';if(reverseTimer!==null)clearTimeout(reverseTimer)}
 render();
 const watch=setInterval(()=>poll(true),500);
 try{await request('/printer/gcode/script',{script})}
 finally{if(typeof clearInterval==='function')clearInterval(watch);motionIntent=''}
}
async function finishMonitoredCommand(){
 // A final current-state check replaces the old unconditional data=null/offline flicker.
 session++;polling=false;const token=session;
 try{
  const fresh=await read();
  if(token===session)acceptReading(fresh)
 }catch(e){if(token===session)failed(e)}
 finally{pending=false;render();if(!data)poll()}
}

function cooldownAllowed(d){
 return !!(d?.ready&&!d.running&&!d.paused&&!d.sd&&d.print!=='printing'&&d.print!=='paused'&&(!live||['standby','complete','cancelled'].includes(d.print)&&d.paused===false&&d.sd===false)&&!d.service&&[0,5,6].includes(d.a)&&Number(d.target)>0)
}
let heatUnloadIntent=null;
function autoUnloadEligible(d,target){
 if(d?.stats?.remove_tip&&d.entry&&!d.tool)return false;
 return !!(d?.ready&&d.enabled&&!d.running&&!d.paused&&!d.sd&&!d.service&&!d.stats?.ptfe_mm&&(!live||['standby','complete','cancelled'].includes(d.print)&&d.paused===false&&d.sd===false)&&[0,5,6].includes(d.a)&&(d.entry||d.tool)&&target>0&&(target>=unloadMin(d)||externalUnload(d)||feederOnlyUnload(d))&&(!live||d.stats?.rxfa_unload===1||d.a!==6))
}
function unloadSnapshot(d,target){
 return {target,entry:d.entry,tool:d.tool,a:d.a,print:d.print,hotLoad:d.hotLoad,command:panelCommand('unload',d),cut:d.stats?.cut_hook,hook:d.stats?.unload_hook,feeder:feederOnlyUnload(d),until:Date.now()+600000}
}
function heatUnloadMatches(d,q){
 return !document.hidden&&Date.now()<q.until&&autoUnloadEligible(d,q.target)&&d.target===q.target&&d.entry===q.entry&&d.tool===q.tool&&d.a===q.a&&d.print===q.print&&d.hotLoad===q.hotLoad&&panelCommand('unload',d)===q.command&&d.stats?.cut_hook===q.cut&&d.stats?.unload_hook===q.hook&&feederOnlyUnload(d)===q.feeder
}
function heatUnloadReady(d,q){
 return heatUnloadMatches(d,q)&&Math.abs(d.temp-q.target)<=4&&allowed(d,'unload')
}
function cancelHeatUnload(reason='Automatic unload cancelled. Heater target unchanged.'){
 if(!heatUnloadIntent)return;
 heatUnloadIntent=null;$('cancelHeatUnload').hidden=true;put('heatUnloadStatus',reason)
}
function checkHeatUnload(d){
 const q=heatUnloadIntent;if(!q)return;
 if(!heatUnloadMatches(d,q)){cancelHeatUnload('Automatic unload cancelled: temperature target, printer state or filament changed (or timeout).');return}
 if(!heatUnloadReady(d,q)){put('heatUnloadStatus','Waiting for '+q.target+' ±4 °C and unload permission · '+Math.round(d.temp)+' °C');return}
 heatUnloadIntent=null;$('cancelHeatUnload').hidden=true;put('heatUnloadStatus','Temperature ready · checking unload…');
 return act('unload',q)
}
$('cancelHeatUnload').onclick=e=>{e?.stopPropagation();cancelHeatUnload()};
function openHeat(reason=''){
 if($('setHeat').disabled||!data||$('heatBox').open)return;
 $('heatSet').hidden=false;
 routeHeatChoice=null;$('heatRoute').hidden=true;$('heatUnload').hidden=false;drawCutUnload(data);
 $('heatFinish').hidden=$('stageHeat').hidden||$('stageHeat').disabled; $('heatTarget').value=Math.round(data.target||(sharedCut(data)?Number($('routeTemp').value)||0:0));put('heatError','');
 put('heatInfo',(live?location.host:'Demo')+' · '+(reason||'Set 0 to switch off.'));$('heatBox').showModal()
}
$('nozzle').onclick=e=>{if(e.target!==$('demoHeat')&&e.target!==$('coolNow')&&e.target!==$('cancelHeatUnload'))openHeat()};
$('heatCancel').onclick=()=>$('heatBox').close();
async function setTarget(value,finish=false,inline=false,quickCool=false,autoUnload=false){
 if(pending||!data||$('setHeat').disabled)return;
 const target=Number(value),errorId=quickCool?'coolStatus':inline?'routeResult':'heatError';
 if(quickCool&&(!cooldownAllowed(data)||target!==0))return;
 if(target===0&&!cooldownAllowed(data))return put(errorId,'Cooldown requires an idle printer with a heater target.');
 if(!String(value).trim()||!Number.isInteger(target)||target<0)return put(errorId,'Enter a whole number of degrees.');
 if(autoUnload&&!autoUnloadEligible(data,target))return put(errorId,target<unloadMin(data)?'Selected '+target+' °C. Minimum unload target is '+unloadMin(data)+' °C. Change it in Settings → Unload. Klipper must permit extrusion.':'Automatic unload needs idle filament and a compatible configuration.');
 cancelRoute('Automatic loading cancelled: heater target changed.');cancelHeatUnload('Automatic unload cancelled: heater target changed.');
 pending=true;session++;polling=false;render();
 try{
  let max=300,heatState=data;
  const mm=Number($('routePurge').value);
  if(inline&&(!routeReady(data)||!$('routePurge').value||!Number.isFinite(mm)||mm<0||mm>50))throw Error('Use 0–50 mm purge.');
  if(live){
   const cfg=await request('/printer/objects/query?configfile=settings');
   max=Math.floor(Number(cfg.status?.configfile?.settings?.extruder?.max_temp))-1;
   const d=await read();heatState=d;
   const minExtrude=Number(cfg.status?.configfile?.settings?.extruder?.min_extrude_temp);
   if(autoUnload&&sharedCut(d)&&Number.isFinite(minExtrude)&&target<minExtrude)throw Error('Klipper requires at least '+minExtrude+' °C for shared retract. Select a suitable material temperature.');
   if(autoUnload&&(!autoUnloadEligible(d,target)||d.a!==data.a||d.entry!==data.entry||d.tool!==data.tool||d.print!==data.print||panelCommand('unload',d)!==panelCommand('unload',data)))throw Error('Automatic unload cancelled: printer state changed.');
   if(target===0&&!cooldownAllowed(d))throw Error('Cooldown cancelled: printer state changed.');
   if(finish&&(d.a!==6||d.paused||d.sd||!d.tool||!d.entry||!d.enabled||d.stats?.heat_goal!==0||target<(d.stats?.load_min??170)))throw Error('Stage filament and select a valid hot target.');
   if(document.hidden||(!inline&&!quickCool&&!$('heatBox').open)||!d.ready||d.running||d.service||![0,3,5,6].includes(d.a))throw Error('Printer state changed.')
  }
  if(target&&(!Number.isFinite(max)||target>max))throw Error('Check the configured heater limit.'+(Number.isFinite(max)?' Maximum '+max+' °C.':''));
  if(live)await request('/printer/gcode/script',{script:finish?'RXFA_PREHEAT_FINISH TARGET='+target+(inline?' PURGE='+mm:''):(heatState.stats?.heat_goal!==undefined?'RXFA_KEEP_HOT\n':'')+'SET_HEATER_TEMPERATURE HEATER=extruder TARGET='+target});
  else {
   if(finish&&(data.a!==6||!data.entry||!data.tool||target<(data.stats?.load_min??170)))throw Error('Stage filament and check the Load minimum temperature.');
   data.target=target;
   if(autoUnload||finish){data.temp=target;data.hot=target>=170}
   if(finish)simulate('finish')
  }
  if(autoUnload&&document.hidden){put('heatUnloadStatus','Automatic unload cancelled: page hidden. Heater target unchanged.')}
  else if(autoUnload){heatUnloadIntent=unloadSnapshot(heatState,target);$('cancelHeatUnload').hidden=false;put('heatUnloadStatus','Waiting for '+target+' ±4 °C · keep this page open.')}
  if(quickCool)put('coolStatus',live?'Cooldown requested · target 0 °C':'Demo · target 0 °C');
  if($('heatBox').open)$('heatBox').close()
 }catch(e){put(errorId,e.message)}
 finally{pending=false;render();if(live)poll();else if(autoUnload)checkHeatUnload(data)}
}
$('heatSet').onclick=()=>setTarget($('heatTarget').value);
$('heatUnload').onclick=()=>setTarget($('heatTarget').value,false,false,false,true);
$('heatOff').onclick=()=>setTarget(0);
$('coolNow').onclick=e=>{e?.stopPropagation();return setTarget(0,false,false,true)};

function setupArrival(){
 setupCycles();
 const select=$('arrival'),saved=prx.match(/^variable_arrival_check: '([^']*)'/m)?.[1];
 $('arrivalWrap').hidden=!hardware;
 if($('arrivalWrap').hidden)return;
 select.disabled=saved===undefined;
 if(saved===undefined){
  presetOptions(select,[['','Configuration upgrade required']]);
  for(const id of ['arrivalPinWrap','arrivalAdvanceWrap','arrivalInvokeWrap'])$(id).hidden=true;
  put('arrivalHint','Your existing RXFA.cfg does not support Sensor 2. Upgrade the macros before enabling it.');return;
 }
 const newer=prx.includes('variable_arrival_invoke:'),owned=arrivalPinIn(prx);
 const choices=[['','Choose a verification source'],...(newer?[['new-pin','New downstream sensor · enter pin']]:[])];
 for(const [key,opts] of Object.entries(hardware.conf)){
  if(key!==entryKey&&key!==switchPrefix+(selectedSwitch||"material_0")&&!(owned&&key===arrivalSection)&&key.startsWith(switchPrefix)&&validSwitch(key.slice(switchPrefix.length))&&opts.switch_pin)
   choices.push([key,'Switch · '+key.slice(switchPrefix.length)]);
  if(/^gcode_macro [\w-]+$/.test(key)&&opts.variable_confirmed!=null)choices.push([key,'Macro · '+key.slice(12)+' / confirmed'])
 }
 const prior=saved||prx.match(/^# RXFA saved downstream: (.+)$/m)?.[1]||'';
 const value=owned&&prior===arrivalSection?'new-pin':prior;
 if(value&&!choices.some(([key])=>key===value))choices.push([value,'Missing · '+value]);
 presetOptions(select,choices);select.value=value;
 $('arrivalPin').value=owned;$('arrivalAdvance').value=prx.match(/^variable_arrival_advance: ([0-9.]+)/m)?.[1]||0;$('arrivalInvoke').checked=prx.includes('variable_arrival_invoke: 1');
 select.onchange=()=>{
  $('ack').checked=false;
  $('arrivalPinWrap').hidden=select.value!=='new-pin';
  $('arrivalAdvanceWrap').hidden=!newer||!select.value;
  $('arrivalInvokeWrap').hidden=!newer||!select.value.startsWith('gcode_macro ');
  put('arrivalHint',!select.value?'Optional downstream check after the extruder gears.':select.value.startsWith('gcode_macro ')?'Choose a synchronous macro with variable_confirmed. Confirm it reports 1 only for real filament.': 'Verify physical wiring and polarity. Start with 0 mm advance; set a calibrated hot travel only if necessary.');
  previewPins()
 };
 for(const id of ['arrivalPin','arrivalAdvance','arrivalInvoke'])$(id).oninput=()=>{$('ack').checked=false;previewPins()};
 select.onchange()
}
function setupSensorControls(){
 $('sensorControls').hidden=!hardware;
 if(!hardware)return;
 const first=$('inletOn'),second=$('downstreamOn');
 first.checked=!prx.includes('variable_rxfa_inlet_off: 1');
 second.checked=!!prx.match(/^variable_arrival_check: '[^']+'/m);
 second.disabled=$('arrival').disabled;
 const refresh=()=>{
  $('ack').checked=false;
  $('sensorChoice').inert=!first.checked;
  $('inletHint').textContent=first.checked?'Stops the feeder at the toolhead inlet.':'Automatic RXFA movement locked. Existing wiring and external runout settings are preserved.';
  $('arrivalWrap').hidden=!second.checked;
  $('downstreamHint').textContent=second.disabled?'Upgrade RXFA.cfg to enable verification.':second.checked?'Checks arrival before purge.':'Optional verification off.';
  previewPins()
 };
 first.onchange=second.onchange=refresh;refresh()
}
function arrivalChoice(){return !hardware||$('arrivalWrap').hidden||$('arrival').disabled?null:$('arrival').value==='new-pin'?arrivalSection:$('arrival').value}
function arrivalOptions(){
 if(!hardware)return null;
 const inlet=$('inletOn').checked;
 if(!$('downstreamOn').checked)return {inlet,preserveOff:true};
 ensure($('arrival').value,'Choose a Sensor 2 source or turn Sensor 2 off.');
 if(!prx.includes('variable_arrival_invoke:'))return {inlet};
 const value=$('arrival').value;
 const pin=value==='new-pin'?$('arrivalPin').value.trim():'';
 ensure(value!=='new-pin'||validArrivalPin(pin),'Enter a valid downstream sensor pin.');
 return {inlet,pin,advance:value?Number($('arrivalAdvance').value):0,invoke:value.startsWith('gcode_macro ')&&$('arrivalInvoke').checked}
}
async function requestRestartAfterSave(allowed){
 const deferred={state:'deferred',message:'Saved only. Restart Klipper manually after the job when idle.'};
 if(!allowed)return deferred;
 try{await beforeInstall()}catch(e){return {state:'deferred',message:'Saved only. '+e.message+' Restart Klipper when idle.'}}
 if(document.hidden)return deferred;
 try{
  await request('/printer/restart',{});
  return {state:'requested',message:'Klipper restart requested.'}
 }catch(e){return {state:'unconfirmed',message:'Saved. Restart not confirmed. '+e.message}}
}
async function restartAfterSave(allowed){return (await requestRestartAfterSave(allowed)).message}

const cycleKeys=['load_hook','unload_hook','cut_hook','park_hook'];
function printerMacroNames(conf){
 return Object.keys(conf).filter(k=>/^gcode_macro [a-z][a-z0-9_]*$/i.test(k)).map(k=>k.slice(12).toUpperCase()).filter(n=>!/^(RXFA|AUTOLOADER|FEEDER_|FINISH_FILAMENT_LOAD|A_RELOAD)/.test(n)).sort();
}
function setupCycles(){
 const box=$('cycleSettings');
 box.hidden=!hardware||!prx.includes('variable_load_hook:');
 if(box.hidden)return;
 const names=printerMacroNames(hardware.conf);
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
for(const [name,temp] of Object.entries({PLA:210,PETG:240,ABS:250,ASA:255,PA:260,TPU:220,'Unload':150})){
 const b=document.createElement('button');b.textContent=name+' '+temp+'°';if(temp===150)b.title='Preheat only; normal extrusion temperature limits still apply';b.onclick=()=>{$('heatTarget').value=temp};$('profiles').append(b)
}
$('stageHeat').onclick=()=>openHeat('Choose a profile and verify the target for your filament.');
$('heatFinish').onclick=()=>{
 if(live&&data?.a===6&&data.stats?.heat_goal===undefined){
  if(!trialFinishable(data))return;
  return routeBegin(4,$('heatTarget').value,true)
 }
 return setTarget($('heatTarget').value,true)
};
$('cutNow').onclick=async()=>{
 if(!data?.stats?.cut_hook)return $('editCut').onclick();
 if(pending||!hookIdle(data)||!data.stats?.cut_hook||precut(data)||sharedCut(data))return;
 const name=data.stats.cut_hook;let returned=false;pending=true;session++;polling=false;render();
 try{
  const d=await read();
  if(document.hidden||!hookIdle(d)||d.stats?.cut_hook!==name||precut(d)||sharedCut(d))throw Error('Cut cancelled. Check printer state.');
  await sendMotion('RXFA_CUT','cut');returned=true
 }catch(e){log(e.message)}finally{await finishMonitoredCommand()}
 if(returned&&hookIdle(data)&&data.stats?.cut_hook===name&&!document.hidden&&!pending){
  $('skipCut').checked=true;
  render();
  log('Cut macro returned. Already cut selected for the next unload. Verify the cut before shared retract.')
 }
};
