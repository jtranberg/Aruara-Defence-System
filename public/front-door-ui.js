const $=id=>document.getElementById(id);
const dialog=$('denial-popup'),video=$('denial-video');
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let busy=false,index=0,timer=null,generation=0,order=[],position=-1,finished=false;
function updateControls(){
 $('entry-play').textContent=video.paused?'Play clip':'Pause clip';
 $('entry-sound').textContent=video.muted?'Enable sound':'Mute sound';
}
function stopVideo(){generation++;video.pause();if(video.readyState)video.currentTime=0;}
function stop(){clearTimeout(timer);timer=null;stopVideo();}
async function play(){
 const current=++generation;
 try{await video.play();}
 catch{
   if(current!==generation||!dialog.open)return;
   if(!video.muted){video.muted=true;try{await video.play();}catch{}}
 }
 if(current===generation)updateControls();
}
function next(){if(dialog.open){if(position+1>=order.length){order=createDenialOrder(Math.random,false);position=-1;}index=order[++position];show();}}
function show(){
 stop();const m=denialMessages[index];
 $('denial-title').textContent=m.title;$('denial-art').hidden=!!m.video;$('denial-media').hidden=!m.video;dialog.classList.toggle('video-slide',!!m.video);
 if(m.video){
   if(video.getAttribute('src')!==m.video){video.src=m.video;video.load();}
   $('entry-dismiss').hidden=true;
   timer=setTimeout(finishWarning,26000);
   if(!reducedMotion())play();
 }else{
   $('denial-art').dataset.graphic=m.graphic;$('denial-symbol').textContent=m.symbol;
   $('entry-dismiss').hidden=false;
 }
 updateControls();
}
function finishWarning(){
 if(!dialog.open||finished)return;
 finished=true;next();
}
function deny(){if(!dialog.open)dialog.showModal();finished=false;order=createDenialOrder();position=-1;next();}
$('entry-form').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;busy=true;$('entry-submit').disabled=true;$('entry-status').textContent='Checking access…';$('entry-result').hidden=true;
 try{
   const r=await fetch('/api/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:$('entry-code').value,request:$('entry-request').value})});
   const data=await r.json();
   if(data.decision==='denied'){$('entry-status').textContent='Access denied.';deny();}
   else if(r.ok&&data.decision==='allowed'){$('entry-status').textContent='Access granted.';$('entry-result').hidden=false;}
   else $('entry-status').textContent='Request unavailable. Check the training server.';
 }catch{$('entry-status').textContent='Training service unavailable.';}
 finally{busy=false;$('entry-submit').disabled=false;}
});
video.addEventListener('ended',finishWarning);video.addEventListener('error',finishWarning);video.addEventListener('play',updateControls);video.addEventListener('pause',updateControls);video.addEventListener('volumechange',updateControls);
$('entry-play').onclick=()=>{if(video.paused)play();else video.pause();updateControls();};
$('entry-sound').onclick=()=>{video.muted=!video.muted;if(!video.muted)play();updateControls();};
$('entry-dismiss').onclick=()=>dialog.close();dialog.addEventListener('close',stop);window.addEventListener('pagehide',stop);
