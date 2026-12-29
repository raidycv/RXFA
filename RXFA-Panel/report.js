
// Submit only after explicit confirmation. Never send printer credentials.
;(()=>{
 const dialog=$('problemDialog'),text=$('problemText'),logs=$('problemLogs'),link=$('problemOpen');
 if(!dialog)return;
 let sending=false,sent=false,receipt='',lastBody='',reportId='';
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
  if(body!==lastBody){reportId='';lastBody=body;receipt=''}
  const note=sending?'Sending report…':receipt||(!message?'Describe the problem to continue.':loading?'Reading printer details…':'');
  $('problemNote').textContent=note;
  link.disabled=sent||sending||loading||!message;
  link.textContent=sent?'Sent':sending?'Sending…':'Send report';
  text.disabled=sent||sending;
  logs.disabled=sent||sending||loading||!live||!installed;
  $('problemCancel').textContent=sent?'Done':'Cancel';
  $('problemCancel').disabled=$('problemClose').disabled=sending;
 }
 dialog.oncancel=e=>{if(sending)e.preventDefault()};
 link.onclick=async()=>{
  if(link.disabled||sending||sent||!lastBody)return;
  if(!reportId)reportId=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  sending=true;update();
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),15000);
  try{
   const response=await fetch('https://rxfa-report-inbox.engagingmoss8.chatgpt.site/reports',{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({id:reportId,body:lastBody})});
   if(response.status===429){receipt='Too many reports. Please try again later.';return}
   if(!response.ok||(await response.json()).id!==reportId)throw Error();
   sent=true;receipt='Report received. Reference '+reportId.slice(0,10)+'. Thank you!';
  }catch{receipt='Delivery unconfirmed. Check your connection and try again.'}
  finally{clearTimeout(timeout);sending=false;update()}
 };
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
 dialog.onclose=()=>{generation++;if(sent){text.value='';lastBody='';reportId=''}sent=false;receipt='';lines=[];logs.checked=false;$('problemPreview').textContent='';link.disabled=true};
})();