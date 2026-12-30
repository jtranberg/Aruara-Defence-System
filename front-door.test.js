import test from 'node:test';
import assert from 'node:assert/strict';
import {createLab} from './lab.js';
import {handleVisitorRequest} from './front-door.js';
test('front door accepts demo catalogue access, no sensitive output',()=>{
 const lab=createLab(),r=handleVisitorRequest(lab,{code:'VISITOR-DEMO',request:'catalogue'});
 assert.equal(r.decision,'allowed');assert.equal(r.exhibit,'Aurora Crown Jewel');assert.doesNotMatch(JSON.stringify(r),/DEMO-ONLY-CERT|incident|fingerprint/);
 assert.match(lab.snapshot().events.find(e=>e.stage==='Perimeter').message,/front door/);
});
test('invalid credential denied, raw credential not journaled',()=>{
 const lab=createLab(),r=handleVisitorRequest(lab,{code:'non-real-bad-code',request:'catalogue'});
 assert.deepEqual(r,{decision:'denied',message:'Access denied.'});
 assert.equal(lab.snapshot().metrics.executions,0);
 assert.doesNotMatch(JSON.stringify(lab.snapshot()),/non-real-bad-code/);
});
test('restricted certificate revokes visitor but leaves curator active; repeat denied',()=>{
 const lab=createLab();
 assert.equal(handleVisitorRequest(lab,{code:'VISITOR-DEMO',request:'certificate'}).decision,'denied');
 assert.equal(lab.snapshot().sessions.visitor,'revoked');
 assert.equal(handleVisitorRequest(lab,{code:'VISITOR-DEMO',request:'catalogue'}).decision,'denied');
 assert.equal(lab.snapshot().metrics.executions,0);assert.equal(lab.run('normal').last.decision,'allowed');
});
test('restricted archive triggers decoy; cannot invoke operator controls',()=>{
 const lab=createLab();
 assert.throws(()=>handleVisitorRequest(lab,{code:'VISITOR-DEMO',request:'breach'}));
 assert.throws(()=>handleVisitorRequest(lab,{code:'VISITOR-DEMO',request:'catalogue',identity:'curator'}));
 assert.equal(handleVisitorRequest(lab,{code:'VISITOR-DEMO',request:'archive'}).decision,'denied');
 assert.equal(lab.snapshot().incidents[0].code,'decoy');assert.equal(lab.snapshot().mode,'secure');
});
