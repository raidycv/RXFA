function compatibility(text){
 if(!text)return 'RXFA 1.0.0 · Demo settings';
 const version=text.match(/^variable_panel_api:\s*(\d+)\s*$/m);
 if(/^variable_panel_api\b/im.test(text)&&version?.[1]!=='5')throw Error('Unsupported RXFA panel API. Check the configuration version.');
 if(version&&!/^\[gcode_macro RXFA_SERVICE\]/im.test(text))throw Error('Incomplete API 5 configuration. Missing RXFA_SERVICE.');
 return version?(/^variable_rxfa_profiles:\s*1\s*$/m.test(text)?'RXFA · API 5 · profile & diagnostics support':'RXFA · API 5 · upgrade available for profiles and persistent diagnostics'):/^variable_hot_load:/mi.test(text)?'0.4-compatible schema · Maintenance requires API 5':'Legacy schema · No maintenance or firmware counters'
}
$('backup').onclick=()=>{
 const err=check(draft,cap);if(err)return put('warning',err);
 downloadConfig('RXFA-values-'+Date.now()+'.json',JSON.stringify({format:'rxfa-values',version:1,values:draft},null,2))
};
$('originalFile').onclick=()=>{if(sourceText)downloadConfig('RXFA-original-'+Date.now()+'.cfg',sourceText)};
$('restore').onclick=()=>{$('restoreFile').value='';$('restoreFile').click()};
function unpackValues(txt){
 if(!txt.trimStart().startsWith('{')){
  compatibility(txt);const v=parseConfig(txt).v,err=check(v,cap);if(err)throw Error(err);return v
 }
 const x=JSON.parse(txt);
 if(x?.values&&typeof x.values==='object'&&!Object.hasOwn(x.values,'park_distance'))x.values.park_distance=0;
 if(x?.values&&typeof x.values==='object'&&!Object.hasOwn(x.values,'unload_min'))x.values.unload_min=150;
 if(x?.format!=='rxfa-values'||x.version!==1||Object.keys(x.values||{}).sort().join('|')!==Object.keys(defaults).sort().join('|'))throw Error('Use an RXFA values backup, format 1.');
 const err=check(x.values,cap);if(err)throw Error(err);
 return x.values
}
$('restoreFile').onchange=async()=>{
 const f=$('restoreFile').files[0],o=original;if(!f)return;
 try{if(f.size>512000)throw Error('Select a small RXFA values backup.');
 const v=unpackValues(await f.text());if(o!==original||busy||lock||!$('settings').open)return;
 draft=v;drawSet();$('review').scrollIntoView?.({block:'nearest'})
 }catch(e){put('warning',e.message)}
};
$('factory').onclick=()=>{if(!busy&&!lock){draft={...defaults};drawSet();$('review').scrollIntoView?.({block:'nearest'})}};
const emptyStats=()=>({loads:0,unloads:0,failures:0,attempts:0,feed_mm:0,seconds:0,timed:0,errors:[]});
function readStats(key){try{return {...emptyStats(),...JSON.parse(localStorage.getItem(key))}}catch{return emptyStats()}}
const demoStats=readStats('rxfa-sim-05'),printerStats=readStats('rxfa-live-05');
const statsFor=()=>live?printerStats:demoStats;
function keep(){try{localStorage.setItem(live?'rxfa-live-05':'rxfa-sim-05',JSON.stringify(statsFor()))}catch{}}
function issue(msg,tip){
 const list=statsFor().errors;
 if(list[0]?.msg===msg&&Date.now()-list[0].at<60000)return;
 list.unshift({at:Date.now(),msg,tip});list.length=Math.min(30,list.length);keep()
}
let lastFirmwareError=0;
let cycle=null,lastPhase=-1,view='overview',step=0,seen=new Set(),trialPassed=false,stopRequested=false,moving=false,timeoutDemo;
function beginCycle(k){cycle={kind:k==='unload'?'unloads':'loads',at:Date.now(),mm:data?.stats?.feed_mm,baseline:statsFor()[k==='unload'?'unloads':'loads']}}
const snapshots=new WeakMap();
function observe(){
 if(!data)return;
 const code=data.stats?.last_error||0;
 if(code!==lastFirmwareError&&code&&errorNames[code])issue(...errorNames[code]);
 lastFirmwareError=code;
 const d=data,s=statsFor(),m=d.stats;
 if(live&&d.api===5&&m){
  trackTotals(m);
  if(m.loads<s.loads||m.unloads<s.unloads){s.seconds=s.timed=0;cycle=null}
  if(m.failures>s.failures)issue('Load failed','Check the tube for drag, then verify the toolhead switch and search distance.');
  for(const k of ['loads','unloads','attempts','failures','feed_mm'])if(Number.isFinite(m[k]))s[k]=m[k];
 }
 if(d.a===5&&lastPhase!==5){
  if(!live){s.failures++;s.attempts+=d.retries}
  issue('Load failed','Check the tube for drag, then verify the toolhead switch and search distance.');cycle=null
 }
 if(!cycle&&[1,2,4].includes(d.a))beginCycle(d.a===2?'unload':'load');
 if(cycle&&d.a===0&&!pending){
  const load=cycle.kind==='loads';
  if((!live||d.api===5&&s[cycle.kind]>cycle.baseline)&&((load&&d.tool)||(!load&&!d.tool))){
   if(!live){s[cycle.kind]++;const v=demoValues();s.feed_mm+=load?v.max_travel+v.handoff:v.unload_distance+v.unload_shared}
   if(load){s.seconds+=(Date.now()-cycle.at)/1000;s.timed++;if(step===5)trialPassed=true}
  }
  cycle=null
 }
 lastPhase=d.a;
 const snapshot=JSON.stringify(s);
 if(snapshot!==snapshots.get(s)){keep();snapshots.set(s,snapshot)}
}
const errorNames={1:['Retry limit reached','Check PTFE drag, tip and toolhead sensor.'],2:['Toolhead filament lost','Inspect toolhead switch and filament path.'],3:['Heating timed out','Heat to the correct material temperature before finishing.'],4:['Retract safety stop','Verify sensors, grip and idle state.'],5:['Toolhead still occupied','Verify cut and release of the extruder gears.'],6:['Unload did not clear sensors','Check filament path and unload distance.'],7:['Grip switch did not confirm','Check servo angle, linkage and feedback switch.'],8:['Second arrival check failed','Check optional arrival sensor or macro.']};
const counterKeys=['loads','unloads','failures','attempts','feed_mm','servo_cycles','load_seconds','timed_loads'];
function counters(raw,base={}){
 return Object.fromEntries(counterKeys.map(k=>[k,Number.isFinite(raw[k])?Math.max(0,raw[k]-(base[k]||0)):null]))
}
let lifetimeView=false,localTotals=null,localSaved=false;
function trackTotals(m){
 if(m.stats_store)return;
 const now=counters(m);
 if(now.loads===null||now.unloads===null)return;
 const key='rxfa-observed-v1';
 try{
  const prev=JSON.parse(localStorage.getItem(key));
  if(prev?.last&&prev?.total)localTotals=prev
 }catch{}
 const prev=localTotals;
 if(prev&&counterKeys.every(k=>now[k]===prev.last[k]))return;
 const reset=prev&&counterKeys.some(k=>now[k]!=null&&now[k]<prev.last[k]);
 const delta=counters(m,reset?{}:prev?.last);
 const total=Object.fromEntries(counterKeys.map(k=>[k,delta[k]==null?null:(prev?.total[k]||0)+delta[k]]));
 localTotals={last:now,total};
 try{localStorage.setItem(key,JSON.stringify(localTotals));localSaved=true}catch{localSaved=false}
}
$('statSession').onclick=()=>{lifetimeView=false;showStats()};
$('statLifetime').onclick=()=>{lifetimeView=true;showStats()};
function statRanges(m){
 return {session:m.stats_store&&!m.stats_base?null:counters(m,m.stats_base),
  lifetime:m.stats_store?counters(m):localTotals?.total,source:m.stats_store?'printer':'browser'}
}
function showStats(){
 const m=data?.stats||{},ranges=statRanges(m),ok=live&&data?.api===5;
 const lifetime=live&&(lifetimeView||!ranges.session);
 const s=live?(lifetime?ranges.lifetime:ranges.session):{...demoStats,load_seconds:demoStats.seconds,timed_loads:demoStats.timed};
 $('statPeriod').hidden=!live;
 $('statSession').disabled=!ranges.session;
 $('statSession').setAttribute('aria-pressed',String(!lifetime));
 $('statLifetime').setAttribute('aria-pressed',String(lifetime));
 const visible=(!live||ok)&&s;
 const total=visible?s.loads+s.unloads+s.failures:0;
 for(const [id,k] of Object.entries({loadCount:'loads',unloadCount:'unloads',failCount:'failures',retryCount:'attempts',servoCount:'servo_cycles'}))put(id,visible&&Number.isFinite(s[k])?s[k]:'—');
 put('meanTime',visible&&s.timed_loads>0&&Number.isFinite(s.load_seconds)?(s.load_seconds/s.timed_loads).toFixed(1)+' s':'—');
 put('successRate',total?Math.round(100*(s.loads+s.unloads)/total)+'%':'—');
 put('travelTotal',visible&&Number.isFinite(s.feed_mm)?(s.feed_mm/1000).toFixed(3)+' m':'—');
 put('scope',!live?'Demo · this browser':!ok?'Waiting for API 5':lifetime&&!m.stats_store?'Browser · estimated':'Printer');
 const note=!live?'Demo only.':!ok?'Waiting for printer counters.':m.stats_store?
  (ranges.session?'Lifetime totals are saved on the printer at cycle completion.':'Update RXFA.cfg through Macros & pins to separate this session from lifetime totals.'):
  (localSaved?'Lifetime estimates use counters observed in this browser and can miss cycles across restarts.':'Browser storage unavailable. Estimates last only while this page is open.')+' Configure [save_variables] for permanent printer totals.';
 put('metricNote','Travel is commanded distance. '+note);
 put('firmwareHistory',Array.isArray(m.history)?m.history.filter(x=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite)).slice().reverse().map(([event,error,retries,seconds])=>(['','Load','Unload','Failure'][event]||'Cycle')+' · '+(errorNames[error]?.[0]||'Complete')+' · '+retries+' retries'+(seconds?' · '+seconds.toFixed(1)+' s':'')).join('\n')||'No cycles recorded':'Upgrade RXFA.cfg for firmware history.');
 put('issues',statsFor().errors.map(x=>new Date(x.at).toLocaleString()+'   ·   '+x.msg+'\n'+x.tip).join('\n\n')||'No issues recorded in this browser.')
}
const lessons=[
 ['Verify connection','Check the connected Moonraker hostname above. Start with an empty toolhead and an idle printer. Enter maintenance to suspend automatic loading.'],
 ['Check both sensors','With maintenance active, operate each switch separately using a short scrap of filament. Confirm both Detected and Clear for each switch, then remove the scrap. In demo, use the toggle buttons.'],
 ['Test the servo','Disconnect the linkage for the first test. Engage, then release the servo. Check for binding and verify the open and closed positions before reconnecting.'],
 ['Check direction','Keep both sensors clear. Engage the servo, feed 1 mm at low speed and check that the gears turn toward the toolhead. Release and exit maintenance. If reversed, correct direction in Pin setup before continuing.'],
 ['Set search distance','Enter an estimated search limit independent of Feed settings, then select Measure travel. The search ends at Sensor 1. Sensor 2 is a separate measurement.'],
 ['Test a full cycle','Exit maintenance and reconnect the linkage. Load stops at Sensor 1. Unload to repeat, or choose Finish load and confirm the material temperature for handoff and purge. Insertion can trigger automatic loading.'],
 ['Verify configuration','Check the running distance and back up your values in Settings. Save any remaining edits there. A printer save creates a verified configuration backup. Klipper restarts automatically if idle.']
];
function resetGuide(){step=0;seen.clear();trialPassed=false;cycle=null;lastPhase=-1;clearTimeout(timeoutDemo);put('motionNote','');put('traceResult','');$('measure').value=''}
function visit(name){view=name;refreshWork();drawCamera(data)}
for(const id of ['overview','guide','historyPage','wikiPage'])$(id).onclick=()=>visit(id);
$('previous').onclick=()=>{step=Math.max(0,step-1);refreshWork()};
$('skipCheck').onclick=()=>{
 if(moving)stopRequested=true;
 if(step===6){
  step=0;seen.clear();trialPassed=false;$('measure').value='';put('traceResult','');
  visit('overview');return
 }
 seen.add('skipped'+step);
 step++;
 refreshWork()
};
$('advance').onclick=()=>{if(moving)stopRequested=true;if(step===6){resetGuide();visit('overview');return}seen.delete('skipped'+step);step++;if(step===5){trialPassed=false;if(!live&&!data.tool){data.entry=true;data.tip=180;render()}}refreshWork()};
function suggestedDistance(){
 const travel=Number($('measure').value),offset=Number($('traceOffset').value);
 if(!$('measure').value||$('traceOffset').value===''||!Number.isFinite(travel)||travel<1||
    !Number.isFinite(offset)||offset<0||offset>500||travel+offset>5000)return null;
 return Math.round((travel+offset)*1000)/1000
}
$('applyDistance').onclick=async()=>{
 const v=suggestedDistance();
 if(v===null||pending||data?.service)return;
 if(await $('openSet').onclick()){
  $('settingSearch').value='';draft.max_travel=v;drawSet()
 }
};
$('traceOffset').oninput=$('measure').oninput=wizard;
$('reviewFinal').onclick=()=>$('openSet').click();
function trialAvailable(d){
 return !!(d&&d.ready&&d.enabled&&!d.service&&!d.running&&!d.paused&&!d.sd&&!d.stats?.ptfe_mm&&
  !pending&&!routeIntent&&!heatUnloadIntent&&!d.stats?.heat_goal&&(!live||routeIdle(d)))
}
function trialFinishable(d){
 return trialAvailable(d)&&d.tool&&d.entry&&d.a===6
}
$('startTrial').onclick=()=>{
 if(!trialAvailable(data)||!allowed(data,'load'))return;
 trialPassed=false;
 if(!live)return simulate('prepare');
 if(routeAllows(data,2)){
  put('routeResult','');
  return routeRun(2).then(()=>{if($('routeResult').textContent)put('motionNote',$('routeResult').textContent)})
 }
};
$('unloadTrial').onclick=()=>{
 if(!trialAvailable(data))return;
 trialPassed=false;
 if(allowed(data,'unload'))return act('unload');
 if(autoUnloadEligible(data,300)){
  openHeat('Select the material temperature, then Set target & unload.');
  $('heatFinish').hidden=true
 }
};
$('endTrial').onclick=()=>{
 if(!trialFinishable(data))return;
 openHeat('Confirm the material temperature. Handoff and purge start only when the nozzle is ready.');
 if(!$('heatBox').open)return;
 $('heatTarget').value=data.target>=170?Math.round(data.target):'';
 $('heatUnload').hidden=$('homeCutUnload').hidden=true;
 $('heatSet').hidden=true;
 $('heatFinish').hidden=false;
};
$('cancelTrial').onclick=()=>act('abort');
$('cancelTrialWait').onclick=()=>{
 cancelHeatUnload();cancelRoute();wizard()
};
function drawTrial(d){
 const ready=trialAvailable(d);
 $('startTrial').disabled=!ready||!allowed(d,'load')||(live&&!routeAllows(d,2));
 $('unloadTrial').disabled=!ready||!(allowed(d,'unload')||autoUnloadEligible(d,300));
 $('endTrial').disabled=!trialFinishable(d);
 $('cancelTrial').disabled=pending||!allowed(d,'abort')||!!(d?.running||d?.paused||d?.sd);
 $('cancelTrialWait').hidden=!routeIntent&&!heatUnloadIntent;
 if(!d)return message(d);
 if(d.stats?.heat_goal)return 'Heating to '+d.stats.heat_goal+' °C · '+Math.round(d.temp)+' °C. Finish is queued. Abort cancels the cycle but leaves the heater target unchanged.';
 if(heatUnloadIntent||routeIntent)return 'Heating to '+(heatUnloadIntent||routeIntent).target+' °C · '+Math.round(d.temp)+' °C. Keep the panel open.';
 if(pending)return 'Waiting for printer…';
 if(d.service)return 'Use Release & exit before testing a cycle.';
 if(!trialPassed&&d.a===0&&d.tool&&ready)return 'Toolhead occupied. Unload before starting another test.';
 if(trialFinishable(d))return 'Staged at Sensor 1. Unload to repeat or select Finish load.';
 if(trialPassed&&d.tool&&d.a===0)return 'Load completed. Verify the purge or unload to repeat.';
 if(live&&ready&&d.a===0&&!d.tool&&!routeReady(d))return 'Update RXFA.cfg to enable staging at Sensor 1.';
 return message(d)
}
function wizard(){
 const d=data,armed=d?.service;
 put('stepNo','Step '+(step+1)+' / 7');$('stepMeter').value=step+1;
 put('stepTitle',lessons[step][0]);put('stepCopy',lessons[step][1]);
 $('previous').disabled=!step||pending;
 $('distanceForm').hidden=step!==4;$('reviewFinal').hidden=step!==6;$('trial').hidden=step!==5;
 if(step===1&&armed){seen.add('in'+d.entry);seen.add('out'+d.tool)}
 const suggestion=suggestedDistance();
 if(step===4){
  traceControls(d);
  $('applyDistance').disabled=!!armed||pending||suggestion===null;
  put('distanceSuggestion',suggestion!==null?
   'Suggested search distance: '+$('measure').value+' mm travel + '+$('traceOffset').value+' mm tip = '+suggestion+' mm. '+(armed?'Release & exit maintenance first.':'Review and save in Feed settings.'):
   $('measure').value?'Check travel and tip offset. Total must be 1–5000 mm.':'Measured travel will appear when Sensor 1 detects filament.')
 }
 const sensorPass=['intrue','infalse','outtrue','outfalse'].every(x=>seen.has(x));
 const hints=[live?'Host · '+location.host:'Simulation only · No printer commands',sensorPass?'Both switches changed state. Clear both to continue.':'Entry and toolhead must each change state.',seen.has('GRIP')?'Confirm release before continuing.':'Engage with the path empty.',seen.has('direction')?'Check direction, then release & exit.':'Use a 1 mm forward jog at 5 mm/s or less.','Running search distance · '+(d?.limit??'—')+' mm',step===5?drawTrial(d):'','Running distance · '+(d?.limit??'—')+' mm'];
 $('skipCheck').hidden=false;
 put('skipCheck',step===6?'Skip & close':'Skip');
 const skipped=lessons.filter((_,i)=>seen.has('skipped'+i)).map(x=>x[0]);
 let hint=hints[step];
 if(step===6&&skipped.length)hint+=' · Skipped: '+skipped.join(', ');
 if(step>=1&&step<=3&&d){
  if(!armed&&step<3)hint='Enter maintenance before testing.';
  else if(armed&&step===3)hint=seen.has('direction')?'Check direction, then release & exit.':'Test with the path empty or skip this check.';
  else if(armed&&d.clamped)hint='Release the servo to verify this step, or skip.';
  else if(step===2&&armed&&d.grip==null)hint=seen.has('GRIP')&&seen.has('RELEASE')&&!d.clamped?'Confirm the servo opened and closed visually.':'No grip switch required. Engage and release with the path empty, or skip.';
  if(armed&&(d.entry||d.tool)&&step>=2)hint+=' Clear the filament path before testing.';
 }
 if(armed&&step>=3)hint+=' Changing steps leaves maintenance on.';
 put('guideHint',hint);
 put('advance','Done')
}
function permit(d,op){
 if(!d||d.api!==5||d.a!==0)return false;
 if(op==='EXIT')return !!d.service;
 if(!d.ready||d.running||d.paused||d.sd||live&&!['standby','complete','cancelled'].includes(d.print))return false;
 if(op==='RELEASE')return d.service;
 if(!d.enabled||d.tool)return false;
 if(op==='ENTER')return !d.service;
 return d.service&&(op==='GRIP'||op==='JOG'&&d.clamped&&d.grip!==false&&(!d.entry||d.hot))
}
const operations={arm:'ENTER',leave:'EXIT',engage:'GRIP',release:'RELEASE',forwardJog:'JOG',backJog:'JOG'};
function refreshWork(){
 observe();
 const d=data,armed=d?.service;
 $('installGuide').hidden=!['http:','https:'].includes(globalThis.location?.protocol)||connecting||pending||!!(live&&d);
 $('configureRX').disabled=pending||writing;
 put('setupReason',live?'Printer setup · Check configuration and sensors':'First installation? Verify pins and add the RXFA macros.');
 for(const id of ['overview','guide','historyPage','wikiPage'])$(id).setAttribute('aria-pressed',String(id===view));
 $('homeView').hidden=view!=='overview';$('diagnostics').hidden=view!=='historyPage';$('wizard').hidden=view!=='guide';$('work').hidden=view!=='guide';
 $('wikiView').hidden=view!=='wikiPage';
 $('serviceBanner').hidden=!armed;
 $('scenario').disabled=!!armed||pending;$('pinOpen').disabled=$('openSet').disabled=pending||!!armed;
 if(view==='historyPage')showStats();
 if(view==='guide')wizard();
 $('jogRate').disabled=$('jogSize').disabled=pending;
 $('mode').disabled=pending||!!armed;
 put('serviceState',!d?'Offline':armed?d.clamped?d.grip==null?'Grip commanded · no switch required':'Grip commanded':'Maintenance on':states[d.a]);
 put('serviceHint',!d?'Waiting for connection.':d.api!==5?'Install the RXFA 0.7 configuration with your verified pins to enable maintenance.':d.running||d.paused||d.sd?'End the print before maintenance.':d.tool?'Clear the toolhead before jogging.':!armed?'Start with an empty path. Do not start a print during maintenance.':d.entry&&!d.hot?'Heat the nozzle or remove filament for an empty direction test.':'Automatic loading paused. Maintenance exits after 90 seconds without a command.');
 for(const [id,k] of [['inState','entry'],['outState','tool'],['gripState','grip']])put(id,d?.[k]==null?(d?'No switch':'—'):k==='grip'?d.grip?'Pressed':'Released':d[k]?'Detected':'Clear');
 put('nozzleState',d?Math.round(d.temp)+' °C':'—');
 $('mock').hidden=live||!armed||pending;
 for(const [id,op] of Object.entries(operations))$(id).disabled=pending||!permit(d,op);
 $('stopJog').disabled=!moving;
}
for(const [id,k] of Object.entries({toggleEntry:'entry',toggleTool:'tool',toggleHeat:'hot'}))$(id).onclick=()=>{
 if(live||pending||!data?.service)return;
 data[k]=!data[k];if(k==='hot')data.temp=data.target=data.hot?205:25;
 data.tip=data.tool?613:data.entry?180:24;render()
};
function demoOperation(op,n){
 clearTimeout(timeoutDemo);
 if(op==='ENTER')data.service=true;
 if(op==='EXIT')data.service=false;
 if(['GRIP','RELEASE','EXIT'].includes(op))data.grip=data.clamped=op==='GRIP';
 if(op==='JOG'&&data.entry){data.tip=Math.max(24,Math.min(613,data.tip+n));demoStats.feed_mm+=Math.abs(n);if(data.tip===613)data.tool=true}
 if(data.service)timeoutDemo=setTimeout(()=>{if(!live&&data?.service){demoOperation('EXIT');put('motionNote','Maintenance timed out. Enter again before testing.');render()}},90000)
}
async function operate(op,sign=1){
 if(pending||!permit(data,op))return;
 const s=session,jog=op==='JOG',size=jog?Number($('jogSize').value):1,rate=Number($('jogRate').value);
 if(jog&&(![1,5,10,50].includes(size)||!Number.isInteger(rate)||rate<1||rate>20))return put('motionNote','Choose a listed distance and a whole speed of 1–20 mm/s.');
 const label=jog?(sign>0?'Feed ':'Retract ')+size+' mm at '+rate+' mm/s':op;
 if(live&&!await confirmAction('Maintenance · '+label+'?',location.host+' · Check the path and keep hands clear. Do not start a print.','Confirm'))return;
 if(s!==session||pending||!permit(data,op))return;
 const before={...data};session++;polling=false;pending=true;moving=jog;jogDirection=jog?sign:0;stopRequested=false;render();
 let done=0;
 try{
  while(done<size&&!stopRequested){
   const n=Math.min(5,size-done)*sign;
   const fresh=live?await read():data;
   if(stopRequested)break;
   if(document.hidden||!permit(fresh,op)||fresh.entry!==before.entry||fresh.tool!==before.tool)throw Error('State changed. Check the feeder.');
   if(live){
    await request('/printer/gcode/script',{script:'RXFA_SERVICE OP='+op+(jog?' MM='+n+' SPEED='+rate:'')});
    data=await read();stamp=Date.now()
   }else{
    if(jog)await new Promise(r=>setTimeout(r,Math.abs(n)*1000/rate));
    if(stopRequested||!permit(data,op)||document.hidden)break;
    demoOperation(op,n)
   }
   done+=Math.abs(n);
   if(step===2&&op==='GRIP'&&!before.entry){seen.add(op);seen.delete('RELEASE')}
   if(step===2&&op==='RELEASE'&&seen.has('GRIP'))seen.add(op);
   if(step===3&&jog&&size===1&&sign===1&&rate<=5&&!before.entry)seen.add('direction');
   put('motionNote',jog?'Commanded '+done+' / '+size+' mm':label+' · complete');render();
   if(!jog||data.tool||data.entry!==before.entry)break
  }
  if(stopRequested)put('motionNote','Jog stopped · '+done+' mm commanded.')
 }catch(e){put('motionNote',e.message+' Check printer state before retrying.');issue(e.message,'Verify service mode, grip and sensors before retrying.');if(live)data=null}
 finally{moving=false;jogDirection=0;pending=false;render();if(live)poll()}
}
for(const [id,op] of Object.entries(operations))$(id).onclick=()=>operate(op,id==='backJog'?-1:1);
$('stopJog').onclick=()=>{stopRequested=true;put('motionNote','Stopping after current step…')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRequested=true});

