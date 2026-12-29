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
const draft=()=>new URL($('problemOpen').href);
(async()=>{
 await open();assert.equal(calls.length,2);assert(!$('problemOpen').href);
 const t=$('problemText'),logs=$('problemLogs');
 t.value='  ';t.oninput();assert(!$('problemOpen').href);
 t.value='Feed & stop #1? 🛠';t.oninput();
 assert.equal(draft().pathname,'/raidycv/RXFA/issues/new');
 assert.equal(draft().origin,'https://github.com');
 assert.equal(draft().searchParams.get('title'),'[RXFA] '+t.value);
 logs.checked=true;await logs.onchange();
 const body=draft().searchParams.get('body');
 assert(body.includes('v0.14')&&body.includes('v0.11')&&body.includes('[IP]'));
 assert(!/192\.168|2001:|SECRET|printer\.local|oldest/.test(body));
 assert.equal($('problemPreview').textContent.split('\n').length,15);
 logs.checked=false;await logs.onchange();assert(!draft().searchParams.get('body').includes('## Console'));
 t.value='長'.repeat(1600);t.oninput();assert(!$('problemOpen').href);
 $('problemCancel').onclick();assert(!$('problemDialog').open);
 ctx.request=async()=>{throw Error('offline')};await open();logs.checked=true;await logs.onchange();
 assert($('problemPreview').textContent.includes('No console'));
 $('problemClose').onclick();ctx.live=false;await open();assert(logs.disabled);
 console.log('PASS report dialog, GitHub draft, optional logs, redaction, URL length, offline and demo')
})().catch(e=>{console.error(e);process.exitCode=1})
