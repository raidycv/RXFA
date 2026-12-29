const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){this.returnValue='ok';this.onclose()}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
let queue=[],calls=[],sample;
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test',origin:'http://test'},setInterval(){},setTimeout:(f,t)=>{queue.push(f);return f},clearTimeout:f=>queue=queue.filter(g=>g!==f),AbortController,fetch:async(url,opt)=>{calls.push([url,opt]);return {ok:true,json:async()=>({result:opt.method==='POST'?'ok':{status:sample}})}}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
assert.equal(run('migrateStock(previous73)'),run('templateRX'));
const cfg=run('distanceFile(rxPins(templateRX).pins,420)');
assert(cfg.includes('\n[gcode_macro _AUTOLOADER]\n'));
assert(cfg.includes('\nvariable_ptfe_mm: 420\n'));
assert(!/^(endstop_pin:|\[filament_switch_sensor material_0\]|\[duplicate_pin_override\])|RXFA_UNUSED/m.test(cfg));
assert(cfg.includes('[gcode_macro RXFA_PRINT_START]')&&cfg.includes('s.travel + s.handoff <= s.max_travel'));
assert(!cfg.includes('filament_switch_sensor material_0'));
assert.throws(()=>run('distanceFile(rxPins(templateRX).pins,621)'));
assert(run("makePlan('[printer]\\n',null,rxPins(templateRX).pins,'',null,{load_hook:'LOAD_FILAMENT',cool_seconds:0}).out.includes(\"variable_load_hook: 'LOAD_FILAMENT'\")"));
run("live=true;data={...data,stats:{unload_hook:'UNLOAD_FILAMENT'},ready:true,print:'complete',enabled:true,a:0,entry:true,tool:true,hot:false,hotLoad:false}");
assert(run("allowed(data,'unload')&&!promptForHeat(data)"));
assert(!run("allowed({...data,running:true},'unload')"));
assert(!run("allowed({...data,paused:true},'unload')"));
assert(!run("allowed({...data,stats:{ptfe_mm:200}},'unload')"));
console.log('PASS measured staging, macro selection, migration and active print gates')
assert.equal(run('migrateStock(previous80)'),run('templateRX'));
assert.equal(run('migrateStock(previous81)'),run('templateRX'));
assert.equal(run('migrateStock(previous82)'),run('templateRX'));
run("data={...data,stats:{destinations:1,prepare_only:1,gripped_tip:0},a:6,permitted:false,paused:false,sd:false}");
assert(run('routeAllows(data,1)&&routeAllows(data,4)&&routeAllows(data,3)'));
assert(run('routeAllows({...data,permitted:true},3)'));
assert(!run('routeAllows({...data,stats:{...data.stats,gripped_tip:1}},1)'));
for(let i=0;i<5;i++){
 env.i=i;
 for(const x of [{running:true},{paused:true},{sd:true},{stats:{},api:undefined},{service:true}]){env.x=x;assert(!run('routeAllows({...data,...x},i)'))}
}
run("data={...data,a:0,tool:false,stats:{panel_api:5,rxfa_controls:1},hotLoad:false}");
assert(run('routeAllows(data,0)&&routeAllows(data,3)&&routeAllows(data,4)&&!routeAllows(data,1)&&!routeAllows(data,2)'));
console.log('PASS five destinations, cold handoff permission, print lock and 0.8.0 migration')
assert.equal(run('migrateStock(previousSensor82)'),run('templateRX'));
env.clearTimeout=()=>{};
run("data={...data,a:2,tool:false,grip:true,clamped:true};reverseEvent('AUTOLOADER Shared unload START: both motors')");
assert.equal(run('strandGoal'),613);assert.equal(els.hotUpper.class,'spin');assert.equal(els.hotLower.class,'spin reverse');
run("reverseEvent('Shared unload FINISHED: coordinated move completed.')");
assert.equal(els.hotUpper.class,'');assert(els.drive.class.includes('spin'));
let disk='variable_cool_seconds: 120 # delay\r\n',writes=[];
env.file=()=>disk;env.save=(name,value)=>{writes.push(name);if(name==='RXFA.cfg')disk=value};
run('fileRequest=async()=>file();writeVerified=save;read=async()=>data;data.a=0;data.clamped=false;data.stats.destinations=1');
(async()=>{
 await run('savePrintPrefs({cool_seconds:45})');
 assert.equal(disk,'variable_cool_seconds: 45 # delay\r\n');
 assert.equal(writes.length,2);assert(writes[0].startsWith('RXFA/backups/'));
 await run('savePrintPrefs({cool_seconds:45})');assert.equal(writes.length,2);
 run('data.running=true');await assert.rejects(run('savePrintPrefs({cool_seconds:50})'));assert.equal(writes.length,2);
 console.log('PASS cooldown persistence and reverse gear timing');
})().catch(e=>{console.error(e);process.exitCode=1})
