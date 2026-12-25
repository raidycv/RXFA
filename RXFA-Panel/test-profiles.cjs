const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('web/index.html','utf8'),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const el=()=>({style:{},classList:{toggle(){}},children:[],append(){},prepend(){},replaceChildren(){},setAttribute(k,v){this[k]=v},showModal(){},value:''});
const els=Object.fromEntries(ids.map(id=>[id,el()]));
let mem={},writes=0;
const env={document:{getElementById:id=>els[id],createElement:el,addEventListener(){}},location:{protocol:'file:',host:'test'},setInterval(){},setTimeout(){},clearTimeout(){},localStorage:{getItem:k=>mem[k],setItem:(k,v)=>{mem[k]=v;writes++}},AbortController};
vm.createContext(env);const run=s=>vm.runInContext(s,env);
run(html.split('<script>')[1].split('</script>')[0]);
assert.equal(run('materials.PLA[1]'),'#35c76f');assert.equal(run('materials.PETG[1]'),'#ff952e');
assert.equal(run('materials.ABS[1]'),run('materials.ASA[1]'));assert.equal(run('materials.PA[1]'),run('materials.TPU[1]'));
run("chooseProfile(presetProfile('PETG'))");assert.equal(els.strand.style.stroke,'#ff952e');assert.equal(els.routeTemp.value,240);
assert.throws(()=>run("cleanProfiles([{...presetProfile('PLA'),name:'bad',color:'red'}])"));
assert.throws(()=>run("cleanProfiles([{...presetProfile('PLA'),name:'bad',unload:'FOO\\nM112'}])"));
assert.throws(()=>run("cleanProfiles([presetProfile('PLA')])"));
(async()=>{
 await run("writeProfiles([{...presetProfile('PLA'),name:'My PLA'}])");
 assert(JSON.parse(mem['rxfa-profiles-v1-test'])[0].name==='My PLA');assert.equal(run('savedProfiles[0].name'),'My PLA');
 assert(!els.quickFeed&&!els.quickBack&&!els.quickNote);
 const cfg=fs.readFileSync('examples/RXFA.cfg','utf8');
 for(const macro of ['RXFA_APPLY_PROFILE','RXFA_PRINT_START','RXFA_PRINT_END','RXFA_PRINT_CANCEL','_RXFA_RECORD'])assert(cfg.includes('[gcode_macro '+macro+']'));
 assert(cfg.includes("'save_variables' in printer"));assert(cfg.includes('SAVE_VARIABLE VARIABLE=rxfa_stats'));
 console.log('PASS material colors, validation, custom save, macro definitions and overview cleanup');
})().catch(e=>{console.error(e);process.exit(1)})