$('diagnosticExport').onclick=()=>downloadConfig('RXFA-diagnostics-'+Date.now()+'.json',JSON.stringify({version:1,host:location.host,at:new Date().toISOString(),stats:statsFor(),ranges:live&&data?.api===5?statRanges(data.stats):null,firmware:data?.stats?Object.fromEntries(Object.entries(data.stats).filter(([k])=>['loads','unloads','failures','attempts','feed_mm','servo_cycles','load_seconds','timed_loads','last_duration','last_error','history','stats_store'].includes(k))):null},null,2));

function physicalSecond(d){
 return /^filament_switch_sensor [A-Za-z0-9_-]+$/.test(d?.stats?.arrival_check)
}
function traceBlock(d,arrived=false){
 if(!live||d?.stats?.trace_api!==2)return 'Requires a connected printer with the updated RXFA.cfg.';
 if(!d.ready||!d.enabled||d.running||d.paused||d.sd||d.a!==0||!['standby','complete','cancelled'].includes(d.print)||d.stats.ptfe_mm)return 'Requires idle printer and enabled entry and inlet switches.';
 if(!d.hot||!(d.target>=170)){
  if(physicalSecond(d)&&Number($('traceSecond').value)>0)return 'Preheat for Sensor 2 or set its limit to 0 for Sensor 1 only.';
  if(d.stats.cold_trace!==1)return 'Update RXFA.cfg in Pin setup for cold Sensor 1 measurement, or preheat.';
 }
 if(!d.service||!d.entry||!d.clamped||d.grip===false)return 'Enter maintenance, insert filament and engage the servo.';
 if(physicalSecond(d)&&d.arrival!==arrived)return 'Sensor 2 must be enabled and clear.';
 return ''
}
$('traceSecond').oninput=()=>traceControls(data);
function traceControls(d){
 $('traceExtra').hidden=!physicalSecond(d);
 for(const id of ['traceLimit','traceOffset','traceSecond'])$(id).disabled=moving;
 $('measure').disabled=moving||!$('measure').value;
 const reason=traceBlock(d)||(d.tool?'Sensor 1 must start clear.':'');
 $('traceStart').disabled=pending||!!reason;
 put('traceHint',reason||'Feeder: 20 mm/s in 5 mm steps. Sensor 2: 2 mm/s in 1 mm steps. Only physical switches support Sensor 2 measurement.')
}
$('traceStop').onclick=()=>{stopRequested=true};
$('traceStart').onclick=async()=>{
 const offset=Number($('traceOffset').value),limit=Number($('traceLimit').value),extra=physicalSecond(data)?Number($('traceSecond').value):0;
 const report=t=>put('traceResult',t);
 if(pending||traceBlock(data)||data.tool)return;
 if(!Number.isFinite(data.limit)||!Number.isInteger(limit)||limit<1||limit>5000||$('traceOffset').value===''||!Number.isInteger(extra)||extra<0||extra>50||!Number.isFinite(offset)||offset<0||offset>500)return report('Check limits. Enter a search limit of 1–5000 mm, tip offset of 0–500 mm and Sensor 2 limit of 0–50 mm.');
 const token=session,key=data.stats.arrival_check,target=data.target,startingLimit=data.limit;
 if(!await confirmAction('Measure filament travel?',location.host+' · Up to '+limit+' mm at 20 mm/s to Sensor 1'+(extra?', then up to '+extra+' mm with the hot extruder':'')+'. Watch the path. Stop cancels the next move.','Measure'))return;
 if(token!==session||pending||step!==4||view!=='guide')return;
 const id=++session;
 polling=false;pending=moving=true;jogDirection=1;stopRequested=false;
 $('measure').value='';report('Starting measurement…');
 $('traceStop').hidden=false;render();
 let first='',total=0;
 function guard(d,arrived=false){
  if(stopRequested||document.hidden||session!==id||step!==4||view!=='guide')throw Error('Measurement stopped.');
  if(traceBlock(d,arrived)||d.target!==target||d.stats.arrival_check!==key||startingLimit!==d.limit)throw Error('Printer or sensor state changed.')
 }
 try{
  for(const second of [false,true]){
   if(second&&!extra)break;
   const cap=second?extra:limit;
   let mm=0;
   while(mm<cap){
    const d=await read();guard(d);
    if(d.tool!==second)throw Error('Unexpected inlet state. Check the path.');
    const n=second||cap-mm<5?1:5;
    await request('/printer/gcode/script',{script:'RXFA_SERVICE OP='+(second?'TRACE2':'TRACE')+' MM='+n});
    mm+=n;
    data=await read();stamp=Date.now();
    const hit=second?data.arrival:data.tool;
    guard(data,second&&hit===true);
    if(second&&!data.tool)throw Error('Sensor 1 lost filament.');
    render();
    report(first+'Measuring to sensor '+(second?2:1)+' · '+mm+' / '+cap+' mm');
    if(hit){
     if(!second){
      total=offset+mm;
      first='Entry → Sensor 1 ≈ '+total+' mm ('+offset+' mm inserted + '+mm+' mm commanded).\n';
      $('measure').value=mm
     }else first+='Sensor 1 → 2 ≈ '+mm+' mm · Entry → Sensor 2 ≈ '+(total+mm)+' mm.\n';
     break
    }
    if(mm===cap)throw Error('Sensor '+(second?2:1)+' did not trigger within '+cap+' mm. Stop and inspect the path.')
   }
  }
  report(first+'Release & exit, then review the suggested total in Feed settings. No changes saved.')
 }catch(e){report(first+e.message+' Check the grip and filament before continuing.')}
 finally{
  $('traceStop').hidden=true;pending=moving=false;jogDirection=0;render();if(live)poll()
 }
};

