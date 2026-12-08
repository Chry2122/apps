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

// ---------- Styled range sliders: filled track ----------
(function(){
  const paint=r=>{const mn=+r.min||0,mx=r.max===''?100:+r.max;const p=mx>mn?((+r.value-mn)/(mx-mn))*100:0;r.style.setProperty('--p',Math.max(0,Math.min(100,p))+'%')};
  const all=()=>document.querySelectorAll('input[type=range]:not(.trim-h)').forEach(paint);
  document.addEventListener('input',e=>{if(e.target.matches&&e.target.matches('input[type=range]'))paint(e.target)},true);
  const init=()=>{all();new MutationObserver(all).observe(document.body,{attributes:true,subtree:true,attributeFilter:['min','max','value']})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  window.U.paintRanges=all;
})();

// ---------- Robust typeable number box ----------
// U.numberBox(el, {min, max, decimals, onCommit(value)})  -> {value, set(v), commit(), refresh()}
// min/max can be functions. While typing, the text is never rewritten. On blur/Enter the value is
// rounded and clamped; empty or invalid text goes back to the last valid value.
window.U.numberBox=function(el,o){
  const dec=o.decimals||0;
  const getMin=()=>typeof o.min==='function'?o.min():(o.min??-Infinity);
  const getMax=()=>typeof o.max==='function'?o.max():(o.max??Infinity);
  const round=v=>{const f=Math.pow(10,dec);return Math.round(v*f)/f};
  const fmt=v=>dec?String(round(v))+'':String(Math.round(v));
  let last=parseFloat(el.value);if(!isFinite(last))last=Math.max(getMin(),0);if(!isFinite(last))last=0;
  last=round(Math.min(getMax(),Math.max(getMin(),last)));el.value=fmt(last);
  const pattern=()=>dec?/^(\d+(\.\d*)?|\.\d+)$/:/^\d+$/;
  const clean=s=>{s=String(s).replace(/,/g,'.').replace(dec?/[^0-9.]/g:/[^0-9]/g,'');if(dec){const i=s.indexOf('.');if(i>=0)s=s.slice(0,i+1)+s.slice(i+1).replace(/\./g,'')}return s};
  const current=()=>{const t=el.value.trim();return pattern().test(t)?parseFloat(t):NaN};
  function write(v,notify){v=round(Math.min(getMax(),Math.max(getMin(),v)));const changed=v!==last;last=v;
    if(document.activeElement!==el||notify)el.value=fmt(v); // never rewrite text while the user is typing
    el.classList.remove('bad');if(notify&&changed&&o.onCommit)o.onCommit(v)}
  function reclamp(){const c=round(Math.min(getMax(),Math.max(getMin(),last)));if(c!==last){last=c;if(document.activeElement!==el)el.value=fmt(c);o.onCommit&&o.onCommit(c,true)}}
  function commit(){const v=current();if(isNaN(v)){el.value=fmt(last);el.classList.remove('bad');return}write(v,true)}
  el.type='text';el.inputMode=dec?'decimal':'numeric';el.autocomplete='off';el.classList.add('num');
  el.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Enter'){e.preventDefault();commit();el.select();return}
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();commit();const st=o.step||(dec?0.1:1);write(last+(e.key==='ArrowUp'?st:-st),true);return}
    if(e.key.length===1){
      const ok=/\d/.test(e.key)||(dec&&(e.key==='.'||e.key===','));
      if(!ok){e.preventDefault();return}
      if(dec&&(e.key==='.'||e.key===',')&&el.value.includes('.')&&el.selectionStart===el.selectionEnd)e.preventDefault();
    }
  });
  el.addEventListener('paste',e=>{e.preventDefault();const t=clean((e.clipboardData||window.clipboardData).getData('text').trim());if(!t)return;
    const s=el.selectionStart,en=el.selectionEnd;el.value=clean(el.value.slice(0,s)+t+el.value.slice(en));el.dispatchEvent(new Event('input',{bubbles:true}))});
  el.addEventListener('input',()=>{const c=clean(el.value);if(c!==el.value){const pos=el.selectionStart-(el.value.length-c.length);el.value=c;try{el.setSelectionRange(pos,pos)}catch{}}
    const v=current();el.classList.toggle('bad',el.value.trim()!==''&&(isNaN(v)||v<getMin()||v>getMax()))});
  el.addEventListener('blur',commit);
  el.addEventListener('wheel',e=>{if(document.activeElement!==el)return;e.preventDefault();commit();const st=o.step||(dec?0.1:1);write(last+(e.deltaY<0?st:-st),true)},{passive:false});
  return {get value(){return last},set(v,notify){write(v,!!notify)},commit,reclamp};
};
// Link a range slider with a number box (two-way)
window.U.sliderNumber=(range,box,o={})=>{
  if(box.value.trim()===''&&range.value!=='')box.value=range.value;
  const nb=U.numberBox(box,Object.assign({},o,{onCommit:v=>{range.value=v;U.paintRanges();o.onCommit&&o.onCommit(v)}}));
  range.addEventListener('input',()=>{nb.set(+range.value);o.onCommit&&o.onCommit(nb.value)});
  return nb;
};
