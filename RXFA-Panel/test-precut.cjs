const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){this.returnValue='ok';this.onclose()}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
let queue=[],calls=[],sample;
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test',origin:'http://test'},setInterval(){},setTimeout:(f,t)=>{queue.push(f);return f},clearTimeout:f=>queue=queue.filter(g=>g!==f),AbortController,fetch:async(url,opt)=>{calls.push([url,opt]);return {ok:true,json:async()=>({result:opt.method==='POST'?'ok':{status:sample}})}}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
assert.equal(run('migrateStock(previous72)'),run('templateRX'));
run("live=true;data={...data,temp:24,target:0,stats:{rxfa_precut:1,rxfa_cold_unload:1,rxfa_unload:1,hot_load:0},hotLoad:false,hot:false,a:0,print:'complete',ready:true,enabled:true,entry:true,tool:true}");
assert(!run("allowed(data,'unload')"));
els.skipCut.checked=true;
run("data.stats.cut_hook='CUT';data.stats.rxfa_screen_stage=1;data.hotLoad=true;data.stats.hot_load=1;render()");
assert(!run("allowed(data,'unload')"));
run("data.stats.shared_precut=1;data.stats.retract_direction_fix=1;data.permitted=false");
assert(run("promptForHeat(data)"));
assert(!run("allowed(data,'unload')"));
run("data.stats.destinations=1;data.paused=false;data.sd=false");assert(run("routeAllows(data,0)"));
assert.equal(run("panelCommand('unload',data)"),'_RXFA_REVERSE_HANDOFF PRECUT=1');
run("data.permitted=true");
assert(run("allowed(data,'unload')"));
assert.equal(run("panelCommand('unload',data)"),'_RXFA_REVERSE_HANDOFF PRECUT=1');
els.skipCut.checked=false;
run("data.stats.cut_hook='';data.hotLoad=false;data.stats.hot_load=0");
els.precut.checked=true;
assert(run("allowed(data,'unload')"));
assert.equal(run("panelCommand('unload',data)"),'RXFA_UNLOAD_FILAMENT PRECUT=1');
for(const x of [{print:'printing',running:true},{paused:true},{sd:true},{service:true},{enabled:false},{hotLoad:true},{stats:{}}]){
 env.x=x;assert(!run('precut({...data,...x})'));
}
assert(run("allowed({...data,tool:false},'load')"));
(async()=>{
 run("data.stats.cut_hook='CUT';data.temp=210;data.target=210;data.hotLoad=true;data.stats.hot_load=1;read=async()=>({...data});poll=()=>{};render()");
 await els.cutNow.onclick();
 assert(els.skipCut.checked);
 assert.equal(run("panelCommand('unload',data)"),'_RXFA_REVERSE_HANDOFF PRECUT=1');
 await run("act('unload')");
 assert.deepEqual(calls.map(c=>JSON.parse(c[1].body).script),['RXFA_CUT','_RXFA_REVERSE_HANDOFF PRECUT=1']);
 assert(!els.skipCut.checked);
 calls=[];
 els.heatBox.showModal=function(){this.open=true};
 els.routeTemp.value='215';
 run("data.permitted=false;data.temp=24;data.target=0;render()");
 await els.cutNow.onclick();
 await run("act('unload')");
 assert.deepEqual(calls.map(c=>JSON.parse(c[1].body).script),['RXFA_CUT']);
 assert(els.skipCut.checked);
 assert(els.heatBox.open && els.homeCutUnload.hidden);
 assert.match(els.heatInfo.textContent,/Klipper is blocking shared retract/);
 assert.equal(els.heatTarget.value,215);
 els.heatBox.open=false;
 await run('routeRun(0)');
 assert(els.heatBox.open);
 els.heatBox.open=false;
 run("data.permitted=true;render()");
 await run("act('unload')");
 assert.deepEqual(calls.map(c=>JSON.parse(c[1].body).script),['RXFA_CUT','_RXFA_REVERSE_HANDOFF PRECUT=1']);
 assert(!els.skipCut.checked);
 calls=[];
 run("sendMotion=async()=>{throw Error('cut failed')}");
 await els.cutNow.onclick();assert(!els.skipCut.checked);
 run("data.stats.cut_hook='';data.hotLoad=false;data.stats.hot_load=0");
 els.precut.checked=true;
 await run("let reads=0;read=async()=> (reads++,({...data,print:'printing',running:true}));poll=()=>{};act('unload')");
 assert.equal(run("reads"),2);assert(!calls.length);
 console.log('PASS one-shot cut, shared unload, failed cut and print race')
})().catch(e=>{console.error(e);process.exitCode=1});
assert.equal(run('migrateStock('+JSON.stringify(fs.readFileSync('vbeforeoptional.cfg','utf8').replace('variable_shared_precut: 1\n','').replace("HOMED={0 if params.PRECUT|default('0') == '1' else 1}",'HOMED=1').replace('variable_retract_direction_fix: 1\n','').replace('MOVE={0 - n} SPEED={speed} ACCEL={s.unload_accel}','MOVE={-n} SPEED={speed} ACCEL={s.unload_accel}'))+')'),run('templateRX'));