$('wikiSearch').oninput=()=>{
 const q=$('wikiSearch').value.trim().toLowerCase();
 let hits=0;
 for(const group of $('wikiView').querySelectorAll('details')){
  const all=group.querySelector('summary').textContent.toLowerCase().includes(q);
  let count=0;
  for(const item of group.querySelectorAll('.wikiItem')){
   item.hidden=!all&&!item.textContent.toLowerCase().includes(q);
   if(!item.hidden)count++;
  }
  hits+=count;
  group.hidden=!count;
  group.open=q?!!count:group===$('wikiView').querySelector('details');
 }
 put('wikiMessage',q?(hits?hits+' matches':'No commands found'):'');
};
$('wikiView').onclick=async event=>{
 const btn=event.target.closest('.wikiItem button');
 if(!btn)return;
 const code=btn.parentElement.querySelector('code');
 const feedback=ok=>{
  btn.textContent=ok?'Copied':'Selected';
  clearTimeout(btn.resetCopy);
  btn.resetCopy=setTimeout(()=>btn.textContent='Copy',1800);
 };
 try{
  await navigator.clipboard.writeText(code.textContent);
  feedback(true);
  put('wikiMessage','Copied '+code.textContent);
 }catch{
  const selection=window.getSelection();
  selection.selectAllChildren(code);
  let copied=false;
  try{copied=document.execCommand('copy')}catch{}
  feedback(copied);
  put('wikiMessage',copied?'Copied '+code.textContent:'Command selected. Press Ctrl+C or ⌘C.');
 }
};
