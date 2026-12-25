const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('launcher.js','utf8').split('\n(()=>{')[0]+'\ncreateRXFAVoyagerDock(menu,button)';
function el(){
 const attrs=new Map(),events={};
 return {attrs,events,style:{},isConnected:true,children:[],scrollTop:0,
 setAttribute(k,v){attrs.set(k,v)},removeAttribute(k){attrs.delete(k)},
 toggleAttribute(k,on){if(on)attrs.set(k,'');else attrs.delete(k)},
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}},
 prepend(n){n.parent=this;this.children.unshift(n)},
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.isConnected=false},
 addEventListener(n,f){events[n]=f}};
}
const main=el(),nav=el(),button=el(),menu=el(),head=el(),other=el(),events={};
main.append(other);main.scrollTop=120;
let showNav=true,standalone=0;
const document={head,createElement:el,querySelector:s=>s==='main.main'?main:showNav?nav:null,getElementById:id=>main.children.find(n=>n.id===id)};
const window={addEventListener(n,f){events[n]=f},open(){standalone++}};
const dock=vm.runInNewContext(code,{document,window,menu,button});
dock.open();assert(main.attrs.has('data-rxfa-voyager-open'));assert(button.attrs.has('aria-current'));
let frame=main.children.find(n=>n.id==='rxfa-voyager-dock');assert.equal(frame.src,'/rxfa.html?v=084');assert.equal(main.scrollTop,0);
assert(main.children.includes(other));dock.open();assert.equal(main.children.length,2);
events.click({composedPath:()=>[menu],target:{closest:()=>nav}});assert(main.attrs.has('data-rxfa-voyager-open'));
const back=el();frame.contentDocument={getElementById:id=>id==='homeView'?{}:back};frame.events.load();
back.events.click({preventDefault(){}});assert.equal(main.scrollTop,120);assert(!main.attrs.size);
assert(!button.attrs.size);assert(main.children.includes(other));
dock.open();events.click({composedPath:()=>[],target:{closest:()=>nav}});assert(!main.attrs.size);
dock.open();events.hashchange();assert(!main.attrs.size);
dock.open();frame=main.children.find(n=>n.id==='rxfa-voyager-dock');frame.contentDocument={getElementById:()=>null};frame.events.load();assert(!main.attrs.size);
const notice=main.children.find(n=>n.id==='rxfa-voyager-error');assert(notice);notice.children[0].onclick();assert(main.attrs.size);assert(!main.children.includes(notice));
events.popstate();showNav=false;dock.open();assert.equal(standalone,1);assert(!main.attrs.size);
console.log('PASS Voyager same-tab panel, native navigation, Back, blank-frame recovery and fallback');
