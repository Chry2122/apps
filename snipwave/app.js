const $=id=>document.getElementById(id);
const fadeInBox=U.numberBox($('fadeIn'),{min:0,max:60,decimals:1});
const fadeOutBox=U.numberBox($('fadeOut'),{min:0,max:60,decimals:1});
const joinGapBox=U.numberBox($('joinGap'),{min:0.1,max:60,decimals:1});
const RATE=44100;
let actx=null;const ctx=()=>actx||(actx=new AudioContext({sampleRate:RATE}));
const decode=async f=>ctx().decodeAudioData(await f.arrayBuffer());
const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60);return `${m}:${(t-m*60).toFixed(1).padStart(4,'0')}`};
const parseT=s=>{s=String(s).trim();if(!s)return NaN;if(s.includes(':')){const [m,sec]=s.split(':');return (+m)*60+(+sec)}return +s};

document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x===b));['cut','join'].forEach(t=>$('tab-'+t).classList.toggle('hidden',t!==b.dataset.tab))});

// ---------- Encoding ----------
function toChannels(buf){const n=Math.min(2,buf.numberOfChannels);return Array.from({length:n},(_,i)=>buf.getChannelData(i))}
function wav(chs){
  const n=chs[0].length,c=chs.length,ab=new ArrayBuffer(44+n*c*2),v=new DataView(ab);
  const w=(o,s)=>[...s].forEach((ch,i)=>v.setUint8(o+i,ch.charCodeAt(0)));
  w(0,'RIFF');v.setUint32(4,36+n*c*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,c,true);
  v.setUint32(24,RATE,true);v.setUint32(28,RATE*c*2,true);v.setUint16(32,c*2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*c*2,true);
  let o=44;for(let i=0;i<n;i++)for(let k=0;k<c;k++){const s=Math.max(-1,Math.min(1,chs[k][i]));v.setInt16(o,s<0?s*0x8000:s*0x7fff,true);o+=2}
  return new Blob([ab],{type:'audio/wav'});
}
const i16=f=>{const o=new Int16Array(f.length);for(let i=0;i<f.length;i++){const s=Math.max(-1,Math.min(1,f[i]));o[i]=s<0?s*0x8000:s*0x7fff}return o};
async function mp3(chs,kbps,bar){
  const c=chs.length,enc=new lamejs.Mp3Encoder(c,RATE,kbps),L=i16(chs[0]),R=c>1?i16(chs[1]):null,out=[],B=1152*20;
  for(let i=0;i<L.length;i+=B){
    const d=c>1?enc.encodeBuffer(L.subarray(i,i+B),R.subarray(i,i+B)):enc.encodeBuffer(L.subarray(i,i+B));
    if(d.length)out.push(new Uint8Array(d));
    if((i/B)%40===0){bar.style.width=(i/L.length*100)+'%';await U.nextFrame()}
  }
  const e=enc.flush();if(e.length)out.push(new Uint8Array(e));bar.style.width='100%';
  return new Blob(out,{type:'audio/mpeg'});
}
async function encode(chs,f,kbps,bar){bar.style.width='0';if(f==='wav'){const b=wav(chs);bar.style.width='100%';return b}return mp3(chs,kbps,bar)}

// ---------- Cut ----------
let cutFile=null,buf=null,selA=0,selB=0,mode='keep',playing=null,peaks=null;
U.dropZone($('cutDrop'),$('cutInput'),async files=>{
  const f=files[0];$('cutTitle').textContent='Loading…';$('cutCard').classList.remove('hidden');
  try{buf=await decode(f)}catch(e){U.toast('This file could not be decoded');$('cutCard').classList.add('hidden');return}
  cutFile=f;selA=0;selB=buf.duration;peaks=null;$('cutTitle').textContent=f.name;$('durLbl').textContent=fmt(buf.duration);$('cutBtn').disabled=false;syncInputs();draw();
});
function computePeaks(w){const d=buf.getChannelData(0),d2=buf.numberOfChannels>1?buf.getChannelData(1):d,step=d.length/w,p=new Float32Array(w);
  for(let x=0;x<w;x++){let m=0;const s=Math.floor(x*step),e=Math.min(d.length,Math.floor((x+1)*step));for(let i=s;i<e;i+=4){const v=Math.abs(d[i])+Math.abs(d2[i]);if(v>m)m=v}p[x]=m/2}return p}
