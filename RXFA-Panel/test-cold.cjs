const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),src=fs.readFileSync(process.argv[2]||'examples/RXFA.cfg','utf8');
const element=()=>({style:{},children:[],classList:{toggle(){}},append(){},prepend(){},replaceChildren(){},setAttribute(){},querySelector:()=>({}),close(){this.open=false},showModal(){this.open=true}});
const els=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
const files={},calls=[],mem={};
let busyTest=false,otherEdit=false,brokenBackup=false,failReadback=false;
const env={src,document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},localStorage:{getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,TextDecoder,Blob,FormData,
 fetch:async(url,opt)=>{
 if(url==='/server/files/upload'){
 let f=opt.body.get('file');assert.equal(opt.body.get('root'),'config');calls.push(f.name);files[f.name]=await f.text();
 if(f.name.endsWith('bak')&&otherEdit)files['RXFA.cfg']+='\n# outside edit';
 if(f.name.endsWith('bak')&&brokenBackup)files[f.name]='bad';
 if(f.name==='RXFA.cfg'&&failReadback)files[f.name]='bad';
 return {ok:true,json:async()=>({item:{root:'config',path:f.name},action:'create_file'})}
 }
 if(url.startsWith('/server/files/config/'))return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(files[url.split('/').pop()]).buffer};
 throw Error('Unexpected request '+url)
 }};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
env.legacy=fs.readFileSync('legacy.cfg','utf8').replaceAll('EBB:PD0','Tool:PA7').replaceAll('\n','\r\n');
env.setTimeout=fn=>{fn();return 0};
(async()=>{
 const out=run('parseConfig(legacy,{hot_load:0,load_speed:75}).text');
 assert(out.includes('Tool:PA7')&&out.includes('variable_load_speed: 75\r\n')&&out.includes('variable_hot_load: 0\r\n'));
 assert(!out.match(/(?<!\r)\n/));
 env.out=out;
 assert.equal(run('parseConfig(out).v.hot_load'),0);
 assert.equal(run('parseConfig(out,{hot_load:1}).text'),out.replace('variable_hot_load: 0','variable_hot_load: 1'));
 assert.throws(()=>run("parseConfig(legacy.replace('M220 S100','M220 S90'),{hot_load:0})"));
 run("initSet('demo');$('hotToggle').onclick()");
 await run("$('saveSet').onclick()");
 run("demo();simulate('load')");
 assert(run("data.a===6&&!data.grip&&!data.hot&&!allowed(data,'finish')"));
 run("$('demoHeat').onclick()");
 assert(run("data.a===6&&allowed(data,'finish')&&!allowed({...data,entry:false},'finish')&&!allowed({...data,running:true},'finish')"));
 run("simulate('finish')");assert(run('data.a===0&&!data.grip'));
 run("demo();data.hot=true;simulate('retry')");assert(run('data.a===6&&!data.grip'));
 const handoff=src.split('[gcode_macro _AUTOLOADER_HANDOFF]')[1].split('[gcode_macro _RXFA_FINISH_SEATED]')[0];
 const branch=handoff.split('s.active == 1 and s.prepare_only == 1 %}')[1].split('{% elif')[0];
 assert(branch.includes('FEEDER_SERVO_RELEASE')&&branch.includes('ENABLE=0')&&!/G1 |M10[49]|_RXFA_SEAT_TIP|_AUTOLOADER_PURGE|DURATION=1/.test(branch));
 assert(handoff.includes('VALUE=6')&&handoff.includes('_RXFA_SEAT_TIP')&&handoff.includes('_RXFA_FINISH_SEATED'));
 const retract=src.split('[gcode_macro _RXFA_START_RETRACT]')[1].split('[gcode_macro AUTOLOADER_ABORT]')[0];
 assert(!/\bG[01]\s+E|SET_HEATER_TEMPERATURE|M10[49]|GCODE_AXIS/.test(retract));
 assert(retract.includes('not entry.filament_detected')&&retract.includes('s.travel >=')&&retract.includes('MOVE={0 - n}')&&retract.includes('not s.clamped'));
 assert(src.split('[gcode_macro AUTOLOADER_ABORT]')[1].split('\n[')[0].includes('_RXFA_RETRACT_TICK DURATION=0'));
 assert(!retract.includes('s.unload_shared'));
 env.slowCfg=fs.readFileSync('v09slow.cfg','utf8');assert.equal(run('migrateStock(slowCfg)'),src.replace('variable_unload_min: 150','variable_unload_min: 170'));
 assert(retract.includes('if tool.filament_detected else s.unload_speed|float')&&retract.includes('MOVE={0 - n} SPEED={speed}'));
 assert(retract.includes('5.0 if tool.filament_detected else [40.0, speed * 0.5]|min'));
 assert(retract.includes('[chunk, s.unload_distance|float - s.travel|float]|min'));
 assert(/s.travel \+ n >= s.unload_distance\|float and not s.park_only %}\s+AUTOLOADER_ABORT\s+_RXFA_CHECK_UNLOAD/.test(retract));
 env.previousLimit=fs.readFileSync('v09beforelimit.cfg','utf8');assert.equal(run('migrateStock(previousLimit)'),src.replace('variable_unload_min: 150','variable_unload_min: 170'));
 run("demo();Object.assign(data,{entry:true,tool:false,a:0,stats:{remove_tip:1}})");
 assert(run("!allowed(data,'unload')&&!autoUnloadEligible(data,220)&&message(data).includes('Final retract')"));
 console.log('PASS hot load switch, staging, heated retry, explicit finish gates, macro branch and legacy migration');
})().catch(e=>{console.error(e);process.exitCode=1})
