const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('web/index.html','utf8'),src=fs.readFileSync(process.argv[2]||'examples/RXFA.cfg','utf8');
const element=()=>({style:{},children:[],classList:{toggle(){}},append(){},prepend(){},replaceChildren(){},setAttribute(){},querySelector:s=>s==='button'?null:{replaceChildren(){}},close(){this.open=false},showModal(){this.open=true}});
const els=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
const files={},calls=[],mem={};
let busyTest=false,otherEdit=false,brokenBackup=false,failReadback=false;
const env={src,document:{getElementById:i=>els[i],createElement:element,addEventListener(){}},localStorage:{getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,TextDecoder,Blob,FormData,
 fetch:async(url,opt)=>{
 if(url==='/server/files/upload'){
 let f=opt.body.get('file');assert.equal(opt.body.get('root'),'config');const dest=(opt.body.get('path')?opt.body.get('path')+'/':'')+f.name;calls.push(dest);files[dest]=await f.text();
 if(f.name.endsWith('bak')&&otherEdit)files['RXFA.cfg']+='\n# outside edit';
 if(f.name.endsWith('bak')&&brokenBackup)files[dest]='bad';
 if(f.name==='RXFA.cfg'&&failReadback)files[dest]='bad';
 return {ok:true,json:async()=>({item:{root:'config',path:dest},action:'create_file'})}
 }
 if(url.startsWith('/server/files/config/'))return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(files[url.slice('/server/files/config/'.length).split('/').map(decodeURIComponent).join('/')]).buffer};
 throw Error('Unexpected request '+url)
 }};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
(async()=>{
 assert.equal(run('specs.length'),30);
 const tabs=[]; els.tabs.append=b=>tabs.push(b); run('drawSet()');
 assert.deepEqual(tabs.map(b=>b.textContent),['Feed','Retries','Handoff','Load','Unload','Cutter','Servo','Camera']);
 els.tabs.append=()=>{};
 const fields=[];
 els.fields.append=l=>fields.push(l.field);
 tabs[3].onclick();
 assert.deepEqual(fields,Array.from(run('groups.Load.map(row=>row[0])')));
 els.fields.append=()=>{};
 tabs[0].onclick();
 assert.equal(run('defaults.unload_min'),150);
 assert.equal(run('check({...defaults,park_distance:80})'),'');
 assert.match(run('check({...defaults,park_distance:defaults.unload_distance})'),/Park distance/);
 assert.match(run('check({...defaults,park_distance:defaults.max_travel,unload_distance:900})'),/Park distance/);
 assert.equal(run('parseConfig(parseConfig(src,{park_distance:45.5}).text).v.park_distance'),45.5);
 env.beforeManual=fs.readFileSync("vbeforemanual.cfg","utf8");
 assert.equal(run("migrateStock(beforeManual)"),src.replace('variable_unload_min: 150','variable_unload_min: 170'));
 env.beforePark=fs.readFileSync('vprepark.cfg','utf8');
 assert.equal(run('migrateStock(beforePark)'),src.replace('variable_unload_min: 150','variable_unload_min: 170'));
 assert.equal(run("migrateStock(beforePark+'# custom')"),env.beforePark+'# custom');
 const stamped=run("stampPinSetup({out:applyActions(linkSwitch(beforePark,'material_0'),['PAUSE'],[],true)},123456).out");
 env.stamped=stamped;
 const upgraded=run("migrateStock(stamped)");
 assert(upgraded.includes('variable_park_distance: 0.0'));
 assert(upgraded.includes('variable_rxfa_setup_revision: 123456'));
 assert(upgraded.includes('# RXFA action loader PAUSE'));
 assert(upgraded.includes('variable_unload_min: 170'));
 assert.equal(run('parseConfig(migrateStock(stamped),{park_distance:80}).text.includes("variable_park_distance: 80")'),true);
 assert.equal(run('check(parseConfig(src).v)'),'');
 assert.equal(run('parseConfig(src).text'),src);
 assert.throws(()=>run("parseConfig(src.replace('variable_grip_angle','missing'))"));
 assert.throws(()=>run("parseConfig(src+src)"));
 for(let v of ['max_travel:12','retry_limit:1.2','release_angle:0','load_speed:NaN','approach_speed:90','settle_ms:-2'])assert(run('check({...defaults,'+v+'})'));
 run("initSet('demo');draft.load_speed=72;draft.max_travel=800");await els.saveSet.onclick();run('demo()');assert.equal(run('data.speed'),72);assert.equal(run('data.limit'),800);assert(!calls.length);
 run("initSet('file',src);draft.release_angle=156;draft.max_travel=830");
 const next=run('parseConfig(src,diff()).text');
 assert.equal(next,src.replace('variable_max_travel: 620.0','variable_max_travel: 830').replace('variable_release_angle: 180','variable_release_angle: 156').replace('initial_angle: 180','initial_angle: 156'));
 env.cr=src.replace('variable_load_speed: 80.0','variable_load_speed: 80.0  # tune').replaceAll('\n','\r\n');
 assert.equal(run('parseConfig(cr,{load_speed:75}).text'),env.cr.replace('80.0  # tune','75  # tune'));
 for(const key of ['paused:true','sd:true','a:3','print:"printing"','running:true','ready:false'])assert(!run('idle({ready:true,a:0,print:"standby",'+key+'})'));
 env.next=next;env.idleState=()=>({ready:true,a:busyTest?2:0,print:'standby'});run('read=async()=>idleState()');
 const save=()=>run("persist(src,next,backupPath('RXFA-123.bak'))");
 files['RXFA.cfg']=src;busyTest=true;await assert.rejects(save);assert.equal(calls.length,0);busyTest=false;
 brokenBackup=true;await assert.rejects(save);assert.equal(files['RXFA.cfg'],src);brokenBackup=false;
 otherEdit=true;await assert.rejects(save);assert(files['RXFA.cfg'].endsWith('outside edit'));otherEdit=false;
 files['RXFA.cfg']=src;calls.length=0;await save();assert.deepEqual(calls,['RXFA/backups/RXFA-123.bak','RXFA.cfg']);assert.equal(files['RXFA.cfg'],next);assert.equal(files['RXFA/backups/RXFA-123.bak'],src);
 files['RXFA.cfg']=src;failReadback=true;await assert.rejects(save);
 failReadback=false;files['RXFA.cfg']=src;
 env.location={host:'test'};env.config=()=>files['RXFA.cfg'];
 run(`live=true;data=idleState();initSet('printer',src);draft.max_travel=750;
  confirmAction=async()=>true;poll=async()=>{};beforeInstall=async()=>({});
  var restarts=0;
  request=async path=>{
   if(path==='/printer/restart'){restarts++;return 'ok'}
   if(path==='/printer/info')return {state:'ready'};
   if(path.includes('webhooks&gcode_macro'))return {status:{webhooks:{state:'ready'},[macro]:{
    max_travel:750,rxfa_setup_revision:Number(config().match(/variable_rxfa_setup_revision: (\\d+)/)[1])}}};
   throw Error(path)
  }`);
 await els.saveSet.onclick();
 assert.equal(run('restarts'),1,els.saved.textContent);
 assert.match(files['RXFA.cfg'],/variable_max_travel: 750/);
 assert.match(els.saved.textContent,/configuration is active/);
 console.log('PASS 21 settings, local persistence, config preservation, servo sync, validation, idle guards, backup and read-back checks')
})().catch(e=>{console.error(e);process.exitCode=1})