function draw(head){
  if(!buf)return;const cv=$('wave'),dpr=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;
  const g=cv.getContext('2d');g.scale(dpr,dpr);
  if(!peaks||peaks.length!==W)peaks=computePeaks(W);
  const cs=getComputedStyle(document.documentElement),acc=cs.getPropertyValue('--accent').trim(),mut=cs.getPropertyValue('--border').trim();
  const xa=selA/buf.duration*W,xb=selB/buf.duration*W,mid=H/2;
  const inSel=x=>mode==='keep'?(x>=xa&&x<=xb):(x<xa||x>xb);
  g.fillStyle=acc;g.globalAlpha=.10;mode==='keep'?g.fillRect(xa,0,xb-xa,H):(g.fillRect(0,0,xa,H),g.fillRect(xb,0,W-xb,H));g.globalAlpha=1;
  for(let x=0;x<W;x+=2){const h=Math.max(1,peaks[x]*(H*.9));g.fillStyle=inSel(x)?acc:mut;g.fillRect(x,mid-h/2,1.4,h)}
  g.fillStyle=acc;[xa,xb].forEach(x=>{g.fillRect(x-1,0,2,H);g.beginPath();g.arc(x,10,6,0,7);g.fill()});
  if(head!==undefined){g.fillStyle=cs.getPropertyValue('--text').trim();g.fillRect(head/buf.duration*W,0,2,H)}
}
function syncInputs(){$('startIn').value=fmt(selA);$('endIn').value=fmt(selB);const len=mode==='keep'?selB-selA:buf.duration-(selB-selA);$('selLen').textContent='Result: '+fmt(len)}
let dragging=null;
$('waveWrap').addEventListener('pointerdown',e=>{if(!buf)return;const r=e.currentTarget.getBoundingClientRect(),t=(e.clientX-r.left)/r.width*buf.duration;dragging=Math.abs(t-selA)<Math.abs(t-selB)?'a':'b';e.currentTarget.setPointerCapture(e.pointerId);move(e)});
$('waveWrap').addEventListener('pointermove',e=>{if(dragging)move(e)});
$('waveWrap').addEventListener('pointerup',()=>dragging=null);
function move(e){const r=$('waveWrap').getBoundingClientRect();const t=Math.max(0,Math.min(buf.duration,(e.clientX-r.left)/r.width*buf.duration));
  if(dragging==='a')selA=Math.min(t,selB-0.05);else selB=Math.max(t,selA+0.05);selA=Math.max(0,selA);selB=Math.min(buf.duration,selB);syncInputs();draw()}
['startIn','endIn'].forEach(id=>$(id).addEventListener('change',()=>{const a=parseT($('startIn').value),b=parseT($('endIn').value);
  if(!isNaN(a)&&!isNaN(b)&&a<b){selA=Math.max(0,a);selB=Math.min(buf.duration,b)}syncInputs();draw()}));
