import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.esm.js';
const $=id=>document.getElementById(id);
const V=$('video');let file=null,url=null,gifBlob=null,dur=0;
const fmt=t=>{const m=Math.floor(t/60);return `${m}:${(t-m*60).toFixed(2).padStart(5,'0')}`};
U.dropZone($('drop'),$('input'),files=>{
  const f=files[0];if(!f.type.startsWith('video/')&&!/\.(mp4|webm|mov|mkv|m4v)$/i.test(f.name)){U.toast('Please choose a video file');return}
  if(url)URL.revokeObjectURL(url);file=f;url=URL.createObjectURL(f);V.src=url;$('vTitle').textContent=f.name;
});
V.addEventListener('loadedmetadata',()=>{
  dur=V.duration;if(!isFinite(dur)||!dur){U.toast('This video format is not supported');return}
  $('vidCard').classList.remove('hidden');$('tA').max=$('tB').max=dur;$('tA').value=0;$('tB').value=Math.min(dur,5);$('go').disabled=false;sync();
});
V.addEventListener('error',()=>{if(file)U.toast('This video could not be opened')});
const A=()=>+$('tA').value,B=()=>+$('tB').value;
function sync(){
  if(B()-A()<0.1){if(document.activeElement===$('tA'))$('tA').value=B()-0.1;else $('tB').value=A()+0.1}
  $('aLbl').textContent=fmt(A());$('bLbl').textContent=fmt(B());
  $('trimsel').style.left=(A()/dur*100)+'%';$('trimsel').style.width=((B()-A())/dur*100)+'%';
  $('wVal').textContent=$('w').value+' px';$('fpsVal').textContent=$('fps').value+' fps';
  const len=(B()-A())/(+$('spd').value);$('clipLen').textContent=`GIF length ${len.toFixed(1)} s`;
  const frames=Math.ceil((B()-A())*$('fps').value);$('est').textContent=dur?`${frames} frames`+(frames>450?' – long GIFs get very large; try a shorter clip or lower frame rate':''):'';
}
['tA','tB'].forEach(id=>$(id).addEventListener('input',()=>{sync();V.currentTime=+$(id).value}));
['w','fps','spd'].forEach(id=>$(id).addEventListener('input',sync));
$('previewBtn').onclick=()=>{V.currentTime=A();V.playbackRate=+$('spd').value;V.play();const stop=()=>{if(V.currentTime>=B()){V.pause();V.removeEventListener('timeupdate',stop)}};V.addEventListener('timeupdate',stop)};
const seek=t=>new Promise(r=>{const h=()=>{V.removeEventListener('seeked',h);r()};V.addEventListener('seeked',h);V.currentTime=t});
function drawCaption(g,w,h){
  const txt=$('caption').value.trim();if(!txt)return;
  let fs=Math.round(h*0.12);g.font=`900 ${fs}px Impact,"Arial Black","Segoe UI",sans-serif`;
  while(g.measureText(txt.toUpperCase()).width>w*0.92&&fs>10){fs--;g.font=`900 ${fs}px Impact,"Arial Black","Segoe UI",sans-serif`}
  g.textAlign='center';g.textBaseline=$('capPos').value==='top'?'top':'bottom';
  const y=$('capPos').value==='top'?h*0.04:h*0.96;
  g.lineWidth=Math.max(2,fs/7);g.strokeStyle='#000';g.fillStyle='#fff';g.lineJoin='round';
  g.strokeText(txt.toUpperCase(),w/2,y);g.fillText(txt.toUpperCase(),w/2,y);
}
$('go').onclick=async()=>{
  const go=$('go');go.disabled=true;go.textContent='Creating…';V.pause();
  try{
    const fps=+$('fps').value,spd=+$('spd').value,W=+$('w').value,H=Math.round(W*V.videoHeight/V.videoWidth/2)*2;
    const c=new OffscreenCanvas(W,H),g=c.getContext('2d',{willReadFrequently:true});
    const enc=GIFEncoder(),n=Math.max(1,Math.ceil((B()-A())*fps)),delay=Math.round(1000/fps/spd),colors=+$('colors').value,repeat=+$('loop').value;
    for(let i=0;i<n;i++){
      await seek(Math.min(B()-0.001,A()+i/fps));
      g.drawImage(V,0,0,W,H);drawCaption(g,W,H);
      const d=g.getImageData(0,0,W,H).data,pal=quantize(d,colors),idx=applyPalette(d,pal);
      enc.writeFrame(idx,W,H,{palette:pal,delay,repeat});
      $('bar').style.width=((i+1)/n*100)+'%';
    }
    enc.finish();gifBlob=new Blob([enc.bytes()],{type:'image/gif'});
    $('out').src=URL.createObjectURL(gifBlob);$('outCard').classList.remove('hidden');
    $('outStat').textContent=`${W}×${H} · ${n} frames · ${U.bytes(gifBlob.size)}`;U.toast('GIF ready');
    $('outCard').scrollIntoView({behavior:'smooth',block:'nearest'});
  }catch(e){console.error(e);U.toast('Could not create GIF: '+e.message)}
  go.disabled=false;go.textContent='Create GIF';
};
$('dlBtn').onclick=()=>{if(gifBlob)U.download(gifBlob,U.baseName(file.name)+'.gif')};
