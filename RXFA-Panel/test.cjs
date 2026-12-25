const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){this.returnValue='ok';this.onclose()}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
let queue=[],calls=[],sample;
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test',origin:'http://test'},setInterval(){},setTimeout:(f,t)=>{queue.push(f);return f},clearTimeout:f=>queue=queue.filter(g=>g!==f),AbortController,fetch:async(url,opt)=>{calls.push([url,opt]);return {ok:true,json:async()=>({result:opt.method==='POST'?'ok':{status:sample}})}}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
assert(els.backHome.hidden);
function flush(){while(queue.length)queue.shift()()}
(async()=>{
await els.load.onclick();flush();assert.equal(els.tool.textContent,'Detected');await els.unload.onclick();flush();assert.equal(els.tool.textContent,'Clear');
for(const v of ['cold','fail','print']){els.scenario.value=v;els.scenario.onchange();if(v==='cold'){assert(els.finish.disabled);flush();assert(!els.finish.disabled)}if(v==='fail')assert(!els.retry.disabled);if(v==='print')assert(els.load.disabled&&els.unload.disabled)}
assert.equal(calls.length,0);
sample={'gcode_macro _AUTOLOADER':{active:0,load_speed:80,max_travel:620,retry_count:0,retry_limit:4},extruder:{temperature:200,target:204,can_extrude:true},pause_resume:{is_paused:false},print_stats:{state:'standby'},virtual_sdcard:{is_active:false},webhooks:{state:'ready'},'filament_switch_sensor loader_entry':{enabled:true,filament_detected:true},'filament_switch_sensor material_0':{enabled:true,filament_detected:false}};
env.sample=sample;run("live=true;data=decode(sample);stamp=Date.now();render()");assert.equal(els.grip.textContent,'No switch');run('data.clamped=true;render()');assert.equal(els.gripBracket.stroke,'#4cde87');run('data.clamped=false;render()');assert.equal(els.gripBracket.stroke,'#566272');
for(const k of ['abort','load','unload','finish','retry'])for(const a of [0,1,2,3,4,5]){
 env.k=k;env.a=a;assert.equal(run('allowed({...data,a,running:true},k)'),k==='abort'&&a!==0)
}
assert(!run("allowed({...data,hot:false},'unload')"));assert(!run("allowed({...data,enabled:false},'load')"));assert.throws(()=>run('decode({})'));
sample.print_stats.state='printing';await els.load.onclick();assert(!calls.some(c=>c[1].method==='POST'));
sample.print_stats.state='standby';await run('polling=false;poll()');await els.load.onclick();assert.deepEqual(calls.filter(c=>c[1].method==='POST').map(c=>JSON.parse(c[1].body).script),['LONG_LOAD_FILAMENT']);
await new Promise(setImmediate);
sample['filament_switch_sensor material_0'].filament_detected=true;
for(const version of [1,undefined]){
 sample['gcode_macro _AUTOLOADER'].rxfa_unload=version;
 await run('poll()');await els.unload.onclick();await new Promise(setImmediate)
}
assert.deepEqual(calls.filter(c=>c[1].method==='POST').map(c=>JSON.parse(c[1].body).script),['LONG_LOAD_FILAMENT','RXFA_UNLOAD_FILAMENT','UNLOAD_FILAMENT']);
run("drawMotion({...data,grip:true,a:1,tool:true})");
assert.equal(els.drive.class,'spin reverse');assert.equal(els.idler.class,'spin');assert.equal(els.hotUpper.class,'spin reverse');
run("drawMotion({...data,grip:true,a:2,tool:true})");
assert.equal(els.drive.class,'spin');assert.equal(els.idler.class,'spin reverse');assert.equal(els.hotLower.class,'spin reverse');
run("drawMotion({...data,running:true,tool:true,extrusion:10});drawMotion({...data,running:true,tool:true,extrusion:11})");assert.equal(els.hotLower.class,'spin');
run("drawMotion({...data,paused:true,tool:true})");assert.equal(els.hotLower.class,'');
assert(!run("allowed({...data,paused:true,tool:false},'load')"));
assert(run("allowed({...data,paused:true},'unload')"));
sample.extruder.temperature=25.3;
assert(!run("decode(sample).hot"));assert(!run("allowed(decode(sample),'unload')"));
sample['gcode_macro _AUTOLOADER'].rxfa_controls=1;
assert(!run("allowed(decode(sample),'unload')"));
// Printer has both sensors occupied at room temperature, Hot load OFF.
sample['gcode_macro _AUTOLOADER'].hot_load=0;
sample['gcode_macro _AUTOLOADER'].rxfa_cold_unload=1;
sample['gcode_macro _AUTOLOADER'].rxfa_unload=1;
sample.extruder.target=0;
await run('poll()');
assert(els.load.disabled&&els.unload.disabled);
assert(!run("allowed(data,'unload')"));
let modal=0;els.heatBox.showModal=()=>{modal++;els.heatBox.open=true};
const postBefore=calls.filter(c=>c[1].method==='POST').length;
await els.unload.onclick();assert.equal(modal,0);
sample['gcode_macro _AUTOLOADER'].hot_load=1;
await run('poll()');await els.unload.onclick();assert.equal(modal,1);
sample.extruder.target=205;
for(const t of [200,201,202,205,208,209,210]){
 sample.extruder.temperature=t;
 await run('poll()');
 const ok=Math.abs(t-205)<=4;
 assert.equal(run("allowed(data,'unload')"),ok);
 assert.equal(run("allowed({...data,a:3},'finish')"),ok);
 if(!ok){await els.unload.onclick();assert.equal(modal,1)}
}
sample.extruder.can_extrude=false;sample.extruder.temperature=205;
assert(!run('decode(sample).hot'));
sample.extruder.can_extrude=true;sample.extruder.temperature=169;sample.extruder.target=170;
assert(!run('decode(sample).hot'));
sample.extruder.temperature=25;sample.extruder.target=0;
sample['gcode_macro _AUTOLOADER'].hot_load=0;
assert.equal(calls.filter(c=>c[1].method==='POST').length,postBefore);
els.heatBox.open=false;
// State 6: physically staged before the gears. Feeder-only unload may start cold.
sample['gcode_macro _AUTOLOADER'].active=6;
await run('poll()');
assert(run("allowed(data,'unload')")&&!els.unload.disabled);
assert(!run("allowed({...data,paused:true},'unload')"));
assert(!run("allowed({...data,running:true},'unload')"));
await els.unload.onclick();await new Promise(setImmediate);
assert.equal(JSON.parse(calls.filter(c=>c[1].method==='POST').pop()[1].body).script,'RXFA_UNLOAD_FILAMENT');
sample['gcode_macro _AUTOLOADER'].active=0;
sample['gcode_macro _AUTOLOADER'].rxfa_unload=1;
sample['filament_switch_sensor material_0'].filament_detected=false;
await run('poll()');
assert(run("allowed(data,'load')")&&run("allowed(data,'unload')"));
assert(!run("allowed({...data,enabled:false},'unload')"));
assert(!run("allowed({...data,tool:true},'unload')"));
sample.extruder.temperature=200;
sample['filament_switch_sensor material_0'].filament_detected=false;
els.promptBox.showModal=()=>{throw Error('Unexpected confirmation')};
await run('poll()');await els.load.onclick();await new Promise(setImmediate);
assert.equal(JSON.parse(calls.filter(c=>c[1].method==='POST').at(-1)[1].body).script,'RXFA_LOAD_FILAMENT');
assert(!els.quickFeed&&!els.quickBack&&!els.quickNote);
env.fetch=async()=>{throw Error('offline')};await run('polling=false;poll()');assert(els.load.disabled&&els.abort.disabled);console.log('PASS demo, motion gates, stale-state rejection, POST mapping and disconnect')
})().catch(e=>{console.error(e);process.exitCode=1})