$('cutMode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;mode=b.dataset.m;[...$('cutMode').children].forEach(x=>x.classList.toggle('active',x===b));syncInputs();draw()});
addEventListener('resize',()=>draw());
new MutationObserver(()=>draw()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
$('playBtn').onclick=()=>{
  if(playing){playing.stop();return}
  if(!buf)return;const src=ctx().createBufferSource();src.buffer=buf;src.connect(ctx().destination);ctx().resume();
  const t0=ctx().currentTime,startAt=mode==='keep'?selA:Math.max(0,selA-3),len=mode==='keep'?selB-selA:Math.min(3,selA);
  src.start(0,startAt,len);playing=src;$('playBtn').textContent='■ Stop';
  const tick=()=>{if(playing!==src)return;draw(startAt+(ctx().currentTime-t0));requestAnimationFrame(tick)};tick();
  src.onended=()=>{playing=null;$('playBtn').textContent='▶ Play selection';draw()};
};
function applyFades(chs,fi,fo){const n=chs[0].length,a=Math.min(n,Math.round(fi*RATE)),b=Math.min(n,Math.round(fo*RATE));
  chs.forEach(c=>{for(let i=0;i<a;i++)c[i]*=i/a;for(let i=0;i<b;i++)c[n-1-i]*=i/b})}
$('cutBtn').onclick=async()=>{
  const b=$('cutBtn');b.disabled=true;b.textContent='Exporting…';
  try{
    const a=Math.round(selA*RATE),z=Math.round(selB*RATE);
    const chs=toChannels(buf).map(c=>{if(mode==='keep')return c.slice(a,z);const o=new Float32Array(c.length-(z-a));o.set(c.subarray(0,a));o.set(c.subarray(z),a);return o});
    [fadeInBox,fadeOutBox].forEach(b=>b.commit());applyFades(chs,fadeInBox.value,fadeOutBox.value);
    const f=$('cutFmt').value,blob=await encode(chs,f,+$('cutBr').value,$('cutBar'));
    const name=`${U.baseName(cutFile.name)}-${mode==='keep'?'cut':'edited'}.${f}`;U.download(blob,name);
    $('cutStat').textContent=`Saved ${name} · ${fmt(chs[0].length/RATE)} · ${U.bytes(blob.size)}`;U.toast('Exported');
  }catch(e){console.error(e);U.toast('Export failed: '+e.message)}
  b.disabled=false;b.textContent='Export audio';
};

// ---------- Join ----------
let tracks=[];
U.dropZone($('joinDrop'),$('joinInput'),async files=>{
  for(const f of files){try{tracks.push({file:f,buf:await decode(f)})}catch{U.toast('Could not decode '+f.name)}renderJoin()}
});
function renderJoin(){
  $('joinList').innerHTML=tracks.map((t,i)=>`<li draggable="true" data-i="${i}"><span class="muted" style="cursor:grab">⠿</span><span class="badge">${i+1}</span><span class="name">${U.esc(t.file.name)}</span><span class="meta">${fmt(t.buf.duration)}</span>
  <button class="btn icon ghost" data-up="${i}" title="Move up">↑</button><button class="btn icon ghost" data-down="${i}" title="Move down">↓</button><button class="btn icon ghost" data-rm="${i}" title="Remove">✕</button></li>`).join('');
  $('joinEmpty').classList.toggle('hidden',tracks.length>0);$('joinBtn').disabled=tracks.length<2;
  $('joinCount').textContent=tracks.length?`(${tracks.length} · ${fmt(tracks.reduce((a,t)=>a+t.buf.duration,0))})`:'';
}
const jmove=(a,b)=>{const [x]=tracks.splice(a,1);tracks.splice(b,0,x);renderJoin()};
U.sortable($('joinList'),jmove);
$('joinList').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.rm!==undefined){tracks.splice(+t.dataset.rm,1);renderJoin()}
  if(t.dataset.up!==undefined&&+t.dataset.up>0)jmove(+t.dataset.up,+t.dataset.up-1);
  if(t.dataset.down!==undefined&&+t.dataset.down<tracks.length-1)jmove(+t.dataset.down,+t.dataset.down+1)});
$('joinGapMode').onchange=()=>$('gapRow').classList.toggle('hidden',$('joinGapMode').value==='none');
$('joinBtn').onclick=async()=>{
  const b=$('joinBtn');b.disabled=true;b.textContent='Joining…';
  try{
    joinGapBox.commit();const gm=$('joinGapMode').value,g=Math.round(joinGapBox.value*RATE),nc=Math.max(...tracks.map(t=>Math.min(2,t.buf.numberOfChannels)));
    const gap=gm==='gap'?g:0,xf=gm==='xfade'?g:0;
    let total=0;tracks.forEach((t,i)=>{total+=t.buf.length;if(i)total+=gap-Math.min(xf,t.buf.length,tracks[i-1].buf.length)});
    const out=Array.from({length:nc},()=>new Float32Array(total));let pos=0;
    tracks.forEach((t,i)=>{
      const x=i?Math.min(xf,t.buf.length,tracks[i-1].buf.length):0;if(i)pos+=gap-x;
      for(let k=0;k<nc;k++){const src=t.buf.getChannelData(Math.min(k,t.buf.numberOfChannels-1)),o=out[k];
        for(let s=0;s<src.length;s++){let v=src[s];if(x&&s<x)v*=s/x;if(xf&&i<tracks.length-1){const nx=Math.min(xf,src.length,tracks[i+1].buf.length);if(s>=src.length-nx)v*=(src.length-s)/nx}o[pos+s]+=v}}
      pos+=t.buf.length;
    });
    const f=$('joinFmt').value,blob=await encode(out,f,+$('joinBr').value,$('joinBar'));
    const name=($('joinName').value.trim()||'joined')+'.'+f;U.download(blob,name);
    $('joinStat').textContent=`Saved ${name} · ${fmt(total/RATE)} · ${U.bytes(blob.size)}`;U.toast('Joined and exported');
  }catch(e){console.error(e);U.toast('Join failed: '+e.message)}
  b.disabled=tracks.length<2;b.textContent='Join & export';
};
