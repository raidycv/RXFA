// Display preferences are local to this printer address and never change the job.
const viewPrefKey='rxfa-overview-v1-'+(globalThis.location?.host||'demo');
let viewPrefs={camera:'',followColor:true},cameraList=[],cameraListRead=false,cameraReadBusy=false,cameraReadAt=0,cameraSource='',cameraLoadAt=0,cameraFailed=false;
let cameraUID='';
let jobMeta=null,jobMetaKey='',jobMetaReadAt=0,jobMetaBusy=false;
try{
 const v=JSON.parse(localStorage.getItem(viewPrefKey)||'{}');
 if(typeof v.camera==='string'&&v.camera.length<=160)viewPrefs.camera=v.camera;
 if(typeof v.followColor==='boolean')viewPrefs.followColor=v.followColor
}catch{}
function jobFilename(d){
 return live&&d?.ready&&(d.running||d.paused||d.print==='printing'||d.print==='paused')&&typeof d.filename==='string'&&d.filename.length<=1024?d.filename:''
}
function cleanColor(s){
 return typeof s==='string'&&/^#?[0-9a-f]{6}$/i.test(s)?'#'+s.replace(/^#/,'').toUpperCase():''
}
function jobFilament(meta,d){
 if(!meta||typeof meta!=='object')return null;
 const colorValues=Array.isArray(meta.filament_colors)?meta.filament_colors:[];
 const colors=colorValues.map(cleanColor),distinct=[...new Set(colors.filter(Boolean))];
 const material=typeof meta.filament_type==='string'?meta.filament_type.trim().slice(0,100):'';
 const types=material.split(/[;,]/).map(s=>s.trim()).filter(Boolean);
 const t=typeof d?.extruderName==='string'&&/^extruder(?:[0-9]+)?$/.test(d.extruderName)?Number(d.extruderName.slice(8)||0):null;
 let label=types.length===1?types[0]:material,color='';
 if(colors.length===1)color=colors[0];
 else if(colors.length>1&&distinct.length===1&&colors.every(Boolean))color=colors[0];
 else if(!meta.mmu_print&&Array.isArray(meta.referenced_tools)&&meta.referenced_tools.length>1&&t!==null&&meta.referenced_tools.includes(t)&&colors[t]){
  color=colors[t];label=types[t]||label
 }
 if(color)return {color,label:(label||'Filament')+' · G-code color'};
 if(distinct.length>1)return {color:'',label:'Multiple G-code colors · select manually'};
 if(types.length===1&&Object.hasOwn(materials,types[0].toUpperCase()))return {color:materials[types[0].toUpperCase()][1],label:types[0]+' · material default'};
 return {color:'',label:label?label+' · color unavailable':'G-code color unavailable'}
}
function drawPrintColor(d){
 const file=jobFilename(d),info=viewPrefs.followColor&&file&&jobMetaKey===file?jobFilament(jobMeta,d):null;
 const color=info?.color||profileColor;
 $('strand').style.stroke=color;
 // Keep dashes legible on light-colored filament.
 const rgb=cleanColor(color);
 $('flow').style.stroke=rgb&&parseInt(rgb.slice(1,3),16)*.299+parseInt(rgb.slice(3,5),16)*.587+parseInt(rgb.slice(5,7),16)*.114>200?'#282e37':'#ffffff';
 $('jobMaterial').hidden=!info;
 $('jobColor').style.background=info?.color||profileColor;
 put('jobMaterialLabel',info?.label||'')
}
async function refreshPrintMetadata(d,token=session){
 const file=jobFilename(d);
 if(!file||!viewPrefs.followColor){
  jobMeta=null;jobMetaKey='';jobMetaReadAt=0;drawPrintColor(d);return
 }
 if(file!==jobMetaKey){jobMetaKey=file;jobMeta=null;jobMetaReadAt=0;drawPrintColor(d)}
 if(jobMetaBusy||jobMeta||Date.now()-jobMetaReadAt<10000)return;
 jobMetaBusy=true;jobMetaReadAt=Date.now();
 try{
  const meta=await request('/server/files/metadata?filename='+encodeURIComponent(file));
  if(token===session&&jobFilename(data)===file&&jobMetaKey===file&&viewPrefs.followColor){
   jobMeta=meta&&typeof meta==='object'?meta:null;drawPrintColor(data)
  }
 }catch{}finally{jobMetaBusy=false}
}
function safeCameraURL(url){
 if(typeof url!=='string'||!url||url.length>2048)return '';
 try{
  const u=new URL(url,location.origin);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';
  // HTTPS dashboards cannot show insecure remote streams.
  if(location.protocol==='https:'&&u.protocol!=='https:')return '';
  return u.href
 }catch{return ''}
}
function cleanCameras(data){
 if(!Array.isArray(data?.webcams))return [];
 const cams=[];
 for(const c of data.webcams){
  if(!c||c.enabled!==true||typeof c.uid!=='string'||!c.uid||c.uid.length>160||typeof c.name!=='string')continue;
  const mjpeg=/mjpeg|ustreamer/i.test(String(c.service||''));
  const stream=mjpeg?safeCameraURL(c.stream_url):'',snapshot=safeCameraURL(c.snapshot_url);
  if(!stream&&!snapshot)continue;
  cams.push({uid:c.uid,name:c.name.slice(0,80),stream,snapshot,rotation:[0,90,180,270].includes(c.rotation)?c.rotation:0,h:!!c.flip_horizontal,v:!!c.flip_vertical})
 }
 return cams
}
function populateCameraSettings(){
 const options=[['','Off'],...cameraList.map(c=>[c.uid,c.name+(c.stream?' · live':' · snapshots')])];
 if(viewPrefs.camera&&!cameraList.some(c=>c.uid===viewPrefs.camera))options.push([viewPrefs.camera,'Saved camera · unavailable']);
 presetOptions($('cameraSelect'),options);$('cameraSelect').value=viewPrefs.camera;
}
async function refreshCameras(){
 if(!live||cameraReadBusy)return;
 cameraReadBusy=true;cameraReadAt=Date.now();
 $('refreshCameras').disabled=true;
 try{
  cameraList=cleanCameras(await request('/server/webcams/list'));cameraListRead=true;
  populateCameraSettings();put('cameraConfigStatus',cameraList.length?'Choose a camera and save. MJPEG streams are live. Other supported cameras show snapshots.':'No compatible enabled cameras. Configure a webcam in Mainsail or Voyager first.');
 }catch{
  cameraListRead=false;populateCameraSettings();put('cameraConfigStatus','Could not read Moonraker cameras. Try Refresh cameras.');
 }finally{cameraReadBusy=false;$('refreshCameras').disabled=false;drawCamera(data)}
}
function loadViewPrefs(){
 populateCameraSettings();$('followJobColor').checked=viewPrefs.followColor;
 if(live)refreshCameras()
}
$('refreshCameras').onclick=refreshCameras;
$('saveViewPrefs').onclick=()=>{
 const uid=$('cameraSelect').value;
 if(uid&&!cameraList.some(c=>c.uid===uid)&&uid!==viewPrefs.camera)return put('cameraConfigStatus','Select an available camera.');
 viewPrefs={camera:uid||'',followColor:!!$('followJobColor').checked};
 try{localStorage.setItem(viewPrefKey,JSON.stringify(viewPrefs));put('cameraConfigStatus','Display settings saved. No printer restart.')}catch{put('cameraConfigStatus','Applied for this session. Browser storage unavailable.')}
 drawOverviewExtras(data);refreshPrintMetadata(data)
};
let cameraPending=null,cameraRetryAt=0,cameraStreamRetry=0,cameraKey='',cameraTicket=0;
function resetCamera(img){
 cameraTicket++;
 if(cameraPending){cameraPending.removeAttribute('src');cameraPending=null}
 img.onload=img.onerror=null;
 img.removeAttribute('src');img.hidden=true;
 cameraSource=cameraUID=cameraKey='';
 cameraRetryAt=cameraStreamRetry=0;
 cameraFailed=false
}
function drawCamera(d){
 const panel=$('overviewCamera'),img=$('cameraImage'),placeholder=$('cameraPlaceholder');
 const visible=!!(live&&(d||cameraUID)&&viewPrefs.camera&&view==='overview'&&!document.hidden&&!d?.stats?.ptfe_mm);
 panel.hidden=!visible;
 if(!visible){
  if(cameraUID||cameraSource)resetCamera(img);
  placeholder.hidden=false;return
 }
 const now=Date.now();
 if(!cameraListRead&&!cameraReadBusy&&now-cameraReadAt>=10000)refreshCameras();
 const cam=cameraList.find(c=>c.uid===viewPrefs.camera);
 put('cameraTitle',cam?.name||'Camera feed');
 if(!cam){
  if(cameraUID)resetCamera(img);
  cameraStatus(cameraReadBusy?'Connecting…':'Unavailable');put('cameraPlaceholder','Check camera selection in Settings.');img.hidden=true;placeholder.hidden=false;return
 }
 const key=JSON.stringify([cam.uid,cam.stream,cam.snapshot]);
 if(cameraKey!==key){resetCamera(img);cameraKey=key;cameraUID=cam.uid}
 img.style.transform='rotate('+cam.rotation+'deg) scale('+(cam.h?-1:1)+','+(cam.v?-1:1)+')';
 if(cameraPending){
  // Some browsers display MJPEG frames before firing a load event.
  if(cameraPending.src===cam.stream&&cameraPending.naturalWidth>0)cameraPending.onload();
  return
 }
 if(now<cameraRetryAt)return;
 const stream=cam.stream&&now>=cameraStreamRetry?cam.stream:'';
 if(stream&&cameraSource===stream&&!cameraFailed)return;
 if(!stream&&(!cam.snapshot||(!cameraFailed&&cameraSource&&now-cameraLoadAt<3000)))return;
 const source=stream||cam.snapshot+(cam.snapshot.includes('?')?'&':'?')+'_rxfa='+now;
 const ticket=++cameraTicket;
 const next=img.hidden?img:document.createElement('img');
 cameraPending=next;cameraLoadAt=now;
 next.referrerPolicy='no-referrer';
 if(img.hidden){cameraStatus('Connecting…');placeholder.hidden=false;put('cameraPlaceholder','Connecting…')}
 const fail=()=>{
  if(ticket!==cameraTicket)return;
  cameraTicket++;
  const loading=cameraPending===next;
  cameraPending=null;cameraFailed=true;
  next.onload=next.onerror=null;
  next.removeAttribute('src');
  if(stream)cameraStreamRetry=Date.now()+(cam.snapshot?30000:5000);
  cameraRetryAt=Date.now()+(stream&&cam.snapshot?0:3000);
  if(!loading||next===img){
   next.hidden=true;placeholder.hidden=false;put('cameraPlaceholder','Camera unavailable. Retrying…')
  }
  cameraStatus($('cameraImage').hidden?'Reconnecting…':'Last frame · retrying');
  if(stream&&cam.snapshot)drawCamera(data)
 };
 next.onload=()=>{
  if(ticket!==cameraTicket||cameraPending!==next)return;
  cameraPending=null;cameraFailed=false;cameraSource=source;
  if(next!==img){
   next.id='cameraImage';next.alt=img.alt;next.style.transform=img.style.transform;
   img.replaceWith(next)
  }
  next.hidden=false;placeholder.hidden=true;cameraStatus(stream?'Live':'Snapshot')
 };
 next.onerror=fail;
 next.src=source;
 setTimeout(()=>{if(cameraPending===next&&ticket===cameraTicket){if(stream&&next.naturalWidth>0)next.onload();else fail()}},12000)
}
function homeAllowed(d){
 return !!(live&&d?.stats?.rxfa_home===1&&idle(d)&&!d.stats.heat_goal&&!routeIntent&&!heatUnloadIntent)
}
function drawOverviewExtras(d){
 drawPrintColor(d);drawCamera(d);drawCutUnload(d);
 const home=homeAllowed(d);
 $('homeXY').disabled=$('homeAll').disabled=pending||!home;
 $('editCut').disabled=pending||!live||!idle(d)||busy||writing;
 $('cutNow').title=d?.stats?.cut_hook?'Run '+d.stats.cut_hook:'Set up cutter macro';
 put('cutterSettingName',d?.stats?.cut_hook?'Current macro · '+d.stats.cut_hook:'No cutter macro selected');
 put('toolNote',live&&d&&d.stats?.rxfa_home!==1?'Update RXFA.cfg to enable homing.':d?.stats?.cut_hook?'Cutter · '+d.stats.cut_hook:'')
}
async function runHome(axes){
 if(pending||!homeAllowed(data)||!['XY','ALL'].includes(axes))return;
 const token=session;
 if(!await confirmAction(axes==='XY'?'Home X and Y?':'Home all axes?', 'Keep the toolhead and bed clear. Homing moves the printer.','Home'))return;
 if(token!==session||pending||!homeAllowed(data))return;
 pending=true;session++;polling=false;render();
 try{
  const d=await read();
  if(document.hidden||!homeAllowed(d))throw Error('Homing cancelled. Printer state changed.');
  await sendMotion('RXFA_HOME AXES='+axes,'home');log(axes==='XY'?'XY homing complete':'Full homing complete')
 }catch(e){log(e.message)}finally{await finishMonitoredCommand()}
}
$('homeXY').onclick=()=>runHome('XY');
$('homeAll').onclick=()=>runHome('ALL');

