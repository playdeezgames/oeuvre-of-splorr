// Viewer-chosen theme, kept in localStorage. Loaded in <head> so the page never flashes the wrong theme.
(()=>{
  const KEY='oeuvre-theme';
  const THEMES=[['default','Default'],['classifieds','Classifieds'],['pink','Aggressively pink']];
  const ok=t=>THEMES.some(([v])=>v===t);
  let cur='default';try{const s=localStorage.getItem(KEY);if(ok(s))cur=s}catch(e){}
  const apply=t=>{if(t==='default')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t)};
  apply(cur);
  document.addEventListener('DOMContentLoaded',()=>{
    const h=document.querySelector('header');if(!h)return;
    const lab=document.createElement('label');lab.className='theme-pick';lab.textContent='Theme ';
    const sel=document.createElement('select');sel.setAttribute('aria-label','Theme');
    for(const [v,n] of THEMES){const o=document.createElement('option');o.value=v;o.textContent=n;sel.append(o)}
    sel.value=cur;
    sel.onchange=()=>{cur=sel.value;apply(cur);try{localStorage.setItem(KEY,cur)}catch(e){}};
    lab.append(sel);h.prepend(lab);
  });
})();
