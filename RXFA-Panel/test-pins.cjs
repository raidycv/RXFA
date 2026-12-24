const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),src=fs.readFileSync('examples/RXFA.cfg','utf8');
const el=()=>({style:{},children:[],classList:{toggle(){}},append(){},prepend(){},replaceChildren(){},setAttribute(){},querySelector:()=>({}),querySelectorAll:()=>[],close(){},showModal(){}});
const els=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],el()]));
const files={},calls=[],conf={mcu:{},'mcu EBB36':{},respond:{},pause_resume:{},virtual_sdcard:{}};
let active=false,change=false,bad=false;
const env={document:{getElementById:i=>els[i],createElement:el,addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,TextDecoder,Blob,FormData,location:{protocol:'file:',host:'test'},
 fetch:async(url,opt)=>{
  const ok=result=>({ok:true,json:async()=>({result})});
  if(url==='/printer/info')return ok({state:'ready',config_file:'/home/pi/printer_data/config/printer.cfg'});
  if(url.startsWith('/printer/objects/query?'))return ok({status:{configfile:{config:conf},idle_timeout:{state:'Ready'},pause_resume:{is_paused:false},virtual_sdcard:{is_active:false},print_stats:{state:active?'printing':'standby'}}});
  if(url==='/server/files/list?root=config')return ok(Object.keys(files).map(path=>({path})));
  if(url.startsWith('/server/files/config/'))return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(files[decodeURIComponent(url.slice('/server/files/config/'.length))]).buffer};
  if(url==='/server/files/upload'){
   const f=opt.body.get('file');assert.equal(opt.body.get('root'),'config');const dest=(opt.body.get('path')?opt.body.get('path')+'/':'')+f.name;calls.push(dest);files[dest]=await f.text();
   if(change&&f.name.endsWith('.bak'))files['printer.cfg']+='\n# edit';
   if(bad&&f.name==='RXFA.cfg')files[f.name]='truncated';
   return {ok:true,json:async()=>({item:{root:'config',path:dest}})}
  }
  throw Error('Unexpected request '+url)
 }};
