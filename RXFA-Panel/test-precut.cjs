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
assert(!run("promptForHeat(data)"));
assert(run("allowed(data,'unload')"));
assert.equal(run("panelCommand('unload',data)"),'RXFA_UNLOAD_FILAMENT PRECUT=1 FEEDER_ONLY=1');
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
 run("data.stats.cut_hook='CUT';data.hotLoad=true;data.stats.hot_load=1;read=async()=>({...data});poll=()=>{};render()");
 await els.cutNow.onclick();
 assert(els.skipCut.checked);
 assert.equal(run("panelCommand('unload',data)"),'_RXFA_REVERSE_HANDOFF PRECUT=1');
 await run("act('unload')");
 assert.deepEqual(calls.map(c=>JSON.parse(c[1].body).script),['RXFA_CUT','_RXFA_REVERSE_HANDOFF PRECUT=1']);
 assert(!els.skipCut.checked);
 calls=[];
 run("data.permitted=false;data.temp=24;data.target=0;render()");
 await els.cutNow.onclick();
 await run("act('unload')");
 assert.deepEqual(calls.map(c=>JSON.parse(c[1].body).script),['RXFA_CUT','RXFA_UNLOAD_FILAMENT PRECUT=1 FEEDER_ONLY=1']);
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
