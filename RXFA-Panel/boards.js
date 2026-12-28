// Facts and per-revision source links are embedded at build time. No network lookup.
const boardCatalog=__BOARDS__;
const motorKeys=['step','dir','enable','uart'];
const boardInputs={feed:{},toolhead:{}};

function boardPinValues(board,socket,mcu,current){
 ensure(board?.type==='UART','This driver needs separate configuration.');
 ensure(Object.hasOwn(board.sockets,socket),'Select the wired socket.');
 ensure(/^[a-zA-Z0-9_-]{1,48}$/.test(mcu),'Enter the Klipper MCU name without a colon.');
 const prefix=mcu==='mcu'?'':mcu+':';
 return Object.fromEntries(motorKeys.map((key,i)=>{
  const modifier=key==='enable'||(key==='dir'&&current.dir?.startsWith('!'))?'!':'';
  return [key,modifier+prefix+board.sockets[socket][i]]
 }))
}

// Resolve board_pins aliases within each MCU before comparing active assignments.
function resolveBoardPins(conf){
 const aliases=new Map();
 for(const [section,opts] of Object.entries(conf)){
  if(!/^board_pins( |$)/i.test(section))continue;
  for(const name of String(opts.mcu||'mcu').split(',')){
   const prefix=name.trim()==='mcu'?'':name.trim()+':';
   for(const [k,value] of Object.entries(opts))if(/^aliases/i.test(k)){
    for(const match of String(value).matchAll(/([\w-]+)\s*=\s*([\w-]+)/g))
     aliases.set(canonical(prefix+match[1]),canonical(prefix+match[2]))
   }
  }
 }
 return value=>{
  let key=canonical(value);
  const seen=new Set();
  while(aliases.has(key)&&!seen.has(key)){seen.add(key);key=aliases.get(key)}
  return key
 }
}
function socketConflict(conf,values,tool){
 if(!conf)return '';
 const resolve=resolveBoardPins(conf);
 const wanted=new Set(Object.values(values).map(resolve));
 for(const [section,opts] of Object.entries(conf)){
  for(const [key,val] of Object.entries(opts)){
   if(!/(^|_)pins?$/.test(key))continue;
   if(tool?(section==='extruder'&&['step_pin','dir_pin','enable_pin'].includes(key))||
      (section==='tmc2209 extruder'&&key==='uart_pin'):
      (section===stepSection&&['step_pin','dir_pin','enable_pin'].includes(key))||
      (section==='tmc2209 '+stepSection&&key==='uart_pin'))continue;
   for(const raw of String(val).split(','))if(wanted.has(resolve(raw)))return '['+section+'] '+key;
  }
 }
 return ''
}
function presetOptions(el,items){
 el.replaceChildren();
 for(const [value,name,blocked] of items){
  const opt=document.createElement('option');
  opt.value=value;opt.textContent=name;opt.disabled=!!blocked;el.append(opt)
 }
 el.value=items[0]?.[0]??''
}
// A new feeder has no pins yet. Infer only the primary controller, never
// the socket the user intends to wire. Require two distinct motor mappings.
function mainboardCandidates(conf){
 const resolve=resolveBoardPins(conf),motors=new Map();
 for(const [section,v] of Object.entries(conf)){
  if(!/^(stepper_|extruder\d*$|extruder_stepper |manual_stepper )/i.test(section))continue;
  if(!v.step_pin||!v.dir_pin||!v.enable_pin)continue;
  const pins=[v.step_pin,v.dir_pin,v.enable_pin].map(resolve);
  if(pins.some(pin=>pin.includes(':')))continue;
  const driver=conf['tmc2209 '+section]||conf['tmc2208 '+section];
  if(driver?.uart_pin)pins.push(resolve(driver.uart_pin));
  if(motors.has(pins[0]))return [];
  motors.set(pins[0],pins)
 }
 if(motors.size<2)return [];
 return boardCatalog.filter(b=>b.group==='Mainboard'&&
  [...motors.values()].every(pins=>Object.values(b.sockets).some(raw=>
   pins.every((pin,i)=>raw[i]&&canonical(raw[i])===pin))))
}
function mountBoard(id,values,conf){
 const tool=id==='toolhead',field=name=>$(id+name);
 const board=field('Board'),socket=field('Socket'),mcu=field('Mcu'),apply=field('Apply'),source=field('Source');
 const selected=()=>boardCatalog.find(b=>b.name===board.value);
 const current=()=>tool?Object.fromEntries(motorKeys.map(k=>[k,motorValues[k+'_pin']])):pinDraft;
 const initial=bare(values.step||'').split(':');
 const known=conf?Object.keys(conf).filter(k=>k.startsWith('mcu ')).map(k=>k.slice(4)):[];
 presetOptions(field('Names'),['mcu',...known].map(k=>[k,k]));
 const groups=tool?['Toolboard','Mainboard','Expansion']:['Mainboard','Expansion','Toolboard'];
 presetOptions(board,[['','Manual pins']]);
 for(const group of groups){
  const list=document.createElement('optgroup');
  list.label=group;
  for(const b of boardCatalog.filter(b=>b.group===group)){
   const option=document.createElement('option');
   option.value=b.name;
   option.textContent=b.name+(b.type==='UART'?'':' · '+b.type);
   list.append(option)
  }
  board.append(list)
 }
 field('Preset').hidden=false;
 function check(){
  const b=selected();
  apply.disabled=true;
  if(!b){put(id+'Status','Choose the exact board revision and the socket you wired.');return}
  const raw=b.sockets[socket.value];
  const msg=[b.info];
  try{
   if(b.type!=='UART'){
    if(raw)msg.push(['STEP','DIR','EN',b.type==='SPI'?'CS':'UART'].map((k,i)=>k+' '+raw[i]).join(' · '));
    if(raw)msg.push('Reference only. Requires separate driver settings.');
    return
   }
   const name=mcu.value.trim();
   const pins=boardPinValues(b,socket.value,name,current());
   if(!tool&&hardware?.rx)ensure(!/^\s*(?:tx_pin|uart_address)\s*[:=]/mi.test(hardware.rx.split(/\[tmc2209 manual_stepper filament_feeder\]/i)[1]?.split('[')[0]||''),'Existing driver uses a separate TX or address. Review manually.');
   msg.push(Object.values(pins).join(' · '));
   if(conf)ensure(name==='mcu'||known.includes(name),'Unknown MCU. Use the exact name from printer.cfg.');
   if(tool){
    const map=motorMap(motorSrc);
    ensure(map.sections.uart_pin==='tmc2209 extruder'&&!/^\s*(?:tx_pin|uart_address)\s*[:=]/mi.test(motorSrc.split(/\[tmc2209 extruder\]/i)[1]?.split('[')[0]||''),'Choose a file with [extruder] and its dedicated [tmc2209 extruder] UART.');
   }
   const conflict=socketConflict(conf,pins,tool);
   ensure(!conflict,'In use by '+conflict);
   const other=tool?Object.values(pinDraft).filter(Boolean):[pinDraft.entry,pinDraft.servo,pinDraft.tool].filter(Boolean);
   ensure(!other.some(v=>Object.values(pins).map(canonical).includes(canonical(v))),'Conflicts with another pin in Pin setup.');
   if(!conf)msg.push('Offline. Active pin use unknown.');
   msg.push('Verify DIR polarity and TMC2209 wiring.');
   apply.disabled=tool?motorBusy:writing||finished;
   return pins
  }catch(e){msg.push(e.message)}
  finally{put(id+'Status',msg.filter(Boolean).join(' '))}
 }
 function refresh(){
  const b=selected(),previous=socket.value;
  const options=Object.keys(b?.sockets||{}).map(key=>{
   let busy='';
   if(conf&&b.type==='UART'&&mcu.value.trim())try{busy=socketConflict(conf,boardPinValues(b,key,mcu.value.trim(),current()),tool)}catch{}
   return [key,key+(busy?' · in use '+busy:conf?' · potentially free':''),!!busy]
  });
  presetOptions(socket,[['','Select socket'],...options]);
  if(options.some(([key])=>key===previous))socket.value=previous;
  else if(options.length===1)socket.value=options[0][0];
  socket.disabled=!options.length;
  check()
 }
 board.onchange=()=>{
  const b=selected();source.hidden=!b;source.href=b?.source||'';
  socket.value='';
  mcu.value=initial.length>1?initial[0]:b?.group==='Mainboard'?'mcu':'';
  mcu.disabled=b?.type!=='UART';
  refresh()
 };
 mcu.oninput=refresh;socket.onchange=check;
 apply.onclick=()=>{
  const pins=check();if(!pins||apply.disabled)return;
  for(const [key,v] of Object.entries(pins)){
   const input=boardInputs[id][tool?key+'_pin':key];
   input.value=v;input.oninput()
  }
  put(id+'Status','Pins filled. Review the changes below. Nothing has been saved.')
 };
 board.onchange();
 if(conf&&!tool&&!hardware?.rx&&motorKeys.every(k=>!current()[k])){
  const candidates=mainboardCandidates(conf);
  if(candidates.length===1){
   board.value=candidates[0].name;
   board.onchange();
   socket.value='';apply.disabled=true;
   put(id+'Status','Suggested from printer motor pins. Verify the board revision and choose the socket you wired. '+(selected().info||''))
  }else if(candidates.length>1){
   put(id+'Status','Several boards match: '+candidates.map(b=>b.name).join(', ')+'. Select the exact revision or use Manual pins.')
  }
 }else if(conf&&motorKeys.every(k=>current()[k])){
  const resolve=resolveBoardPins(conf),name=initial.length>1?initial[0]:'mcu',matches=[];
  for(const b of boardCatalog.filter(b=>b.type==='UART'))for(const key of Object.keys(b.sockets)){
   const pins=boardPinValues(b,key,name,current());
   if(motorKeys.every(k=>resolve(pins[k])===resolve(current()[k])))matches.push([b,key])
  }
  if(matches.length===1){
   const [b,key]=matches[0];
   board.value=b.name;board.onchange();mcu.value=name;refresh();socket.value=key;check();
   put(id+'Status','Pin match · verify board revision and socket. '+field('Status').textContent)
  }else if(matches.length>1)put(id+'Status','Several board revisions match. Confirm the board and socket manually.')
 }
}

