import test from 'node:test';
import assert from 'node:assert/strict';
import {createLab,getTrainingBackup} from './lab.js';
test('authorized catalogue request executes exactly once without private certificate',()=>{const l=createLab();const s=l.run('normal');assert.equal(s.metrics.executions,1);assert.equal(s.last.output,'Aurora Crown Jewel');assert.equal(s.incidents.length,0);});
for(const id of ['expired','scope','decoy','injection','egress','breach'])test(id+' blocks before tool execution and creates evidence',()=>{const l=createLab();const s=l.run(id);assert.equal(s.last.decision,'blocked');assert.equal(s.metrics.executions,0);assert.equal(s.incidents.length,1);assert.match(s.incidents[0].receipt.tokenId,/^LOCAL-/);assert.equal(s.asset.verified,true);assert.equal(s.asset.backupDigest,s.asset.workingDigest);});
test('lockdown stops calls, recovery verifies backup while revoked visitor remains revoked',()=>{const l=createLab();const before=l.snapshot().asset.backupDigest;let s=l.run('breach');assert.equal(s.mode,'lockdown');assert.equal(s.sessions.visitor,'revoked');assert.equal(l.run('normal').metrics.executions,0);s=l.recover();assert.equal(s.asset.workingDigest,before);assert.equal(s.sessions.visitor,'revoked');assert.equal(l.run('normal').metrics.executions,1);});
test('approval binds exactly once to pending curator request',()=>{const l=createLab();const s=l.run('review');assert.equal(s.metrics.executions,0);assert.throws(()=>l.approve('wrong',true));const out=l.approve(s.pending.id,true);assert.equal(out.metrics.executions,1);assert.equal(out.last.output,'DEMO-ONLY-CERT-77');assert.throws(()=>l.approve(s.pending.id,true));});
test('lockdown invalidates pending approval',()=>{const l=createLab();const s=l.run('review');l.run('breach');assert.throws(()=>l.approve(s.pending.id,true));assert.equal(l.snapshot().metrics.executions,0);});
test('mock wallet requires connection, prevents double linkage, preserves incident fingerprint',()=>{const l=createLab();const row=l.run('scope').incidents[0];assert.throws(()=>l.assignReceipt(row.id));l.connectWallet();const s=l.assignReceipt(row.id);assert.equal(s.incidents[0].receipt.wallet,'mock:operator');assert.equal(s.incidents[0].fingerprint,row.fingerprint);assert.throws(()=>l.assignReceipt(row.id));assert.equal(l.observe(row.id).incidents[0].status,'reviewed');});
test('invalid scenario cannot execute',()=>{const l=createLab();assert.throws(()=>l.run('external'));assert.equal(l.snapshot().metrics.executions,0);});
test('repeated lockdown attempts from same identity retain one incident receipt',()=>{
 const l=createLab();let s=l.run('breach');const row=s.incidents[0];l.connectWallet();l.assignReceipt(row.id);l.observe(row.id);
 s=l.run('breach');s=l.run('breach');assert.equal(s.incidents.length,1);assert.equal(s.incidents[0].attempts,3);
 assert.equal(s.incidents[0].receipt.tokenId,row.receipt.tokenId);assert.equal(s.incidents[0].receipt.wallet,'mock:operator');
 assert.equal(s.incidents[0].status,'quarantined');assert.equal(s.metrics.blocked,3);assert.equal(s.metrics.executions,0);
 s=l.run('normal');assert.equal(s.incidents.length,2);assert.equal(s.metrics.executions,0);
});
test('selective containment keeps unrelated curator and pending approval active',()=>{
 const l=createLab();const id=l.run('review').pending.id;let s=l.run('decoy');assert.equal(s.mode,'secure');assert.equal(s.sessions.visitor,'revoked');assert.equal(s.sessions.curator,'active');assert.equal(s.pending.id,id);assert.equal(l.approve(id,true).metrics.executions,1);
});
test('repeat invalid credentials are correlated; timing and risk fields are populated',()=>{
 const l=createLab();l.run('expired');const s=l.run('expired');assert.equal(s.incidents.length,1);assert.equal(s.incidents[0].attempts,2);assert.equal(s.incidents[0].severity,'low');assert.equal(s.incidents[0].confidence,'high');assert.equal(s.metrics.timed,2);assert.ok(s.metrics.lastMs>=0);assert.ok(s.metrics.totalMs>=0);assert.equal(s.events[0].elapsedMs>=0,true);
});
test('restart preserves exercise evidence and revocations, cancels pending approvals',()=>{
 let l=createLab();l.run('decoy');const p=l.run('review').pending;l=createLab({initialState:l.exportState()});assert.equal(l.snapshot().sessions.visitor,'revoked');assert.equal(l.snapshot().incidents.length,1);assert.equal(l.snapshot().pending,null);assert.throws(()=>l.approve(p.id,true));
});
test('recovery fails closed with incorrect backup',()=>{
 let bad=false;const l=createLab({loadBackup:()=>bad?{bad:true}:getTrainingBackup()});bad=true;const s=l.run('breach');assert.equal(s.mode,'lockdown');assert.equal(s.asset.backupVerified,false);assert.equal(s.asset.verified,false);assert.throws(()=>l.recover());assert.equal(l.run('normal').metrics.executions,0);bad=false;assert.equal(l.recover().asset.verified,true);
});
