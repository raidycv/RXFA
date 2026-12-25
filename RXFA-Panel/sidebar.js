// A standalone page can be reached from older Mainsail _blank links.
async function rxSidebar(){
 if(!installed||typeof window==='undefined'||window.self!==window.top)return;
 try{
  const res=await fetch('/',{cache:'no-store'});
  if(!res.ok)return;
  const shell=new DOMParser().parseFromString(await res.text(),'text/html');
  if(!/mainsail/i.test(shell.title+' '+shell.querySelector('meta[name="application-name"]')?.content))return;
  const nav=document.createElement('nav');nav.id='rxSidebar';nav.setAttribute('aria-label','Printer navigation');
  const links=[['◈','Mainsail','/'],['▦','Dashboard','/'],['◉','Webcam','/cam'],['❯','Console','/console'],['RX','Autoloader',location.pathname],['▥','Heightmap','/heightmap'],['▤','G-Code Files','/files'],['◷','History','/history'],['⚙','Machine','/machine']];
  for(const [icon,name,href] of links){
   const link=document.createElement('a'),mark=document.createElement('span');
   mark.textContent=icon;mark.setAttribute('aria-hidden','true');link.append(mark,name);
   link.href=href;if(icon==='RX')link.setAttribute('aria-current','page');
   nav.append(link)
  }
  document.body.prepend(nav);document.body.classList.add('rxStandalone')
 }catch{ /* Back stays available even when the dashboard is offline. */ }
}
rxSidebar();
