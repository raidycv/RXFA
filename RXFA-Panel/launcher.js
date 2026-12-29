// Mount the existing panel inside Voyager's scrolling content area. No app
// router rewrite and no changes to printer actions or navigation handlers.
function createRXFAVoyagerDock(menu,button){
 const style=document.createElement('style');
 style.textContent=`
 [data-rxfa-voyager-open]>:not(#rxfa-voyager-dock){display:none!important}
 #rxfa-voyager-dock{display:block;width:100%;height:100%;min-height:240px;border:0;border-radius:10px;background:#0d0f12;box-sizing:border-box}
 #rxfa-voyager-error{padding:12px;margin:8px 0;color:inherit;border:1px solid #a85555;border-radius:8px}
 `;
 document.head.append(style);
 let state=null;
 const active=on=>{
  menu.toggleAttribute('data-rxfa-active',on);
  if(on)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  button.style.background=on?'#8997a43a':'';
 };
 function close(){
  if(!state)return;
  const {main,frame,scroll}=state;
  state=null;
  frame.remove();
  main.removeAttribute('data-rxfa-voyager-open');
  main.scrollTop=scroll;
  active(false);
 }
 function open(){
  if(state)return;
  const main=document.querySelector('main.main');
  // Preserve standalone behavior on frontends without the Voyager shell.
  if(!main||!document.querySelector('nav.sn,nav.bnav')){
   window.open('/rxfa.html','_blank','noopener');return;
  }
  document.getElementById('rxfa-voyager-error')?.remove();
  const frame=document.createElement('iframe');
  frame.id='rxfa-voyager-dock';frame.title='Filament Autoloader';
  frame.src='/rxfa.html?v=084';
  state={main,frame,scroll:main.scrollTop};
  frame.addEventListener('load',()=>{
   if(state?.frame!==frame)return;
   try{
    if(frame.contentDocument?.getElementById('homeView')){
     // The panel Back link returns to the previous Voyager page.
     const back=frame.contentDocument.getElementById('backHome');
     if(back)back.addEventListener('click',e=>{e.preventDefault();close()});
     return;
    }
   }catch{}
   close();
   const notice=document.createElement('div');notice.id='rxfa-voyager-error';notice.setAttribute('role','alert');
   notice.textContent='RX Autoloader failed to load. Check the RXFA installation. ';
   const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=open;
   notice.append(retry);main.prepend(notice);
  });
  main.setAttribute('data-rxfa-voyager-open','');
  main.append(frame);main.scrollTop=0;active(true);
 }
 // Let all native Voyager navigation and print actions keep their behavior.
 window.addEventListener('click',e=>{
  if(!state||e.composedPath().includes(menu))return;
  if(e.target.closest?.('nav.sn,nav.bnav'))close();
 },true);
 window.addEventListener('hashchange',close);
 window.addEventListener('popstate',close);
 return {open,close,check(){if(state&&(!state.main.isConnected||!state.frame.isConnected))close()}};
}
(()=>{
 if(document.getElementById('rxfa-launcher')||window.top!==window.self)return;
 const host=document.createElement('div');host.id='rxfa-launcher';
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{all:initial}button,a{font:600 14px system-ui;color:white;cursor:pointer;border:none;text-decoration:none}
 button{background:#303540;padding:8px 14px;border-radius:10px}
 #rx{position:fixed;right:12px;bottom:calc(74px + env(safe-area-inset-bottom));background:#17191f;color:#fff;border:1px solid #694043;border-left:4px solid #fb393e;box-shadow:0 4px 14px #0006;z-index:999;padding:10px 13px;letter-spacing:.06em}
 #rx:hover{background:#a12025}
 </style><button id="rx" title="Filament Autoloader">Filament Autoloader</button>`;
 root.querySelector('#rx').onclick=()=>dock.open();
 document.body.append(host);
 const fallback=root.querySelector('#rx');
 const menu=document.createElement('div');
 menu.id='rxfa-sidebar';
 const inner=menu.attachShadow({mode:'open'});
 inner.innerHTML=`<style>
 button{width:100%;display:flex;align-items:center;box-sizing:border-box;cursor:pointer;background:transparent;border:0;text-align:left;color:inherit;font:inherit;font-size:var(--rx-font,13px);font-weight:var(--rx-weight,600);gap:var(--rx-gap,16px);border-radius:10px;padding:0 var(--rx-pad,16px);min-height:var(--rx-height,46px);overflow:hidden}
 button:hover,button:focus-visible{background:#8997a422}svg{width:24px;height:24px;flex:none}span{white-space:normal;line-height:1.2;padding:5px 0}
 </style><button type="button" aria-label="Filament Autoloader" title="Filament Autoloader"><svg viewBox="0 0 36 20" aria-hidden="true"><path fill="currentColor" d="M1 2h14c8 0 6 10 0 11l5 5h-6l-5-5H8l-5 5H0l8-9h6c2 0 3-3 1-3H5z"/><path fill="#ed343a" d="M19 2h5l3 5 5-5h4l-7 8 6 8h-6l-3-5-6 5h-4l8-8z"/></svg><span>Filament Autoloader</span></button>`;
 inner.querySelector('button').onclick=()=>fallback.click();
 const dock=createRXFAVoyagerDock(menu,inner.querySelector('button'));
 // Voyager imports Mainsail theme links as link-<slug> buttons. Keep the
 // original Vue button, route, active state and drag/edit handlers intact.
 const nativeStyle=document.createElement('style');
 nativeStyle.textContent=`
 nav.sn .it[data-rxfa-native] > svg:not([data-rxfa-logo]){display:none!important}
 nav.sn .it[data-rxfa-native] > svg[data-rxfa-logo]{width:24px;height:20px;flex:none;color:inherit;pointer-events:none}
 `;
 document.head.append(nativeStyle);
 let candidate=null,branded=null;
 function restoreNative(){
  if(!branded)return;
  const {item,label,logo}=branded;
  logo.remove();
  item.removeAttribute('data-rxfa-native');
  if(label.textContent==='Filament Autoloader')label.textContent='Autoloader';
  branded=null
 }
 async function verifyLink(check){
  try{
   const response=await fetch('/server/files/config/.theme/navi.json',{cache:'no-store'});
   if(!response.ok)return;
   const links=await response.json();
   if(!Array.isArray(links))return;
   const matches=links.filter(x=>typeof x?.title==='string'&&x.title.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')==='autoloader');
   if(matches.length!==1||typeof matches[0].href!=='string')return;
   const url=new URL(matches[0].href,location.origin);
   if(url.origin!==location.origin||url.pathname!=='/rxfa.html'||candidate!==check)return;
   candidate.verified=true;
   schedule()
  }catch{ /* Older or protected dashboards keep the standalone shortcut. */ }
 }
 function nativeReady(){
  // Voyager only sets data-id while editing. Normal sidebar rows are buttons.
  const rows=[...document.querySelectorAll('nav.sn button.it')].filter(row=>
   row===branded?.item||row.querySelector(':scope > span:first-of-type')?.textContent.trim()==='Autoloader');
  const item=rows.length===1?rows[0]:null;
  if(item!==candidate?.item){
   restoreNative();
   candidate=item?{item,verified:false}:null;
   if(item)verifyLink(candidate)
  }
  if(!candidate?.verified||!item.offsetHeight)return false;
  const label=item.querySelector(':scope > span:first-of-type');
  const icon=item.querySelector(':scope > svg:not([data-rxfa-logo])');
  if(!icon||!label||!['Autoloader','Filament Autoloader'].includes(label.textContent.trim())){
   restoreNative();
   return false
  }
  if(branded&&(branded.label!==label||branded.logo.parentNode!==item))restoreNative();
  if(!branded){
   if(label.textContent.trim()!=='Autoloader')return false;
   const logo=inner.querySelector('svg').cloneNode(true);
   logo.setAttribute('data-rxfa-logo','');
   item.setAttribute('data-rxfa-native','');
   icon.before(logo);
   branded={item,label,logo}
  }
  if(label.textContent.trim()==='Autoloader')label.textContent='Filament Autoloader';
  const rect=branded.logo.getBoundingClientRect();
  return label.textContent==='Filament Autoloader'&&rect.width>0&&rect.height>0&&
   getComputedStyle(branded.logo).visibility==='visible'&&getComputedStyle(icon).display==='none'
 }
 function place(){
  dock.check();
  if(nativeReady()){
   fallback.hidden=true;
   menu.remove();
   return
  }
  const areas=[...document.querySelectorAll('.v-navigation-drawer,aside,nav,[role="navigation"],.sidebar')];
  let pick=null,best=-1;
  for(const area of areas){
   if(area.closest('header,.v-app-bar')||area.offsetWidth<30)continue;
   const items=[...area.querySelectorAll('a[href],button,.v-list-item,.v-list__tile,[role="menuitem"]')].filter(el=>el.offsetHeight>0&&!el.closest('#rxfa-sidebar'));
   const route=el=>[el.getAttribute('href'),el.getAttribute('title'),el.textContent].join(' ').toLowerCase();
   if(items.length<2||!items.some(el=>/dashboard|console|machine|gcode|heightmap|configurator|calibration|printer|files/.test(route(el))))continue;
   const ref=items.find(el=>/calibration|pa sensei/.test(route(el)))||items.find(el=>/console|machine|configurator/.test(route(el)))||items[0];
   const anchor=ref.closest('li,.v-list-item,.v-list__tile')||ref;
   const rect=area.getBoundingClientRect();
   const score=(rect.right>0&&rect.left<innerWidth?10:0)+(area.matches('.v-navigation-drawer,nav.sn')?4:0);
   if(score>best){pick={anchor,ref};best=score}
  }
  fallback.hidden=!!pick;
  if(!pick){menu.remove();return}
  const {anchor,ref}=pick;
  if(anchor.nextElementSibling!==menu)anchor.after(menu);
  const style=getComputedStyle(ref),label=ref.querySelector('.v-list-item__title,.v-list__tile__title')||[...ref.querySelectorAll('span')].find(x=>x.textContent.trim()&&!x.querySelector('svg'))||ref;
  const font=getComputedStyle(label);
  menu.style.color=style.color;menu.style.fontFamily=font.fontFamily;menu.style.setProperty('--rx-font',Math.min(14,Math.max(12,parseFloat(font.fontSize)||13))+'px');
  menu.style.setProperty('--rx-weight',String(Math.max(500,parseInt(font.fontWeight)||600)));
  menu.style.setProperty('--rx-height',Math.max(36,Math.min(64,ref.offsetHeight))+'px');
  const pad=parseFloat(style.paddingLeft)||16;
  menu.style.setProperty('--rx-pad',pad+'px');
  menu.style.setProperty('--rx-gap',Math.max(12,Math.min(40,label.getBoundingClientRect().left-ref.getBoundingClientRect().left-pad-24))+'px');
  inner.querySelector('span').hidden=anchor.offsetWidth<100;
 }
 let queued=false;
 function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;place()})}}
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,characterData:true});
 window.addEventListener('resize',schedule);
 window.addEventListener('hashchange',schedule);
 place()
})();
