import { PDFDocument, degrees } from './vendor/pdf-lib.esm.min.js';
import { zipSync } from './vendor/fflate.js';
const $=id=>document.getElementById(id);

// Tabs
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x===b));
  ['merge','pages'].forEach(t=>$('tab-'+t).classList.toggle('hidden',t!==b.dataset.tab));
});

const savePdf=async(doc,name)=>{const bytes=await doc.save();U.download(new Blob([bytes],{type:'application/pdf'}),name);return bytes.length};
const load=async f=>PDFDocument.load(await f.arrayBuffer(),{ignoreEncryption:true});

// ---------- Merge ----------
let items=[];
async function addMerge(files){
  for(const f of files){
    if(!/pdf$/i.test(f.type)&&!/\.pdf$/i.test(f.name)){U.toast(f.name+' is not a PDF');continue}
    try{const d=await load(f);items.push({file:f,pages:d.getPageCount()})}catch(e){U.toast('Could not read '+f.name)}
  }
  renderMerge();
}
function renderMerge(){
  const ul=$('mergeList');
  ul.innerHTML=items.map((it,i)=>`<li draggable="true" data-i="${i}"><span class="muted" style="cursor:grab">⠿</span><span class="name">${U.esc(it.file.name)}</span><span class="meta">${it.pages} page${it.pages>1?'s':''} · ${U.bytes(it.file.size)}</span>
  <button class="btn icon ghost" data-up="${i}" title="Move up">↑</button><button class="btn icon ghost" data-down="${i}" title="Move down">↓</button><button class="btn icon ghost" data-rm="${i}" title="Remove">✕</button></li>`).join('');
  $('mergeEmpty').classList.toggle('hidden',items.length>0);
  $('mergeBtn').disabled=items.length<2;
  const total=items.reduce((a,b)=>a+b.pages,0);
  $('mergeCount').textContent=items.length?`(${items.length} files · ${total} pages)`:'';
}
const move=(a,b)=>{const [x]=items.splice(a,1);items.splice(b,0,x);renderMerge()};
$('mergeList').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.rm!==undefined){items.splice(+t.dataset.rm,1);renderMerge()}
  if(t.dataset.up!==undefined&&+t.dataset.up>0)move(+t.dataset.up,+t.dataset.up-1);
  if(t.dataset.down!==undefined&&+t.dataset.down<items.length-1)move(+t.dataset.down,+t.dataset.down+1);});
U.sortable($('mergeList'),move);
U.dropZone($('mergeDrop'),$('mergeInput'),addMerge);
$('mergeClear').onclick=()=>{items=[];renderMerge();$('mergeStat').textContent=''};
$('mergeBtn').onclick=async()=>{
  const btn=$('mergeBtn');btn.disabled=true;btn.textContent='Merging…';
  try{
    const out=await PDFDocument.create();
    for(const it of items){const src=await load(it.file);(await out.copyPages(src,src.getPageIndices())).forEach(p=>out.addPage(p))}
    const name=($('mergeName').value.trim()||'merged').replace(/\.pdf$/i,'')+'.pdf';
    const size=await savePdf(out,name);
    $('mergeStat').textContent=`Saved ${name} · ${out.getPageCount()} pages · ${U.bytes(size)}`;U.toast('Merged PDF saved');
  }catch(e){console.error(e);U.toast('Merge failed: '+e.message)}
  btn.textContent='Merge PDFs';btn.disabled=items.length<2;
};

// ---------- Pages ----------
let pdfFile=null,pdfDoc=null,sel=new Set(),rot=[];
async function openPages(files){
  const f=files[0];
  try{pdfDoc=await load(f)}catch(e){U.toast('Could not read this PDF');return}
  pdfFile=f;sel=new Set();rot=pdfDoc.getPages().map(p=>p.getRotation().angle||0);
  $('pgTitle').textContent=`${f.name} · ${pdfDoc.getPageCount()} pages`;$('pgCard').classList.remove('hidden');renderPages();
}
function renderPages(){
  $('pages').innerHTML=rot.map((r,i)=>`<div class="pg${sel.has(i)?' sel':''}" data-i="${i}"><div class="sheet" style="transform:rotate(${r}deg)"></div><span>${i+1}</span><small>${r?r+'°':''}</small></div>`).join('');
  $('selInfo').textContent=`${sel.size} selected`;
}
$('pages').addEventListener('click',e=>{const p=e.target.closest('.pg');if(!p)return;const i=+p.dataset.i;sel.has(i)?sel.delete(i):sel.add(i);renderPages()});
U.dropZone($('pgDrop'),$('pgInput'),openPages);
$('selAll').onclick=()=>{sel=new Set(rot.map((_,i)=>i));renderPages()};
$('selNone').onclick=()=>{sel=new Set();renderPages()};
$('range').addEventListener('input',()=>{
  if(!pdfDoc)return;const n=pdfDoc.getPageCount();const s=new Set();
  $('range').value.split(',').forEach(part=>{const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);if(!m)return;let a=+m[1],b=m[2]?+m[2]:a;if(a>b)[a,b]=[b,a];for(let k=Math.max(1,a);k<=Math.min(n,b);k++)s.add(k-1)});
  sel=s;renderPages();
});
const need=()=>{if(!pdfDoc){U.toast('Open a PDF first');return false}return true};
const needSel=()=>{if(!need())return false;if(!sel.size){U.toast('Select at least one page');return false}return true};
$('rotL').onclick=()=>{if(!needSel())return;sel.forEach(i=>rot[i]=(rot[i]+270)%360);renderPages()};
$('rotR').onclick=()=>{if(!needSel())return;sel.forEach(i=>rot[i]=(rot[i]+90)%360);renderPages()};
async function build(indices){
  const src=await load(pdfFile);const out=await PDFDocument.create();
  const pages=await out.copyPages(src,indices);
  pages.forEach((p,k)=>{p.setRotation(degrees(rot[indices[k]]));out.addPage(p)});return out;
}
const base=()=>U.baseName(pdfFile.name);
$('extractBtn').onclick=async()=>{if(!needSel())return;const idx=[...sel].sort((a,b)=>a-b);await savePdf(await build(idx),`${base()}-pages.pdf`);U.toast(`Extracted ${idx.length} pages`)};
$('deleteBtn').onclick=async()=>{if(!needSel())return;const idx=rot.map((_,i)=>i).filter(i=>!sel.has(i));if(!idx.length){U.toast('You cannot remove every page');return}await savePdf(await build(idx),`${base()}-edited.pdf`);U.toast(`Removed ${sel.size} pages`)};
$('saveRotBtn').onclick=async()=>{if(!need())return;await savePdf(await build(rot.map((_,i)=>i)),`${base()}-rotated.pdf`);U.toast('Saved')};
$('splitBtn').onclick=async()=>{if(!need())return;const b=$('splitBtn');b.disabled=true;b.textContent='Splitting…';
  const files={};const n=rot.length;const pad=String(n).length;
  for(let i=0;i<n;i++){files[`${base()}-page-${String(i+1).padStart(pad,'0')}.pdf`]=await (await build([i])).save();await U.nextFrame()}
  U.download(new Blob([zipSync(files,{level:0})],{type:'application/zip'}),`${base()}-pages.zip`);
  b.disabled=false;b.textContent='Split every page (ZIP)';U.toast(`Split into ${n} files`)};
