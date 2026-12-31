// Browser preference only. No printer settings or commands are involved.
;(()=>{
 const pick=document.getElementById('panelTheme');
 if(!pick || !document.documentElement?.setAttribute)return;
 const key='rxfa.theme';
 function apply(value){
  pick.value=['light','rainbow','gold'].includes(value)?value:'dark';
  document.documentElement.setAttribute('data-theme',pick.value);
 }
 const slider=document.getElementById('themeBrightness');
 const percent=document.getElementById('themePercent');
 const brightnessKey='rxfa.themeBrightness';
 function setBrightness(value){
  const level=/^(100|[1-9]?\d)$/.test(value)?Number(value):55;
  slider.value=String(level);
  percent.textContent=level+'%';
  document.documentElement.style.setProperty('--panel-lightness',(82+level*.16).toFixed(2)+'%');
 }
 let brightness;
 try{brightness=localStorage.getItem(brightnessKey)}catch{}
 setBrightness(brightness);
 slider.oninput=()=>setBrightness(slider.value);
 slider.onchange=()=>{try{localStorage.setItem(brightnessKey,slider.value)}catch{}};
 let saved;
 try{saved=localStorage.getItem(key)}catch{}
 const system=typeof matchMedia==='function' && matchMedia('(prefers-color-scheme: light)');
 let automatic=saved==null;
 apply(automatic && system.matches?'light':saved);
 if(system)system.addEventListener?.('change',e=>{if(automatic)apply(e.matches?'light':'dark')});
 pick.onchange=()=>{
  automatic=false;
  apply(pick.value);
  try{localStorage.setItem(key,pick.value)}catch{}
 };
})();

;(()=>{
 const pick=document.getElementById('driveStyle');
 if(!pick||!document.documentElement?.setAttribute)return;
 const key='rxfa.driveStyle';
 function show(style){
  pick.value=style==='twin'?'twin':'original';
  document.documentElement.setAttribute('data-drive',pick.value);
 }
 let saved;
 try{saved=localStorage.getItem(key)}catch{}
 show(saved);
 pick.onchange=()=>{
  show(pick.value);
  try{localStorage.setItem(key,pick.value)}catch{}
 };
})();
