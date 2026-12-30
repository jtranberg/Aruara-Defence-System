// Presentation-only mirror. No defense API calls, credentials, incident details or operator commands.
const $=id=>document.getElementById(id);
const video=$('visitor-video');
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('aurora-visitor-preview-v1'):null;
let exercise=null,dismissed=null,revision=0,dismissTimer=null;
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function stop(){clearTimeout(dismissTimer);dismissTimer=null;revision++;video.pause();if(video.readyState)video.currentTime=0;}
function updateControls(){
 $('visitor-play').textContent=video.paused?'Play clip':'Pause clip';
 $('visitor-sound').textContent=video.muted?'Enable sound':'Mute sound';
}
async function play(){
 const current=++revision;
 try{await video.play();}catch{if(current===revision&&!video.muted){video.muted=true;try{await video.play();}catch{}}}
 if(current===revision)updateControls();
}
function idle(message='Waiting for an exercise.'){
 stop();$('visitor-content').hidden=true;$('visitor-dismiss').hidden=true;
 $('visitor-status').textContent='SIMULATED VISITOR';$('visitor-title').textContent=message;
 $('visitor-copy').textContent='The training display will update when the operator runs a scenario.';
}
function receive(data){
 if(data?.kind==='idle'){idle();return;}
 if(data?.kind==='playback'&&exercise!==null&&data.exercise===exercise&&exercise!==dismissed&&!$('visitor-media').hidden){
   if(data.action==='pause')video.pause();
   if(data.action==='play'&&!reducedMotion())play();
   return;
 }
 if(data?.kind!=='slide'||!Number.isInteger(data.index)||!denialMessages[data.index]||typeof data.exercise!=='string'||!data.exercise)return;
 if(data.exercise===dismissed)return;
 exercise=data.exercise;const m=denialMessages[data.index];
 stop();$('visitor-content').hidden=false;$('visitor-dismiss').hidden=false;
 $('visitor-status').textContent='ACCESS DENIED';$('visitor-title').textContent=m.title;
 $('visitor-copy').textContent='This simulated request was not permitted.';
 $('visitor-art').hidden=!!m.video;$('visitor-media').hidden=!m.video;
 if(m.video){$('visitor-dismiss').hidden=true;dismissTimer=setTimeout(()=>{$('visitor-dismiss').hidden=false;},26000);if(video.getAttribute('src')!==m.video){video.src=m.video;video.load();}if(!reducedMotion())play();}
 else{$('visitor-art').dataset.graphic=m.graphic;$('visitor-symbol').textContent=m.symbol;}
 updateControls();
}
if(channel){channel.onmessage=e=>receive(e.data);channel.postMessage({kind:'ready'});}
else idle('Live preview is not supported in this browser.');
$('visitor-dismiss').onclick=()=>{dismissed=exercise;stop();$('visitor-content').hidden=true;$('visitor-dismiss').hidden=true;$('visitor-status').textContent='ACCESS DENIED';$('visitor-title').textContent='Session closed.';$('visitor-copy').textContent='This simulated request was not permitted.';};
$('visitor-play').onclick=()=>{if(video.paused)play();else video.pause();updateControls();};
$('visitor-sound').onclick=()=>{video.muted=!video.muted;if(!video.muted)play();updateControls();};
video.addEventListener('ended',()=>{$('visitor-dismiss').hidden=false;});video.addEventListener('error',()=>{$('visitor-dismiss').hidden=false;});
video.addEventListener('play',updateControls);video.addEventListener('pause',updateControls);video.addEventListener('volumechange',updateControls);
window.addEventListener('pagehide',stop);
