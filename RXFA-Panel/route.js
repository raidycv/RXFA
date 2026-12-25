const routeIds=['destUnload','destPark','destPrepare','destGrip','destHot'];
let prefsKey='',purgeKey='';
function routeReady(d){
 return !!(live&&d?.stats?.destinations===1&&!d.stats.ptfe_mm&&d.ready&&d.enabled&&!d.running&&!d.paused&&!d.sd&&!d.service&&!d.stats.heat_goal&&['standby','complete','cancelled'].includes(d.print))
}
function routeAllows(d,i){
 if(!routeReady(d))return false;
 const staged=d.a===6&&d.entry&&d.tool;
 return [allowed(d,'unload')||promptForHeat(d),staged&&!d.stats.gripped_tip,d.a===0&&d.entry&&!d.tool,staged&&!d.stats.gripped_tip&&d.permitted,staged][i]
}
function routeDraw(d){
 const s=d?.stats||{},supported=s.destinations===1&&!s.ptfe_mm;
 $('routePanel').hidden=!!s.ptfe_mm;
 const here=!d?-1:s.parked&&d.entry&&!d.tool?1:d.tool?(s.gripped_tip?3:2):d.entry?0:-1;
 routeIds.forEach((id,i)=>{
  $(id).disabled=pending||!routeAllows(d,i);
  $(id).classList.toggle('passed',i<=here);$(id).classList.toggle('here',i===here)
 });
 put('gripHeat',here===3?'In gears':d?.permitted?'Handoff':'Heat first');
 put('unloadHeat',feederOnlyUnload(d)?'Cold':externalUnload(d)?'Macro':'Hot');
 put('heatLabel','Heat · '+$('routeTemp').value+'°');
 put('routeNote',!supported?'Destination macros unavailable · Settings → Macros & pins → upgrade RXFA.cfg.':d.running||d.paused?'Print active · destinations locked':s.heat_goal?'Waiting for '+s.heat_goal+' °C ±4 °C':here===3?'Handoff completed. Load hot purges without repeating the handoff.':here===2&&d.a===6?'At sensor 2. Park, hand off or heat to finish.':here===2?'Toolhead occupied. Gear position unknown.':here===1?'Parked behind sensor 2.':here===0?'Prepare moves to sensor 2 without heating.':'Insert filament at the feeder.');
 $('applyRoute').disabled=pending||!routeReady(d)||d.a!==0;
 if(!supported)return;
 const key=[s.cool_seconds,s.after_job,s.start_mode,s.cancel_release].join('/');
 $('routeStart').disabled=$('routeCancel').disabled=s.rxfa_profiles!==1;
 if(key!==prefsKey){prefsKey=key;$('routeCool').checked=s.cool_seconds>0;$('routeDelay').value=s.cool_seconds||120;$('routeEnd').value=String(s.after_job);$('routeStart').value=String(s.start_mode||0);$('routeCancel').value=String(s.cancel_release||0)}
 if(!selectedProfile&&purgeKey!==s.purge_distance){purgeKey=s.purge_distance;$('routePurge').value=s.purge_distance}
 $('routePurge').disabled=!!s.load_hook;
 $('routePurge').title=s.load_hook?'Purge handled by '+s.load_hook:'Built-in purge length';
}
async function routeRun(i){
 if(pending||!routeReady(data))return;
 if(i===0)return act('unload');
 if(i===4&&routeAllows(data,4))return setTarget($('routeTemp').value,true,true);
 const before=data;
 pending=true;session++;polling=false;render();
 try{
  const d=await read();
  if(document.hidden||!routeReady(d)||d.a!==before.a||d.tool!==before.tool||d.entry!==before.entry)throw Error('State changed. Try again.');
  if(i===5){
   const delay=$('routeCool').checked?Number($('routeDelay').value):0,end=Number($('routeEnd').value);
   if(d.a!==0||!Number.isInteger(delay)||($('routeCool').checked&&(delay<10||delay>3600))||![0,1,2].includes(end))throw Error('Check idle state and cooldown delay.');
   if(end===1&&!d.stats.park_hook)throw Error('Select a verified park macro in Pin setup first.');
   await request('/printer/gcode/script',{script:'RXFA_OPTIONS COOL='+delay+' END='+end});
   if(d.stats.rxfa_profiles===1){
    const start=Number($('routeStart').value),cancel=Number($('routeCancel').value);
    if(![0,1,2].includes(start)||![0,1].includes(cancel))throw Error('Check print options.');
    const fresh=await read();if(!routeReady(fresh)||fresh.a!==0)throw Error('State changed before print options.');
    await request('/printer/gcode/script',{script:'RXFA_PRINT_OPTIONS START='+start+' CANCEL='+cancel})
   }
   put('routeResult',(d.stats.stats_store?'Saved to printer.':'Applied until restart.')+' Add the documented RXFA print hooks to your existing macros.')
  }else{
   if(!routeAllows(d,i))throw Error('Destination unavailable.');
   await sendMotion(['','RXFA_PARK','RXFA_LOAD_FILAMENT PREPARE=1','RXFA_GRIP_TIP'][i],i===1?'back':'feed')
  }
 }catch(e){put('routeResult',e.message)}finally{pending=false;poll()}
}
routeIds.forEach((id,i)=>$(id).onclick=()=>routeRun(i));
$('applyRoute').onclick=()=>routeRun(5);
$('routeTemp').oninput=()=>put('heatLabel','Heat · '+$('routeTemp').value+'°');
