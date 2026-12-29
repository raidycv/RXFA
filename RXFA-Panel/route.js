function handoffSupported(s){
 return s.rxfa_preload===2&&(s.optional_handoff===1||s.arrival_check?.startsWith('filament_switch_sensor '))
}
function parkAvailable(s){
 return !!s.park_hook||(!s.unload_hook&&!s.rxfa_inlet_off&&s.park_distance>0&&s.park_distance<Math.min(s.max_travel,s.unload_distance))
}
const routeIds=['destUnload','destPark','destPrepare','destGrip','destHot'];
let applyingPrefs=false;
let prefsKey='',purgeKey='',routePrefsDirty=false;
function lastCoolDelay(){
 try{const v=Number(localStorage.getItem('rxfa.lastCoolDelay'));if(Number.isInteger(v)&&v>=10&&v<=3600)return v}catch{}
 return 120
}
// Only write known numeric preferences, preserving comments, CRLF and custom macro code.
function printPrefFile(text,prefs){
 const ranges={cool_seconds:n=>n===0||Number.isInteger(n)&&n>=10&&n<=3600,after_job:n=>[0,1,2].includes(n),start_mode:n=>[0,1,2,3].includes(n),cancel_release:n=>[0,1].includes(n)};
 let next=text;
 for(const [key,value] of Object.entries(prefs)){
  if(!Object.hasOwn(ranges,key)||!ranges[key](value))throw Error('Invalid print preference: '+key);
  const line=new RegExp('^variable_'+key+':[ \t]*\\d+(?=[ \t]*(?:[#;].*)?\\r?$)','gm');
  if(next.match(line)?.length!==1)throw Error('Check variable_'+key+' in RXFA.cfg.');
  next=next.replace(line,'variable_'+key+': '+value)
 }
 return next
}
async function savePrintPrefs(prefs){
 const text=await getFile(configName),next=printPrefFile(text,prefs);
 if(next!==text)await persist(text,next,backupPath('RXFA-'+Date.now()+'.bak'),true,routePrefsIdle)
}
function routePrefsMatch(d,prefs){
 return !!d?.stats&&Object.entries(prefs).every(([key,value])=>d.stats[key]===value)
}
function routePrefsFromForm(d){
 if(d.stats.ptfe_mm){
  const start_mode=Number($('routeStart').value);
  if(![0,3].includes(start_mode)||!handoffSupported(d.stats))throw Error('Update the measured PTFE configuration.');
  return {start_mode}
 }
 const prefs={cool_seconds:$('routeCool').checked?Number($('routeDelay').value):0,after_job:Number($('routeEnd').value)};
 if(d.stats?.rxfa_profiles===1){
  prefs.start_mode=Number($('routeStart').value);prefs.cancel_release=Number($('routeCancel').value)
 }
 if(prefs.cool_seconds!==0&&(!Number.isInteger(prefs.cool_seconds)||prefs.cool_seconds<10||prefs.cool_seconds>3600)||$('routeCool').checked&&prefs.cool_seconds===0||![0,1,2].includes(prefs.after_job))throw Error('Check cooldown delay and after-print action.');
 if(prefs.start_mode===3&&!Object.hasOwn(d.stats,'print_seek'))throw Error('Update RXFA.cfg in Macros & pins for print handoff.');
 if(prefs.after_job===1&&!parkAvailable(d.stats))throw Error('Set Park distance in Settings → Unload or select a park macro in Pin setup. Custom unload requires a park macro.');
 if('start_mode' in prefs&&(![0,1,2,3].includes(prefs.start_mode)||![0,1].includes(prefs.cancel_release)))throw Error('Check print options.');
 if(prefs.start_mode===3&&!handoffSupported(d.stats))throw Error('Update RXFA.cfg before selecting handoff after heating.');
 return prefs
}
function routePrefsEdited(){
 routePrefsDirty=true;
 put('routeResult','Unsaved preferences · Apply saves and restarts Klipper when idle.');
 showHookHelp()
}
let routeIntent=null,routeHeatChoice=null;
function routeIdle(d,preferences=false){
 return !!(live&&d?.ready&&d.enabled&&(!d.stats?.ptfe_mm||preferences&&d.stats.optional_handoff===1)&&!d.running&&d.paused===false&&d.sd===false&&!d.service&&!d.stats?.heat_goal&&['standby','complete','cancelled'].includes(d.print))
}
function routeReady(d,preferences=false){return routeIdle(d,preferences)&&d.stats?.destinations===1}
function routePrefsIdle(d){return !!(routeReady(d,true)&&!d.clamped&&(d.a===0||d.a===6&&d.stats.rxfa_print_prefs===1&&d.entry&&(d.tool||d.stats.ptfe_mm)))}
function routeLegacy(d){return routeIdle(d)&&(d.stats?.rxfa_controls===1||d.api===5||d.stats?.panel_api===5)}
function routeAllows(d,i){
 if(needsRetractFix(d)&&(i===1||i===0&&feederOnlyUnload(d)))return false;
 if(!routeIdle(d))return false;
 const modern=routeReady(d),known=modern||routeLegacy(d),staged=d.a===6&&d.entry&&d.tool,atEntry=d.a===0&&d.entry&&!d.tool;
 return [known&&(allowed(d,'unload')||promptForHeat(d)||!sharedCut(d)&&autoUnloadEligible(d,220)),modern&&staged&&!d.stats.gripped_tip,modern&&atEntry,known&&(atEntry||modern&&staged&&!d.stats.gripped_tip),known&&(atEntry||staged)][i]
}
function routeHotReady(d,target){return !!(d?.hot&&d.target===target&&target>=(d.stats?.load_min??170)&&Math.abs(d.temp-target)<=4)}
function cancelRoute(reason='Automatic loading cancelled. Heater target unchanged.'){
 if(!routeIntent)return;
 routeIntent=null;$('cancelRouteWait').hidden=true;put('routeResult',reason)
}
$('cancelRouteWait').onclick=()=>cancelRoute();
function routeMatch(d,q){
 return !document.hidden&&routeIdle(d)&&Date.now()<q.until&&d.target===q.target&&d.hotLoad===q.hotLoad&&routeReady(d)===q.modern&&d.stats?.load_hook===q.hook&&d.entry===true&&
 (q.phase==='stage'?[1,4,6].includes(d.a)&&!(d.a===6&&!d.tool):d.a===q.a&&d.entry===q.entry&&d.tool===q.tool)
}
async function routeStep(d,q){
 if(pending||routeIntent!==q)return;
 pending=true;session++;polling=false;render();
 try{
  const fresh=await read();
  if(routeIntent!==q||!routeMatch(fresh,q)||!routeHotReady(fresh,q.target)||fresh.a!==d.a||fresh.tool!==d.tool)throw Error('Printer or heater changed before motion.');
  if(fresh.a===0){
   if(q.modern||!fresh.hotLoad){
    q.phase='stage';q.until=Date.now()+600000;
    put('routeResult','Feeding to toolhead using configured distances…');
    beginCycle('load');await sendMotion(q.modern?'RXFA_LOAD_FILAMENT PREPARE=1':panelCommand('load',fresh),'load');
   }else{
    routeIntent=null;$('cancelRouteWait').hidden=true;put('routeResult','Temperature ready · configured load requested.');
    beginCycle('load');await sendMotion(panelCommand('load',fresh),'load')
   }
  }else if(fresh.a===6){
   routeIntent=null;$('cancelRouteWait').hidden=true;
   const command=q.i===3?'RXFA_GRIP_TIP':q.modern?'RXFA_PREHEAT_FINISH TARGET='+q.target+' PURGE='+q.purge:'FINISH_FILAMENT_LOAD';
   put('routeResult',q.i===3?'Temperature ready · handoff requested.':'Temperature ready · hot finish requested.');
   await sendMotion(command,'finish')
  }else throw Error('Unexpected load phase.');
 }catch(e){cancelRoute();put('routeResult','Loading stopped: '+e.message)}finally{pending=false;render();poll()}
}
function checkRoute(d){
 const q=routeIntent;if(!q||pending)return;
 if(!routeMatch(d,q)){cancelRoute('Automatic loading cancelled: printer, filament, target or cycle changed (or timeout).');return}
 if(q.phase==='stage'&&d.a!==6)return;
 if(!routeHotReady(d,q.target)){put('routeResult','Waiting for '+q.target+' ±4 °C and extrusion permission · '+Math.round(d.temp)+' °C');return}
 return routeStep(d,q)
}
async function routeBegin(i,value,dialog=false){
 if(pending||!routeAllows(data,i)||![3,4].includes(i))return;
 const target=Number(value),purge=Number($('routePurge').value),before=data;
 if(!Number.isInteger(target)||target<(data?.stats?.load_min??170)||!Number.isFinite(purge)||purge<0||purge>50){put(dialog?'heatError':'routeResult','Select a material temperature (at or above the Load minimum) and 0–50 mm purge.');return}
 cancelHeatUnload();cancelRoute();pending=true;session++;polling=false;render();
 try{
  const config=await request('/printer/objects/query?configfile=settings');
  const max=Number(config.status?.configfile?.settings?.extruder?.max_temp);
  if(!Number.isFinite(max)||target>=max)throw Error('Check configured nozzle temperature limit.');
  const d=await read();
  if(document.hidden||dialog&&!$('heatBox').open||!routeAllows(d,i)||d.a!==before.a||d.entry!==before.entry||d.tool!==before.tool||d.hotLoad!==before.hotLoad||routeReady(d)!==routeReady(before))throw Error('Printer state changed.');
  const q={i,target,purge,a:d.a,entry:d.entry,tool:d.tool,hotLoad:d.hotLoad,modern:routeReady(d),hook:d.stats?.load_hook,phase:'heat',until:Date.now()+600000};
  const keep=d.stats?.heat_goal!==undefined?'RXFA_KEEP_HOT':'';
  const heat=routeHotReady(d,target)?'':'SET_HEATER_TEMPERATURE HEATER=extruder TARGET='+target;
  if(keep||heat)await request('/printer/gcode/script',{script:[keep,heat].filter(Boolean).join('\n')});
  if(document.hidden)throw Error('Page hidden. No automatic loading requested.');
  routeIntent=q;$('cancelRouteWait').hidden=false;put('routeResult','Waiting for '+target+' ±4 °C · keep page open.');
  $('routeTemp').value=target;$('routeTemp').oninput();if(dialog)$('heatBox').close();
 }catch(e){put(dialog?'heatError':'routeResult',e.message)}finally{pending=false;render();poll()}
}
$('heatRoute').onclick=()=>routeBegin(routeHeatChoice,$('heatTarget').value,true);
function showHookHelp(){
 const mode=$('routeStart').value;
 const hook=mode==='3'?'RXFA_PRINT_START AFTER_HEAT=1':'RXFA_PRINT_START';
 const field=$('hookStart');field.value=hook;field.style.width=(hook.length+1)+'ch';
 $('copyStart').setAttribute?.('aria-label','Copy '+hook);$('copyStart').title='Copy '+hook;
 const start=mode==='3'?'In PRINT_START, place RXFA_PRINT_START AFTER_HEAT=1 after M109 or TEMPERATURE_WAIT has reached print temperature and before priming. RXFA does not heat or wait. Sensor 2 stops travel when installed. Otherwise the calibrated shared advance finishes the handoff. Stay within Search distance.':mode==='1'?'Run RXFA_PRINT_START while idle. Finish loading before starting the print.':'Use RXFA_PRINT_START for preflight. For staged filament, choose Finish handoff after heating or finish loading while idle.';
 if(data?.stats?.ptfe_mm)return put('hookHelp','Stage measured travel with Load first. Verify the tip, then run RXFA_PRINT_START after M109 and before priming. No toolhead feedback.');
 if(live&&mode==='3'&&data?.stats?.optional_handoff!==1&&!data?.stats?.arrival_check)
  return put('hookHelp','Installed RXFA.cfg requires Sensor 2. Open Pin setup → Read printer and upgrade the macros before print start.');
 put('hookHelp',start+' For Park or Unload, add RXFA_PRINT_END once in PRINT_END after the last print move, before turning off heaters or motors. Cutter optional. Leave it Off without a cutter or use RXFA_PRINT_END SKIP_CUT=1 if already cut.'+($('afterHeatOption').disabled?' Update RXFA.cfg for automatic handoff after heating.':''))
}
for(const id of ['routeCool','routeDelay','routeEnd','routeStart','routeCancel']){$(id).onchange=routePrefsEdited;$(id).oninput=routePrefsEdited}
function applyLock(d){
 if(!live||!d?.ready)return 'Connect to a ready printer to save preferences.';
 if(d.running||d.paused||d.sd)return 'Wait for the print to finish before saving.';
 if(d.service)return 'Exit maintenance before saving.';
 if(d.clamped)return 'Release the feeder grip before saving.';
 if(d.stats?.destinations!==1)return 'Update RXFA.cfg in Macros & pins to save preferences.';
 if(!d.enabled)return 'Check the entry and inlet sensors before saving.';
 if(pending||busy||writing||routeIntent||heatUnloadIntent||!routePrefsIdle(d))return 'Wait until RXFA is idle before saving.';
 return ''
}
async function restartWindow(prefs){
 // A just-completed command can leave idle_timeout busy briefly.
 for(let attempt=0;attempt<9;attempt++){
  if(document.hidden||!live)return 'Keep the panel open and connected.';
  const {status:o}=await request('/printer/objects/query?idle_timeout&print_stats&pause_resume&virtual_sdcard&gcode_macro%20_AUTOLOADER');
  const m=o?.[macro];
  if(!['standby','complete','cancelled'].includes(o?.print_stats?.state)||o.pause_resume?.is_paused!==false||o.virtual_sdcard?.is_active!==false)return 'Printer is not idle.';
  if(m?.active!==0||m.service||m.clamped||m.heat_goal||m.parked)return 'Feeder is busy, staged or parked.';
  if(!routePrefsMatch({stats:m},prefs))return 'Running preferences changed.';
  if(['Idle','Ready'].includes(o.idle_timeout?.state))return '';
  if(o.idle_timeout?.state!=='Printing'||attempt===8)return 'Klipper has not confirmed idle status.';
  put('routeResult','Preferences saved. Waiting for Klipper to become idle…');
  await new Promise(resolve=>setTimeout(resolve,500))
 }
}
function routeDraw(d){
 const s=d?.stats||{},supported=s.destinations===1&&(!s.ptfe_mm||s.optional_handoff===1);
 $('routePanel').hidden=!!s.ptfe_mm&&!supported;
 $('routePanel').classList.toggle('measuredOnly',!!s.ptfe_mm);
 for(const opt of $('routeStart').options||[])if(['1','2'].includes(opt.value))opt.disabled=!!s.ptfe_mm;
 const here=!d?-1:s.parked&&d.entry&&!d.tool?1:d.tool?(s.gripped_tip?3:2):d.entry?0:-1;
 const position=!d?'Position unknown':d.a===1||d.a===4?'Feeding':d.a===2?'Retracting':d.a===3?'Waiting for heat':d.a===5?'Load failed':here===3?'At extruder gears':d.a===6&&here===2?'Staged at Sensor 1 · grip released':here===2?'Toolhead detected':here===1?'Parked in tube':here===0?'Entry detected':'No filament detected';
 put('routePosition',position);$('routePosition').classList.toggle('detected',here>=0);
 const arrival=s.verify_second!==0&&!!s.arrival_check&&!s.ptfe_mm;
 $('routeArrival').hidden=!arrival;$('routeLine').classList.toggle('sixStages',arrival);
 const checked=arrival&&d?.arrival===true&&d.tool===true;
 put('arrivalState',d?.arrival===true?(s.arrival_check.startsWith('gcode_macro ')?'Macro reports 1':'Detected'):d?.arrival===false?'Clear':'Unknown');
 $('routeArrival').classList.toggle('reached',checked);
 $('routeArrival').classList.toggle('current',checked);
 $('routeLine').classList.toggle('arrivalReached',checked);


 routeIds.forEach((id,i)=>{
  $(id).disabled=pending||!!routeIntent||!routeAllows(d,i);
  $('routeStage'+i).classList.toggle('reached',i<=here||checked&&i<=3);$('routeStage'+i).classList.toggle('current',i===here&&!checked);$(id).setAttribute('aria-describedby','routeNote')
 });
 put('gripHeat',here===3?'In gears':!supported?'Configured load':d?.permitted?'Handoff · no heat':'Klipper permission required');
 put('unloadHeat',sharedCut(d)?(d.permitted?'Shared retract':'Preheat first'):feederOnlyUnload(d)?'Cold':externalUnload(d)?'Macro':'Hot');
 put('heatLabel','Heat · '+$('routeTemp').value+'°');
 put('routeNote',!supported?'Basic load/unload available on compatible configurations. Upgrade RXFA.cfg for separate Park, Prepare and handoff.':d.running||d.paused?'Print active · destinations locked':s.heat_goal?'Waiting for '+s.heat_goal+' °C ±4 °C':here===3?'Handoff completed. Load hot purges without repeating the handoff.':here===2&&d.a===6?(d?.permitted?'At Sensor 1. Handoff seats the tip at the gears without heating.':'At Sensor 1. Klipper blocks extruder motion at this temperature. Preheat if needed.'):here===2?'Toolhead occupied. Gear position unknown.':here===1?'Parked behind the toolhead inlet sensor.':here===0?'Prepare moves to the toolhead inlet sensor without heating.':'Insert filament at the feeder.');
 const editingLocked=pending||busy||writing||!supported;
 const lockReason=applyLock(d);
 const label=applyingPrefs?'Applying…':d?.a===6||s.parked?'Apply · save only':'Apply & restart';
 if($('applyRoute').textContent!==label)put('applyRoute',label);
 $('applyRoute').disabled=!!lockReason||applyingPrefs;
 $('applyLockNote').hidden=!lockReason||applyingPrefs;
 put('applyLockNote',lockReason);
 for(const id of ['routeCool','routeDelay','routeEnd','routeStart','routeCancel'])$(id).disabled=editingLocked;
 if(!supported)return;
 $('afterHeatOption').disabled=!handoffSupported(s);
 const key=[s.rxfa_preload,s.cool_seconds,s.after_job,s.start_mode,s.cancel_release].join('/');
 $('routeStart').disabled=$('routeCancel').disabled=editingLocked||s.rxfa_profiles!==1;
 if(!routePrefsDirty&&key!==prefsKey){prefsKey=key;$('routeCool').checked=s.cool_seconds>0;$('routeDelay').value=s.cool_seconds||lastCoolDelay();$('routeEnd').value=String(s.after_job);$('routeStart').value=String(s.start_mode||0);$('routeCancel').value=String(s.cancel_release||0)}
 $('parkInfo').hidden=$('routeEnd').value!=='1';
 put('parkInfo',s.park_hook?'Custom park · '+s.park_hook:s.unload_hook?'Custom unload requires a park macro.':parkAvailable(s)?'Park · '+s.park_distance+' mm after clearance · Settings → Unload':'Set Park distance in Settings → Unload');
 showHookHelp();
 if(!selectedProfile&&purgeKey!==s.purge_distance){purgeKey=s.purge_distance;$('routePurge').value=s.purge_distance}
 $('routePurge').disabled=!!s.load_hook;
 $('routePurge').title=s.load_hook?'Purge handled by '+s.load_hook:'Built-in purge length';
}
async function routeRun(i){
 if(pending||routeIntent)return;
 if(i!==5&&!routeAllows(data,i)||i===5&&!routeReady(data,true))return;
 if(i===0){
  if(allowed(data,'unload')||promptForHeat(data))return act('unload');
  openHeat('Select the material temperature, then Set target & unload.');return
 }
 if(i===3&&!routeReady(data))return act('load');
 if(i===3&&!data.permitted){put('routeResult','Klipper blocks extruder movement. Handoff only requires extrusion permission. Preheat if needed.');return}
 if(i===3&&data.a===0&&!data.stats?.cold_handoff){put('routeResult','Update RXFA.cfg for direct handoff from the feeder, or Prepare first.');return}
 if(i===4){
  const target=Number($('routeTemp').value);
  if(routeHotReady(data,target))return routeBegin(i,target);
  openHeat(i===4?'Select the material temperature. Loading starts automatically at ±4 °C.':'Select the material temperature for safe extruder handoff.');
  if($('heatBox').open){routeHeatChoice=i;$('heatTarget').value=target;$('heatRoute').hidden=false;put('heatRoute',i===4?'Set target & load hot':'Set target & load');$('heatUnload').hidden=true;$('homeCutUnload').hidden=true;$('heatFinish').hidden=true}
  return
 }
 const before=data;
 let prefs;
 if(i===5){
  if(!routePrefsIdle(before)||busy||writing||heatUnloadIntent)return;
  try{prefs=routePrefsFromForm(before)}catch(e){
   put('routeResult','Not saved. '+e.message);
   if(e.message.startsWith('Set Park distance')&&!before.stats.unload_hook&&Object.hasOwn(before.stats,'park_distance')){
    if(await confirmAction('Park distance required',e.message,'Open Unload settings')&&await $('openSet').onclick()){
     group='Unload';drawSet()
    }
   }else await confirmAction('Preferences not saved',e.message,'Close');
   return
  }
  applyingPrefs=true;
  routePrefsDirty=true;
  put('routeResult','Saving and verifying preferences…');
 }
 pending=true;session++;polling=false;
 try{
  render();
  const d=await read();
  if(document.hidden||!routeReady(d,i===5)||!!d.stats.ptfe_mm!==!!before.stats.ptfe_mm||d.a!==before.a||d.tool!==before.tool||d.entry!==before.entry)throw Error('State changed. Try again.');
  if(i===5){
   if(!routePrefsIdle(d)||('start_mode' in prefs)!==(d.stats.rxfa_profiles===1)||prefs.start_mode===3&&!handoffSupported(d.stats)||prefs.after_job===1&&!parkAvailable(d.stats))throw Error('Printer or supported preferences changed. Try again.');
   // Snapshot all selections before the first await; live pushes may report intermediate macro values.
   if(!d.stats.stats_store)printPrefFile(await getFile(configName),prefs);
   const fresh=await read();
   if(document.hidden||!routePrefsIdle(fresh)||fresh.stats.stats_store!==d.stats.stats_store||('start_mode' in prefs)!==(fresh.stats.rxfa_profiles===1)||prefs.start_mode===3&&!handoffSupported(fresh.stats)||prefs.after_job===1&&!parkAvailable(fresh.stats))throw Error('State changed before saving preferences.');
   const commands=d.stats.ptfe_mm?['RXFA_PRINT_OPTIONS START='+prefs.start_mode]:['RXFA_OPTIONS COOL='+prefs.cool_seconds+' END='+prefs.after_job];
   if(!d.stats.ptfe_mm&&'start_mode' in prefs)commands.push('RXFA_PRINT_OPTIONS START='+prefs.start_mode+' CANCEL='+prefs.cancel_release);
   let uncertain=false;
   try{await request('/printer/gcode/script',{script:commands.join('\n')})}
   catch(e){
    if(!e.message.startsWith('Moonraker did not confirm'))throw e;
    uncertain=true;
    put('routeResult','Checking whether the printer received the preferences…')
   }
   const applied=await read();
   if(uncertain&&!routePrefsMatch(applied,prefs))throw Error('Connection interrupted. Preferences not verified. No restart sent.');
   if(!routePrefsMatch(applied,prefs))throw Error('Preference changes unconfirmed. Please retry while idle.');
   if(applied.stats.stats_store){
    const saved=await request('/printer/objects/query?save_variables');
    const verified=saved.status?.save_variables?.variables?.rxfa_prefs;
    if(!verified||!Object.entries(prefs).every(([key,value])=>verified[key]===value))throw Error('Runtime preferences applied, but persistent save not confirmed. Please retry.');
   }else{
    try{await savePrintPrefs(prefs)}catch(e){throw Error('Runtime preferences applied, but save not confirmed. '+e.message)}
   }
   if(prefs.cool_seconds)try{localStorage.setItem('rxfa.lastCoolDelay',String(prefs.cool_seconds))}catch{}
   const confirmed=await read();
   if(!routePrefsMatch(confirmed,prefs))throw Error('Printer preferences changed after save. Check the selected values.');
   routePrefsDirty=false;prefsKey='';
   // Synchronize the form from the verified runtime state before resuming normal polling.
   acceptReading(confirmed);
   if(confirmed.a===6||confirmed.stats.parked){
    put('routeResult','Preferences saved · retained after refresh. Restart deferred to preserve staged or parked filament.');
   }else{
    put('routeResult','Preferences saved. Checking Klipper idle state…');
    try{
     const reason=await restartWindow(prefs);
     if(reason||document.hidden||!live){
      put('routeResult','Preferences saved. Restart deferred. '+(reason||'Keep the panel open and connected.'));return
     }
     put('routeResult','Preferences saved. Restarting Klipper…');
     await request('/printer/restart',{});
     put('routeResult','Preferences saved. Klipper restart requested. Waiting for reconnect…');
     for(let i=0;i<30;i++){
      await new Promise(resolve=>setTimeout(resolve,1200));
      if(!live||document.hidden)break;
      try{
       const info=await request('/printer/info');
       if(['error','shutdown'].includes(info.state)){put('routeResult','Preferences saved. '+(info.state_message||'Check the Klipper console.'));return}
       if(info.state!=='ready')continue;
       const current=await read();
       if(!routePrefsMatch(current,prefs))continue;
       acceptReading(current);put('routeResult','Klipper ready · saved preferences verified.');return
      }catch{}
     }
     put('routeResult','Preferences saved. Reconnection or settings not confirmed. Check Klipper.')
    }catch(e){put('routeResult','Preferences saved. Restart not confirmed. '+e.message)}
   }

  }else{
   if(!routeAllows(d,i))throw Error('Destination unavailable.');
   if(i===3&&!d.permitted)throw Error('Klipper extrusion permission changed. No handoff sent.');
   if(i===3&&d.a===0&&!d.stats.cold_handoff)throw Error('Upgrade RXFA.cfg or Prepare first.');
   const command=i===3&&d.a===0?'RXFA_LOAD_FILAMENT PREPARE=2':['','RXFA_PARK','RXFA_LOAD_FILAMENT PREPARE=1','RXFA_GRIP_TIP'][i];
   if(i===3)put('routeResult','Handoff requested · seat at gears without purge.');
   await sendMotion(command,i===1?'back':i===3&&d.a===6?'finish':'feed')
  }
 }catch(e){put('routeResult',e.message)}finally{applyingPrefs=false;pending=false;render();poll()}
}
routeIds.forEach((id,i)=>$(id).onclick=()=>routeRun(i));
$('applyRoute').onclick=()=>routeRun(5);
$('routeTemp').oninput=()=>put('heatLabel','Heat · '+$('routeTemp').value+'°');

for(const name of ['Start','End','Cancel']){
 const field=$('hook'+name);
 function selectHook(){field.focus();field.select();field.setSelectionRange(0,field.value.length)}
 field.onclick=field.onfocus=()=>field.select();
 $('copy'+name).onclick=async()=>{
  const command=field.value;
  let copied=false;
  try{await navigator.clipboard.writeText(command);copied=true}
  catch{
   selectHook();
   try{copied=document.execCommand('copy')}catch{}
  }
  const btn=$('copy'+name);
  clearTimeout(btn.resetCopy);
  btn.classList.toggle('copied',copied);
  if(copied)btn.resetCopy=setTimeout(()=>btn.classList.remove('copied'),1600);
  put('hookFeedback',copied?'':command+' selected. Press Ctrl+C, ⌘C or tap Copy in the selection menu.')
 }
}
