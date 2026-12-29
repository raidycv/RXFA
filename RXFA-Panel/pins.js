// The embedded template is the unmodified RXFA release used to build this page.
const templateRX=__TEMPLATE__;
const stepSection='manual_stepper filament_feeder';
const wiringMap={
 step:['Step',stepSection,'step_pin'],
 dir:['Direction',stepSection,'dir_pin'],
 enable:['Enable',stepSection,'enable_pin'],
 uart:['TMC2209 UART','tmc2209 '+stepSection,'uart_pin'],
 servo:['Servo PWM','servo filament_grip','pin'],
 entry:['Feeder entry sensor','filament_switch_sensor loader_entry','switch_pin'],
 tool:['Sensor 1 · toolhead inlet','filament_switch_sensor material_0','switch_pin']
};
const pinLinks=[...Object.entries(wiringMap).map(([k,[,sec,key]])=>[k,sec,key]),['entry','gcode_button loader_print_insert','pin'],['tool',stepSection,'endstop_pin'],['shared','duplicate_pin_override','pins']];
const bare=s=>s.replace(/^[!^~]+/,'');
const canonical=s=>bare(s.trim()).toLowerCase().replace(/^mcu:/,'');
function ensure(ok,msg){if(!ok)throw Error(msg)}
function validatePins(p){
 const used=new Set();
 for(const [k,[name]] of Object.entries(wiringMap)){
  const v=p[k],prefix=v.match(/^[!^~]*/)[0];
  ensure(/^(?:[a-zA-Z0-9_-]+:)?[a-zA-Z0-9_]+$/.test(bare(v))&&v.length<=72,'Check the '+name+' pin name.');
  ensure((['entry','tool'].includes(k)?/^[~^]?!?$/:['step','enable','dir'].includes(k)?/^!?$/:/^$/).test(prefix),'Invalid prefix for '+name+'.');
  const id=canonical(v);ensure(!used.has(id),'Pin '+bare(v)+' is assigned to two different functions.');used.add(id)
 }
}
const switchPrefix='filament_switch_sensor ';
function validSwitch(name){
 return typeof name==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(name)&&name.toLowerCase()!=='loader_entry'
}
function linkedSwitch(src){
 const lines=src.match(/^variable_tool_sensor:.*$/gm)||[];
 if(!lines.length)return '';
 const name=lines[0].match(/^variable_tool_sensor: '([\w-]+)'$/)?.[1];
 ensure(lines.length===1&&validSwitch(name)&&!/^\[filament_switch_sensor material_0\]/mi.test(src),'Invalid RXFA sensor link.');
 const refs=[...src.matchAll(/printer\['filament_switch_sensor ([^']+)'\]/g)].map(m=>m[1]).filter(n=>n!=='loader_entry');
 ensure(refs.length&&refs.every(n=>n===name),'RXFA sensor and macro references disagree.');
 return name
}
function linkSwitch(src,name){
 ensure(validSwitch(name)&&!linkedSwitch(src),'Invalid switch selection.');
 const start=src.indexOf('[filament_switch_sensor material_0]');
 const end=src.indexOf('# ===',start);
 ensure(start>=0&&end>start,'Missing stock toolhead switch.');
 return (src.slice(0,start)+src.slice(end))
  .replace('[gcode_macro _AUTOLOADER]',"[gcode_macro _AUTOLOADER]\nvariable_tool_sensor: '"+name+"'")
  .replaceAll('filament_switch_sensor material_0',switchPrefix+name)
  .replace('# Must match the material_0 switch pin and polarity below.','# Shared with the existing toolhead switch in the printer configuration.')
  .replace('SENSOR=material_0','SENSOR='+name)
}
let selectedSwitch='';
function setupSwitch(){
 const picker=$('reuseTool'),input=boardInputs.feed.tool;
 const saved=linkedSwitch(prx);
 selectedSwitch=saved;
 const conf=hardware?.conf||{};
 const names=Object.keys(conf).filter(k=>k.startsWith(switchPrefix)&&validSwitch(k.slice(switchPrefix.length))&&typeof conf[k].switch_pin==='string').map(k=>k.slice(switchPrefix.length)).sort();
 const fixed=!!hardware?.rx&&!saved||!hardware;
 $('sensorChoice').hidden=!saved&&(!hardware||fixed||!names.length);
 input.readOnly=!!saved;
 if($('sensorChoice').hidden)return;
 const downstream=prx.match(/^variable_arrival_check: '([^']*)'/m)?.[1];
 const alternatives=names.filter(n=>n===saved||switchPrefix+n!==downstream&&n!=='rxfa_nozzle');
 presetOptions(picker,saved?[[saved,saved+' · existing switch'],...alternatives.filter(n=>n!==saved).map(n=>[n,'Use existing · '+n])]:[['','Create new · material_0',names.includes('material_0')],...alternatives.map(n=>[n,'Use existing · '+n])]);
 picker.disabled=fixed;
 picker.value=saved||(names.includes('material_0')?'material_0':'');
 let manual=pinDraft.tool;
 picker.onchange=()=>{
  if(!selectedSwitch)manual=pinDraft.tool;
  selectedSwitch=picker.value;
  input.readOnly=!!selectedSwitch;
  input.value=selectedSwitch?(hardware?conf[switchPrefix+selectedSwitch]?.switch_pin||'':pinDraft.tool):manual;
  put('sensorNote',selectedSwitch?(saved&&alternatives.length<=1?'Only one compatible existing switch found. To change its pin, edit the original Klipper sensor configuration.':'Uses the same pin for the feeder stop. Existing runout settings stay in place.'):'Enter the pin for a new toolhead switch.');
  input.oninput();
  if(hardware&&$('downstreamOn').onchange){$('ack').checked=false;previewPins()}
 };
 picker.onchange()
}
function rxPins(src,vals){
 if(vals)validatePins(vals);
 const prev=vals?rxPins(src).pins:null;
 parseConfig(src);
 const links=linkedSwitch(src)?pinLinks.filter(([,section])=>section!==switchPrefix+'material_0'):pinLinks;
 let sec='',seen=new Set(),pins={};
 const lines=src.split('\n').map(l=>{
  const h=l.match(/^\s*\[([^\]]+)\]/);
  if(h){sec=h[1].trim().toLowerCase();return l}
  const m=l.match(/^([ \t]*)(\w+)([ \t]*[:=][ \t]*)([^#;\r]*?)([ \t]*(?:[#;].*)?\r?)$/);
  if(!m)return l;
  const rule=links.find(([,s,key])=>s===sec&&key===m[2].toLowerCase());if(!rule)return l;
  const [k]=rule,id=sec+'/'+m[2].toLowerCase();
  ensure(!seen.has(id),'Duplicate pin field '+id);seen.add(id);
  if(k in pins)ensure(pins[k]===m[4],'Mismatched '+k+' sensor definitions. Resolve them first.');
  pins[k]=m[4];
  const value=vals?(k==='shared'?bare(vals.tool)+', '+bare(vals.entry):vals[k]):m[4];
  return !vals||k==='shared'&&bare(vals.entry)===bare(prev.entry)&&bare(vals.tool)===bare(prev.tool)?l:m[1]+m[2]+m[3]+value+m[5]
 });
 ensure(seen.size===links.length,'Expected the RXFA TMC2209 pin layout and its own duplicate_pin_override.');
 const shared=pins.shared.split(',').map(x=>x.trim()).sort();
 ensure(JSON.stringify(shared)===JSON.stringify([bare(pins.tool),bare(pins.entry)].sort()),'The override list contains other pins. Merge it manually before installing.');
 delete pins.shared;
 if(!vals)return {pins,text:src};
 const same=Object.keys(vals).every(k=>pins[k]===vals[k]);if(same)return {pins,text:src};
 const text=lines.join('\n').replace(/^# PC15 = loader switch \+ button\. EBB:PD0 = toolhead switch \+ feeder endstop\.(?=\r?$)/m,'# Entry is shared with the button. Toolhead is shared with the feeder endstop.');
 const check=rxPins(text).pins;
 ensure(Object.keys(vals).every(k=>check[k]===vals[k]),'Pin verification failed.');
 return {pins,text}
}
function includePlan(src){
 ensure(src&&src.length<=2000000&&!src.includes('\0')&&!/<html|<!doctype/i.test(src),'Choose a valid printer.cfg.');
 const newline=src.includes('\r\n')?'\r\n':'\n';
 const rows=src.split(/(?<=\n)/);let last=-1,exact=0,glob=false,stop=rows.length;
 const includes=[];
 for(let i=0;i<rows.length;i++){
  const l=rows[i].trim();
  if(/^#\*#.*SAVE_CONFIG/.test(l)){stop=i;break}
  if(!l||/^[;#]/.test(l))continue;
  ensure(!/^\[gcode_macro\s+_autoloader\]/i.test(l),'RXFA is already inline in printer.cfg. Separate it before installation.');
  ensure(!/^\[duplicate_pin_override\]/i.test(l),'Existing duplicate_pin_override in printer.cfg. Merge shared pins manually.');
  if(!/^\[include\s/i.test(l))continue;
  const m=l.match(/^\[include\s+(.+?)\]\s*(?:[#;].*)?$/i);
  ensure(m,'Cannot parse include on line '+(i+1));
  const f=m[1].trim().replace(/^(\.\/)+/,'');
  last=i;includes.push(l);
  if(f.toLowerCase()==='rxfa.cfg'){ensure(f==='RXFA.cfg','Check the filename case of the existing RXFA include.');exact++}
  else if(/\/rxfa\.cfg$/i.test(f))throw Error('RXFA is included from a different folder.');
  else if(!f.includes('/')&&/[*?\[]/.test(f)){
   ensure(!f.includes('['),'Review the root wildcard include manually.');
   const globRE=new RegExp('^'+Array.from(f,c=>c==='*'?'.*':c==='?'?'.':/[a-z0-9_-]/i.test(c)?c:'\\'+c).join('')+'$');
   ensure(!globRE.test('RXFA-123.bak')&&!globRE.test('printer-123.bak'),'Wildcard would load backup files. Narrow the include first.');
   if(globRE.test('RXFA.cfg')){ensure(!glob,'Overlapping RXFA wildcards.');glob=true}
  }
 }
 ensure(exact+Number(glob)<=1,'Multiple includes already load RXFA.cfg.');
 ensure(last>=0||rows.slice(0,stop).some(l=>/^\s*\[(printer|mcu)\]/i.test(l)),'No printer or MCU section found.');
 const add=!exact&&!glob;
 if(add){
  const i=last<0?stop:last+1;
  rows.splice(i,0,(i&&!rows[i-1].endsWith('\n')?newline:'')+'[include RXFA.cfg]'+newline)
 }
 return {text:rows.join(''),add,glob,preview:add?[...includes.slice(-3),'+ [include RXFA.cfg]'].join('\n'):glob?'Wildcard already includes RXFA.cfg.':'[include RXFA.cfg] already present.'}
}
const samplePrinter='[include Eddy_Tap_EBB_Gen2.cfg]\n[include EBB36_GEN2.cfg]\n[include macros.cfg]\n';
let openedRX=false;
let pmain=samplePrinter,prx=templateRX,hardware=null,localMain=false,choosing='',writing=false,pinDraft={},finished=false;
function pinGuard(conf,p,existing,sensor='',output=templateRX,previous=null){
 const planned=new Set([...output.matchAll(/^\[([^\]]+)\]/gm)].map(m=>m[1].toLowerCase()));
 const checkKey=output.match(/^variable_arrival_check: '([^']+)'/m)?.[1];
 const arrivalPin=arrivalPinIn(output);
 if(checkKey&&!(checkKey===arrivalSection&&arrivalPin))ensure(conf[checkKey]&&(checkKey.startsWith(switchPrefix)?conf[checkKey].switch_pin:conf[checkKey].variable_confirmed!=null),'Second arrival check missing. Read printer again.');
 if(sensor)ensure(validSwitch(sensor)&&conf[switchPrefix+sensor]?.switch_pin===p.tool,'Toolhead switch missing or changed. Read printer again.');
 const loaded=Object.keys(conf).some(s=>s.toLowerCase()==='gcode_macro _autoloader');
 ensure(!loaded||existing,'Another RXFA configuration is already active. Resolve its location first.');
 const resolve=resolveBoardPins(conf);
 const allPins=[...Object.values(p),...(arrivalPin?[arrivalPin]:[])];
 const used=new Set(allPins.map(resolve));
 ensure(used.size===allPins.length,'Duplicate pin or alias.');
 if(arrivalPin){
  ensure(validArrivalPin(arrivalPin),'Invalid downstream sensor pin.');
  const existingArrival=Object.keys(conf).find(k=>k.toLowerCase()===arrivalSection);
  ensure(!existingArrival||previous&&arrivalPinIn(previous),'Existing rxfa_nozzle switch is not owned by RXFA.');
 }
 for(const v of allPins){
  const [mc]=bare(v).split(':');if(bare(v).includes(':')&&mc!=='mcu')ensure(Object.hasOwn(conf,'mcu '+mc),'Unknown MCU '+mc+'. Use its exact configured name.')
 }
 for(const [section,options] of Object.entries(conf)){
  const name=section.toLowerCase();
  if(planned.has(name)&&!(sensor&&name===switchPrefix+'material_0')){
   if(name===arrivalSection&&arrivalPin){ensure(previous&&arrivalPinIn(previous),'Preserving existing downstream switch.');continue}
   if(['gcode_macro rxfa_handoff_status','gcode_macro _rxfa_print_step','gcode_macro _rxfa_seek_failed','gcode_macro _rxfa_seek_error'].includes(name))ensure(previous&&previous.toLowerCase().includes('['+name+']'),'Conflicting print handoff macro.');
   if(['gcode_macro _rxfa_evaluate_second','gcode_macro _rxfa_second_failed'].includes(name))ensure(previous&&previous.toLowerCase().includes('['+name+']'),'Conflicting downstream verification macro.');
   const newCommand=['rxfa_load_filament','rxfa_jog','_rxfa_jog_step','_rxfa_verify_second'].some(k=>name==='gcode_macro '+k);
   const upgrading=Object.entries(conf).some(([k,v])=>k.toLowerCase()==='gcode_macro _autoloader'&&v.variable_rxfa_controls==null);
   const nextNames=['gcode_macro _rxfa_check_unload','gcode_macro rxfa_apply_profile','gcode_macro rxfa_print_start','gcode_macro rxfa_print_cancel','gcode_macro rxfa_print_options','gcode_macro _rxfa_record','gcode_macro _rxfa_save_prefs','delayed_gcode _rxfa_restore_stats','gcode_macro _rxfa_grip_raise'];
   const newFeature=nextNames.includes(name)&&Object.entries(conf).some(([k,v])=>k.toLowerCase()==='gcode_macro _autoloader'&&v.variable_rxfa_profiles==null);
   const newCold=['gcode_macro _rxfa_start_retract','delayed_gcode _rxfa_retract_tick'].includes(name);
   const coldUpgrade=Object.entries(conf).some(([k,v])=>k.toLowerCase()==='gcode_macro _autoloader'&&v.variable_rxfa_cold_unload==null);
   ensure(existing&&loaded&&!(newCommand&&upgrading)&&!(newCold&&coldUpgrade)&&!newFeature,'Conflicting Klipper section ['+section+']. Resolve it first.');continue
  }
  for(const [k,v] of Object.entries(options)){
   if(sensor&&section===switchPrefix+sensor&&k==='switch_pin')continue;
   if(!/(^|_)pins?$/.test(k))continue;
   for(const item of String(v).split(','))ensure(!used.has(resolve(item)),'Pin already used by ['+section+'] '+k+'.')
  }
 }
 for(const k of ['pause_resume','respond','virtual_sdcard'])ensure(k in conf,'Missing ['+k+'] in the running configuration.')
}
async function beforeInstall(stage=null,preview=false,waits=8){
 ensure(!document.hidden&&!pending,'Keep this page open while installing.');
 const info=await request('/printer/info');
 ensure(info.state==='ready'&&info.config_file?.endsWith('/printer.cfg'),'Klipper must be ready and using printer.cfg.');
 const r=await request('/printer/objects/query?configfile=config&print_stats&pause_resume&virtual_sdcard&idle_timeout&gcode_macro%20_AUTOLOADER');
 const o=r.status,m=o?.[macro]?.active==null?null:o[macro],conf=o?.configfile?.config;
 if(preview){
  ensure(conf&&typeof conf==='object'&&Object.keys(conf).length,'Klipper did not return the active configuration.');
  return conf
 }
 const job=o?.print_stats?.state==='printing'||o?.print_stats?.state==='paused'||o?.pause_resume?.is_paused===true||o?.virtual_sdcard?.is_active===true;
 if(!job&&waits>0&&o.idle_timeout?.state==='Printing'&&['standby','complete','cancelled'].includes(o.print_stats?.state)&&(!m||m.active===0&&!m.service)){
  await new Promise(resolve=>setTimeout(resolve,500));
  return beforeInstall(stage,preview,waits-1)
 }
 if(stage&&job&&conf&&(!m||m.active===0&&!m.service)){stage.defer=true}
 else ensure(conf&&['standby','complete','cancelled'].includes(o.print_stats?.state)&&o.pause_resume?.is_paused===false&&o.virtual_sdcard?.is_active===false&&['Ready','Idle'].includes(o.idle_timeout?.state)&&(!m||m.active===0&&!m.service),'Wait until Klipper, the print job and RXFA are idle.');
 ensure(!Object.keys(conf).some(k=>k.toLowerCase()==='gcode_macro _autoloader')||m?.active===0,'Cannot confirm RXFA idle state.');
 return conf
}
async function getExisting(){
 const files=await request('/server/files/list?root=config');
 ensure(Array.isArray(files)&&files.some(f=>f.path==='printer.cfg'),'Missing printer.cfg in the config root.');
 const found=files.filter(f=>f.path.toLowerCase()==='rxfa.cfg');
 ensure(!found.length||found.length===1&&found[0].path===configName,'Resolve filename case conflicts before continuing.');
 const main=await getFile('printer.cfg'),rx=found.length?await getFile(configName):null;
 return {main,rx}
}
// Upgrade only if we can reproduce the whole file from the previous release.
const previousSensor82=__SENSOR82__;
const previousRX=__V067__, previous70=__V070__, previous71=__V071__, previous72=__V072__, previous73=__V073__, previous80=__V080__, previous81=__V081__,previous82=__V082__;
function migrateStock(raw,checkCurrent=false){
 if(!raw||(!checkCurrent&&raw.includes('variable_runout_commands:')))return checkCurrent?false:raw;
 const rx=raw.replaceAll('\r\n','\n');
 // Generated setup metadata, sensor-off settings and runout choices are not custom macros.
 const rev=rx.match(/^variable_rxfa_setup_revision: (\d+)$/m);
 const clean=restoreActions(rev?rx.replace(rev[0]+'\n',''):rx);
 const sensorPin=arrivalPinIn(clean);
 let base=sensorPin?clean.replace(managedArrival(sensorPin),''):clean;
 // Pin setup remembers the old Sensor 2 selection while verification is disabled.
 // Recognize only the exact generated marker and only while the actual check is empty.
 const saved=base.match(/^# RXFA saved downstream: ((?:filament_switch_sensor|gcode_macro) [A-Za-z0-9_-]+)\n(?=variable_arrival_check: ''$)/m);
 if(saved)base=base.replace(saved[0],'');
 const inletOff=base.includes('variable_rxfa_inlet_off: 1');
 if(inletOff){
  const enabled=inletMode(base,true);
  // Never discard a customized lockout or guess at the disabled configuration.
  if(inletMode(enabled,false)!==base)return checkCurrent?false:raw;
  base=enabled;
 }
 let migrated=migrateKnown(base,checkCurrent);
 if(checkCurrent)return migrated===true;
 if(migrated===base)return raw;
 if(saved)migrated=migrated.replace(/^variable_arrival_check: ''$/m,saved[0]+"variable_arrival_check: ''");
 if(inletOff)migrated=inletMode(migrated,false);
 if(sensorPin)migrated=migrated.trimEnd()+'\n'+managedArrival(sensorPin);
 const choices=runoutSources.map(k=>rx.match(new RegExp('^# RXFA action '+k+' (.+)$','m'))?.[1]);
 if(choices.some(Boolean))migrated=applyActions(migrated,choices,[],linkedSwitch(migrated));
 return rev?stampPinSetup({out:migrated,rx},Number(rev[1])).out:migrated
}
function migrateKnown(rx,checkCurrent=false){
 if(!rx||(!checkCurrent&&rx.includes('variable_runout_commands:')))return rx;
 const arrival=rx.match(/^variable_arrival_check: '([^']*)'/m)?.[1]||'';
 const {v,start}=parseConfig(rx),pins=rxPins(rx).pins,sensor=linkedSwitch(rx);
 function reproduce(template){
  const old=parseConfig(template);
  const changes=Object.fromEntries(Object.entries(v).filter(([k,x])=>old.v[k]!==x));
  if(!template.includes('variable_unload_min:'))delete changes.unload_min;
  if(start!==old.start)changes.initial_angle=start;
  let out=rxPins(parseConfig(template,changes).text,pins).text;
  out=out.replace(/^variable_arrival_check: '[^']*'/m,"variable_arrival_check: '"+arrival+"'");
  for(const line of rx.match(/^variable_(?:arrival_advance|arrival_invoke|load_hook|unload_hook|cut_hook|park_hook|cool_seconds|after_job|auto_insert|auto_prepare|insert_delay|stats_store|start_mode|cancel_release): .*$/gm)||[]){
   out=out.replace(new RegExp('^'+line.split(':')[0]+': .*$','m'),()=>line)
  }
  // Preserve additional numeric tuning only on templates that define the same fields.
  for(const line of rx.match(/^(?:variable_(?:reset_ms|settle_ms|load_accel|feed_accel|handoff_accel|unload_accel|heat_wait_seconds)|rotation_distance|microsteps|full_steps_per_rotation|run_current|hold_current|sense_resistor|maximum_servo_angle|minimum_pulse_width|maximum_pulse_width): [0-9]+(?:\.[0-9]+)?$/gm)||[]){
   const field=new RegExp('^'+line.split(':')[0]+': [0-9]+(?:\\.[0-9]+)?$','gm');
   if(out.match(field)?.length===1&&templateRX.match(field)?.length===1)out=out.replace(field,()=>line)
  }
  return sensor?linkSwitch(out,sensor):out
 }
 // Compare equivalent decimal spellings only for known, editable numeric fields.
 const normalize=text=>text.split('\n').map(l=>l.trimEnd().replace(
  /^(variable_([a-z_]+)|initial_angle): (-?\d+)\.(\d+)$/,
  (line,key,name,whole,fraction)=>{
   if(key!=='initial_angle'&&!Object.hasOwn(defaults,name))return line;
   const part=fraction.replace(/0+$/,'');
   return key+': '+whole+(part?'.'+part:'')
  })).filter(Boolean).join('\n');
 const comparable=normalize(rx);
 if(checkCurrent)return normalize(reproduce(templateRX))===comparable;
 if(rx.includes('variable_rxfa_print_prefs: 1')){
  if(rx.includes('variable_manual_reload:')){
   if(rx.includes('variable_park_reinsert:'))return normalize(reproduce(__BEFORERUNOUTCOMMANDS__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_entry_reload:'))return normalize(reproduce(__BEFOREREINSERT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_handoff_diagnostics:'))return normalize(reproduce(__BEFOREENTRYRELOAD__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_runout_guard:'))return normalize(reproduce(__BEFOREHANDOFFDIAGNOSTICS__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_continuous_park:'))return normalize(reproduce(__BEFORERUNOUTGUARD__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_end_cut_option:'))return normalize(reproduce(__BEFORECONTINUOUSPARK__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_immediate_end:'))return normalize(reproduce(__BEFOREOPTIONALCUT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_end_retry:'))return normalize(reproduce(__BEFOREIMMEDIATE__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_unload_restored:'))return normalize(reproduce(__BEFOREENDJOB__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_direct_unload:'))return normalize(reproduce(__BEFOREUNLOADRESTORE__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_direct_start:'))return normalize(reproduce(__BEFOREDIRECTUNLOAD__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_fast_heat:'))return normalize(reproduce(__BEFOREDIRECT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_smooth_handoff:'))return normalize(reproduce(__BEFOREFASTHEAT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_step_heat_wait:'))return normalize(reproduce(__BEFORESMOOTH__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_final_heat_wait:'))return normalize(reproduce(__BEFORESTEPWAIT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_print_heat_wait:'))return normalize(reproduce(__BEFOREFINALWAIT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_auto_handoff:'))return normalize(reproduce(__BEFOREPRINTHEATWAIT__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_cold_handoff:'))return normalize(reproduce(__BEFOREAUTOHANDOFF__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_stable_seconds:'))return normalize(reproduce(__BEFORECOLDHANDOFF__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_handoff_tolerance:'))return normalize(reproduce(__BEFORELOAD__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_seek_details: 1'))return normalize(reproduce(__BEFORETOLERANCE__))===comparable?reproduce(templateRX):rx;
   if(rx.includes('variable_optional_handoff:'))return normalize(reproduce(__BEFORESEEK__))===comparable?reproduce(templateRX):rx;
   const previousRequired=__REQUIRED_SECOND__;
   if(rx.includes('variable_shared_precut:'))return normalize(reproduce(previousRequired))===comparable?reproduce(templateRX):rx;
   const priorShared=previousRequired.replace('variable_shared_precut: 1\n','').replace("HOMED={0 if params.PRECUT|default('0') == '1' else 1}",'HOMED=1');
   if(rx.includes('variable_retract_direction_fix:'))return normalize(reproduce(priorShared))===comparable?reproduce(templateRX):rx;
   const priorDirection=priorShared.replace('variable_retract_direction_fix: 1\n','').replace('MOVE={0 - n} SPEED={speed} ACCEL={s.unload_accel}', 'MOVE={-n} SPEED={speed} ACCEL={s.unload_accel}');
   if(rx.includes('variable_cold_trace:'))return normalize(reproduce(priorDirection))===comparable?reproduce(templateRX):rx;
   const previous=priorDirection.replace('variable_cold_trace: 1\n','').replace("or (op == 'TRACE2' and (not e.can_extrude","or not e.can_extrude").replace('e.target)|abs > 4)) %}\n            {action_raise_error("Check grip','e.target)|abs > 4 %}\n            {action_raise_error("Check grip');
   return normalize(reproduce(previous))===comparable?reproduce(templateRX):rx
  }
  const beforePark=__PREPARK__;
  const prior=beforePark.replace(/^.*(?:variable_stats_base:|set baseline = |baseline\.update\(|VARIABLE=stats_base ).*\n/gm,'');
  return [__BEFOREMANUAL__,beforePark,prior].some(t=>normalize(reproduce(t))===comparable)?reproduce(templateRX):rx
 }
 return [previousRX,previous70,previous71,previous72,previous73,previous80,previous81,previous82,previousSensor82,__STAGE82__,__MIN82__,__TRACE82__,__HOME82__,__HOME09__,__CUT09__,__REV09__,__PRELOAD09__,__BEFORELIMIT__,__SLOW09__,__V091__,__V092__].some(t=>normalize(reproduce(t))===comparable)?reproduce(templateRX):rx
}
const arrivalSection='filament_switch_sensor rxfa_nozzle';
function managedArrival(pin){return '\n# RXFA managed downstream sensor\n['+arrivalSection+']\nswitch_pin: '+pin+'\npause_on_runout: False\n'}
function arrivalPinIn(src){
 const m=src.match(/\n# RXFA managed downstream sensor\n\[filament_switch_sensor rxfa_nozzle\]\nswitch_pin: ([^\n]+)\npause_on_runout: False\n/);
 return m?.[1]||''
}
function validArrivalPin(v){
 return typeof v==='string'&&v.length<=72&&/^[~^]?!?(?:[A-Za-z0-9_-]+:)?[A-Za-z0-9_]+$/.test(v)
}
function inletMode(src,on){
 const marker='variable_rxfa_inlet_off: 1';
 if(on===!src.includes(marker))return src;
 if(on)return src.replace('if s.auto_insert and not s.rxfa_inlet_off %}','if s.auto_insert %}').replace(marker+'\n','').replace(/^    \{action_raise_error\("RXFA Sensor 1 is off"\)\}\n/gm,'').replace("if running and params.SOURCE|default('') != 'toolhead' %}","if running %}");
 const targets=['RXFA_LOAD_FILAMENT','RXFA_UNLOAD_FILAMENT','RXFA_JOG','RXFA_PARK','RXFA_GRIP_TIP','RXFA_PREHEAT_FINISH','FINISH_FILAMENT_LOAD','RXFA_PRINT_START','a_Reload','RXFA_SERVICE','RXFA_CUT','_RXFA_INSERT','_RXFA_END_JOB'];
 let section='', count=0;
 const out=src.split('\n').map(line=>{
  if(line.startsWith('['))section=line.match(/^\[(?:gcode_macro|delayed_gcode) ([^\]]+)\]/)?.[1];
  if(line==='[gcode_macro _AUTOLOADER]')return line+'\n'+marker;
  if(section==='gcode_button loader_print_insert')return line.replace('if s.auto_insert %}','if s.auto_insert and not s.rxfa_inlet_off %}');
  if(section==='_RXFA_RUNOUT')return line.replace('if running %}',"if running and params.SOURCE|default('') != 'toolhead' %}");
  if(targets.includes(section)&&line==='gcode:'){
   if(['RXFA_LOAD_FILAMENT','RXFA_UNLOAD_FILAMENT'].includes(section))count++;
   return line+'\n    {action_raise_error("RXFA Sensor 1 is off")}';
  }
  return line
 }).join('\n');
 ensure(count===2&&out.includes(marker),'Upgrade RXFA.cfg before switching off Sensor 1.');
 return out
}
const runoutSources=['loader','toolhead','nozzle'];
const runoutDefault=key=>key==='nozzle'?'none':'pause';
function readAction(key){
 const mode=$('actionMode_'+key)?.value||runoutDefault(key);
 if(mode==='none')return key==='nozzle'?'':'@none';
 if(mode==='pause')return key==='nozzle'?'PAUSE':'';
 const value=($('action_'+key)?.value||'').trim().toUpperCase();
 return value&&value!=='@NONE'?value:'@missing'
}
function readActions(){return runoutSources.map(readAction)}
function displayAction(key,value){
 const mode=value==='@none'?'none':value==='PAUSE'?'pause':value?'custom':runoutDefault(key);
 $('actionMode_'+key).value=mode;
 $('action_'+key).value=mode==='custom'?value:'';
 $('actionWrap_'+key).hidden=mode!=='custom';
}
function restoreActions(src,fill=false){
 for(const key of runoutSources){
  const marker='# RXFA action '+key+' ';
  const value=src.split('\n').find(line=>line.startsWith(marker))?.slice(marker.length)||'';
  if(fill)displayAction(key,value);
  if(!value)continue;
  const block=actionBlock(key,value,src.includes("variable_runout_guard: 1"));
  ensure(src.includes(block)||src.includes(block.replace("{% if printer.","{% if false and printer.")),'Runout block edited. Review RXFA.cfg before changing actions.');
  src=src.replace(src.includes(block)?block:block.replace("{% if printer.","{% if false and printer."),key==='nozzle'?'':'    _RXFA_RUNOUT SOURCE='+key)
 }
 return src
}
function actionBlock(key,value,guard=true){
 if(value==='@none')return '# RXFA action '+key+' @none\n'+(key==='nozzle'?'runout_gcode:\n':'')+
  "    {% set rxfa_runout_disabled = true %}"+(key==='nozzle'?'\n':'');
 ensure(/^[A-Z_][A-Z0-9_]{0,63}$/.test(value)&&!/^_?RXFA/.test(value),'Choose a single existing Klipper macro name, such as CHANGE_SPOOL.');
 return '# RXFA action '+key+' '+value+'\n'+(key==='nozzle'?'runout_gcode:\n':'')+
 "    {% if printer.print_stats.state == 'printing' and not printer.pause_resume.is_paused"+(guard?" and not printer['gcode_macro _AUTOLOADER'].suppress_runout and printer['gcode_macro _AUTOLOADER'].active != 2":"")+" %}\n    "+value+"\n    {% endif %}"+(key==='nozzle'?'\n':'')
}
function applyActions(out,actions,changes,external){
 for(const [i,key] of runoutSources.entries()){
  const value=actions[i];
  if(i===1&&external||i===2&&!arrivalPinIn(out)){
   if(value)changes.push(key+' · external or absent switch, original settings retained');
   continue
  }
  const disabled=i===1&&out.includes('variable_rxfa_inlet_off: 1')||i===2&&!out.includes("variable_arrival_check: '"+arrivalSection+"'");
  if(!value){
   changes.push(key+' runout · '+(i===2?'No action':'PAUSE')+(disabled?' (disabled)':''));
   continue
  }
  const target=i===2?managedArrival(arrivalPinIn(out)):'    _RXFA_RUNOUT SOURCE='+key;
  ensure(out.split(target).length===2,'Check the existing '+key+' runout handler.');
  const block=actionBlock(key,value,out.includes("variable_runout_guard: 1"));
  out=out.replace(target,(i===2?target:'')+(disabled?block.replace('{% if printer.', '{% if false and printer.'):block));
  changes.push(key+' runout · '+(value==='@none'?'No action':value)+(disabled?' (disabled)':''))
 }
 return out
}
function makePlan(main,rx,p,sensor=rx?linkedSwitch(rx):'',arrival=null,options=null,arrivalOpts=null,actions=null){
 const plan=includePlan(main),src=migrateStock(rx)??templateRX;
 validatePins(p);
 const oldSensor=linkedSwitch(src);
 if(rx&&sensor!==oldSensor)ensure(oldSensor&&validSwitch(sensor),'Existing RXFA sensor ownership must be preserved. Choose another existing switch.');
 let out=restoreActions(rxPins(src,p).text);
 if(sensor&&!rx)out=linkSwitch(out,sensor);
 if(rx&&sensor!==oldSensor){
  ensure(oldSensor&&sensor!=='rxfa_nozzle','Choose an existing inlet sensor, not the downstream sensor.');
  out=out.replace("variable_tool_sensor: '"+oldSensor+"'","variable_tool_sensor: '"+sensor+"'").replaceAll("printer['"+switchPrefix+oldSensor+"']","printer['"+switchPrefix+sensor+"']");
  out=out.replaceAll('SENSOR='+oldSensor+'\n','SENSOR='+sensor+'\n');
 }
 ensure(linkedSwitch(out)===sensor&&rxPins(out).pins.tool===p.tool,'Check toolhead switch mapping.');
 if(arrivalOpts?.inlet!==undefined)out=inletMode(out,arrivalOpts.inlet);
 if(arrivalOpts?.preserveOff){
  const old=out.match(/^variable_arrival_check: '([^']*)'/m)?.[1];
  if(old)out=out.replace(/^variable_arrival_check: .*$/m,"# RXFA saved downstream: "+old+"\nvariable_arrival_check: ''");
  arrival=null
 }else if(arrivalOpts?.advance!==undefined){
  out=out.replace(/^# RXFA saved downstream: .*\n/m,'');
  ensure(out.includes('variable_arrival_invoke:'),'Upgrade the stock RXFA macros or merge custom macros before adding the downstream sensor.');
  const oldPin=arrivalPinIn(out),pin=arrivalOpts.pin||'';
  if(oldPin&&pin!==oldPin)out=out.replace(managedArrival(oldPin),'\n');
  if(pin){
   ensure(validArrivalPin(pin)&&!Object.values(p).some(x=>canonical(x)===canonical(pin)),'Check the downstream sensor pin and avoid sharing other RXFA pins.');
   if(!oldPin||pin!==oldPin){ensure(!out.includes('['+arrivalSection+']'),'Existing downstream switch section is not managed by RXFA.');out=out.trimEnd()+'\n'+managedArrival(pin)}
   arrival=arrivalSection
  }
  const mm=Number(arrivalOpts.advance),invoke=arrivalOpts.invoke?1:0;
  ensure(Number.isFinite(mm)&&mm>=0&&mm<=50,'Verification advance must be 0–50 mm.');
  ensure(!invoke||/^gcode_macro [A-Za-z][A-Za-z0-9_]*$/.test(arrival||'')&&!/^(RXFA|_RXFA|AUTOLOADER|_AUTOLOADER|FEEDER_|FINISH_FILAMENT_LOAD|A_RELOAD)/i.test(arrival.slice(12)),'Choose a separate synchronous verification macro.');
  out=out.replace(/^variable_arrival_advance: .*$/m,'variable_arrival_advance: '+(arrival?mm:0)).replace(/^variable_arrival_invoke: .*$/m,'variable_arrival_invoke: '+(arrival?invoke:0));
 }
 if(arrival!==null){
  if(arrival)out=out.replace(/^# RXFA saved downstream: .*\n/m,'');
  ensure(!arrival||/^(filament_switch_sensor|gcode_macro) [a-zA-Z0-9_-]+$/.test(arrival),'Invalid arrival check.');
  ensure(!arrival||![switchPrefix+(sensor||'material_0'),entryKey].includes(arrival),'Choose a different second sensor.');
  out=out.replace(/^variable_arrival_check: '[^']*'/m,"variable_arrival_check: '"+arrival+"'");
 }
 const pinChanges=rxPins(src).pins;
 const changes=Object.keys(p).filter(k=>p[k]!==pinChanges[k]).map(k=>wiringMap[k][0]+'  '+pinChanges[k]+' → '+p[k]);
 if(options)for(const [key,value] of Object.entries(options)){
  const pattern=new RegExp('^variable_'+key+': .*$', 'm');
  const line='variable_'+key+': '+(typeof value==='number'?value:"'"+value+"'");
  ensure(pattern.test(out),'Upgrade the RXFA macros before changing cycle settings.');
  if(out.match(pattern)[0]!==line)changes.push(line);
  out=out.replace(pattern,line)
 }
 if(rx&&src!==rx)changes.unshift('Upgrade stock RXFA macros · preserve pins, tuning and sensor configuration');
 if(arrivalOpts?.inlet===false)changes.unshift('Sensor 1 off · automatic motion locked');
 if(arrivalOpts?.preserveOff)changes.unshift('Sensor 2 off · verification skipped');
 if(arrival)changes.unshift('Before purge · '+arrival);
 if(oldSensor&&sensor!==oldSensor)changes.unshift('Sensor 1: '+oldSensor+' → '+sensor+' · old sensor unchanged');
 if(sensor)changes.unshift('Reuse '+sensor+' · '+p.tool+' · keep existing runout settings');
 out=applyActions(out,actions||runoutSources.map(k=>src.match(new RegExp("^# RXFA action "+k+" (.+)$","m"))?.[1]),changes,sensor);
 return {...plan,main,rx,out,sensor,p:{...p},changes,update:out!==rx}
}
async function deploy(plan,id,report,stage=null){
 const backups=[];
 async function checkCurrent(expected){
  const files=await getExisting();
  ensure(files.main===plan.main&&files.rx===expected,'Files changed. Read the printer again before installing.');
  const conf=await beforeInstall(stage);pinGuard(conf,plan.p,plan.rx!==null&&!plan.add,plan.sensor,plan.out,plan.rx);
  ensure(!document.hidden,'Keep the page open.')
 }
 await checkCurrent(plan.rx);
 for(const [name,text] of [['printer',plan.main],['RXFA',plan.rx]]){
  if(text===null)continue;
  const backup=backupPath(name+'-'+id+'.bak');
  report('Backing up '+backup);await writeVerified(backup,text);backups.push(backup)
 }
 await checkCurrent(plan.rx);
 if(plan.update){report('Writing and verifying RXFA.cfg…');await writeVerified(configName,plan.out)}
 if(plan.add){
  await checkCurrent(plan.out);
  report('Adding the include to printer.cfg…');await writeVerified('printer.cfg',plan.text)
 }
 const end=await getExisting();
 ensure(end.main===plan.text&&end.rx===plan.out,'Final file check failed. Inspect both files before restarting.');
 return backups
}
function pinLock(v){
 $('runoutSettings').inert=v;
 $('sensorControls').inert=v;$('cycleSettings').inert=v;$('arrivalWrap').inert=v;$('sensorChoice').inert=v;$('pinSettings').disabled=v;$('feedPreset').inert=v;
 writing=v;
 for(const id of ['motorOpen','pinClose','inspect','chooseRX','choosePrinter','getRx','getMain','installPins','ack'])$(id).disabled=v;
 for(const input of $('pinFields').querySelectorAll('input'))input.disabled=v
}
function previewPins(){
 if(writing||finished)return;
 put('pinError','');put('pinPreview','');
 $('installPins').disabled=$('getMain').disabled=$('getRx').disabled=true;
 try{
  if(Object.values(pinDraft).some(v=>!v)){
   put('pinPreview',includePlan(pmain).preview);
   put('pinError','Complete all seven pins before saving.');return
  }
  const plan=makePlan(pmain,hardware?hardware.rx:openedRX?prx:null,pinDraft,selectedSwitch,arrivalChoice(),cycleOptions(),arrivalOptions(),readActions());
  if(hardware)pinGuard(hardware.conf,pinDraft,plan.rx!==null&&!plan.add,plan.sensor,plan.out,plan.rx);
  const summary=hardware?(plan.rx===null?'Create RXFA.cfg':plan.update?'Update RXFA.cfg':'Keep RXFA.cfg'):'Offline preview';
  put('pinPreview',[summary,...plan.changes,plan.preview].join('\n'));
  if(hardware&&!plan.update&&!plan.add)put('pinNote','RXFA.cfg and its include already exist. Verify the active printer, then restart Klipper when idle if the macros are missing.');
  else if(hardware)put('pinNote','Verify all seven pins, driver current and servo travel before installing. Restart only when idle.');
  $('getRx').disabled=false;$('getMain').disabled=!localMain&&!hardware;
  $('installPins').disabled=!hardware||!$('ack').checked||(!plan.add&&!plan.update)
 }catch(e){put('pinError',e.message)}
}
function setupRunoutMacros(conf){
 const names=conf?printerMacroNames(conf).filter(n=>n!=='PAUSE'&&n.length<=64):[];
 for(const key of runoutSources){
  const input=$('action_'+key),pick=$('macroPick_'+key),saved=input.value;
  input.hidden=!!conf;
  pick.hidden=!conf;
  $('actionLabel_'+key).htmlFor=(conf?'macroPick_':'action_')+key;
  if(!conf)continue;
  const options=[['',names.length?'Select macro':'No compatible macros found'],...names.map(n=>[n,n])];
  if(saved&&!names.includes(saved))options.push([saved,'Saved · '+saved+' (not listed)']);
  presetOptions(pick,options);
  pick.value=saved;
  pick.onchange=()=>{input.value=pick.value;input.oninput()};
 }
}
function showPins(){
 restoreActions(prx||'',true);
 for(const key of runoutSources){
  $('actionMode_'+key).onchange=()=>{
   $('actionWrap_'+key).hidden=$('actionMode_'+key).value!=='custom';
   $('ack').checked=false;previewPins()
  };
  $('action_'+key).oninput=()=>{$('ack').checked=false;previewPins()};
 }
 setupRunoutMacros(hardware?.conf);
 $('manualPins').open=true;
 for(const id of ['runoutSettings','ptfeSettings','cycleSettings'])$(id).open=false;
 $('detectedHardware').hidden=!hardware?.conf;
 $('detectedHardware').open=!!hardware?.conf;
 if(hardware?.conf)put('hardwareSummary',hardwareInventory(hardware.conf));

 finished=false;$('feedPreset').inert=false;
 pinDraft=(hardware?hardware.rx:openedRX)?rxPins(prx).pins:Object.fromEntries(Object.keys(wiringMap).map(k=>[k,'']));
 boardInputs.feed={};$('ack').checked=false;
 put('pinSource',hardware?'Printer / '+location.host:'Offline / Pin setup');
 put('pinNote',hardware?(hardware.rx===null?'New installation. Choose a motor socket and check the servo and switch pins.':'Existing RXFA.cfg loaded. Review the proposed changes before saving.'):localMain?'Local printer.cfg selected. Downloads only.':'Sample includes below. Open your printer.cfg to preview your own file.');
 $('inspect').hidden=!['http:','https:'].includes(location.protocol);
 $('choosePrinter').hidden=$('chooseRX').hidden=!!hardware;
 $('installPins').hidden=$('ackLabel').hidden=!hardware;
 $('getMain').hidden=!localMain&&!hardware;
 $('pinFields').replaceChildren();
 for(const [k,[label]] of Object.entries(wiringMap)){
  if(k==='step'||k==='entry'){const head=document.createElement('h3');head.textContent=k==='step'?'RXFA feeder motor & servo':'Filament sensors';$('pinFields').append(head)}
  const l=document.createElement('label'),input=document.createElement('input');l.textContent=label;
  boardInputs.feed[k]=input;input.value=pinDraft[k];input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label',label);
  const initial=input.value;input.title=label+' · Verify the MCU name, pin and polarity against the board diagram.';input.oninput=()=>{input.classList.toggle('edited',input.value.trim()!==initial);pinDraft[k]=input.value.trim();$('ack').checked=false;previewPins();$('feedSocket').onchange?.()};
  l.append(input);$('pinFields').append(l)
 }
 mountBoard('feed',pinDraft,hardware?.conf);
 setupSwitch();setupArrival();setupSensorControls();
 previewPins()
}
$('pinSettings').onclick=()=>{
 if(busy||pending)return;
 if(!lock&&describe()){put('warning','Save or undo your changes before opening Pin setup.');return}
 $('settings').close();startPins()
};
function startPins(){
 if(pending||busy||writing)return;
 openedRX=false;hardware=null;localMain=false;pmain=samplePrinter;prx=templateRX;showPins();$('wiring').showModal()
}
$('pinOpen').onclick=startPins;
$('pinClose').onclick=()=>{if(!writing){hardware=null;pmain=samplePrinter;prx=templateRX;$('wiring').close()}};
$('wiring').oncancel=e=>{if(writing)e.preventDefault();else hardware=null};
for(const [id,name] of [['choosePrinter','printer.cfg'],['chooseRX',configName]])$(id).onclick=()=>{
 choosing=name;$('localPinFile').value='';$('localPinFile').click()
};
$('localPinFile').onchange=async()=>{
 const f=$('localPinFile').files[0];if(!f||writing||hardware)return;
 try{
  ensure(f.size<=2000000,'Choose an individual .cfg file.');
  const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());
  if(hardware||writing||!$('wiring').open)return;
  if(choosing==='printer.cfg'){
   ensure(!/^\s*\[gcode_macro _AUTOLOADER\]/mi.test(raw),'Choose printer.cfg, not RXFA.cfg.');
   includePlan(raw);pmain=raw;localMain=true;$('getMain').hidden=false;put('pinNote','Local printer.cfg selected. Downloads only.');previewPins()
  }else{rxPins(raw);openedRX=true;prx=raw;showPins();put('pinNote','Pins loaded from your RXFA file. Downloads only.')}
 }catch(e){put('pinError',e.message)}
};
function downloadConfig(name,text){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('getRx').onclick=()=>downloadConfig(configName,makePlan(pmain,hardware?hardware.rx:openedRX?prx:null,pinDraft,selectedSwitch,arrivalChoice(),cycleOptions(),arrivalOptions(),readActions()).out);
$('getMain').onclick=()=>downloadConfig('printer.cfg',includePlan(pmain).text);
$('inspect').onclick=async()=>{
 if(writing||pending)return;
 if(!await confirmAction('Read printer files?',location.origin+' · Read printer.cfg and RXFA.cfg if present. This replaces unsaved pin edits. No files are written.','Read files'))return;
 pinLock(true);put('pinError','Checking Klipper and configuration files…');
 try{
  const stage={defer:false},conf=await beforeInstall(stage,true),files=await getExisting();
  includePlan(files.main);rxPins(files.rx??templateRX);
  const loaded=migrateStock(files.rx)??templateRX;hardware={...files,conf,stage};pmain=files.main;prx=loaded;pinLock(false);showPins()
 }catch(e){pinLock(false);finished=false;if(hardware){hardware=null;pmain=samplePrinter;prx=templateRX;openedRX=localMain=false;showPins()}else{$('feedSocket').onchange?.();previewPins()}put('pinNote','Printer read failed. Retry Read printer or preview motor pins offline. No changes saved.');put('pinError',e.message)}
};
// A saved setup revision is exposed by Klipper only after loading the new file.
function stampPinSetup(plan,revision){
 ensure(Number.isSafeInteger(revision)&&revision>0,'Invalid setup revision.');
 const header=/^\[gcode_macro _AUTOLOADER\][ \t]*\r?$/gmi;
 const matches=[...plan.out.matchAll(header)];
 ensure(matches.length===1,'Missing or duplicate RXFA macro section.');
 const start=matches[0].index+matches[0][0].length;
 const remaining=plan.out.slice(start),nl=remaining.startsWith('\n')&&matches[0][0].endsWith('\r')?'\r\n':'\n';
 const end=remaining.search(/^[ \t]*\[[^\r\n]+\]/m);
 const body=end<0?remaining:remaining.slice(0,end);
 const line='variable_rxfa_setup_revision: '+revision;
 const updated=/^variable_rxfa_setup_revision: [^\r\n]*(?=\r?$)/m.test(body)?
  body.replace(/^variable_rxfa_setup_revision: [^\r\n]*(?=\r?$)/m,line):'\n'+line+(nl==='\r\n'?'\r':'')+body;
 const out=plan.out.slice(0,start)+updated+(end<0?'':remaining.slice(end));
 return {...plan,out,update:out!==plan.rx}
}
async function waitForPinActivation(revision,report,attempts=60,wait=()=>new Promise(resolve=>setTimeout(resolve,1000)),expected={}){
 let last='Waiting for Klipper to reconnect.';
 const deadline=Date.now()+60000;
 for(let i=0;i<attempts&&Date.now()<deadline;i++){
  if(i)await wait();
  try{
   const info=await request('/printer/info');
   if(['error','shutdown'].includes(info.state))return {ready:false,message:'Klipper configuration error: '+(info.state_message||'Check the printer console.')};
   if(info.state==='ready'){
    const result=await request('/printer/objects/query?webhooks&gcode_macro%20_AUTOLOADER');
    const running=result.status?.[macro];
    if(result.status?.webhooks?.state==='ready'&&running?.rxfa_setup_revision===revision){
     const mismatch=Object.keys(expected).filter(k=>k!=='initial_angle'&&Number(running[k])!==expected[k]);
     if(mismatch.length)return {ready:false,message:'Saved, but these running values differ: '+mismatch.join(', ')+'. Check Klipper configuration and startup macros.'};
     return {ready:true,message:'Klipper ready. RXFA configuration is active.'}
    }
    last='Waiting for the new RXFA configuration to become active.'
   }else last='Waiting for Klipper ('+(info.state||'connecting')+').'
  }catch{last='Waiting for Moonraker and Klipper to reconnect.'}
  report(last)
 }
 return {ready:false,message:last+' Check the printer console. The files were saved. No additional restart was sent.'}
}
$('installPins').onclick=async()=>{
 if(writing||!hardware||finished||!$('ack').checked||pending)return;
 let plan;
 try{plan=makePlan(hardware.main,hardware.rx,pinDraft,selectedSwitch,arrivalChoice(),cycleOptions(),arrivalOptions(),readActions())}
 catch(e){put('pinError',e.message);return}
 if(!plan.update&&!plan.add)return;
 if(!await confirmAction('Save configuration and restart?',location.host+'\n'+$('pinPreview').textContent+'\n'+Object.entries(plan.p).map(([k,v])=>wiringMap[k][0]+' '+v).join(' · ')+'\nBackups first. Klipper restarts when idle, then RXFA refreshes after activation. During a print or pause, save only.','Save config'))return;
 const id=Date.now();pinLock(true);
 let saved=false;
 try{
  plan=stampPinSetup(plan,id);
  const names=await deploy(plan,id,t=>put('pinError',t),hardware.stage);
  saved=true;
  const summary='RXFA files verified. Backups: '+names.join(', ')+'. ';
  put('pinError','Configuration saved. Checking whether Klipper can restart…');
  const restart=await requestRestartAfterSave(!hardware.stage?.defer);
  if(restart.state==='deferred'){
   put('saved',summary+restart.message);
   $('wiring').close();hardware=null;
   return
  }
  put('pinError','Restarting Klipper. Waiting for the new RXFA configuration…');
  const activation=await waitForPinActivation(id,t=>put('pinError',t));
  put('saved',summary+activation.message);
  if(!activation.ready){put('pinError',(restart.state==='unconfirmed'?restart.message+' ':'')+activation.message);return}
  put('pinError',activation.message+' Refreshing RXFA…');
  $('wiring').close();hardware=null;log('RXFA configuration active');
  location.reload()
 }catch(e){
  put('pinError',saved?'Configuration saved. '+e.message+' Check the printer console before retrying.':e.message+' Check both files and backups in '+backupDir+' ending in '+id+'.bak before restarting. Read the printer again to continue.')
 }
 finally{pinLock(false);finished=true;$('installPins').disabled=true;$('getRx').disabled=true;$('getMain').disabled=true}
};

$('ack').onchange=previewPins;
$('configureRX').onclick=async()=>{
 if(pending||busy||writing||data?.service)return;
 startPins();
 await $('inspect').onclick()
};

function distanceFile(p,mm,action=''){
 ensure(Number.isInteger(mm)&&mm>0&&mm<=620,'Use a measured length of 1–620 mm.');
 const src=rxPins(templateRX,{...p,tool:'RXFA_UNUSED'}).text;
 const section=(a,b)=>src.slice(src.indexOf('\n['+a+']')+1,src.indexOf('\n['+b+']')+1);
 const out='# RXFA measured staging and optional heated handoff. Check the path before every load.\n'+
 section('gcode_macro _AUTOLOADER','duplicate_pin_override')
 .replace('variable_hot_load: 1','variable_hot_load: 0\nvariable_ptfe_mm: '+mm)
 .replace(/^variable_rxfa_(?!preload:|profiles:|print_prefs:).*$/gm,'')+
 section('manual_stepper filament_feeder','gcode_button loader_print_insert').replace(/^endstop_pin: .*$/m,'')+
 section('gcode_macro FEEDER_SERVO_GRIP','gcode_macro RXFA_LOAD_FILAMENT')+
 section('gcode_macro _AUTOLOADER_VERIFY_GRIP','gcode_macro _AUTOLOADER_CHECK_RESUME')+__DISTANCE__+'\n'+
 section('gcode_macro _RXFA_SEAT_TIP','gcode_macro RXFA_PRINT_END')
 .replace('not printer["filament_switch_sensor material_0"].filament_detected or ','');
 return action==='@none'?out:out.replace('pause_on_runout: False','pause_on_runout: False\nrunout_gcode:\n'+actionBlock('loader',action||'PAUSE',false))
}
$('ptfeDownload').onclick=()=>{
 try{
  ensure(!hardware?.rx&&!openedRX,'Use a new installation. Preserve the existing configuration.');
  const out=distanceFile(pinDraft,Number($('ptfeLength').value),readAction('loader'));
  if(hardware){const {tool,...pins}=pinDraft;pinGuard(hardware.conf,pins,false,'',out)}
  downloadConfig(configName,out)
 }catch(e){put('pinError',e.message)}
};

// Run only from the installed live panel, never from an offline preview.
let migrationDone=false,migrationAfter=0;
const restartKey='rxfa-auto-print-prefs1-'+globalThis.location?.host;
const waitingJob='Print in progress or paused. RXFA will retry activation when idle.';
function waitingForJob(d){return d.running||d.paused||d.sd||['printing','paused'].includes(d.print)}
async function activateUpgrade(main,out){
 const files=await getExisting();
 ensure(files.main===main&&files.rx===out,'Configuration changed before restart.');
 const current=await read();
 if(current.stats?.runout_commands===1){migrationDone=true;return 'RXFA.cfg is active.'}
 if(waitingForJob(current))return waitingJob;
 if(!migrationIdle(current)||current.target!==0||current.clamped)return 'Activation pending until the printer and heaters are idle.';
 const conf=await beforeInstall();
 pinGuard(conf,rxPins(out).pins,true,linkedSwitch(out),out,out);
 const {status:o}=await request('/printer/objects/query?print_stats&pause_resume&virtual_sdcard&idle_timeout&extruder&heater_bed&gcode_macro%20_AUTOLOADER');
 const m=o?.[macro];
 if(o?.print_stats?.state==='printing'||o?.print_stats?.state==='paused'||o?.pause_resume?.is_paused||o?.virtual_sdcard?.is_active)return waitingJob;
 if(!migrationIdle(current)||!['standby','complete','cancelled'].includes(o?.print_stats?.state)||o.pause_resume?.is_paused!==false||o.virtual_sdcard?.is_active!==false||!['Ready','Idle'].includes(o.idle_timeout?.state)||o.extruder?.target!==0||(conf.heater_bed&&o.heater_bed?.target!==0)||m?.active!==0||m.service||m.heat_goal||m.clamped)return 'Activation pending until the printer and heaters are idle.';
 if(m.runout_commands===1){migrationDone=true;return 'RXFA.cfg is active.'}
 migrationDone=true;
 if(globalThis.localStorage?.getItem(restartKey))return 'Restart already requested. Check Klipper status if RXFA stays out of date.';
 globalThis.localStorage?.setItem(restartKey,'requested');
 try{await request('/printer/restart',{});return 'Klipper restart requested.'}
 catch{return 'Restart not confirmed. Check Klipper status.'}
}
function migrationIdle(d){
 return !!(live&&d?.ready&&d.api===5&&!d.stats?.ptfe_mm&&d.a===0&&!d.service&&!d.stats?.heat_goal&&
  !d.running&&d.paused===false&&d.sd===false&&['standby','complete','cancelled'].includes(d.print)&&
  !document.hidden&&!pending&&!busy&&!writing&&!routeIntent&&!heatUnloadIntent&&
  !document.querySelector?.('dialog[open]'))
}
async function autoUpgrade(d,hosted=installed){
 if(!hosted||!live)return;
 if(d.stats?.runout_commands===1){
  try{if(globalThis.localStorage?.getItem(restartKey))globalThis.localStorage.removeItem(restartKey)}catch{}
  migrationDone=true;
  if($('saved').textContent===waitingJob)put('saved','RXFA.cfg is active.');
  return
 }
 if(migrationDone||Date.now()<migrationAfter||!hosted||d.api!==5||d.stats?.ptfe_mm)return;
 if(waitingForJob(d)){if($('saved').textContent!==waitingJob)put('saved',waitingJob);return}
 if(!migrationIdle(d))return;
 migrationAfter=Date.now()+15000;
 let backup='',saving=false;
 try{
  const {main,rx}=await getExisting();
  if(!migrationIdle(d))return;
  ensure(rx&&/^\s*\[include RXFA\.cfg\]\s*(?:[#;].*)?$/m.test(main),'Check the RXFA.cfg include in printer.cfg.');
  const out=migrateStock(rx);
  if(out===rx){
   if(rx.includes('variable_runout_commands:')&&migrateStock(rx,true)){
    put('saved',await activateUpgrade(main,out))
   }else{
    migrationDone=true;
    put('saved','RXFA.cfg needs review. No configuration was overwritten. Open Macros & pins or export RXFA.cfg for review.')
   }
   return
  }
  const p=rxPins(out).pins,sensor=linkedSwitch(out);
  ensure(!includePlan(main).add&&JSON.stringify(p)===JSON.stringify(rxPins(rx).pins)&&sensor===linkedSwitch(rx),'Wiring changed during migration.');
  async function verify(expected){
   const files=await getExisting();
   ensure(files.main===main&&files.rx===expected,'Configuration changed during upgrade.');
   const conf=await beforeInstall();
   ensure(Object.keys(conf).some(k=>k.toLowerCase()===macro.toLowerCase())&&migrationIdle(d),'Printer or panel busy.');
   pinGuard(conf,p,true,sensor,out,rx);
  }
  backup=backupPath('RXFA-'+Date.now()+'.bak');
  await verify(rx);
  await writeVerified(backup,rx);
  await verify(rx);
  saving=true;
  await writeVerified(configName,out);
  saving=false;
  const result=await activateUpgrade(main,out);
  put('saved','RXFA.cfg upgraded. Backup '+backup+'. '+result)
 }catch(e){
  migrationDone=saving||!/idle|busy|keep this page open/i.test(e.message);
  put('saved',saving?'Check RXFA.cfg and '+backup+' before restarting. '+e.message:'RXFA upgrade deferred. '+e.message)
 }
}