function hardwareInventory(conf){
 const resolve=resolveBoardPins(conf),mcus=Object.keys(conf).filter(k=>k==='mcu'||k.startsWith('mcu ')).map(k=>k==='mcu'?'mcu':k.slice(4));
 const motors=Object.entries(conf).filter(([,v])=>v.step_pin&&v.dir_pin&&v.enable_pin);
 const lines=['MCUs: '+(mcus.join(', ')||'None found')];
 for(const [section,v] of motors){
  const configured=[v.step_pin,v.dir_pin,v.enable_pin].map(resolve);
  const mcu=bare(v.step_pin).includes(':')?bare(v.step_pin).split(':')[0]:'mcu';
  const matches=[];
  for(const b of boardCatalog.filter(x=>x.type==='UART'))for(const [socket] of Object.entries(b.sockets)){
   const pins=boardPinValues(b,socket,mcu,{dir:v.dir_pin});
   if([pins.step,pins.dir,pins.enable].map(resolve).every((x,i)=>x===configured[i]))matches.push(b.name+' '+socket);
  }
  lines.push(section+': '+[v.step_pin,v.dir_pin,v.enable_pin].join(' / ')+(matches.length?' · matches '+matches.slice(0,4).join(', '):''));
 }
 lines.push('Filament switches: '+(Object.keys(conf).filter(k=>k.startsWith('filament_switch_sensor ')).map(k=>k.slice(23)).join(', ')||'None found'));
 lines.push('Candidate macros: '+(Object.keys(conf).filter(k=>/^gcode_macro .*?(load|cut|park)/i.test(k)&&!/^gcode_macro _/i.test(k)).map(k=>k.slice(12)).slice(0,20).join(', ')||'None found'));
 lines.push('Choose MCU, board and revision to see potentially free sockets. Existing assignments are checked before pins are applied.');
 return lines.join('\n')
}
