// Run with jsdom installed. Simulate Voyager SideNav's normal (non-edit) buttons.
const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs');
const script=fs.readFileSync('launcher.js','utf8');
async function check(href,match){
 const dom=new JSDOM('<nav class="sn"><button class="it">Dashboard</button><button class="it" id="native"><svg></svg><span>Autoloader</span></button><button class="it">PA Sensei</button><button class="it">Console</button></nav>',{url:'http://printer.local:1977/',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,d=w.document,item=d.querySelector('#native');
 Object.defineProperties(w.HTMLElement.prototype,{offsetHeight:{get:()=>44},offsetWidth:{get:()=>240}});
 w.Element.prototype.getBoundingClientRect=()=>({width:24,height:20,left:0,right:24});
 w.fetch=async()=>({ok:true,json:async()=>[{title:'Autoloader',href}]});
 // Stop the launcher's scheduling before jsdom tears down the document.
 const frames=new Set(),raf=w.requestAnimationFrame.bind(w);
 w.requestAnimationFrame=callback=>{
  const id=raf(t=>{frames.delete(id);callback(t)});
  frames.add(id);return id;
 };
 const tick=()=>new Promise(resolve=>w.requestAnimationFrame(resolve));
 item.onclick=()=>{w.location.hash='/link-autoloader'};
 try{
  w.eval(script);
  assert(d.querySelector('#rxfa-sidebar'));
  await tick();await tick();
  if(!match){
   assert.equal(item.textContent,'Autoloader');
   assert(d.querySelector('#rxfa-sidebar'));
   return
  }
  assert.equal(item.textContent,'Filament Autoloader');
  assert.equal(item.querySelectorAll('[data-rxfa-logo] path').length,2);
  assert.equal(d.querySelector('#rxfa-sidebar'),null);
  item.click();assert.equal(w.location.hash,'#/link-autoloader');
  item.remove();await tick();await tick();
  assert(d.querySelector('#rxfa-sidebar'));
  assert.equal(item.textContent,'Autoloader');
 }finally{w.requestAnimationFrame=()=>0;for(const id of frames)w.cancelAnimationFrame(id);w.close()}
}
(async()=>{
 await check('/rxfa.html?v=082',true);
 await check('/other',false);
 await check('https://elsewhere.invalid/rxfa.html',false);
 console.log('PASS native logo, name, original navigation, fallback and unrelated destinations')
})().catch(e=>{console.error(e);process.exitCode=1});