let cutterFile='',cutterNames=[],cutterEditBusy=false;
function cutterMacroNames(conf){
 return Object.keys(conf||{}).filter(k=>/^gcode_macro [a-z][a-z0-9_]*$/i.test(k)).map(k=>k.slice(12).toUpperCase()).filter(n=>!/^(RXFA|AUTOLOADER|FEEDER_|FINISH_FILAMENT_LOAD|A_RELOAD)/.test(n)).sort()
}
function cutterField(text,next){
 const pattern=/^variable_cut_hook:[ \t]*'([A-Za-z0-9_]*)'[ \t]*$/gm;
 const sections=[...text.matchAll(/^\[gcode_macro _AUTOLOADER\][ \t]*$/gm)];
 if(sections.length!==1)throw Error('Check RXFA.cfg in Macros & pins.');
 const start=sections[0].index,end=text.indexOf('\n[',start+1),macroBody=text.slice(start,end<0?text.length:end),matches=[...macroBody.matchAll(pattern)];
 if(matches.length!==1)throw Error('Upgrade or review RXFA.cfg in Macros & pins.');
 const old=matches[0][1];
 if(next===undefined)return old;
 if(next&&!/^[A-Z][A-Z0-9_]*$/.test(next))throw Error('Select a registered macro.');
 return text.slice(0,start)+macroBody.replace(pattern,()=> "variable_cut_hook: '"+next+"'")+text.slice(end<0?text.length:end)
}
function cutterClose(){if(!cutterEditBusy)$('cutEditor').close()}
$('closeCutEditor').onclick=$('cancelCutEditor').onclick=cutterClose;
$('cutEditor').oncancel=e=>{if(cutterEditBusy)e.preventDefault()};
$('editCut').onclick=async()=>{
 if($('settings').open&&describe())return put('cutterSettingName','Save or undo pending settings before editing the cutter.');
 if(busy||writing||$('editCut').disabled||pending||!live||!idle(data)||cutterEditBusy)return;
 cutterEditBusy=true;cutterFile='';cutterNames=[];$('saveCutEditor').disabled=true;
 put('cutEditorStatus','Reading printer macros…');$('cutEditor').showModal();
 try{
  const conf=await beforeInstall();
  const raw=await getFile(configName),current=cutterField(raw);
  cutterNames=cutterMacroNames(conf);cutterFile=raw;
  presetOptions($('cutMacroChoice'),[['','Off'],...cutterNames.map(n=>[n,n]),...(current&&!cutterNames.includes(current)?[[current,'Missing · '+current]]:[])]);
  $('cutMacroChoice').value=current;
  put('cutEditorStatus','Saved in RXFA.cfg. Klipper restarts when idle.');
  $('saveCutEditor').disabled=false
 }catch(e){put('cutEditorStatus',e.message)}
 finally{cutterEditBusy=false}
};
$('saveCutEditor').onclick=async()=>{
 if(cutterEditBusy||pending||busy||writing||!idle(data)||!live||!cutterFile)return;
 const name=$('cutMacroChoice').value;
 if(name&&!cutterNames.includes(name))return put('cutEditorStatus','Select a registered macro or Off.');
 if(name===cutterField(cutterFile)){cutterClose();return}
 const next=cutterField(cutterFile,name),backup=backupPath('RXFA-cut-'+Date.now()+'.bak');
 if(!await confirmAction('Save cutter macro?',(name||'Off')+' · Back up RXFA.cfg and restart Klipper when idle.','Save macro'))return;
 if(cutterEditBusy||pending||busy||writing||!idle(data)||!live||document.hidden)return;
 cutterEditBusy=busy=true;$('saveCutEditor').disabled=true;
 try{
  const verify=async()=>{
   const conf=await beforeInstall();
   if(name&&!cutterMacroNames(conf).includes(name))throw Error('Selected macro is missing.');
   if(await getFile(configName)!==cutterFile)throw Error('RXFA.cfg changed. Reopen the cutter editor.');
   if(!idle(await read())||document.hidden)throw Error('Printer state changed. Save cancelled.')
  };
  await verify();await writeVerified(backup,cutterFile);await verify();await writeVerified(configName,next);
  if($('settings').open)$('settings').close();
  put('saved','Cutter macro saved. Backup: '+backup+'. '+await restartAfterSave(true));$('cutEditor').close()
 }catch(e){put('cutEditorStatus',e.message+' Check RXFA.cfg and backups before retrying.')}
 finally{cutterEditBusy=busy=false;$('saveCutEditor').disabled=true;render();poll()}
};

