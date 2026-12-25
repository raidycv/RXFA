const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),src=fs.readFileSync('examples/RXFA.cfg','utf8');
const el=()=>({style:{},children:[],classList:{toggle(){}},append(){},prepend(){},replaceChildren(){},setAttribute(){},querySelector:()=>({}),querySelectorAll:()=>[],close(){},showModal(){}});
const els=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],el()]));
const files={},calls=[],conf={mcu:{},'mcu EBB36':{},respond:{},pause_resume:{},virtual_sdcard:{}};
let busyRead=false;let restarts=0;let active=false,change=false,bad=false;
const env={document:{getElementById:i=>els[i],createElement:el,addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,TextDecoder,Blob,FormData,location:{protocol:'file:',host:'test'},
 fetch:async(url,opt)=>{
  const ok=result=>({ok:true,json:async()=>({result})});
  if(url==='/printer/restart'){restarts++;return ok('ok')}
  if(url==='/printer/info')return ok({state:'ready',config_file:'/home/pi/printer_data/config/printer.cfg'});
  if(url.startsWith('/printer/objects/query?'))return ok({status:{configfile:{config:conf},idle_timeout:{state:busyRead?'Printing':'Ready'},pause_resume:{is_paused:false},virtual_sdcard:{is_active:false},print_stats:{state:active?'printing':'standby'}}});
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
 assert(run('Object.values(pinDraft).every(v=>!v)'));
 assert(els.getRx.disabled);
 const boards=JSON.parse(fs.readFileSync('boards.json','utf8'));
 assert.equal(boards.length,new Set(boards.map(b=>b.name)).size);
 let count=0;
 for(const b of boards){
  assert(b.source.startsWith('https://'));
  env.board=b;
  for(const [key,row] of Object.entries(b.sockets)){
   assert.equal(new Set(row).size,4,b.name);
   assert(row.every(pin=>/^(P[A-Z]\d{1,2}|gpio\d{1,2})$/.test(pin)),b.name);
   env.socket=key;
   if(b.type!=='UART'){assert.throws(()=>run("boardPinValues(board,socket,'mcu',{})"));continue}
   count++;
   const values=run("boardPinValues(board,socket,'TestMCU',{dir:'!PA9'})");
   assert.deepEqual(Object.values(values),row.map((p,i)=>[1,2].includes(i)?'!TestMCU:'+p:'TestMCU:'+p));
  }
 }
 assert.equal(count,228);
 const choose=(name,key,id='feed')=>{
  const board=els[id+'Board'],socket=els[id+'Socket'];
  board.value=name;board.onchange();if(key){socket.value=key;socket.onchange()}
 };
 choose('BTT Manta M8P V2.0','MOTOR8');
 assert.equal(run('pinDraft.step'),'');
 assert(!els.feedApply.disabled,els.feedStatus.textContent);
 els.feedApply.onclick();
 assert.deepEqual(Object.values(run('pinDraft')),['PC7','PC8','!PD2','PC6','','','']);
 choose('BTT Octopus Pro V1.0','MOTOR3');els.feedApply.onclick();assert.equal(run('pinDraft.enable'),'!PA0');
 choose('BTT Octopus Pro V1.1','MOTOR3');els.feedApply.onclick();assert.equal(run('pinDraft.enable'),'!PA2');
 choose('BTT Kraken V1.0','S1');assert(els.feedApply.disabled);els.feedApply.onclick();assert.equal(run('pinDraft.enable'),'!PA2');
 choose('BTT SKR Pico V1.0','E');assert(els.feedApply.disabled);
 env.liveConf={...conf,'board_pins named':{aliases:'MY_MOTOR=PC7'},stepper_z:{step_pin:'MY_MOTOR'}};
 run('hardware={main:pmain,rx:null,conf:liveConf};showPins()');
 choose('BTT Manta M8P V2.0','MOTOR8');
 assert(els.feedApply.disabled);assert.match(els.feedStatus.textContent,/stepper_z/);
 assert.throws(()=>run('pinGuard(liveConf,rxPins(templateRX).pins,false)'));
 choose('BTT EBB36 Gen2 V1.0');els.feedMcu.value='Other';els.feedMcu.oninput();assert(els.feedApply.disabled);
 els.feedMcu.value='EBB36';els.feedMcu.oninput();assert(!els.feedApply.disabled);
 run("hardware=null;startPins()");
 env.extruder='[extruder]\nstep_pin: EBB36:PD0\ndir_pin: !EBB36:PD1\nenable_pin: !EBB36:PD2\n';
 run("motorShow('tool.cfg',extruder)");choose('BTT EBB36 Gen2 V1.0',null,'toolhead');assert(els.toolheadApply.disabled);
 env.extruder+='[tmc2209 extruder]\nuart_pin: EBB36:PA15\n';
 run("motorShow('tool.cfg',extruder)");choose('BTT EBB36 Gen2 V1.0',null,'toolhead');
 assert(!els.toolheadApply.disabled,els.toolheadStatus.textContent);
 els.toolheadApply.onclick();
 assert.deepEqual(Object.values(run('motorValues')),['EBB36:PB14','!EBB36:PA8','!EBB36:PB6','EBB36:PB3']);
 assert(run('Object.values(pinDraft).every(v=>!v)'));assert.equal(calls.length,0);
 run('clearMotor();openedRX=true;prx=templateRX;showPins()');assert.equal(run('pinDraft.step'),'PC7');
 run('startPins()');
 console.log('PASS '+count+' UART sockets, blank install, revision-specific pins, aliases, MCU validation, toolboard separation and unsupported drivers');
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
 await save();assert.equal(files['printer.cfg'],after);assert.equal(files['RXFA.cfg'],out);assert.deepEqual(calls,['RXFA/backups/printer-123.bak','RXFA.cfg','printer.cfg']);
 env.after=after;env.out=out;calls.length=0;await run("deploy(makePlan(after,out,{...p,dir:'PC8'}),456,()=>{})");assert.equal(files['RXFA/backups/RXFA-456.bak'],out);assert.equal(files['printer.cfg'],after);assert(!calls.includes('printer.cfg'));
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
 assert.equal(files['RXFA/backups/extruder-777.bak'],env.orig);assert.equal(files[ef],env.orig.replace('PB1','PB7'));assert.equal(files['printer.cfg'],after);
 console.log('PASS nested extruder config, heater and thermistor preservation, duplicate and collision checks')
 for(const key of Object.keys(files))delete files[key];
 files['printer.cfg']=main;calls.length=0;bad=active=change=false;
 run("confirmAction=async()=>true;location.protocol='http:';live=true;data=null;render()");
 assert.equal(els.installGuide.hidden,false);
 assert(els.load.disabled);
 run('startPins()');
 choose('BTT Manta M8P V2.0','MOTOR8');
 delete files['printer.cfg'];
 await els.inspect.onclick();
 assert(!els.feedApply.disabled);
 assert(els.installPins.disabled);
 els.feedApply.onclick();assert.equal(run('pinDraft.step'),'PC7');
 files['printer.cfg']=main;
 busyRead=true;
 await els.configureRX.onclick();
 assert(run('!!hardware'));
 choose('BTT Manta M8P V2.0','MOTOR8');
 assert(!els.feedApply.disabled);els.feedApply.onclick();
 assert.equal(run('pinDraft.step'),'PC7');
 await assert.rejects(run('beforeInstall()'),/idle/);
 assert.equal(calls.length,0);
 busyRead=false;
 files['RXFA.cfg']=src;
 await els.inspect.onclick();
 assert.equal(els.feedBoard.value,'BTT Manta M8P V2.0');assert.equal(els.feedSocket.value,'MOTOR8');
 delete files['RXFA.cfg'];
 await els.configureRX.onclick();
 assert(run('!!hardware'),els.pinError.textContent);
 run('pinDraft=p');els.ack.checked=true;els.ack.onchange();
 assert(!els.installPins.disabled,els.pinError.textContent);
 await els.installPins.onclick();
 assert.equal(files['printer.cfg'],after);
 assert.equal(files['RXFA.cfg'],out);
 assert.equal(calls.length,3);
 assert(els.load.disabled);

 assert.equal(restarts,1);
 active=true;await run('restartAfterSave(true)');active=false;await run('restartAfterSave(false)');assert.equal(restarts,1);
 assert.equal(run("migrateStock(previousRX)"),src);
 assert.equal(run("migrateStock(previous70)"),src);
 assert.equal(run("migrateStock(previous71)"),src);
 assert.equal(run("migrateStock(previous70+'# custom')"),run("previous70+'# custom'"));
 assert(run("migrateStock(linkSwitch(rxPins(parseConfig(previous70,{hot_load:0,load_speed:64}).text,p).text,'material_0')).includes('variable_rxfa_cold_unload: 1')"));
 const oldArrival=run('previous70').replace("variable_arrival_check: ''","variable_arrival_check: 'filament_switch_sensor second'");
 env.oldArrival=oldArrival;
 assert(run("migrateStock(oldArrival).includes('variable_rxfa_cold_unload: 1')"));
 assert(run('migrateStock(oldArrival)').includes("variable_arrival_check: 'filament_switch_sensor second'"));

 assert.equal(run("migrateStock(previousRX+'# custom')"),run("previousRX+'# custom'"));
 assert(run("migrateStock(linkSwitch(rxPins(parseConfig(previousRX,{load_speed:64}).text,p).text,'material_0')).includes('variable_rxfa_controls: 1')"));
 assert.throws(()=>run("makePlan(samplePrinter,null,p,'material_0',entryKey)"));
 assert(run("makePlan(samplePrinter,null,p,'material_0','filament_switch_sensor after_gears').out.includes('variable_arrival_check: '+String.fromCharCode(39)+'filament_switch_sensor after_gears')"));
 const disabledInlet=run("inletMode(templateRX,false)");
 assert(disabledInlet.includes('variable_rxfa_inlet_off: 1'));
 assert.equal(run('inletMode(inletMode(templateRX,false),true)'),src);
 assert.equal(run("inletMode(inletMode(linkSwitch(templateRX,'material_0'),false),true)"),run("linkSwitch(templateRX,'material_0')"));
 const downstream=run("makePlan(samplePrinter,null,p,'material_0','',{},{pin:'^EBB36:PA7',advance:12,invoke:false}).out");
 env.downstream=downstream;
 const bothOff=run("makePlan(samplePrinter,downstream,p,'material_0',null,null,{inlet:false,preserveOff:true}).out");
 assert(bothOff.includes("variable_arrival_check: ''"));
 assert(bothOff.includes('variable_rxfa_inlet_off: 1'));
 assert(bothOff.includes('switch_pin: ^EBB36:PA7'));
 env.bothOff=bothOff;
 assert.equal(run("makePlan(samplePrinter,bothOff,p,'material_0','filament_switch_sensor rxfa_nozzle',null,{inlet:true,pin:'^EBB36:PA7',advance:12,invoke:false}).out"),downstream);
 assert(downstream.includes('[filament_switch_sensor rxfa_nozzle]'));
 assert(downstream.includes("variable_arrival_check: 'filament_switch_sensor rxfa_nozzle'"));
 assert(downstream.includes('variable_arrival_advance: 12'));
 assert.throws(()=>run("makePlan(samplePrinter,null,p,'material_0','',{},{pin:p.tool,advance:12,invoke:false})"),/sharing/);
 const macroCheck=run("makePlan(samplePrinter,null,p,'material_0','gcode_macro SENSEI_CHECK_LOAD',{},{pin:'',advance:0,invoke:true}).out");
 assert(macroCheck.includes("variable_arrival_check: 'gcode_macro SENSEI_CHECK_LOAD'"));
 assert(macroCheck.includes('variable_arrival_invoke: 1'));
 assert.throws(()=>run("makePlan(samplePrinter,null,p,'material_0','gcode_macro RXFA_LOAD_FILAMENT',{},{pin:'',advance:0,invoke:true})"),/separate synchronous/);
 conf['gcode_macro LOAD_FILAMENT']={gcode:'MY_LOAD'};
 conf['gcode_macro UNLOAD_FILAMENT']={gcode:'MY_UNLOAD'};
 assert(src.includes('[gcode_macro RXFA_UNLOAD_FILAMENT]'));
 assert(!src.includes('[gcode_macro UNLOAD_FILAMENT]'));
 assert.throws(()=>run("pinGuard({...conf,'gcode_macro RXFA_UNLOAD_FILAMENT':{}},p,false)"),/Conflicting/);
 for(const name of ['material_0','My_Runout-2']){
  const key='filament_switch_sensor '+name;
  for(const f of Object.keys(files))delete files[f];
  const section='['+key+']\nswitch_pin: ^!EBB36:PD0\npause_on_runout: True\nrunout_gcode:\n    MY_PAUSE\n';
  files['printer.cfg']=main.replace('[printer]',section+'[printer]');
  conf[key]={switch_pin:'^!EBB36:PD0',pause_on_runout:'True',runout_gcode:'MY_PAUSE'};
  env.sensor=name;calls.length=0;
  await els.configureRX.onclick();
  assert(!els.sensorChoice.hidden);
  if(name==='material_0')assert.equal(els.reuseTool.value,name);
  els.reuseTool.value=name;els.reuseTool.onchange();
  assert(run('boardInputs.feed.tool.readOnly'));
  assert.equal(run('pinDraft.tool'),'^!EBB36:PD0');
  run('pinDraft={...p,tool:pinDraft.tool};previewPins()');
  els.ack.checked=true;els.ack.onchange();
  assert(!els.installPins.disabled,els.pinError.textContent);
  const plan=run('makePlan(hardware.main,null,pinDraft,selectedSwitch)');
  assert(plan.out.includes("variable_tool_sensor: '"+name+"'"));
  assert(!plan.out.includes('['+key+']'));
  assert(!plan.out.includes('[filament_switch_sensor material_0]'));
  assert(plan.out.includes('endstop_pin: ^!EBB36:PD0'));
  assert(plan.out.includes("printer['"+key+"']"));
  assert(plan.out.includes('pins: EBB36:PD0, PB10'));
  env.reused=plan.out;
  assert.equal(run('rxPins(reused).pins.tool'),'^!EBB36:PD0');
  assert.equal(run('rxPins(reused,rxPins(reused).pins).text'),plan.out);
  env.reusePlan=plan;
  conf[key].switch_pin='EBB36:PD2';
  await assert.rejects(run('deploy(reusePlan,456,()=>{})'),/changed/);
  conf[key].switch_pin='^!EBB36:PD0';
  conf.fan={pin:'EBB36:PD0'};
  await assert.rejects(run('deploy(reusePlan,456,()=>{})'),/already used/);
  delete conf.fan;assert.equal(calls.length,0);
  await els.installPins.onclick();
  assert.equal(files['printer.cfg'],after.replace('[printer]',section+'[printer]'));
  assert.equal(files['RXFA.cfg'],plan.out);
  assert.equal(run('makePlan(reusePlan.text,reused,rxPins(reused).pins).update'),false);
  conf['filament_switch_sensor other']={switch_pin:'^EBB36:PD3'};
  await els.configureRX.onclick();
  assert(!els.reuseTool.disabled);
  els.reuseTool.value='other';els.reuseTool.onchange();
  assert.equal(run('pinDraft.tool'),'^EBB36:PD3');
  assert(run("makePlan(hardware.main,hardware.rx,pinDraft,selectedSwitch).out.includes(\"printer['filament_switch_sensor other']\")"));
  els.inletOn.checked=false;els.inletOn.onchange();
  assert.equal(run('arrivalOptions().inlet'),false);
  delete conf['filament_switch_sensor other'];
  delete conf[key];
 }
 console.log('PASS existing material_0 and named switch, runout preservation, stale wiring and collisions');
 console.log('PASS setup from locked panel, checked pins, verified include, motion remains locked');
 console.log('PASS fresh install, pin remap, backup, existing file, idle guard, edit conflict, interrupted write, include order, CRLF, wildcard and SAVE_CONFIG')
})().catch(e=>{console.error(e);process.exitCode=1})
