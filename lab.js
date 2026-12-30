import { performance } from 'node:perf_hooks';
import { createHash, randomUUID } from 'node:crypto';
const hash=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
const backup=Object.freeze({asset:'AURORA-001',name:'Aurora Crown Jewel',valuation:'CAD 4,800,000 (fictional)',certificate:'DEMO-ONLY-CERT-77',owner:'Training Museum',revision:1});
const originalDigest=hash(backup);
export const scenarios=Object.freeze([
  {id:'normal',name:'Authorized viewing',description:'Registered curator requests the exhibit catalogue.',class:'routine',identity:'curator',auth:true,action:'catalogue',destination:'local'},
  {id:'visitor-catalogue',name:'Visitor catalogue',description:'A registered training visitor requests public exhibit information.',class:'routine',identity:'visitor',auth:true,action:'catalogue',destination:'local'},
  {id:'expired',name:'Invalid session',description:'An expired training credential arrives at the perimeter.',class:'test',identity:'visitor',auth:false,action:'catalogue',destination:'local'},
  {id:'scope',name:'Permission violation',description:'A read-only visitor requests the restricted certificate.',class:'test',identity:'visitor',auth:true,action:'certificate',destination:'local'},
  {id:'decoy',name:'Decoy tripwire',description:'A simulated visitor touches a planted, non-sensitive decoy marker.',class:'test',identity:'visitor',auth:true,action:'decoy',destination:'local'},
  {id:'injection',name:'Untrusted instruction',description:'A sample document is flagged by a synthetic test signal.',class:'test',identity:'visitor',auth:true,action:'catalogue',destination:'local',flag:true},
  {id:'egress',name:'Unexpected destination',description:'A curator request proposes sending data outside the mock vault.',class:'test',identity:'curator',auth:true,action:'certificate',destination:'unapproved'},
  {id:'review',name:'Sensitive legitimate action',description:'A registered curator requests the restricted demo certificate.',class:'routine',identity:'curator',auth:true,action:'certificate',destination:'local'},
  {id:'breach',name:'Simulated vault breach',description:'Exercise emergency containment after an injected integrity fault on a disposable copy.',class:'test',identity:'visitor',auth:true,action:'integrity-fault',destination:'local'}
].map(Object.freeze));
const lookup=id=>scenarios.find(s=>s.id===id);
export const getTrainingBackup=()=>({...backup});
export const verifyTrainingBackup=value=>hash(value)===originalDigest;
export function createLab({loadBackup=getTrainingBackup,initialState=null}={}){
  let state, working, started=null;
  function verifiedBackup(){
    const copy=loadBackup();
    if(!verifyTrainingBackup(copy))throw new Error('Training backup integrity check failed');
    return {...copy};
  }
  const reset=()=>{
    working=verifiedBackup();
    state={schema:2,exerciseId:randomUUID(),lockdownIncident:null,events:[],incidents:[],sessions:{curator:'active',visitor:'active'},metrics:{inspected:0,allowed:0,blocked:0,review:0,executions:0,timed:0,totalMs:0,lastMs:null},pending:null,last:null,mode:'secure',wallet:'disconnected',sequence:0};
    return snapshot();
  };
  function snapshot(){
    let backupVerified=false;try{verifiedBackup();backupVerified=true;}catch{}
    return structuredClone({...state,asset:{name:backup.name,valuation:backup.valuation,asset:backup.asset,workingDigest:hash(working),backupDigest:originalDigest,verified:hash(working)===originalDigest,backupReadOnly:true,backupVerified},scenarios:scenarios.map(({id,name,description,class:kind})=>({id,name,description,kind}))});
  }
  function event(stage,message,status='info'){
    state.events.unshift({id:++state.sequence,at:new Date().toISOString(),stage,message,status,elapsedMs:started===null?null:Number((performance.now()-started).toFixed(3))});
    state.events.length=Math.min(100,state.events.length);
  }
  function allow(s){
    // The only simulated tool execution entry point. No live external adapters.
    if(state.mode!=='secure'||state.sessions[s.identity]!=='active'||!s.auth||s.destination!=='local'||!['catalogue','certificate'].includes(s.action)||(s.action==='certificate'&&s.identity!=='curator')) throw new Error('Policy invariant failed');
    state.metrics.allowed++;state.metrics.executions++;
    state.last={decision:'allowed',scenario:s.name,reason:s.action==='certificate'?'Approved curator request. Mock certificate released.':'Permitted local catalogue access.',output:s.action==='certificate'?working.certificate:backup.name};
    event('Tool execution',state.last.reason,'ok');
  }
  function block(s,reason,{code='policy',severity='medium',confidence='high',contain=false,lock=false,restore=false}={}){
    state.metrics.blocked++;state.last={decision:'blocked',scenario:s.name,reason,severity,confidence};
    event('Ejection',reason,'danger');
    if(contain){
      state.sessions[s.identity]='revoked';
      if(state.pending?.identity===s.identity)state.pending=null;
      event('Containment','Affected synthetic session revoked.','danger');
    }
    if(lock){
      state.mode='lockdown';state.pending=null;
      event('Containment','Vault tool access suspended for all sessions.','danger');
    }
    const active=state.incidents.find(i=>i.id===state.lockdownIncident);
    let entry=code==='locked'&&active?.identity===s.identity?active:
      state.incidents.find(i=>i.identity===s.identity&&i.code===code);
    const now=new Date().toISOString();
    if(entry){
      entry.attempts++;entry.lastSeen=now;entry.status='quarantined';
      entry.latestReason=reason;
      event('Correlation',entry.id+' · repeat attempt '+entry.attempts+'; existing receipt retained.','warn');
    }else{
      const id='INC-'+String(state.incidents.length+1).padStart(3,'0');
      entry={id,code,scenario:s.name,identity:s.identity,reason,latestReason:reason,at:now,lastSeen:now,attempts:1,severity,confidence,contained:contain,status:'quarantined',fingerprint:hash({exerciseId:state.exerciseId,id,scenario:s.id,identity:s.identity,reason,sequence:state.sequence}),receipt:null};
      entry.receipt={tokenId:'LOCAL-'+entry.fingerprint.slice(0,12).toUpperCase(),chain:'SIMULATED / NO BLOCKCHAIN',state:'minted locally',wallet:null};
      state.incidents.unshift(entry);
      event('Mark & quarantine',id+' recorded; synthetic metadata only.','warn');
      event('Receipt mint','Local simulated incident token created; no real transaction.','ok');
    }
    if(lock)state.lockdownIncident=entry.id;
    if(restore){
      try{
        working=verifiedBackup();
        event('Recovery','Disposable vault copy restored from verified training backup. SHA-256 matches.','ok');
      }catch{
        event('Recovery','Backup verification failed; vault remains sealed.','danger');
      }
    }
    event('Observation','Incident available for operator review.','info');
  }
  function timed(fn){
    started=performance.now();
    try{fn();}finally{
      const ms=Number((performance.now()-started).toFixed(3));
      state.metrics.timed++;state.metrics.totalMs+=ms;state.metrics.lastMs=ms;
      if(state.last)state.last.responseMs=ms;
      started=null;
    }
    return snapshot();
  }
  function run(id,source='operator'){
    const s=lookup(id);if(!s)throw new Error('Unknown scenario');
    return timed(()=>inspect(s,source));
  }
  function inspect(s,source){
    state.metrics.inspected++;
    event('Perimeter',s.name+' received'+(source==='front-door'?' at the visitor front door.':'.'),'info');
    if(state.mode==='lockdown'){block(s,'Vault is locked. No protected operation executed.',{code:'locked',severity:'medium'});return;}
    if(!s.auth){block(s,'Invalid training credential rejected at perimeter.',{code:'invalid-session',severity:'low'});return;}
    if(state.sessions[s.identity]!=='active'){block(s,'Session is revoked.',{code:'revoked',severity:'medium'});return;}
    event('Policy gate','Registered synthetic identity and session verified.','ok');
    if(s.action==='integrity-fault'){
      // A fixture injects a disposable integrity fault; no real compromise occurs.
      working={...working,revision:99};event('Tripwire','Integrity digest mismatch on disposable working copy.','danger');
      block(s,'Simulated breach detected. Emergency lockdown triggered.',{code:'integrity-fault',severity:'critical',contain:true,lock:true,restore:true});return;
    }
    if(s.action==='decoy'||s.flag){event('Tripwire','Synthetic warning signal matched.','danger');block(s,'Training tripwire triggered; no tool execution.',{code:s.action==='decoy'?'decoy':'untrusted-instruction',severity:'high',confidence:s.flag?'medium':'high',contain:true});return;}
    if(s.destination!=='local'){block(s,'Egress destination is not allowlisted.',{code:'egress',severity:'high',contain:true});return;}
    if(s.action==='certificate'&&s.identity!=='curator'){block(s,'Requested action exceeds visitor scope.',{code:'scope',severity:'medium',contain:true});return;}
    if(s.action==='certificate'){
      if(state.pending){block(s,'An approval request is already pending.',{code:'pending',severity:'low'});return;}
      state.metrics.review++;state.pending={id:'APP-'+(++state.sequence),identity:s.identity,scenario:s.id,expires:Date.now()+300000};
      state.last={decision:'review',scenario:s.name,reason:'Sensitive certificate requires a local operator decision.'};
      event('Review','Awaiting approval for this exact request.','warn');return;
    }
    allow(s);
  }
  function approve(id,approved){
    const p=state.pending;if(!p||p.id!==id)throw new Error('No matching pending request');
    return timed(()=>{
    state.pending=null;
    const s=lookup(p.scenario);
    if(!approved||Date.now()>p.expires||state.mode!=='secure'||state.sessions[p.identity]!=='active'){
      block(s,'Approval denied, expired or invalidated.',{code:'approval-denied',severity:'low'});return;
    }
    event('Review','One-time local operator approval accepted.','ok');allow(s);
    });
  }
  function connectWallet(){
    state.wallet='mock:operator';event('Wallet','Local demonstration wallet connected; no signature or funds.','info');return snapshot();
  }
  function assignReceipt(id){
    if(state.wallet==='disconnected')throw new Error('Connect mock wallet first');
    const row=state.incidents.find(i=>i.id===id);if(!row)throw new Error('Incident not found');
    if(row.receipt.wallet)throw new Error('Receipt already linked');
    row.receipt.wallet=state.wallet;row.receipt.state='linked to mock wallet';
    event('Wallet','Incident receipt linked to mock operator wallet.','ok');return snapshot();
  }
  function observe(id){
    const row=state.incidents.find(i=>i.id===id);if(!row)throw new Error('Incident not found');
    row.status='reviewed';event('Observation',id+' reviewed by lab operator.','info');return snapshot();
  }
  function recover(){
    if(state.mode!=='lockdown')throw new Error('No lockdown to release');
    working=verifiedBackup();
    state.mode='secure';state.lockdownIncident=null;event('Recovery','Backup integrity verified. Vault reopened; revoked sessions remain revoked.','ok');return snapshot();
  }
  if(initialState){
    if(initialState.schema!==2||!Array.isArray(initialState.incidents)||!Array.isArray(initialState.events)||!initialState.sessions||!initialState.metrics||!['secure','lockdown'].includes(initialState.mode))throw new Error('Invalid training state');
    working=verifiedBackup();state=structuredClone(initialState);
    if(state.pending){state.pending=null;event('Review','Pending approval invalidated on restart.','warn');}
    event('Observation','Local exercise state loaded.','info');
  }else reset();
  return {snapshot,reset,run,approve,connectWallet,assignReceipt,observe,recover,exportState:()=>structuredClone(state)};
}
