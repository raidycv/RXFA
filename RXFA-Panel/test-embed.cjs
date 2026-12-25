const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const events={},on=(n,f)=>events[n]=f;
let frame;
function element() {
 const attrs=new Map();
 return {attrs,isConnected:true,style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},
 setAttribute(k,v){attrs.set(k,v)},removeAttribute(k){attrs.delete(k)},
 getBoundingClientRect:()=>({top:60}),remove(){this.isConnected=false;frame=null}};
}
const drawer=element(), main=element(), page=element();
drawer.offsetWidth=220;
main.querySelector=s=>s==='#page-container'?page:null;
page.after=f=>frame=f;
class Observer{observe(){}disconnect(){}}
const document={body:{},documentElement:{clientWidth:1200},head:{append(){}},getElementById:()=>null,querySelector:s=>s==='#content'?main:null,createElement:element};
const window={addEventListener:on,scrollTo(){},innerWidth:1200,innerHeight:900,scrollY:0};
vm.runInNewContext(fs.readFileSync('mainsail-embed.js','utf8'),{document,window,location:new URL('http://printer.local/'),URL,MutationObserver:Observer,ResizeObserver:Observer});
function click(href){
 const link={...element(),href,closest:()=>drawer};
 let intercepted=false;
 events.click({target:{closest:()=>link},button:0,preventDefault(){intercepted=true},stopImmediatePropagation(){}});
 return intercepted
}
for (const dest of ['/rxfa.html?v=070','/?rxfa-panel=1','/rxfa.html','/#/embed/filament-autoloader']){
 assert(click(dest));
 assert.equal(frame.src,'/rxfa.html?v=082');assert.equal(frame.style.width,'980px');assert.equal(frame.style.height,'840px');
 assert(page.attrs.has('data-rxfa-page'));assert(drawer.attrs.has('data-rxfa-drawer'));
 assert.equal(main.style['--rxfa-width'],'220px');
 drawer.offsetWidth=56;events.resize();assert.equal(main.style['--rxfa-width'],'56px');assert.equal(frame.style.width,'1144px');drawer.offsetWidth=220;
 window.innerWidth=document.documentElement.clientWidth=390;events.resize();assert.equal(frame.style.width,'390px');
 window.innerWidth=document.documentElement.clientWidth=1200;events.resize();
 const original=frame;click(dest);assert.equal(original,frame);
 assert(!click('/#/console'));assert(!frame);assert(!page.attrs.size);assert(!drawer.attrs.size);
}
assert(!click('https://other.example/rxfa.html'));
click('/?rxfa-panel=1');events.hashchange();assert(!frame);
console.log('PASS same-tab panel, both legacy URLs, 220/56px drawer, navigation and cleanup');