const previous=fs.readFileSync('vbeforeoptional.cfg','utf8');
env.previous=previous;
assert.equal(run('migrateStock(previous)'),run('templateRX'));
assert.equal(run("migrateStock(previous+'# user edit')"),previous+'# user edit');
env.beforeSeek=fs.readFileSync('vbeforeseek.cfg','utf8');
assert.equal(run('migrateStock(beforeSeek)'),run('templateRX'));
env.beforeTolerance=fs.readFileSync('vbeforetolerance.cfg','utf8');
assert.equal(run('migrateStock(beforeTolerance)'),run('templateRX'));
assert.equal(run('parseConfig(parseConfig(templateRX,{handoff_tolerance:1}).text).v.handoff_tolerance'),1);
for(const key of ['handoff_tolerance','heat_wait_seconds','stable_seconds']){
 assert(!run("groups.Load.some(row=>row[0]==='"+key+"')"));
 assert(!run("visibleSetting(['"+key+"'])"));
}
env.beforeLoad=fs.readFileSync('vbeforeload.cfg','utf8');
assert.equal(run('migrateStock(beforeLoad)'),run('templateRX'));
assert.equal(run("migrateStock(beforeLoad+'# custom')"),env.beforeLoad+'# custom');
env.loadEdits={load_min:200,verify_second:0,arrival_advance:6,arrival_speed:2,purge_feedrate:270};
for(const [k,v] of Object.entries(env.loadEdits)){
 assert.equal(run('parseConfig(parseConfig(templateRX,loadEdits).text).v.'+k),v);
 assert(run('groups.Load.some(row=>row[0]==="'+k+'")'));
}
assert(run("check({...defaults,stable_seconds:5,heat_wait_seconds:4})"));
env.beforeColdHandoff=fs.readFileSync('vbeforecoldhandoff.cfg','utf8');
assert.equal(run('migrateStock(beforeColdHandoff)'),run('templateRX'));
assert.equal(run("migrateStock(beforeColdHandoff+'# user change')"),env.beforeColdHandoff+'# user change');

env.beforeAutoHandoff=fs.readFileSync('vbeforeautohandoff.cfg','utf8');
assert.equal(run('migrateStock(beforeAutoHandoff)'),run('templateRX'));
assert.equal(run("migrateStock(beforeAutoHandoff+'# user change')"),env.beforeAutoHandoff+'# user change');

// UI-managed Sensor 2 off and Sensor 1 lockout are not custom macros.
const pendingOld=run("stampPinSetup({out:beforeAutoHandoff.replace(\"variable_arrival_check: ''\",\"# RXFA saved downstream: filament_switch_sensor rxfa_nozzle\\nvariable_arrival_check: ''\").trimEnd()+'\\n'+managedArrival('^EBB:PD3'),rx:beforeAutoHandoff},12345).out");
env.pendingOld=pendingOld;
const upgradedOff=run("migrateStock(pendingOld)");
assert.notEqual(upgradedOff,pendingOld);
assert(upgradedOff.includes('variable_auto_handoff: 1'));
assert(upgradedOff.includes("# RXFA saved downstream: filament_switch_sensor rxfa_nozzle\nvariable_arrival_check: ''"));
assert(upgradedOff.includes('switch_pin: ^EBB:PD3'));
assert(upgradedOff.includes('variable_rxfa_setup_revision: 12345'));
env.upgradedOff=upgradedOff;
assert.equal(run('migrateStock(upgradedOff,true)'),true);
assert.equal(run("migrateStock(pendingOld+'# custom macro comment')"),pendingOld+'# custom macro comment');
assert.equal(run("migrateStock(upgradedOff+'# custom macro comment',true)"),false);
env.lockedOld=run('inletMode(beforeAutoHandoff,false)');
const upgradedLock=run('migrateStock(lockedOld)');
assert(upgradedLock.includes('variable_auto_handoff: 1'));
assert(upgradedLock.includes('variable_rxfa_inlet_off: 1'));
assert(upgradedLock.includes('action_raise_error("RXFA Sensor 1 is off")'));
env.upgradedLock=upgradedLock;
assert.equal(run('migrateStock(upgradedLock,true)'),true);
assert.equal(run("migrateStock(lockedOld.replace('RXFA Sensor 1 is off','Custom lockout'))"),run("lockedOld.replace('RXFA Sensor 1 is off','Custom lockout')"));
console.log('PASS generated disabled-sensor metadata and pending activation upgrade guards');
// Preserve the generated no-action/custom runout choices and the sensor-off state together.
env.offWithActions=run("applyActions(pendingOld,['@none','PAUSE','CHANGE_SPOOL'],[],'')");
env.upgradedWithActions=run('migrateStock(offWithActions)');
assert(env.upgradedWithActions.includes('variable_auto_handoff: 1'));
assert(env.upgradedWithActions.includes('# RXFA action loader @none'));
assert(env.upgradedWithActions.includes('# RXFA action nozzle CHANGE_SPOOL'));
assert(env.upgradedWithActions.includes('if false and printer.print_stats.state'));
assert.equal(run('migrateStock(upgradedWithActions,true)'),true);

