const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
const element=()=>({style:{},children:[],classList:{toggle(){}},append(b){this.children.push(b)},prepend(){},replaceChildren(){this.children=[]},setAttribute(){},querySelector:()=>({}),querySelectorAll:()=>[],showModal(){this.open=true},close(){this.open=false}});
const els=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
const calls=[];
const env={document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},location:{protocol:'file:',host:'test'},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,TextDecoder,Blob,FormData};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
(async()=>{
 assert.deepEqual(els.profiles.children.map(b=>b.textContent),['PLA 210°','PETG 240°','ABS 250°','ASA 255°','PA 260°','TPU 220°','Unload 150°']);
 await els.coolNow.onclick();assert.equal(run('data.target'),0);
 assert(els.coolNow.disabled);
 run('demo();data.running=true;render()');await els.coolNow.onclick();assert.equal(run('data.target'),205);
 run('demo();data.paused=true;render()');await els.coolNow.onclick();assert.equal(run('data.target'),205);
 env.calls=calls;run("demo();live=true;Object.assign(data,{print:'standby',running:false,paused:false,sd:false,stats:{heat_goal:0}});render();poll=async()=>{};request=async(url,body)=>{if(body)calls.push(body.script);return {status:{configfile:{settings:{extruder:{max_temp:300}}}}}};read=async()=>({...data,print:'printing',running:true})");
 await els.coolNow.onclick();assert.deepEqual(calls,[]);
 run("read=async()=>({...data})");await els.coolNow.onclick();assert.deepEqual(calls,['RXFA_KEEP_HOT\nSET_HEATER_TEMPERATURE HEATER=extruder TARGET=0']);
 console.log('PASS preset order, 150°C preheat, main cooldown and print-state recheck');
})().catch(e=>{console.error(e);process.exitCode=1});
