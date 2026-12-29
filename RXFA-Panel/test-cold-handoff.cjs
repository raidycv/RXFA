const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const element=()=>({innerText:'Load',style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){this.returnValue='ok';this.onclose?.()}});
const els=Object.fromEntries(ids.map(i=>[i,element()]));
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test'},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,localStorage:{getItem(){return null},setItem(){}}};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
let defaults={cool_seconds:120,after_job:0,start_mode:0,cancel_release:0};
const initial={...run('data'),ready:true,running:false,paused:false,sd:false,print:'standby',a:6,entry:true,tool:true,enabled:true,service:false,clamped:false,temp:25,target:0,hot:false,permitted:true,stats:{cold_handoff:1,destinations:1,gripped_tip:0,heat_goal:0}};
let commands=[];
env.motion=async(script)=>commands.push(script);
env.printer=initial;
run('live=true;data=printer;read=async()=>printer;sendMotion=motion;poll=()=>{}');
(async()=>{
 for(const hotLoad of [false,true]){
  env.printer={...initial,hotLoad};
  run('data=printer');
  await run('routeRun(3)');
  assert.deepEqual(commands.splice(0),['RXFA_GRIP_TIP']);
  env.printer={...initial,hotLoad,a:0,tool:false};
  run('data=printer');
  await run('routeRun(3)');
  assert.deepEqual(commands.splice(0),['RXFA_LOAD_FILAMENT PREPARE=2']);
 }
 env.printer={...initial,permitted:false};
 run('data=printer');
 await run('routeRun(3)');
 assert.deepEqual(commands,[]);
 assert.match(els.routeResult.textContent,/Klipper blocks/);
 env.printer={...initial,a:0,tool:false,stats:{...initial.stats,cold_handoff:undefined}};
 run('data=printer');await run('routeRun(3)');
 assert.deepEqual(commands,[]);
 assert.match(els.routeResult.textContent,/Update RXFA.cfg/);
 console.log('PASS cold handoff routes without heating; blocked and older-config guard');
})().catch(e=>{console.error(e);process.exitCode=1});
