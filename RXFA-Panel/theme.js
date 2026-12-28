// Browser preference only. No printer settings or commands are involved.
;(()=>{
 const pick=document.getElementById('panelTheme');
 if(!pick || !document.documentElement?.setAttribute)return;
 const key='rxfa.theme';
 function apply(value){
  pick.value=value==='light'?'light':'dark';
  document.documentElement.setAttribute('data-theme',pick.value);
 }
 let saved;
 try{saved=localStorage.getItem(key)}catch{}
 apply(saved);
 pick.onchange=()=>{
  apply(pick.value);
  try{localStorage.setItem(key,pick.value)}catch{}
 };
})();
