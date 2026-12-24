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
 root.querySelector('#rx').onclick=()=>window.open('/rxfa.html','_blank','noopener');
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
 function place(){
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
   const score=(rect.right>0&&rect.left<innerWidth?10:0)+(area.matches('.v-navigation-drawer')?4:0);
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
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
 window.addEventListener('resize',schedule);
 window.addEventListener('hashchange',schedule);
 place()
})();
