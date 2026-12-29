const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){this.open=true;this.returnValue='ok';this.onclose?.()},close(){this.open=false}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
const macro='gcode_macro _AUTOLOADER',tool='filament_switch_sensor material_0',entry='filament_switch_sensor loader_entry';
let now=100000,queryFails=false,finishPost,posts=[],listeners={},sockets=[];
class Clock extends Date{static now(){return now}}
class Socket{
 constructor(url){this.url=url;this.sent=[];sockets.push(this)}
 send(s){this.sent.push(JSON.parse(s))}
 receive(m){this.onmessage({data:JSON.stringify(m)})}
 close(){this.onclose?.()}
}
const sample={[macro]:{active:0,load_speed:80,max_travel:620,retry_count:0,retry_limit:4,clamped:0,rxfa_controls:1,rxfa_retract_limit:2,rxfa_cut_unload:2,cut_hook:'FILAMENT_CUT_AUTO',rxfa_home:1,unload_shared:20,handoff_speed:10},extruder:{temperature:210,target:210,can_extrude:true},pause_resume:{is_paused:false},print_stats:{state:'standby'},virtual_sdcard:{is_active:false},webhooks:{state:'ready'},[entry]:{enabled:true,filament_detected:true},[tool]:{enabled:true,filament_detected:true}};
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(n,f){(listeners[n]??=[]).push(f)}},location:{protocol:'http:',host:'test',origin:'http://test'},WebSocket:Socket,Date:Clock,setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){},AbortController,fetch:async(url,opt)=>{
 if(opt.method==='POST'){posts.push(JSON.parse(opt.body).script);await new Promise(r=>finishPost=r);return {ok:true,json:async()=>({result:'ok'})}}
 if(queryFails)throw Error('HTTP temporarily unavailable');
 return {ok:true,json:async()=>({result:{status:structuredClone(sample)}})}
}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
const flush=()=>new Promise(setImmediate);
(async()=>{
 await flush();
 assert.equal(els.badge.textContent,'Connected');
 const ws=sockets[0];ws.onopen();
 // An absent servo configuration must not stop status / gcode events.
 ws.receive({id:1,result:{status:{configfile:{settings:{}}}}});
 const sub=ws.sent.at(-1);
 assert.equal(sub.method,'printer.objects.subscribe');assert(macro in sub.params.objects);assert(tool in sub.params.objects);
 ws.receive({id:sub.id,result:{status:sample}});
 // Standalone cut takes over 5.5 seconds. Status remains available and controls locked.
 const action=els.cutNow.onclick();await flush();
 assert.deepEqual(posts,['RXFA_CUT']);assert.equal(els.status.textContent,'Cutting');assert(els.load.disabled);
 now+=7000;ws.receive({method:'notify_status_update',params:[{extruder:{temperature:209.8}},now/1000]});
 queryFails=true;await run('poll(true)');
 assert.equal(els.badge.textContent,'Connected');assert(els.load.disabled);
 assert.equal(els.status.textContent,'Cutting');
 // Temporary missing telemetry preserves the sensors and reconnects honestly.
 now+=6000;run('monitorStatus()');await flush();assert.equal(els.status.textContent,'Waiting for status…');
 assert.equal(els.entry.textContent,'Detected');assert(els.abort.disabled&&els.load.disabled);
 queryFails=false;finishPost();await action;assert.equal(els.badge.textContent,'Connected');
 assert.equal(posts.length,1);assert(!run('pending'));
 // Combined home/cut/unload uses the same monitor, with reverse movement even if inlet clears.
 assert(els.skipCut.checked);
 els.skipCut.checked=false;els.skipCut.onchange();
 run("openHeat();");
 const unload=els.homeCutUnload.onclick();await flush();
 assert.equal(posts.at(-1),'RXFA_HOME_CUT_UNLOAD');
 sample[macro].active=2;sample[macro].clamped=1;sample[tool].filament_detected=false;
 now+=1000;
 ws.receive({method:'notify_status_update',params:[{[macro]:{active:2,clamped:1},[tool]:{filament_detected:false}},now/1000]});
 ws.receive({method:'notify_gcode_response',params:['// AUTOLOADER: Shared unload START: both motors 20 mm at 10 mm/s.']});
 assert.equal(els.hotUpper.class,'spin');assert.equal(els.hotLower.class,'spin reverse');assert(els.drive.class.includes('spin'));
 ws.receive({method:'notify_gcode_response',params:['// AUTOLOADER: Shared unload FINISHED: coordinated move completed.']});
 assert.equal(els.hotUpper.class,'');assert(els.drive.class.includes('spin'));
 sample[macro].active=0;sample[macro].clamped=0;finishPost();await unload;
 assert.equal(els.badge.textContent,'Connected');
 // Actual disconnect locks immediately. Reconnect is read-only.
 ws.receive({method:'notify_klippy_disconnected',params:[]});
 assert.equal(els.badge.textContent,'Reconnecting…');assert(els.load.disabled&&els.unload.disabled);
 now+=3000;run('monitorStatus()');await flush();
 assert(sockets.length>=2);assert.equal(els.badge.textContent,'Connected');assert.equal(posts.length,2);
 console.log('PASS long cutter, socket status updates, fallback, reverse animation and no repeated motion');
})().catch(e=>{console.error(e);process.exitCode=1})
