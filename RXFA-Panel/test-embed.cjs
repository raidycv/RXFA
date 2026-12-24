const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const events={},on=(n,f)=>events[n]=f;
let frame,selected=false;
const page={isConnected:true,style:{display:'flex'},after(f){frame=f}};
class Observer{observe(){}disconnect(){}}
const document={body:{},addEventListener:on,querySelector:s=>s==='#content #page-container'?page:null,createElement:()=>({style:{},isConnected:true,getBoundingClientRect:()=>({top:60}),remove(){frame=null}})};
const window={addEventListener:on,scrollTo(){},innerHeight:900,scrollY:0};
vm.runInNewContext(fs.readFileSync('mainsail-embed.js','utf8'),{document,window,location:new URL('http://printer.local/'),URL,MutationObserver:Observer,ResizeObserver:Observer});
function click(href){
 const link={href,closest:()=>link,setAttribute(){selected=true},removeAttribute(){selected=false}};
 let intercepted=false;
 events.click({target:link,button:0,preventDefault(){intercepted=true},stopImmediatePropagation(){}});
 return intercepted
}
assert(!click('/#/embed/filament-autoloader'));
assert(click('/rxfa.html'));
assert.equal(frame.src,'/rxfa.html');assert.equal(frame.style.height,'840px');
assert.equal(page.style.display,'none');assert(selected);
assert(!click('/#/console'));assert(!frame);assert(!selected);assert.equal(page.style.display,'flex');
click('/rxfa.html');events.hashchange();assert(!frame);
console.log('PASS legacy inline panel, sidebar navigation and native route passthrough');
