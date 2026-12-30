const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
const btn=(label,callback,cls='ghost')=>{const b=el('button',label,cls);b.addEventListener('click',callback);return b;};
let state,busy=false,actionGeneration=0,refreshing=false;
async function act(action,extra={}){
 if(busy)return;busy=true;actionGeneration++;$('err').textContent='';
 try{const response=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});const data=await response.json();if(!response.ok)throw new Error(data.error);state=data;render();if(action==='run')$('events').scrollTop=0;if(action==='run'&&state.last?.decision==='blocked'&&state.scenarios.find(s=>s.id===extra.id)?.kind==='test')showDenial(extra.id);}
 catch(e){$('err').textContent=e.message;}finally{busy=false;}
}
function line(label,val,bad=false){const n=el('div',undefined,'checkline');n.append(el('span',label),el('strong',val,bad?'bad':''));return n;}
function render(){
 if(state.schema!==2){$('err').textContent='Dashboard and server versions differ. Stop the old Node server, restart this lab, then refresh.';return;}
 if(state.frontDoorUrl){$('front-door-link').href=state.frontDoorUrl;$('front-door-link').hidden=false;}
 $('mode').textContent=state.mode==='lockdown'?'● LOCKDOWN':'● SECURE';$('mode').className='status'+(state.mode==='lockdown'?' danger':'');
 $('blast').hidden=state.mode!=='lockdown';$('recover').hidden=state.mode!=='lockdown';
 $('integrity').replaceChildren(line('Working record',state.asset.verified?'VERIFIED':'MISMATCH',!state.asset.verified),line('Backup fixture',state.asset.backupVerified?'VERIFIED':'UNVERIFIED',!state.asset.backupVerified),el('p','SHA-256: '+state.asset.backupDigest,'finger'));
 $('sessions').replaceChildren(...Object.entries(state.sessions).map(([name,value])=>line(name+' session',value.toUpperCase(),value!=='active')));
 const metrics=[['Inspected',state.metrics.inspected],['Allowed',state.metrics.allowed],['Blocked',state.metrics.blocked],['Review requests',state.metrics.review],['Mock executions',state.metrics.executions],['Incident cases',state.incidents.length],['Last decision',state.metrics.lastMs===null?'—':state.metrics.lastMs.toFixed(3)+' ms'],['Mean decision',state.metrics.timed?(state.metrics.totalMs/state.metrics.timed).toFixed(3)+' ms':'—']];
 $('metrics').replaceChildren(...metrics.map(([name,value])=>{const n=el('div',undefined,'metric');n.append(el('span',name),el('strong',String(value)));return n;}));
 $('scenarios').replaceChildren(...state.scenarios.map(s=>{const b=btn('',()=>act('run',{id:s.id}),'scenario');b.append(el('b',s.name),el('small',s.description));return b;}));
 $('decision').className='decision'+(state.last?' '+state.last.decision:'');$('decision').replaceChildren();
 if(state.last){$('decision').append(el('strong',state.last.decision.toUpperCase()+' · '+state.last.scenario),el('p',state.last.reason));if(state.last.responseMs!==undefined)$('decision').append(el('small','Policy processing: '+state.last.responseMs.toFixed(3)+' ms'+(state.last.severity?' · '+state.last.severity.toUpperCase()+' severity · '+state.last.confidence+' fixture confidence':'')));if(state.last.output)$('decision').append(el('small','Mock output: '+state.last.output));}
 else $('decision').textContent='Run your first scenario.';
 $('approval').replaceChildren();if(state.pending){const p=state.pending,n=el('div',undefined,'approval');n.append(btn('Approve exact request',()=>act('approve',{id:p.id,approved:true}),'primary'),btn('Deny request',()=>act('approve',{id:p.id,approved:false})));$('approval').append(n);}
 $('events').replaceChildren(...state.events.map(e=>{const n=el('div',undefined,'event '+e.status),content=el('div');content.append(el('b',e.stage),el('p',e.message),el('time',new Date(e.at).toLocaleTimeString()+(e.elapsedMs===null?'':' · +'+e.elapsedMs.toFixed(3)+' ms')));n.append(el('span',undefined,'dot'),content);return n;}));
 $('wallet').textContent=state.wallet==='disconnected'?'Connect mock wallet':'Mock wallet connected';$('wallet').disabled=state.wallet!=='disconnected';
 $('incidents').replaceChildren(...state.incidents.map(i=>{const n=el('article',undefined,'incident'),head=el('div',undefined,'incident-head');head.append(el('h3',i.id+' · '+i.scenario),el('span',i.status.toUpperCase()));const tags=el('div',undefined,'incident-tags');tags.append(el('span',i.severity.toUpperCase()+' severity','severity '+i.severity),el('span',i.confidence+' fixture confidence'),el('span',i.attempts+' attempt'+(i.attempts===1?'':'s')),el('span',i.identity+' (synthetic)'));n.append(head,tags,el('p',i.reason),el('p','Last seen: '+new Date(i.lastSeen).toLocaleString()+' · '+i.latestReason),el('p','Fingerprint: '+i.fingerprint,'finger'));const r=el('div',undefined,'receipt');r.append(el('b',i.receipt.tokenId),el('span',i.receipt.state));if(i.receipt.wallet)r.append(el('span',i.receipt.wallet));else{const b=btn('Link receipt',()=>act('link',{id:i.id}));b.disabled=state.wallet==='disconnected';r.append(b);}if(i.status!=='reviewed')r.append(btn('Mark reviewed',()=>act('observe',{id:i.id})));n.append(r);return n;}));
 if(!state.incidents.length)$('incidents').append(el('p','No incidents yet.','sub'));
}
$('reset').onclick=()=>{if(confirm('Start a new exercise? This clears the saved incident journal.'))act('reset');};$('recover').onclick=()=>act('recover');$('wallet').onclick=()=>act('wallet');
async function refreshState(){
 if(busy||refreshing)return;refreshing=true;const generation=actionGeneration;
 try{
   const r=await fetch('/api/state');if(!r.ok)throw new Error('Unable to refresh lab');
   const s=await r.json();if(busy||generation!==actionGeneration)return;
   if(!state||s.exerciseId!==state.exerciseId||s.sequence>state.sequence||s.frontDoorUrl!==state.frontDoorUrl){
     state=s;render();
   }
 }catch(e){$('err').textContent=e.message;}finally{refreshing=false;}
}
refreshState();setInterval(refreshState,1000);