function cameraStatus(mode){put('cameraStatus',mode);$('cameraStatus').setAttribute('data-mode',mode)}

function cutUnloadReady(d){
 return homeAllowed(d)&&hookIdle(d)&&!sharedCut(d)&&d.stats.rxfa_cut_unload===2&&!!d.stats.cut_hook&&!d.stats.ptfe_mm&&!d.stats.rxfa_inlet_off&&d.permitted===true
}
function drawCutUnload(d){
 const b=$('homeCutUnload');
 b.hidden=!live||sharedCut(d)||!d?.stats?.cut_hook||$('heatUnload').hidden;
 b.disabled=pending||!cutUnloadReady(d);
 b.title=d?.stats?.rxfa_cut_unload!==2?'Update RXFA.cfg when idle':!d.permitted?'Preheat for reverse handoff':'Home XY, cut, reverse both drives and unload'
}
$('homeCutUnload').onclick=async()=>{
 if(pending||!cutUnloadReady(data)||!$('heatBox').open)return;
 const hook=data.stats.cut_hook;
 pending=true;session++;polling=false;render();
 try{
  const fresh=await read();
  if(document.hidden||!$('heatBox').open||!cutUnloadReady(fresh)||fresh.stats.cut_hook!==hook)throw Error('Printer or cutter changed. Check the setup.');
  $('heatBox').close();log('Homing XY, cutting and unloading without preheat');
  beginCycle('unload');await sendMotion('RXFA_HOME_CUT_UNLOAD','cut-unload')
 }catch(e){log(e.message);put('heatError',e.message);put('heatUnloadStatus',e.message)}
 finally{await finishMonitoredCommand()}
};
