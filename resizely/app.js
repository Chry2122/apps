import { zipSync } from './vendor/fflate.js';
const $=id=>document.getElementById(id);
let imgs=[];// {file,url,w,h,out?}
const KEY='resizely-settings';
const fields=['mode','w','h','pct','noUp','fmt','q','bg','pattern'];
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');fields.forEach(f=>{if(s[f]!==undefined){const el=$(f);el.type==='checkbox'?el.checked=s[f]:el.value=s[f]}})}catch{}
const persist=()=>{const s={};fields.forEach(f=>{const el=$(f);s[f]=el.type==='checkbox'?el.checked:el.value});localStorage.setItem(KEY,JSON.stringify(s))};
function syncUI(){
  const m=$('mode').value;
  $('dimRow').classList.toggle('hidden',m==='percent'||m==='none');
  $('w').parentElement.classList.toggle('hidden',m==='height');$('h').parentElement.classList.toggle('hidden',m==='width');
  $('pctRow').classList.toggle('hidden',m!=='percent');
  $('qRow').classList.toggle('hidden',$('fmt').value==='image/png');
}
fields.forEach(f=>$(f).addEventListener('input',()=>{syncUI();persist()}));syncUI();
// Robust number boxes
const wBox=U.numberBox($('w'),{min:1,max:10000,onCommit:persist});
const hBox=U.numberBox($('h'),{min:1,max:10000,onCommit:persist});
const pctBox=U.sliderNumber($('pct'),$('pctNum'),{min:5,max:200,onCommit:()=>{syncUI();persist()}});
const qBox=U.sliderNumber($('q'),$('qNum'),{min:30,max:100,onCommit:persist});

async function add(files){
  for(const f of files){
    if(!f.type.startsWith('image/')){U.toast(f.name+' is not an image');continue}
    const url=URL.createObjectURL(f);
    try{const bmp=await createImageBitmap(f);imgs.push({file:f,url,w:bmp.width,h:bmp.height});bmp.close()}catch{U.toast('Cannot read '+f.name);URL.revokeObjectURL(url)}
  }
  render();
}
function render(){
  $('thumbs').innerHTML=imgs.map((m,i)=>`<div class="th"><img src="${m.url}" alt=""><button class="rm" data-rm="${i}" title="Remove">✕</button><div class="info"><b>${U.esc(m.file.name)}</b>
  <span class="muted">${m.w}×${m.h} · ${U.bytes(m.file.size)}</span>${m.out?`<br>→ ${m.out.w}×${m.out.h} · ${U.bytes(m.out.size)} <span class="save">${pctDiff(m.file.size,m.out.size)}</span>`:''}</div></div>`).join('');
  $('empty').classList.toggle('hidden',imgs.length>0);$('go').disabled=!imgs.length;
  $('count').textContent=imgs.length?`(${imgs.length})`:'';
}
const pctDiff=(a,b)=>{const d=Math.round((1-b/a)*100);return d>0?`−${d}%`:`+${-d}%`};
$('thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;const [m]=imgs.splice(+b.dataset.rm,1);URL.revokeObjectURL(m.url);render()});
$('clear').onclick=()=>{imgs.forEach(m=>URL.revokeObjectURL(m.url));imgs=[];render();$('stat').textContent='';$('bar').style.width='0'};
U.dropZone($('drop'),$('input'),add);

function target(w,h){
  const m=$('mode').value,W=wBox.value||w,H=hBox.value||h,noUp=$('noUp').checked;
  let s=1;
  if(m==='fit')s=Math.min(W/w,H/h);else if(m==='width')s=W/w;else if(m==='height')s=H/h;else if(m==='percent')s=pctBox.value/100;
  if(noUp&&s>1)s=1;
  return [Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s))];
}
const EXT={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
async function process(m,i){
  const bmp=await createImageBitmap(m.file);
  const [tw,th]=target(bmp.width,bmp.height);
  let fmt=$('fmt').value;if(fmt==='same')fmt=EXT[m.file.type]?m.file.type:'image/png';
  const c=new OffscreenCanvas(tw,th);const ctx=c.getContext('2d');
  if(fmt==='image/jpeg'){ctx.fillStyle=$('bg').value;ctx.fillRect(0,0,tw,th)}
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  // Step down in halves for sharper large reductions
  let src=bmp,sw=bmp.width,sh=bmp.height;
  while(sw/2>tw&&sh/2>th){const t=new OffscreenCanvas(Math.round(sw/2),Math.round(sh/2));const tc=t.getContext('2d');tc.imageSmoothingQuality='high';tc.drawImage(src,0,0,t.width,t.height);src=t;sw=t.width;sh=t.height}
  ctx.drawImage(src,0,0,tw,th);bmp.close();
  const blob=await c.convertToBlob({type:fmt,quality:qBox.value/100});
  const name=($('pattern').value||'{name}').replace(/\{name\}/g,U.baseName(m.file.name)).replace(/\{n\}/g,String(i+1)).replace(/\{w\}/g,tw).replace(/\{h\}/g,th).replace(/[\\/:*?"<>|]/g,'_')+'.'+EXT[fmt];
  m.out={w:tw,h:th,size:blob.size,blob,name};
}
$('go').onclick=async()=>{
  [wBox,hBox,pctBox,qBox].forEach(b=>b.commit());
  const go=$('go');go.disabled=true;go.textContent='Processing…';
  let before=0,after=0;
  for(let i=0;i<imgs.length;i++){
    try{await process(imgs[i],i)}catch(e){console.error(e);U.toast('Failed: '+imgs[i].file.name)}
    $('bar').style.width=((i+1)/imgs.length*100)+'%';await U.nextFrame();
  }
  const done=imgs.filter(m=>m.out);
  done.forEach(m=>{before+=m.file.size;after+=m.out.size});
  // unique names
  const seen={};done.forEach(m=>{let n=m.out.name;if(seen[n]){const k=++seen[n];n=n.replace(/(\.\w+)$/,`-${k}$1`)}else seen[n]=1;m.out.name=n});
  if(done.length===1)U.download(done[0].out.blob,done[0].out.name);
  else if(done.length){const files={};for(const m of done)files[m.out.name]=new Uint8Array(await m.out.blob.arrayBuffer());U.download(new Blob([zipSync(files,{level:0})],{type:'application/zip'}),'resizely-images.zip')}
  render();
  $('stat').textContent=done.length?`${done.length} image${done.length>1?'s':''} · ${U.bytes(before)} → ${U.bytes(after)} (${pctDiff(before,after)})`:'';
  go.textContent='Process images';go.disabled=false;if(done.length)U.toast('Done – your download has started');
};