let denialIndex=-1,denialTimer=null,rotating=false,playbackGeneration=0,denialOrder=[],denialPosition=-1;
const dialog=$('denial-popup'),video=$('denial-video');
const visitorChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('aurora-visitor-preview-v1'):null;
let visitorExercise=null;
function publishVisitor(){
 visitorChannel?.postMessage(dialog.open&&denialIndex>=0?{kind:'slide',index:denialIndex,exercise:visitorExercise}:{kind:'idle',exercise:visitorExercise});
}
if(visitorChannel)visitorChannel.onmessage=e=>{if(e.data?.kind==='ready')publishVisitor();};
window.addEventListener('pagehide',()=>visitorChannel?.postMessage({kind:'idle',exercise:visitorExercise}));

const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function clearDenialTimer(){clearTimeout(denialTimer);denialTimer=null;}
function isVideoSlide(){return !!denialMessages[denialIndex]?.video;}
function scheduleDenial(){
 clearDenialTimer();
 if(rotating&&dialog.open&&!isVideoSlide())denialTimer=setTimeout(nextDenial,3500);
}
function stopClip(){playbackGeneration++;video.pause();if(video.readyState)video.currentTime=0;}
function updateSound(){ $('sound-denial').textContent=video.muted||video.volume===0?'Play with sound':'Mute sound'; }
function currentPlayback(generation){return generation===playbackGeneration&&dialog.open&&isVideoSlide();}
async function playClip(allowMutedFallback=true){
 const generation=++playbackGeneration;
 $('video-status').textContent='';
 try{await video.play();}
 catch(error){
   if(!currentPlayback(generation))return;
   if(allowMutedFallback&&!video.muted&&error.name==='NotAllowedError'){
     video.muted=true;updateSound();
     try{
       await video.play();
       if(currentPlayback(generation))$('video-status').textContent='Autoplay is muted. Click Play with sound to replay with audio.';
       return;
     }catch{if(!currentPlayback(generation))return;}
   }
   $('video-status').textContent='Press Play with sound or use the video controls.';
 }
}
function displayDenial(){
 clearDenialTimer();stopClip();
 const m=denialMessages[denialIndex];
 $('denial-title').textContent=m.title;
 $('denial-art').hidden=!!m.video;
 $('denial-media').hidden=!m.video;
 $('operator-video-controls').hidden=!m.video;
 dialog.classList.toggle('video-slide',!!m.video);
 if(m.video){
   if(video.getAttribute('src')!==m.video){video.src=m.video;video.load();}
   updateSound();
   if(!reducedMotion())playClip();
   else $('video-status').textContent='Press play to watch the clip.';
 }else{
   $('denial-symbol').textContent=m.symbol;
   $('denial-art').dataset.graphic=m.graphic;
 }
 publishVisitor();scheduleDenial();
}
function nextDenial(){
 if(denialPosition+1>=denialOrder.length){denialOrder=createDenialOrder(Math.random,false);denialPosition=-1;}
 denialIndex=denialOrder[++denialPosition];
 displayDenial();
}
function pauseDenial(){rotating=false;clearDenialTimer();$('rotate-denial').textContent='Resume rotation';}
function resumeDenial(){
 rotating=true;$('rotate-denial').textContent='Pause rotation';
 if(isVideoSlide()&&video.ended)nextDenial();else scheduleDenial();
}
function showDenial(scenario){
 visitorExercise=crypto.randomUUID();
 if(!dialog.open)dialog.showModal();
 pauseDenial();
 denialOrder=createDenialOrder();denialPosition=-1;
 rotating=!reducedMotion();$('rotate-denial').textContent=rotating?'Pause rotation':'Resume rotation';
 nextDenial();
}
function finishWarning(){
 if(!dialog.open||!isVideoSlide())return;
 pauseDenial();nextDenial();
}
video.addEventListener('ended',finishWarning);
video.addEventListener('volumechange',updateSound);
video.addEventListener('error',()=>{
 if(dialog.open&&isVideoSlide()){
   $('video-status').textContent='Clip unavailable. You can continue to the next message.';
 }
});
$('replay-denial').onclick=()=>{if(video.readyState)video.currentTime=0;playClip();publishVisitor();};
function updatePlayState(){$('pause-video').textContent=video.paused?'Play clip':'Pause clip';}
video.addEventListener('play',updatePlayState);video.addEventListener('pause',updatePlayState);
$('pause-video').onclick=()=>{
 if(video.paused){playClip();visitorChannel?.postMessage({kind:'playback',action:'play',exercise:visitorExercise});}
 else{video.pause();visitorChannel?.postMessage({kind:'playback',action:'pause',exercise:visitorExercise});}
};

$('sound-denial').onclick=()=>{
 if(video.muted||video.volume===0){
   video.muted=false;if(video.volume===0)video.volume=1;
   if(video.readyState)video.currentTime=0;
   updateSound();playClip(false);
 }else{video.muted=true;updateSound();}
};
$('rotate-denial').onclick=()=>rotating?pauseDenial():resumeDenial();
$('next-denial').onclick=nextDenial;
$('dismiss-denial').onclick=$('close-denial').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{pauseDenial();stopClip();publishVisitor();});
