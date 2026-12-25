// Keep Mainsail mounted. Only the router's content is replaced visually.
(() => {
  if (window.top !== window.self || document.getElementById('rxfa-dock-style')) return;
  const style = document.createElement('style');
  style.id = 'rxfa-dock-style';
  style.textContent = `
    #rxfa-dock {display:block;box-sizing:border-box;width:100%;max-width:100%;border:0;background:#0d0f12}
    [data-rxfa-page] {display:none!important}
    [data-rxfa-current] {background:rgba(128,128,128,.23)!important;box-shadow:inset -3px 0 #f44942}
    @media (min-width:700px) {
      [data-rxfa-open] > .v-main__wrap {min-width:0;width:100%}
      [data-rxfa-open] {box-sizing:border-box;min-width:0;padding-left:var(--rxfa-width)!important}
      .v-navigation-drawer[data-rxfa-drawer] {transform:translateX(0)!important;visibility:visible!important}
    }`;
  document.head.append(style);
  let state = null;
  function resize() {
    if (!state) return;
    const {frame,main,drawer}=state;
    const width = drawer.offsetWidth || 0;
    main.style.setProperty('--rxfa-width', width+'px');
    const reserved = window.innerWidth >= 700 ? width : 0;
    frame.style.width = Math.max(1, document.documentElement.clientWidth - reserved)+'px';
    const top = frame.getBoundingClientRect().top + window.scrollY;
    frame.style.height = Math.max(1,window.innerHeight-top)+'px';
  }
  function close() {
    if (!state) return;
    const {frame,main,page,drawer,link,observer,scroll}=state;
    state=null;
    observer.disconnect();
    frame.remove();
    page.removeAttribute('data-rxfa-page');
    main.removeAttribute('data-rxfa-open');
    main.style.removeProperty('--rxfa-width');
    drawer.removeAttribute('data-rxfa-drawer');
    link.removeAttribute('data-rxfa-current');
    window.scrollTo(0,scroll);
  }
  function open(link,drawer) {
    if (state) return;
    const main=document.querySelector('main.v-main') || document.querySelector('#content') || document.querySelector('main');
    const page=main?.querySelector('#page-container') || main?.querySelector('.v-main__wrap > .container') || main?.querySelector('.v-main__wrap') || main?.querySelector(':scope > .container');
    if (!page) { window.open('/rxfa.html','_blank','noopener'); return; }
    const frame=document.createElement('iframe');
    frame.id='rxfa-dock';
    frame.title='Filament Autoloader';
    document.getElementById?.('rxfa-error')?.remove();
    frame.addEventListener?.('load',()=>{
      if(state?.frame!==frame)return;
      try { if(frame.contentDocument?.querySelector('#homeView'))return; } catch {}
      close();
      const error=document.createElement('div');
      error.id='rxfa-error';
      error.setAttribute('role','alert');
      error.style.cssText='padding:12px;background:#412727;color:white';
      error.textContent='RX Autoloader failed to load. Check the RXFA installation. ';
      const retry=document.createElement('button');
      retry.textContent='Retry';
      retry.onclick=()=>open(link,drawer);
      error.append(retry);
      main.prepend(error);
    });
    frame.src='/rxfa.html?v=082';
    const observer=new ResizeObserver(resize);
    state={frame,main,page,drawer,link,observer,scroll:window.scrollY};
    link.setAttribute('data-rxfa-current','');
    drawer.setAttribute('data-rxfa-drawer','');
    main.setAttribute('data-rxfa-open','');
    page.setAttribute('data-rxfa-page','');
    page.after(frame);
    window.scrollTo(0,0);
    observer.observe(drawer);
    observer.observe(main);
    resize();
  }
  function isPanel(link) {
    const url=new URL(link.href, location.href);
    return url.origin===location.origin && (url.pathname==='/rxfa.html' ||
      url.searchParams.get('rxfa-panel')==='1' || ['#/embed/filament-autoloader','#/embed/autoloader'].includes(url.hash));
  }
  window.addEventListener('click',event=>{
    const link=event.target.closest?.('a[href]');
    const drawer=link?.closest('.v-navigation-drawer') || link?.closest('nav,aside');
    if (!drawer || event.button!==0) return;
    if (!isPanel(link)) {close();return}
    event.preventDefault();
    event.stopImmediatePropagation();
    open(link,drawer);
  },true);
  window.addEventListener('resize',resize);
  window.addEventListener('hashchange',close);
  window.addEventListener('popstate',close);
  let pending = new URL(location.href).searchParams.get('rxfa-panel')==='1';
  function check() {
    if(state && (!state.frame.isConnected || !state.page.isConnected || !state.drawer.isConnected))close();
    if(!pending)return;
    const link=document.querySelector('.v-navigation-drawer a[href*="rxfa-panel=1"], .v-navigation-drawer a[href*="/rxfa.html"]');
    if (!link || !document.querySelector('#content #page-container')) return;
    pending=false;
    const url=new URL(location.href);
    url.searchParams.delete('rxfa-panel');
    history.replaceState(history.state,'',url.href);
    open(link,link.closest('.v-navigation-drawer'));
  }
  new MutationObserver(check).observe(document.body,{childList:true,subtree:true});
  check();
})();
