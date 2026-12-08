const $=id=>document.getElementById(id);
const SK='cueflow-scripts',PK='cueflow-prefs';
const SAMPLE=`Welcome to CueFlow.

Paste your script here, press Start, and read at your own pace.

Use the arrow keys to change the speed while you talk, and press Space to pause whenever you need a breath.

Your scripts are saved automatically on this computer.`;
let scripts=JSON.parse(localStorage.getItem(SK)||'null')||[{id:Date.now(),title:'My first script',text:SAMPLE}];
let cur=scripts[0].id;
const COLORS=[['#000000','#ffffff'],['#000000','#ffd166'],['#ffffff','#111111'],['#0b1a2b','#7dd3fc'],['#111111','#4ade80']];
const prefs=Object.assign({speed:6,size:64,width:80,lh:140,mirrorH:false,mirrorV:false,countdown:'3',color:0},JSON.parse(localStorage.getItem(PK)||'{}'));
const save=()=>localStorage.setItem(SK,JSON.stringify(scripts));
const savePrefs=()=>localStorage.setItem(PK,JSON.stringify(prefs));
const get=()=>scripts.find(s=>s.id===cur);

function renderList(){
  $('scripts').innerHTML=scripts.map(s=>`<li class="${s.id===cur?'active':''}" data-id="${s.id}"><span class="name">${U.esc(s.title||'Untitled')}</span><span class="meta">${wc(s.text)}w</span></li>`).join('');
}
const wc=t=>(t.trim().match(/\S+/g)||[]).length;
function load(){const s=get();$('title').value=s.title;$('editor').value=s.text;stats();renderList()}
function stats(){const n=wc($('editor').value);const mins=n/(prefs.speed*25);$('words').textContent=`${n} words · about ${Math.max(1,Math.round(n/150))} min spoken`}
$('scripts').onclick=e=>{const li=e.target.closest('li');if(!li)return;cur=+li.dataset.id;load()};
$('title').oninput=()=>{get().title=$('title').value;save();renderList()};
$('editor').oninput=()=>{get().text=$('editor').value;save();stats();renderList()};
$('newBtn').onclick=()=>{const s={id:Date.now(),title:'Untitled script',text:''};scripts.unshift(s);cur=s.id;save();load();$('editor').focus()};
$('delBtn').onclick=()=>{if(!confirm('Delete this script?'))return;scripts=scripts.filter(s=>s.id!==cur);if(!scripts.length)scripts=[{id:Date.now(),title:'Untitled script',text:''}];cur=scripts[0].id;save();load()};
const importFile=async f=>{const s={id:Date.now(),title:U.baseName(f.name),text:await f.text()};scripts.unshift(s);cur=s.id;save();load();U.toast('Imported '+f.name)};
$('openBtn').onclick=()=>$('fileIn').click();
$('fileIn').onchange=()=>{if($('fileIn').files[0])importFile($('fileIn').files[0]);$('fileIn').value=''};
$('saveBtn').onclick=()=>{const s=get();U.download(new Blob([s.text],{type:'text/plain'}),(s.title||'script').replace(/[\\/:*?"<>|]/g,'_')+'.txt')};
['dragover','drop'].forEach(ev=>$('editor').addEventListener(ev,e=>{e.preventDefault();if(ev==='drop'&&e.dataTransfer.files[0])importFile(e.dataTransfer.files[0])}));

// Settings
const sliders={speed:v=>v,size:v=>v+' px',width:v=>v+'%'};
['speed','size','width','lh'].forEach(k=>{$(k).value=prefs[k];$(k).oninput=()=>{prefs[k]=+$(k).value;savePrefs();syncLabels();applyStyle()}});
['mirrorH','mirrorV'].forEach(k=>{$(k).checked=prefs[k];$(k).onchange=()=>{prefs[k]=$(k).checked;savePrefs();applyStyle()}});
$('countdown').value=prefs.countdown;$('countdown').onchange=()=>{prefs.countdown=$('countdown').value;savePrefs()};
$('swatches').innerHTML=COLORS.map((c,i)=>`<button data-c="${i}" style="background:${c[0]};color:${c[1]}" title="Colour preset">A</button>`).join('');
$('swatches').onclick=e=>{const b=e.target.closest('button');if(!b)return;prefs.color=+b.dataset.c;savePrefs();syncLabels();applyStyle()};
function syncLabels(){$('spdVal').textContent=prefs.speed;$('sizeVal').textContent=prefs.size+' px';$('widthVal').textContent=prefs.width+'%';$('hSpeed').textContent='Speed '+prefs.speed;
  [...$('swatches').children].forEach((b,i)=>b.classList.toggle('active',i===prefs.color))}
syncLabels();

// Prompter
let y=0,playing=false,last=0,hudT=0;
const P=$('prompter'),T=$('pText');
function applyStyle(){
  const [bg,fg]=COLORS[prefs.color];P.style.background=bg;T.style.color=fg;
  T.style.fontSize=prefs.size+'px';T.style.lineHeight=prefs.lh/100;T.style.padding=`0 ${(100-prefs.width)/2}vw`;
  $('guide').style.top='38vh';render();
}
function render(){
  $('stage').style.transform=`scale(${prefs.mirrorH?-1:1},${prefs.mirrorV?-1:1})`;
  T.style.transform=`translateY(${-y}px)`;
  const max=T.scrollHeight-innerHeight*0.38,pxs=pxPerSec();const left=Math.max(0,(max-y)/pxs);
  $('hLeft').textContent=`${Math.floor(left/60)}:${String(Math.floor(left%60)).padStart(2,'0')} left`;
}
const pxPerSec=()=>prefs.speed*prefs.size*0.09;
function frame(t){
  if(!P.classList.contains('on'))return;
  if(playing&&last){y+=pxPerSec()*(t-last)/1000;const max=T.scrollHeight-innerHeight*0.38;if(y>=max){y=max;setPlay(false)}}
  last=t;render();requestAnimationFrame(frame);
}
function setPlay(p){playing=p;$('hPlay').textContent=p?'Pause':'Play';showHud()}
function showHud(){const h=$('hud');h.classList.remove('fade');clearTimeout(hudT);hudT=setTimeout(()=>{if(playing)h.classList.add('fade')},2200)}
async function start(){
  const text=$('editor').value.trim();if(!text){U.toast('Write or paste a script first');return}
  T.innerHTML=`<div class="pad" style="height:38vh"></div>${U.esc(text)}<div class="pad" style="height:70vh"></div>`;
  y=0;last=0;P.classList.add('on');applyStyle();
  try{await document.documentElement.requestFullscreen()}catch{}
  requestAnimationFrame(frame);
  const n=+prefs.countdown;setPlay(false);
  for(let i=n;i>0;i--){$('count').textContent=i;await new Promise(r=>setTimeout(r,1000));if(!P.classList.contains('on'))return}
  $('count').textContent='';setPlay(true);
}
function exit(){P.classList.remove('on');playing=false;$('count').textContent='';if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
const speed=d=>{prefs.speed=Math.max(1,Math.min(20,prefs.speed+d));$('speed').value=prefs.speed;savePrefs();syncLabels();showHud()};
$('startBtn').onclick=start;$('hExit').onclick=exit;$('hPlay').onclick=()=>setPlay(!playing);$('hSlow').onclick=()=>speed(-1);$('hFast').onclick=()=>speed(1);
P.addEventListener('mousemove',showHud);
P.addEventListener('wheel',e=>{y=Math.max(0,y+e.deltaY);showHud()},{passive:true});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&P.classList.contains('on'))exit()});
addEventListener('keydown',e=>{
  if(!P.classList.contains('on'))return;
  const k=e.key;
  if(k===' '){e.preventDefault();setPlay(!playing)}else if(k==='ArrowUp'){e.preventDefault();speed(1)}else if(k==='ArrowDown'){e.preventDefault();speed(-1)}
  else if(k==='ArrowLeft'){y=Math.max(0,y-prefs.size*prefs.lh/100*3)}else if(k==='ArrowRight'){y+=prefs.size*prefs.lh/100*3}
  else if(k==='+'||k==='='){prefs.size=Math.min(140,prefs.size+4);$('size').value=prefs.size;savePrefs();syncLabels();applyStyle()}
  else if(k==='-'){prefs.size=Math.max(24,prefs.size-4);$('size').value=prefs.size;savePrefs();syncLabels();applyStyle()}
  else if(k==='Home'){y=0}else if(k==='Escape'){exit()}
});
load();
