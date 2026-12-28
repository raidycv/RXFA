const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const code=fs.readFileSync('theme.js','utf8'), html=fs.readFileSync('web/index.html','utf8');
assert(html.includes(code) && html.includes(fs.readFileSync('theme.css','utf8')));
assert.equal(html.match(/id="panelTheme"/g).length,1);
let saved;
function boot(blocked=false){
 const select={}, root={setAttribute(k,v){assert.equal(k,'data-theme');this.theme=v}};
 const document={documentElement:root,getElementById:id=>id==='panelTheme'?select:null};
 const localStorage={
  getItem(k){if(blocked)throw Error();assert.equal(k,'rxfa.theme');return saved},
  setItem(k,v){if(blocked)throw Error();assert.equal(k,'rxfa.theme');saved=v}
 };
 vm.runInNewContext(code,{document,localStorage});
 assert.equal(root.theme,select.value);
 return {root,choose(value){select.value=value;select.onchange();assert.equal(root.theme,value)}};
}
const first=boot();
assert.equal(first.root.theme,'dark');
first.choose('light');
const again=boot();
assert.equal(again.root.theme,'light');
again.choose('dark');
assert.equal(saved,'dark');
saved='invalid';
assert.equal(boot().root.theme,'dark');
boot(true).choose('light');
console.log('PASS dark default, saved choice, switching, blocked storage and packaged theme');
