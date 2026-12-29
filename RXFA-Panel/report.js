
// Build a draft locally. Only the review link sends information to GitHub.
;(()=>{
 const dialog=$('problemDialog'),text=$('problemText'),logs=$('problemLogs'),link=$('problemOpen');
 if(!dialog)return;
 let details='',lines=[],generation=0,loading=false;
 function redact(line){
  if(/password|secret|authorization|api[-_ ]?key|token|cookie|bearer|private.key/i.test(line))return '[sensitive line removed]';
  return line.replace(/(?:https?|wss?):\/\/\S+/gi,'[URL]')
   .replace(/(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?/g,'[IP]')
   .replace(/[\w.%:-]*::[\w.%:-]*|(?:[\da-f]{1,4}:){3,}[\w.%:-]*/gi,'[IP]')
   .replace(/[\w.-]+\.local\b/gi,'[host]').replace(/[\w.+-]+@[\w.-]+/g,'[email]').slice(0,240);
 }
 function update(){
  const message=text.value.trim(),extra=logs.checked?lines.join('\n'):'';
  $('problemDetails').textContent=details;
  $('problemPreview').hidden=!logs.checked;
  $('problemPreview').textContent=extra||(loading?'Reading console…':'No console lines available.');
  const body='## What happened\n'+message+'\n\n## Environment\n'+details.replace(/^/gm,'    ')+(extra?'\n\n## Console\n'+extra.replace(/^/gm,'    '):'');
  const title='[RXFA] '+Array.from(message.split('\n')[0]).slice(0,85).join('');
  const url='https://github.com/raidycv/RXFA/issues/new?'+new URLSearchParams({title,body});
  const note=!message?'Describe the problem to continue.':loading?'Reading printer details…':url.length>7500?'Shorten the description or uncheck console lines to fit the GitHub link.':'';
  $('problemNote').textContent=note;
  link.setAttribute('aria-disabled',String(!!note));
  if(note)link.removeAttribute('href');else link.href=url;
 }
 const safe=v=>typeof v==='string'&&/^[\w.+-]{1,64}$/.test(v)?redact(v):'unknown';
 $('reportProblem').onclick=async e=>{
  e.preventDefault();
  const id=++generation,connected=live&&installed;
  const browser=(navigator.userAgent||'').match(/(?:Edg|Firefox|FxiOS|CriOS|Chrome|Version)\/[\d.]+/g)?.pop()?.replace('Version/','Safari/')||'Unknown';
  const page=({overview:'Overview',historyPage:'Diagnostics',guide:'Calibration',wikiPage:'Wiki'})[view]||'Panel';
  const env=['RXFA · '+page+' · '+(connected?'Live':'Demo'),browser+' · '+innerWidth+' × '+innerHeight];
  if(connected&&Number.isInteger(data?.api))env.push('RXFA API '+data.api);
  details=env.join('\n');lines=[];logs.checked=false;logs.disabled=true;loading=connected;
  update();dialog.showModal();text.focus();
  if(!connected)return;
  const [k,m]=await Promise.all(['/printer/info','/server/info'].map(path=>request(path).catch(()=>null)));
  if(id!==generation)return;
  details+='\nKlipper '+safe(k?.software_version)+' · '+safe(k?.state||m?.klippy_state)+'\nMoonraker '+safe(m?.moonraker_version);
  loading=false;logs.disabled=false;update()
 };
 logs.onchange=async()=>{
  const id=generation;
  if(!logs.checked||lines.length){update();return}
  logs.disabled=true;loading=true;update();
  const result=await request('/server/gcode_store?count=15').catch(()=>null);
  if(id!==generation)return;
  lines=(Array.isArray(result?.gcode_store)?result.gcode_store:[]).flatMap(row=>String(row?.message||'').split(/\r?\n/)).filter(Boolean).slice(-15).map(redact);
  loading=false;logs.disabled=false;update()
 };
 text.oninput=update;
 $('problemClose').onclick=$('problemCancel').onclick=()=>dialog.close();
 dialog.onclose=()=>{generation++;lines=[];logs.checked=false;$('problemPreview').textContent='';link.removeAttribute('href')};
})();