const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({querySelector:()=>({}),innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(){},showModal(){this.returnValue='ok';this.onclose()}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
let queue=[],calls=[],sample;
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test',origin:'http://test'},setInterval(){},setTimeout:(f,t)=>{queue.push(f);return f},clearTimeout:f=>queue=queue.filter(g=>g!==f),AbortController,fetch:async(url,opt)=>{calls.push([url,opt]);return {ok:true,json:async()=>({result:opt.method==='POST'?'ok':{status:sample}})}}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
// Simulate restored printer totals and two additional timed loads.
run(`live=true; data={api:5,stats:{stats_store:1,loads:12,unloads:7,attempts:6,failures:2,feed_mm:3450,servo_cycles:20,load_seconds:110,timed_loads:12,
 stats_base:{loads:10,unloads:6,attempts:4,failures:1,feed_mm:2000,servo_cycles:16,load_seconds:80,timed_loads:10}}};showStats()`);
const metrics=()=>['loadCount','unloadCount','failCount','retryCount','meanTime','travelTotal','successRate','servoCount'].map(id=>String(els[id].textContent));
assert.deepStrictEqual(metrics(),['2','1','1','2','15.0 s','1.450 m','75%','4']);
els.statLifetime.onclick();
assert.deepStrictEqual(metrics(),['12','7','2','6','9.2 s','3.450 m','90%','20']);
run('data.stats.stats_base={...data.stats};');
els.statSession.onclick();
assert.deepStrictEqual(metrics(),['0','0','0','0','—','0.000 m','—','0']);
run('delete data.stats.stats_base;showStats()');
assert(els.statSession.disabled);
let saved;
env.localStorage={getItem:()=>saved,setItem:(k,v)=>saved=v};
run('trackTotals({loads:6,unloads:3});localTotals=null;trackTotals({loads:6,unloads:3});trackTotals({loads:0,unloads:0});trackTotals({loads:1,unloads:0})');
assert.equal(JSON.parse(saved).total.loads,7);
assert.equal(JSON.parse(saved).total.unloads,3);
run('live=false;data=null;localTotals=null;lifetimeView=false;demo()');
delete env.localStorage;
console.log('PASS session, lifetime, restart, legacy and browser counters');
function flush(){while(queue.length)queue.shift()()}
for(const e of Object.values(els))e.click=()=>e.onclick();
const click=k=>{assert(!els[k].disabled,'Disabled: '+k);return els[k].onclick()};
const tick=()=>new Promise(setImmediate);
(async()=>{
 assert.equal(ids.length,new Set(ids).size);
 assert(run("unpackValues(JSON.stringify({format:'rxfa-values',version:1,values:defaults})).max_travel===620"));
 assert.throws(()=>run("unpackValues(JSON.stringify({format:'rxfa-values',version:2,values:defaults}))"));
 assert.throws(()=>run("compatibility('variable_panel_api: 6')"));
 assert(run("compatibility(templateRX).includes('API 5')"));
 click('guide');assert(!els.advance.disabled);assert.equal(els.advance.textContent,'Done');
 for(let i=0;i<7;i++){assert.equal(run('step'),i);click('advance')}
 assert.equal(run('view'),'overview');assert.equal(calls.length,0);
 click('guide');
 for(let i=0;i<7;i++){
  assert.equal(run('step'),i);assert(!els.skipCheck.hidden);click('skipCheck')
 }
 assert.equal(run('view'),'overview');assert.equal(calls.length,0);
 click('guide');await click('arm');click('advance');click('toggleEntry');click('toggleTool');click('toggleTool');click('advance');
 run('data.grip=null;render()');click('skipCheck');assert.equal(run('step'),3);
 click('skipCheck');assert(run('step===4 && data.service'));click('previous');click('previous');
 await click('engage');assert(!els.skipCheck.disabled);await click('release');click('advance');
 assert(!run("seen.has('skipped2')"));
 await click('engage');els.jogSize.value='1';els.jogRate.value='5';
 const m=click('forwardJog');queue.pop()();await m;await click('leave');click('advance');
 assert.equal(run('step'),4);assert(!els.advance.disabled);assert(!els.measure.value);
 els.traceOffset.value='8';els.measure.value=String(run('data.limit')-8);els.measure.oninput();
 els.settings.showModal=function(){this.open=true};
 els.measure.value='742';els.measure.oninput();assert(!els.applyDistance.disabled);await click('applyDistance');
 assert(els.settings.open);assert.equal(run('draft.max_travel'),750);els.settings.open=false;
 els.measure.value=String(run('data.limit')-8);els.measure.oninput();
 click('advance');await click('startTrial');flush();
 assert.equal(run('step'),5);assert.equal(run('data.a'),6);
 els.heatBox.showModal=function(){this.open=true};els.heatBox.close=function(){this.open=false};
 await click('endTrial');assert(els.heatBox.open);els.heatTarget.value='210';
 await click('heatFinish');flush();assert(run('trialPassed'));click('advance');click('advance');
 assert.equal(run('view'),'overview');assert.equal(run('demoStats.loads'),1);await click('unload');flush();assert.equal(run('demoStats.unloads'),1);
 assert.equal(calls.length,0);
 for(const key of ['paused:true','sd:true','running:true','enabled:false','tool:true','hot:false','grip:false','clamped:false','a:1','api:4','ready:false'])assert(!run("permit({...data,hot:true,service:true,grip:true,clamped:true,"+key+"},'JOG')"),key);
 run("live=true;data={...data,entry:true,hot:true,service:true,grip:true,clamped:true,print:'standby'};read=async()=>({...data});render()");
 run("initSet('printer',templateRX);$('settings').open=true;render();$('settings').open=false");
 assert(run("unpackValues(templateRX).hot_load===1"));
 els.jogSize.value='50';let j=click('forwardJog');await tick();await j;
 assert.equal(calls.length,10);assert(calls.every(c=>JSON.parse(c[1].body).script==='RXFA_SERVICE OP=JOG MM=5 SPEED=5'));
 calls=[];env.stopNow=()=>els.stopJog.onclick();run("request=async(path,body)=>{stopNow();sentOps.push(body.script)};var sentOps=[]");
 await click('backJog');assert.equal(run('sentOps.length'),1);
 run("read=async()=>({...data,paused:true})");await click('forwardJog');assert.equal(run('sentOps.length'),1);
 run(`demo();live=true;step=4;view='guide';data={...data,service:true,clamped:true,grip:null,print:'standby',api:5,entry:true,tool:false,arrival:false,target:210,stats:{trace_api:2,arrival_check:'filament_switch_sensor after'}};
 read=async()=>({...data,tool:sentOps.length>=2,arrival:sentOps.length>=4});
 sentOps=[];request=async(_,b)=>sentOps.push(b.script);poll=()=>{};render()`);
 assert(!els.measure.value);assert(els.measure.disabled);
 els.traceOffset.value='8';els.traceLimit.value='835';els.traceSecond.value='5';
 await click('traceStart');assert.equal(run('sentOps.length'),4);
 assert.equal(els.measure.value,10);assert(!els.measure.disabled);assert.match(els.traceResult.textContent,/Sensor 2 ≈ 20 mm/);
 assert.equal(run('suggestedDistance()'),18);
 run("sentOps=[];data.tool=false;data.arrival=false;read=async()=>({...data,tool:sentOps.length>=125});render()");
 run("data.hot=false;data.target=0;data.stats.cold_trace=1;render()");
 assert(els.traceStart.disabled);
 els.traceLimit.value='623';els.traceSecond.value='0';els.traceSecond.oninput();assert(!els.traceStart.disabled);
 await click('traceStart');assert.equal(run('sentOps.length'),125);
 assert.equal(els.measure.value,621);assert.equal(run('suggestedDistance()'),629);
 assert.equal(run('sentOps.at(-1)'),'RXFA_SERVICE OP=TRACE MM=1');
 els.measure.value='741.5';assert.equal(run('suggestedDistance()'),749.5);
 els.measure.value='5000';assert.equal(run('suggestedDistance()'),null);
 run("sentOps=[];data.tool=false;data.arrival=false;read=async()=>({...data,paused:true});render()");
 await click('traceStart');assert.equal(run('sentOps.length'),0);
 run("read=async()=>({...data});request=async(_,b)=>{sentOps.push(b.script);stopNow()};render()");
 await click('traceStart');assert.equal(run('sentOps.length'),1);
 const oldTrace=fs.readFileSync('v082trace.cfg','utf8');
 assert(run('migrateStock('+JSON.stringify(oldTrace)+')===templateRX.replace("variable_unload_min: 150","variable_unload_min: 170")'));
 const service=run('templateRX').split('[gcode_macro RXFA_SERVICE]')[1].split('[delayed_gcode')[0];
 assert(!/^\s*RXFA_SERVICE\s/m.test(service));
 assert.match(service.split("elif op == 'TRACE'")[1].split("elif op == 'TRACE2'")[0],/MOVE=\{n\} SPEED=20 .*STOP_ON_ENDSTOP=try_home/);
 assert(run("traceBlock({...data,stats:{trace_api:1}})").includes('updated'));
 const prior=fs.readFileSync('v082min.cfg','utf8').replace('variable_unload_min: 170','variable_unload_min: 150');
 assert(run('migrateStock('+JSON.stringify(prior)+').includes("variable_trace_api: 2")'));
 assert(run('migrateStock('+JSON.stringify(prior)+').includes("variable_unload_min: 150")'));
 console.log('PASS seven steps, simulation isolation, backup validation, state gates, 50 mm segmentation, stop and stale-state cancellation')


els.wikiPage.onclick();
assert(!els.wikiView.hidden && els.homeView.hidden && els.diagnostics.hidden);
const wiki=html.split('id="wikiView"')[1].split('</section>')[0];
for(const [,name] of fs.readFileSync('examples/RXFA.cfg','utf8').matchAll(/^\[gcode_macro ([^_\]]+)\]/gm)){
 assert(wiki.includes('>'+name+'<')||wiki.includes('>'+name+' '),name);
}
assert(wiki.includes('RXFA_PRINT_END SKIP_CUT=1'));
els.overview.onclick();
assert(els.wikiView.hidden && !els.homeView.hidden);
})().catch(e=>{console.error(e);process.exitCode=1})
assert(html.includes('id="afterHeatOption" value="3" disabled>Autoload + finishing</option>'));
assert(html.includes('If Sensor 1 already detects filament, only handoff runs.'));
 assert(html.includes('RXFA_RUNOUT_OFF\n    FILAMENT_JUST_CUT\n    M400\n    RXFA_PRINT_END SKIP_CUT=1\n    M400\n    RXFA_RUNOUT_ON'));