env.previousPrintHeat=fs.readFileSync('vbeforeprintheatwait.cfg','utf8');
assert.equal(run('migrateStock(previousPrintHeat)'),run('templateRX'));
assert.equal(run("migrateStock(previousPrintHeat+'# custom')"),env.previousPrintHeat+'# custom');
env.previousFinalWait=fs.readFileSync('vbeforefinalwait.cfg','utf8');
assert.equal(run('migrateStock(previousFinalWait)'),run('templateRX'));
assert.equal(run("migrateStock(previousFinalWait+'# custom')"),env.previousFinalWait+'# custom');
env.previousStepWait=fs.readFileSync('vbeforestepwait.cfg','utf8');
assert.equal(run('migrateStock(previousStepWait)'),run('templateRX'));
assert.equal(run("migrateStock(previousStepWait+'# custom')"),env.previousStepWait+'# custom');

env.oldSmooth=fs.readFileSync('vbeforesmooth.cfg','utf8');
assert.equal(run('migrateStock(oldSmooth)'),run('templateRX'));

env.oldHeatFast=fs.readFileSync('vbeforefastheat.cfg','utf8');
assert.equal(run('migrateStock(oldHeatFast)'),run('templateRX'));

env.oldDirect=fs.readFileSync('vbeforedirect.cfg','utf8');
assert.equal(run('migrateStock(oldDirect)'),run('templateRX'));
env.prevUnload=fs.readFileSync('vbeforedirectunload.cfg','utf8');assert.equal(run('migrateStock(prevUnload)'),run('templateRX'));
env.prevRestore=fs.readFileSync('vbeforeunloadrestore.cfg','utf8');assert.equal(run('migrateStock(prevRestore)'),run('templateRX'));
env.prevEnd=fs.readFileSync('vbeforeendjob.cfg','utf8');assert.equal(run('migrateStock(prevEnd)'),run('templateRX'));

env.prevImmediate=fs.readFileSync('vbeforeimmediate.cfg','utf8');assert.equal(run('migrateStock(prevImmediate)'),run('templateRX'));

env.prevCut=fs.readFileSync('vbeforeoptionalcut.cfg','utf8');assert.equal(run('migrateStock(prevCut)'),run('templateRX'));

env.prevPark=fs.readFileSync('vbeforecontinuouspark.cfg','utf8');assert.equal(run('migrateStock(prevPark)'),run('templateRX'));
env.prevGuard=fs.readFileSync('vbeforerunoutguard.cfg','utf8');
assert.equal(run('migrateStock(prevGuard)'),run('templateRX'));
assert.equal(run("migrateStock(applyActions(prevGuard,['MY_PAUSE','PAUSE',''],[],false))"),run("applyActions(templateRX,['MY_PAUSE','PAUSE',''],[],false)"));
env.prevDiag=fs.readFileSync('vbeforehandoffdiagnostics.cfg','utf8');
assert.equal(run('migrateStock(prevDiag)'),run('templateRX'));
assert.equal(run("migrateStock(applyActions(prevDiag,['MY_PAUSE','PAUSE',''],[],false))"),run("applyActions(templateRX,['MY_PAUSE','PAUSE',''],[],false)"));
env.prevEntry=fs.readFileSync('vbeforeentryreload.cfg','utf8');
assert.equal(run('migrateStock(prevEntry)'),run('templateRX'));
env.prevInsert=fs.readFileSync('vbeforereinsert.cfg','utf8');
assert.equal(run('migrateStock(prevInsert)'),run('templateRX'));
env.prevRunoutCommands=fs.readFileSync('vbeforerunoutcommands.cfg','utf8');
assert.equal(run('migrateStock(prevRunoutCommands)'),run('templateRX'));
