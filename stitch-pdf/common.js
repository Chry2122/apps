// Shared helpers: theme, service worker, drag & drop, downloads, toast.
(function(){
  const root=document.documentElement;
  const saved=localStorage.getItem('theme');
  const sys=matchMedia('(prefers-color-scheme: dark)');
  const apply=t=>{root.dataset.theme=t;const b=document.getElementById('themeBtn');if(b)b.title=t==='dark'?'Switch to light mode':'Switch to dark mode';};
  apply(saved||(sys.matches?'dark':'light'));
  sys.addEventListener('change',e=>{if(!localStorage.getItem('theme'))apply(e.matches?'dark':'light')});
  window.addEventListener('DOMContentLoaded',()=>{
    const b=document.getElementById('themeBtn');
    if(b){apply(root.dataset.theme);b.addEventListener('click',()=>{const t=root.dataset.theme==='dark'?'light':'dark';localStorage.setItem('theme',t);apply(t)})}
  });
  if('serviceWorker' in navigator && location.protocol!=='file:'){
    window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  }
})();
window.U={
  toast(msg){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t)}t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2600)},
  bytes(n){if(n<1024)return n+' B';if(n<1048576)return (n/1024).toFixed(1)+' KB';return (n/1048576).toFixed(2)+' MB'},
  download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)},
  baseName(n){return n.replace(/\.[^.]+$/,'')},
  dropZone(el,input,onFiles){
    el.addEventListener('click',()=>input.click());
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click()}});
    input.addEventListener('change',()=>{if(input.files.length)onFiles([...input.files]);input.value=''});
    ['dragenter','dragover'].forEach(ev=>el.addEventListener(ev,e=>{e.preventDefault();el.classList.add('over')}));
    ['dragleave','drop'].forEach(ev=>el.addEventListener(ev,e=>{e.preventDefault();el.classList.remove('over')}));
    el.addEventListener('drop',e=>{const f=[...e.dataTransfer.files];if(f.length)onFiles(f)});
  },
  // Reorderable list via drag handle; calls onMove(from,to)
  sortable(ul,onMove){
    let from=null;
    ul.addEventListener('dragstart',e=>{const li=e.target.closest('li');if(!li)return;from=+li.dataset.i;li.classList.add('dragging');e.dataTransfer.effectAllowed='move'});
    ul.addEventListener('dragend',e=>{const li=e.target.closest('li');if(li)li.classList.remove('dragging')});
    ul.addEventListener('dragover',e=>e.preventDefault());
    ul.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();const li=e.target.closest('li');if(!li||from===null)return;const to=+li.dataset.i;if(to!==from)onMove(from,to);from=null});
  },
  esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))},
  nextFrame(){return new Promise(r=>setTimeout(r,0))}
};

// ---------- Help guide: first-launch welcome + "?" button ----------
(function(){
  const cfg=window.HELP;if(!cfg)return;
  const KEY='help-seen:'+(cfg.id||location.pathname);
  let back,lastFocus;
  function build(){
    const bar=document.querySelector('header.app-bar');
    const btn=document.createElement('button');
    btn.className='help-btn';btn.id='helpBtn';btn.type='button';
    btn.textContent='?';btn.title='How to use '+cfg.name;btn.setAttribute('aria-label','How to use '+cfg.name);btn.setAttribute('aria-haspopup','dialog');
    const theme=document.getElementById('themeBtn');
    if(theme)bar.insertBefore(btn,theme);else bar.appendChild(btn);
    back=document.createElement('div');back.className='modal-back hidden';
    back.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="helpTitle" aria-describedby="helpDesc">
      <button class="close-x" type="button" aria-label="Close">✕</button>
      <div class="modal-head"><img src="icons/icon-96.png" alt=""><div><h2 id="helpTitle">Welcome to ${cfg.name}</h2><p>${cfg.tagline||''}</p></div></div>
      <p class="desc" id="helpDesc">${cfg.desc}</p>
      <h3>How to use it</h3>
      <ol class="steps">${cfg.steps.map(s=>`<li><span>${s}</span></li>`).join('')}</ol>
      <div class="privacy"><span aria-hidden="true">🔒</span><span>Everything runs on your PC, files never leave your device.</span></div>
      <div class="actions"><button class="btn primary" type="button" id="helpOk">Got it</button></div>
    </div>`;
    document.body.appendChild(back);
    btn.addEventListener('click',()=>open());
    back.querySelector('#helpOk').addEventListener('click',close);
    back.querySelector('.close-x').addEventListener('click',close);
    back.addEventListener('mousedown',e=>{if(e.target===back)close()});
  }
  function open(){lastFocus=document.activeElement;back.classList.remove('hidden');back.querySelector('#helpOk').focus()}
  function close(){
    if(back.classList.contains('hidden'))return;
    back.classList.add('hidden');
    try{localStorage.setItem(KEY,'1')}catch{}
    if(lastFocus&&document.contains(lastFocus)&&lastFocus!==document.body)lastFocus.focus();
    else document.getElementById('helpBtn').focus();
  }
  document.addEventListener('keydown',e=>{
    if(!back||back.classList.contains('hidden'))return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
    else if(e.key==='Tab'){ // keep focus inside the dialog
      const f=[...back.querySelectorAll('button')];const i=f.indexOf(document.activeElement);
      e.preventDefault();const n=e.shiftKey?(i<=0?f.length-1:i-1):(i===f.length-1?0:i+1);f[n].focus();
    }
  },true);
  function init(){build();let seen=null;try{seen=localStorage.getItem(KEY)}catch{}if(!seen)open()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
