import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,rmSync,writeFileSync,unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStorage } from './storage.js';
import { createLab } from './lab.js';
test('separate backup and journal survive restart; missing or modified backup rejected',()=>{
 const dir=mkdtempSync(join(tmpdir(),'aurora-'));
 try{
  let storage=openStorage(dir);let l=createLab(storage);let s=l.run('breach');storage.save(l.exportState());
  storage=openStorage(dir);l=createLab(storage);assert.equal(l.snapshot().mode,'lockdown');assert.equal(l.snapshot().incidents[0].fingerprint,s.incidents[0].fingerprint);
  writeFileSync(join(dir,'training-backup.json'),'{}');assert.throws(()=>openStorage(dir),/integrity/);
  unlinkSync(join(dir,'training-backup.json'));assert.throws(()=>openStorage(dir),/missing/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
