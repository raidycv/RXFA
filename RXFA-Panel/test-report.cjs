const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8');
new vm.Script(html.split('<script>')[1].split('</script>')[0]);
const src=fs.readFileSync('report.js','utf8');
assert(html.includes(src));
const els={}, $=id=>els[id], calls=[];
for(const [,id] of html.matchAll(/id="(problem\w+|reportProblem)"/g)){
 els[id]={value:'',focus(){},showModal(){this.open=true},close(){this.open=false;this.onclose()},
 setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}};
}
const ctx={$,URLSearchParams,navigator:{userAgent:'Version/17 Safari'},innerWidth:375,innerHeight:812,
 view:'overview',data:{api:5},live:true,installed:true,request:async path=>{
 calls.push(path);
 if(path==='/server/gcode_store?count=15')return {gcode_store:[{message:'oldest'},...Array.from({length:12},(_,i)=>({message:'event '+i})),{message:'failed 192.168.1.4 http://printer.local 2001:db8::1'}, {message:'token=SECRET'}, {message:'ready'}]};
 return {state:'ready',software_version:'v0.14',moonraker_version:'v0.11'}
}};
vm.runInNewContext(src,ctx);
const open=()=>$('reportProblem').onclick({preventDefault(){}});
const sent=[];
Object.assign(ctx,{crypto:require('node:crypto').webcrypto,AbortController,setTimeout,clearTimeout,fetch:async(url,opts)=>{
 const report=JSON.parse(opts.body);sent.push(report);
 assert.equal(opts.credentials,'omit');
 return {ok:sent.length>1,json:async()=>({id:report.id})}
}});
(async()=>{
 await open();assert.equal(calls.length,2);
 const t=$('problemText'),logs=$('problemLogs'),button=$('problemOpen');
 assert(button.disabled);
 t.value='Feed & stop #1? 🛠';t.oninput();logs.checked=true;await logs.onchange();
 assert.equal($('problemPreview').textContent.split('\n').length,15);
 assert.equal(sent.length,0);
 await button.onclick();assert(!button.disabled);await button.onclick();
 assert.equal(sent.length,2);assert.equal(sent[0].id,sent[1].id);
 assert(!/192\.168|2001:|SECRET|printer\.local|oldest/.test(sent[1].body));
 assert(sent[1].body.includes('[IP]')&&sent[1].body.includes('v0.14'));
 assert(button.disabled);$('problemCancel').onclick();await open();
 assert(!t.value&&!logs.checked);t.value='Another';t.oninput();await button.onclick();
 assert(!sent[2].body.includes('## Console'));
 console.log('PASS direct submit, redaction, log opt-in, retry, confirmation')
})().catch(e=>{console.error(e);process.exitCode=1})