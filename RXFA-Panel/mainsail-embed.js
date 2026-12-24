// Compatibility for Mainsail versions that render target="embed" as a plain link.
// Native /embed/... routes stay entirely under Mainsail's control.
(() => {
  if (window.top !== window.self) return;
  let panel, page, active, previous, observer;
  function close() {
    if (!panel) return;
    observer.disconnect();
    panel.remove();
    page.style.display = previous;
    active.removeAttribute('aria-current');
    panel = null;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!link.closest('.v-navigation-drawer,nav,aside')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || url.pathname !== '/rxfa.html' || url.hash) {
      close();
      return;
    }
    const container = document.querySelector('#content #page-container');
    if (!container) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (panel) return;
    page = container;
    active = link;
    previous = page.style.display;
    panel = document.createElement('iframe');
    panel.title = 'Filament Autoloader';
    panel.src = '/rxfa.html';
    panel.style.cssText = 'width:100%;display:block;border:0;background:#0d0f12';
    page.style.display = 'none';
    page.after(panel);
    active.setAttribute('aria-current', 'page');
    window.scrollTo(0, 0);
    const resize = () => {
      if (!panel) return;
      const top = panel.getBoundingClientRect().top + window.scrollY;
      panel.style.height = Math.max(1, window.innerHeight - top) + 'px';
    };
    observer = new ResizeObserver(resize);
    observer.observe(document.documentElement);
    resize();
  }, true);
  window.addEventListener('hashchange', close);
  window.addEventListener('popstate', close);
  new MutationObserver(() => {
    if (panel && (!panel.isConnected || !page.isConnected)) close();
  }).observe(document.body, {childList:true,subtree:true});
})();
