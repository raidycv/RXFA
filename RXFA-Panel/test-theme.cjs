const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const code=fs.readFileSync('theme.js','utf8'), html=fs.readFileSync('web/index.html','utf8');
assert(html.includes(code) && html.includes(fs.readFileSync('theme.css','utf8')));
assert.equal(html.match(/id="panelTheme"/g).length,1);
let saved,brightness;
function boot(blocked=false,light=false){
 const select={}, slider={}, percent={}, root={style:{setProperty(k,v){assert.equal(k,"--panel-lightness");root.lightness=v}},setAttribute(k,v){assert.equal(k,'data-theme');this.theme=v}};
 const document={documentElement:root,getElementById:id=>({panelTheme:select,themeBrightness:slider,themePercent:percent})[id]};
 const localStorage={
  getItem(k){if(blocked)throw Error();if(k==='rxfa.themeBrightness')return brightness;assert.equal(k,'rxfa.theme');return saved},
  setItem(k,v){if(blocked)throw Error();if(k==='rxfa.themeBrightness')return brightness=v;assert.equal(k,'rxfa.theme');saved=v}
 };
 vm.runInNewContext(code,{document,localStorage,matchMedia:()=>({matches:light})});
 assert.equal(root.theme,select.value);
 return {root,slider,percent,choose(value){select.value=value;select.onchange();assert.equal(root.theme,value)}};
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
assert.equal(first.percent.textContent,'55%');
for(const value of ['0','35','100']){
 first.slider.value=value;
 first.slider.oninput();
 assert.equal(first.percent.textContent,value+'%');
 assert.equal(first.root.lightness,(82+value*.16).toFixed(2)+'%');
 first.slider.onchange();
 assert.equal(boot().slider.value,value);
}
brightness='999';
assert.equal(boot().slider.value,'55');
boot(true).slider.onchange();
console.log('PASS brightness defaults, limits, live adjustments and persistence');
for (const name of ['rainbow','gold','dark','light']){
 boot().choose(name);
 assert.equal(boot().root.theme,name);
}
assert.equal((html.match(/data:font\/woff2;base64,/g)||[]).length,12);
assert.equal((html.match(/<h1>Filament Autoloader<\/h1>/g)||[]).length,1);
saved=undefined;
assert.equal(boot(false,true).root.theme,'light');
boot(false,true).choose('gold');
assert.equal(boot(false,true).root.theme,'gold');