vm.createContext(env);const run=s=>vm.runInContext(s,env);run(html.split('<script>')[1].split('</script>')[0]);
(async()=>{
 const base=run('samplePrinter'),inc='[include RXFA.cfg]\n',auto='#*# <---------------------- SAVE_CONFIG ---------------------->\n#*# [probe]\n#*# z_offset = 2.5\n';
 const main=base+'# [include ignored.cfg]\n[printer]\nkinematics: corexy\n'+auto;
 const after=main.replace(base,base+inc);
 function add(x){env.x=x;return run('includePlan(x).text')}
 assert.equal(src,run('templateRX'));assert.equal(add(main),after);assert.equal(add(after),after);
 assert.equal(add(base.trim()),base+inc);assert.equal(add('[printer]\n'+auto),'[printer]\n'+inc+auto);
 for(const f of ['*.cfg','RX*.cfg','RXFA.cfg','./RXFA.cfg'])assert.equal(add('[include '+f+']'),'[include '+f+']');
 assert.equal(add('[include sub/*.cfg]'),'[include sub/*.cfg]\n'+inc);
 assert.equal(add(main.replaceAll('\n','\r\n')),after.replaceAll('\n','\r\n'));
 for(const x of ['[include rxfa.cfg]',inc+inc,base+'[duplicate_pin_override]','[include *]'])assert.throws(()=>add(x));
 run('startPins()');assert(els.pinPreview.textContent.includes('+ [include RXFA.cfg]'));
 const p=run('rxPins(templateRX).pins');env.p={...p,entry:'^!PB10',tool:'^EBB36:PD0',servo:'PA7'};
 for(const s of ['PC7','!PC7','PA7\n[include evil.cfg]','PA7 # other','']){env.inval=s;assert.throws(()=>run('validatePins({...p,servo:inval})'))}
 env.conf=conf;env.main=main;run("const plan=makePlan(main,null,p)");
 run('hardware={main,rx:null,conf};pmain=main;pinDraft=p;previewPins()');
 assert(els.installPins.disabled);
 els.ack.checked=true;els.ack.onchange();assert(!els.installPins.disabled);
 els.ack.checked=false;els.ack.onchange();assert(els.installPins.disabled);
 run('hardware=null');
 const out=run('plan.out');assert(out.includes('pins: EBB36:PD0, PB10'));assert.equal(out.split('^!PB10').length,3);assert.equal(out.split('^EBB36:PD0').length,3);assert(out.includes('pin: PA7'));
 const save=()=>run("deploy(plan,123,()=>{})");
 files['printer.cfg']=main;active=true;await assert.rejects(save);active=false;conf.fan={pin:'!PA7'};await assert.rejects(save);delete conf.fan;assert.equal(calls.length,0);
 change=true;await assert.rejects(save);assert(!files['RXFA.cfg']);change=false;files['printer.cfg']=main;
 bad=true;await assert.rejects(save);assert.equal(files['printer.cfg'],main);bad=false;delete files['RXFA.cfg'];calls.length=0;
 await save();assert.equal(files['printer.cfg'],after);assert.equal(files['RXFA.cfg'],out);assert.deepEqual(calls,['printer-123.bak','RXFA.cfg','printer.cfg']);
 env.after=after;env.out=out;calls.length=0;await run("deploy(makePlan(after,out,{...p,dir:'PC8'}),456,()=>{})");assert.equal(files['RXFA-456.bak'],out);assert.equal(files['printer.cfg'],after);assert(!calls.includes('printer.cfg'));
 const ef='boards/EBB36_GEN2.cfg';
 env.ef=ef;env.orig=files[ef]='[extruder]\nstep_pin: EBB36:PB1 # keep\ndir_pin: !EBB36:PB2\nenable_pin: !EBB36:PB3\nheater_pin: EBB36:PB4\nsensor_pin: EBB36:PA3\n[tmc2209 extruder]\nuart_pin: EBB36:PB5\n';
 conf.extruder={...run('motorMap(orig).fields'),heater_pin:'EBB36:PB4',sensor_pin:'EBB36:PA3'};delete conf.extruder.uart_pin;conf['tmc2209 extruder']={uart_pin:'EBB36:PB5'};
 env.edit={...run('motorMap(orig).fields'),step_pin:'EBB36:PB7'};
 assert.throws(()=>run('motorMap(orig,{...edit,step_pin:"EBB36:PB2"})'));
 assert.throws(()=>run('motorMap(orig,{...edit,step_pin:"PB1\\n[include evil.cfg]"})'));
 assert.throws(()=>run('motorMap(main)'));
 assert(!run('validMotorFile("../test.cfg")'));
 await assert.rejects(()=>run("saveMotorFile(ef,orig,{...edit,step_pin:'EBB36:PA3'},999)"));
 await assert.rejects(()=>run("saveMotorFile(ef,orig,{...edit,step_pin:'PA7'},999)"));
 await run('saveMotorFile(ef,orig,edit,777)');
 assert.equal(files['extruder-777.bak'],env.orig);assert.equal(files[ef],env.orig.replace('PB1','PB7'));assert.equal(files['printer.cfg'],after);
 console.log('PASS nested extruder config, heater and thermistor preservation, duplicate and collision checks')
 for(const key of Object.keys(files))delete files[key];
 files['printer.cfg']=main;calls.length=0;bad=active=change=false;
 run("confirmAction=async()=>true;location.protocol='http:';live=true;data=null;render()");
 assert.equal(els.installGuide.hidden,false);
 assert(els.load.disabled);
 await els.configureRX.onclick();
 assert(run('!!hardware'),els.pinError.textContent);
 run('pinDraft=p');els.ack.checked=true;els.ack.onchange();
 assert(!els.installPins.disabled,els.pinError.textContent);
 await els.installPins.onclick();
 assert.equal(files['printer.cfg'],after);
 assert.equal(files['RXFA.cfg'],out);
 assert.equal(calls.length,3);
 assert(els.load.disabled);
 console.log('PASS setup from locked panel, checked pins, verified include, motion remains locked');
 console.log('PASS fresh install, pin remap, backup, existing file, idle guard, edit conflict, interrupted write, include order, CRLF, wildcard and SAVE_CONFIG')
})().catch(e=>{console.error(e);process.exitCode=1})
