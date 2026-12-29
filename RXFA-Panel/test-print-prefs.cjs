const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){this.returnValue='ok';this.onclose?.()}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test'},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,localStorage:{getItem(){return null},setItem(){}}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
let defaults={cool_seconds:120,after_job:0,start_mode:0,cancel_release:0};
const chosen={cool_seconds:45,after_job:2,start_mode:3,cancel_release:1};
let printer={...run('data'),ready:true,running:false,paused:false,sd:false,print:'standby',a:6,arrival:false,entry:true,tool:true,enabled:true,service:false,clamped:false,stats:{optional_handoff:1,print_seek:0,arrival_check:'filament_switch_sensor downstream',destinations:1,rxfa_profiles:1,rxfa_preload:2,rxfa_print_prefs:1,stats_store:0,heat_goal:0,gripped_tip:1,...defaults}};
let original=Object.entries(defaults).map(([key,value])=>'variable_'+key+': '+value+' # retained\r\n').join('')+'# custom macro untouched\r\n';
let disk=original,writes=[],posts=[],stored={},partial=false,storeFail=false;
env.readPrinter=()=>structuredClone(printer);
env.file=()=>disk;
env.save=(name,value)=>{writes.push([name,value]);if(name==='RXFA.cfg')disk=value};
let restarts=0,idleState='Ready';
env.api=async(path,body)=>{
 if(path.startsWith('/printer/objects/query?idle_timeout'))return {status:{idle_timeout:{state:Array.isArray(idleState)?idleState.shift():idleState},print_stats:{state:'standby'},pause_resume:{is_paused:false},virtual_sdcard:{is_active:false},'gcode_macro _AUTOLOADER':{...printer.stats,active:printer.a}}};
 if(path==='/printer/restart'){restarts++;return 'ok'}
 if(path==='/printer/info')return {state:'ready'};
 if(path==='/printer/objects/query?save_variables')return {status:{save_variables:{variables:{rxfa_prefs:stored}}}};
 assert.equal(path,'/printer/gcode/script');posts.push(body.script);
 if(printer.stats.ptfe_mm){
  assert.equal(body.script,'RXFA_PRINT_OPTIONS START=3');printer.stats.start_mode=3;return 'ok'
 }
 assert.match(body.script,/RXFA_OPTIONS COOL=45 END=2\nRXFA_PRINT_OPTIONS START=3 CANCEL=1/);
 Object.assign(printer.stats,{cool_seconds:45,after_job:2});
 env.push=structuredClone(printer);run('data=push;routeDraw(data)'); // intermediate live status push
 assert.equal(els.routeStart.value,'3');assert.equal(els.routeCancel.value,'1');assert(els.routeStart.disabled);
 if(!partial)Object.assign(printer.stats,{start_mode:3,cancel_release:1});
 if(printer.stats.stats_store&&!storeFail)stored={...chosen};
 return 'ok';
};
run('live=true;data=readPrinter();read=async()=>readPrinter();fileRequest=async()=>file();writeVerified=save;request=api;poll=()=>{};routeDraw(data)');
function select(){els.routeCool.checked=true;els.routeDelay.value='45';els.routeEnd.value='2';els.routeStart.value='3';els.routeCancel.value='1';els.routeStart.onchange()}
function reset(store=0){printer.stats={...printer.stats,...defaults,stats_store:store};run("routePrefsDirty=false;prefsKey='';data=readPrinter();routeDraw(data)");select()}
(async()=>{
 assert.equal(els.applyRoute.disabled,false);
 select();printer.stats.arrival_check='';run('data=readPrinter();routeDraw(data)');
 assert.equal(run('routePrefsFromForm(data).start_mode'),3);
 // Edits survive a status push even before Apply.
 select();printer.stats.cool_seconds=90;run('data=readPrinter();routeDraw(data)');assert.equal(els.routeDelay.value,'45');
 await run('routeRun(5)');
 assert.equal(writes.length,2);assert.match(writes[0][0],/^RXFA\/backups\//);assert.equal(writes[0][1],original);
 assert.equal(disk,Object.entries(chosen).map(([key,value])=>'variable_'+key+': '+value+' # retained\r\n').join('')+'# custom macro untouched\r\n');
 assert.match(els.routeResult.textContent,/retained after refresh/);assert(!run('routePrefsDirty'));
 // Simulate restart without save_variables by reading the defaults from the backed-up config update.
 Object.assign(printer.stats,Object.fromEntries([...disk.matchAll(/^variable_(\w+): (\d+)/gm)].map(m=>[m[1],Number(m[2])])));
 run("prefsKey='';data=readPrinter();routeDraw(data)");assert.equal(els.routeStart.value,'3');assert.equal(els.routeEnd.value,'2');assert.equal(els.routeCancel.value,'1');
 // Confirm save_variables persistence without writing config.
 reset(1);await run('routeRun(5)');assert.equal(writes.length,2);assert.deepEqual(stored,chosen);
 // Incomplete runtime update or missing persistent confirmation must not report saved or overwrite the draft.
 reset();partial=true;await run('routeRun(5)');assert.match(els.routeResult.textContent,/unconfirmed/);assert.equal(writes.length,2);assert.equal(els.routeStart.value,'3');partial=false;
 reset(1);stored={};storeFail=true;await run('routeRun(5)');assert.match(els.routeResult.textContent,/persistent save not confirmed/);assert(run('routePrefsDirty'));storeFail=false;
 // Old firmware may save only while fully idle; new firmware permits staged preferences but never moving or printing.
 reset();printer.stats.rxfa_print_prefs=0;run('data=readPrinter();routeDraw(data)');assert(els.applyRoute.disabled);
 const count=posts.length;await run('routeRun(5)');assert.equal(posts.length,count);
 printer.stats.rxfa_print_prefs=1;printer.running=true;run('data=readPrinter();routeDraw(data)');assert(els.applyRoute.disabled);await run('routeRun(5)');assert.equal(posts.length,count);
 printer.running=false;printer.clamped=true;run('data=readPrinter();routeDraw(data)');assert(els.applyRoute.disabled);
 printer.clamped=false;printer.a=2;run('data=readPrinter();routeDraw(data)');assert(els.applyRoute.disabled);
 assert.throws(()=>run("printPrefFile('variable_start_mode: 0\\nvariable_start_mode: 1\\n',{start_mode:3})"),/Check variable/);
 assert.throws(()=>run("printPrefFile('variable_start_mode: 0',{start_mode:5})"),/Invalid/);
 assert.equal(run('migrateStock('+JSON.stringify(fs.readFileSync('v092.cfg','utf8'))+')'),fs.readFileSync('examples/RXFA.cfg','utf8').replace('variable_unload_min: 150','variable_unload_min: 170'));
 assert.equal(restarts,0);
 printer.a=0;env.setTimeout=f=>f();
 reset(1);await run('routeRun(5)');assert.equal(restarts,1);assert.match(els.routeResult.textContent,/preferences verified/);
 reset(1);idleState='Printing';await run('routeRun(5)');assert.equal(restarts,1);assert.match(els.routeResult.textContent,/deferred/);
 reset(1);idleState=['Printing','Printing','Ready'];await els.applyRoute.onclick();assert.equal(restarts,2);assert.match(els.routeResult.textContent,/preferences verified/);
 assert.equal(els.applyRoute.textContent,'Apply & restart');
 reset();idleState='Ready';disk=original;
 await els.applyRoute.onclick();assert.equal(restarts,3);assert.match(disk,/variable_start_mode: 3/);
 reset();printer.stats.park_distance=0;els.routeEnd.value='1';run('data=readPrinter()');
 await els.applyRoute.onclick();assert.match(els.title.textContent,/Park distance required/);assert.equal(restarts,3);
 printer.running=true;run('data=readPrinter();routeDraw(data)');assert(!els.applyLockNote.hidden);assert.match(els.applyLockNote.textContent,/print to finish/);
 assert(run('parkAvailable({park_distance:50,unload_distance:400,max_travel:500})'));
 assert(!run('parkAvailable({park_distance:500,unload_distance:400,max_travel:500})'));
 printer.running=false;printer.a=6;printer.tool=false;printer.stats.ptfe_mm=420;disk=original;reset();
 await els.applyRoute.onclick();assert.equal(posts.at(-1),'RXFA_PRINT_OPTIONS START=3');assert.match(disk,/variable_start_mode: 3/);
 let attempts=0;
 env.fetch=async()=>{if(++attempts===1)throw new TypeError('offline');return {ok:true,json:async()=>({result:'ready'})}};
 assert.equal(await run("moonRequest('/printer/info',undefined,true)"),'ready');assert.equal(attempts,2);
 attempts=0;await assert.rejects(run("moonRequest('/printer/restart',{},true)"),/did not confirm/);assert.equal(attempts,1);
 console.log('PASS all four preferences, asynchronous live update, staged and print guards, config backup, restart, save_variables and unsuccessful saves');
})().catch(e=>{console.error(e);process.exitCode=1})
