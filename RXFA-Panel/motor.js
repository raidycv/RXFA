// The printer's toolhead motor is distinct from the RXFA manual stepper.
const motorNames={step_pin:'Extruder STEP',dir_pin:'Extruder DIR',enable_pin:'Extruder ENABLE',uart_pin:'Extruder UART'};
function motorMap(src,edit){
 const fields={},sections={},defs=new Set();let sec='';
 ensure(src.length<2000000&&!src.includes('\0')&&!/<html|<!doctype/i.test(src),'Unsupported configuration file.');
 const text=src.split('\n').map(line=>{
  if(/^#\*#.*SAVE_CONFIG/.test(line))sec='saved';
  const h=line.match(/^\s*\[([^\]]+)\]/);
  if(h){sec=h[1].trim().toLowerCase();if(sec==='extruder'||/^tmc\d+ extruder$/.test(sec)){ensure(!defs.has(sec),'Duplicate section '+sec);defs.add(sec)}return line}
  if(sec!=='extruder'&&!/^tmc\d+ extruder$/.test(sec))return line;
  const m=line.match(/^([ \t]*)(step_pin|dir_pin|enable_pin|uart_pin)([ \t]*[:=][ \t]*)([^#;\r]*?)([ \t]*(?:[#;].*)?\r?)$/i);
  if(!m)return line;
  const key=m[2].toLowerCase();if((key==='uart_pin')===(sec==='extruder'))return line;
  ensure(!Object.hasOwn(fields,key),'Ambiguous '+key);fields[key]=m[4];sections[key]=sec;
  return edit&&Object.hasOwn(edit,key)?m[1]+m[2]+m[3]+edit[key]+m[5]:line
 }).join('\n');
 ensure(fields.step_pin&&fields.dir_pin&&fields.enable_pin,'Select the file containing [extruder] with step_pin, dir_pin and enable_pin.');
 const ids=new Set();
 for(const k in fields){
  const v=edit?.[k]??fields[k];
  ensure(/^!?(?:[a-zA-Z0-9_-]+:)?[a-zA-Z0-9_]+$/.test(v)&&v.length<=72&&!(k==='uart_pin'&&v.startsWith('!')),'Invalid '+motorNames[k]);
  ensure(!ids.has(canonical(v)),'Extruder motor pins must be distinct.');ids.add(canonical(v))
 }
 return {fields,sections,text}
}
function motorGuard(conf,src,edit,rx){
 const {fields,sections}=motorMap(src,edit);
 const resolve=resolveBoardPins(conf);
 ensure(new Set(Object.values(edit).map(resolve)).size===Object.keys(edit).length,'Duplicate motor pin or alias.');
 for(const k in fields){
  ensure(conf[sections[k]]?.[k]===fields[k],'This file does not match the running '+k+'. Check the selected file and restart pending configuration first.');
  const v=edit[k];if(v===fields[k])continue;
  const m=bare(v).split(':');if(m.length>1&&m[0]!=='mcu')ensure('mcu '+m[0] in conf,'Unknown MCU '+m[0]);
  for(const [section,opts] of Object.entries(conf))for(const [opt,val] of Object.entries(opts)){
   if(!/(^|_)pins?$/.test(opt)||section===sections[k]&&opt===k)continue;
   ensure(!String(val).split(',').some(p=>resolve(p)===resolve(v)),'Pin already assigned in ['+section+'] '+opt)
  }
  if(rx)ensure(!Object.values(rxPins(rx).pins).some(p=>resolve(p)===resolve(v)),'Pin already assigned to RXFA.')
 }
}
let motorSrc='',motorFile='',motorValues={},motorOnline=false,motorBusy=false,motorConf=null,motorRX=null;
const motorPath=p=>p.split('/').map(encodeURIComponent).join('/');
const readMotorFile=p=>fileRequest('/server/files/config/'+motorPath(p));
function validMotorFile(p){
 return typeof p==='string'&&p.length<220&&p.split('/').every(x=>/^[a-zA-Z0-9_][a-zA-Z0-9_. -]*$/.test(x))&&/\.cfg$/i.test(p)&&!/(^|\/)RXFA\.cfg$/i.test(p)
}
let motorStage={defer:false};
async function saveMotorFile(path,src,vals,id,stage=null){
 ensure(validMotorFile(path),'Invalid config filename');
 const output=motorMap(src,vals).text;
 ensure(output!==src,'No changes.');
 const verify=async()=>{
  ensure(await readMotorFile(path)===src,'File changed outside the panel. Read it again.');
  const info=await getExisting();
  motorGuard(await beforeInstall(stage),src,vals,info.rx);
  ensure(!document.hidden,'Keep this page open.')
 };
 const backup=backupPath('extruder-'+id+'.bak');
 await verify();await writeVerified(backup,src);await verify();
 const pieces=path.split('/'),name=pieces.pop(),form=new FormData();
 form.append('root','config');if(pieces.length)form.append('path',pieces.join('/'));
 form.append('file',new Blob([output],{type:'application/octet-stream'}),name);
 await fileRequest('/server/files/upload',form);
 ensure(await readMotorFile(path)===output,'Extruder file read-back failed.');
 return backup
}
function motorReview(){
 $('motorSave').disabled=true;put('motorWarn','');
 try{
  const old=motorMap(motorSrc,motorValues).fields;
  const lines=Object.keys(old).filter(k=>motorValues[k]!==old[k]).map(k=>motorNames[k]+'  '+old[k]+' → '+motorValues[k]);
  put('motorChanges',motorFile+'\n'+(lines.join('\n')||'No unsaved changes'));
  if(motorOnline)motorGuard(motorConf,motorSrc,motorValues,motorRX);
  $('motorSave').disabled=!lines.length||motorBusy||(motorOnline&&!$('motorAck').checked)
 }catch(e){put('motorWarn',e.message)}
}
function motorShow(name,src,conf=null,rx=null){
 boardInputs.toolhead={};motorValues=motorMap(src).fields;motorFile=name;motorSrc=src;motorOnline=!!conf;motorConf=conf;motorRX=rx;
 $('motorFields').replaceChildren();$('motorAck').checked=false;$('motorAckLabel').hidden=!motorOnline;
 for(const [k,v] of Object.entries(motorValues)){
  const l=document.createElement('label'),input=document.createElement('input');
  boardInputs.toolhead[k]=input;l.textContent=motorNames[k];input.value=v;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label',motorNames[k]);
  input.title=motorNames[k]+' · Verify against the toolhead board diagram.';input.oninput=()=>{input.classList.toggle('edited',input.value.trim()!==v);motorValues[k]=input.value.trim();$('motorAck').checked=false;motorReview()};
  l.append(input);$('motorFields').append(l)
 }
 mountBoard('toolhead',{step:motorValues.step_pin},conf);
 put('motorSave',motorOnline?'Save motor pins':'Download edited file');motorReview()
}
function motorLock(v){
 motorBusy=v;$('toolheadPreset').inert=v;
 if(!v&&motorSrc)$('toolheadSocket').onchange();
 for(const k of ['motorClose','motorBrowse','motorList','motorLoad','motorSelect','motorSave','motorAck'])$(k).disabled=v;
 for(const i of $('motorFields').querySelectorAll('input'))i.disabled=v
}
function clearMotor(){
 $('toolheadPreset').hidden=true;motorSrc='';motorConf=motorRX=null;motorOnline=false;$('motorFields').replaceChildren();$('motorAckLabel').hidden=true;$('motorSave').disabled=true;
 put('motorChanges','');put('motorWarn','')
}
$('motorOpen').onclick=()=>{
 if(writing)return;
 clearMotor();$('motorPick').hidden=true;$('motorList').hidden=!['http:','https:'].includes(location.protocol);$('motorDialog').showModal()
};
$('motorDialog').oncancel=e=>{if(motorBusy)e.preventDefault()};
$('motorClose').onclick=()=>{if(!motorBusy){clearMotor();$('motorDialog').close()}};
$('motorBrowse').onclick=()=>{$('motorLocal').value='';$('motorLocal').click()};
$('motorLocal').onchange=async()=>{
 const f=$('motorLocal').files[0];if(!f||motorBusy)return;
 clearMotor();motorLock(true);
 try{ensure(f.size<2000000,'Choose an individual .cfg file.');const src=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());motorShow(f.name,src)}
 catch(e){put('motorWarn',e.message)}finally{motorLock(false);$('motorSave').disabled=true}
};
$('motorList').onclick=async()=>{
 if(!await confirmAction('Find extruder files?',location.host+' · List available configuration files. Select the file containing [extruder].','List files'))return;
 clearMotor();motorLock(true);$('motorPick').hidden=true;
 try{
  motorStage={defer:false};await beforeInstall(motorStage,true);const list=await request('/server/files/list?root=config');
  const paths=list.map(f=>f.path).filter(validMotorFile).sort();ensure(paths.length,'No compatible files found.');
  $('motorSelect').replaceChildren();
  for(const name of paths){const opt=document.createElement('option');opt.value=opt.textContent=name;$('motorSelect').append(opt)}
  if(paths.includes('printer.cfg'))$('motorSelect').value='printer.cfg';
  $('motorPick').hidden=false
 }catch(e){put('motorWarn',e.message)}finally{motorLock(false);$('motorSave').disabled=true}
};
$('motorSelect').onchange=clearMotor;
$('motorLoad').onclick=async()=>{
 const name=$('motorSelect').value;if(!validMotorFile(name))return;
 clearMotor();motorLock(true);
 try{const src=await readMotorFile(name),files=await getExisting();motorShow(name,src,await beforeInstall(motorStage,true),files.rx)}
 catch(e){put('motorWarn',e.message)}finally{motorLock(false);$('motorSave').disabled=true}
};
$('motorAck').onchange=motorReview;
$('motorSave').onclick=async()=>{
 if(motorBusy||!motorSrc)return;
 const next=motorMap(motorSrc,motorValues).text;
 if(!motorOnline){downloadConfig(motorFile,next);return}
 if(!$('motorAck').checked||!await confirmAction('Update extruder wiring?',location.host+'\n'+$('motorChanges').textContent+'\nThe selected file will be backed up first. Klipper restarts if idle.','Save pins'))return;
 const id=Date.now();motorLock(true);
 try{
  const backup=await saveMotorFile(motorFile,motorSrc,motorValues,id,motorStage);
  put('saved','Extruder pins verified in '+motorFile+'. Backup: '+backup+'. '+await restartAfterSave(!motorStage.defer));
  $('motorDialog').close();clearMotor();$('wiring').close();hardware=null
 }catch(e){clearMotor();put('motorWarn',e.message+' Check the selected file and '+backupPath('extruder-'+id+'.bak')+' before restarting.')}
 finally{motorLock(false);$('motorSave').disabled=true}
};
