import { existsSync,mkdirSync,readFileSync,writeFileSync,renameSync } from 'node:fs';
import { join } from 'node:path';
import { getTrainingBackup,verifyTrainingBackup } from './lab.js';

// Separate local fixture and exercise journal. Not immutable storage or tamper-proof evidence.
export function openStorage(directory){
  mkdirSync(directory,{recursive:true});
  const backupPath=join(directory,'training-backup.json');
  const statePath=join(directory,'exercise-state.json');
  if(!existsSync(backupPath)){
    if(existsSync(statePath))throw new Error('Training backup missing; refusing to recreate it');
    writeFileSync(backupPath,JSON.stringify(getTrainingBackup(),null,2),{flag:'wx'});
  }
  const loadBackup=()=>JSON.parse(readFileSync(backupPath,'utf8'));
  if(!verifyTrainingBackup(loadBackup()))throw new Error('Training backup integrity check failed');
  return {
    loadBackup,
    initialState:existsSync(statePath)?JSON.parse(readFileSync(statePath,'utf8')):null,
    save(state){
      const tmp=statePath+'.tmp';
      writeFileSync(tmp,JSON.stringify(state,null,2),{mode:0o600});
      renameSync(tmp,statePath);
    }
  };
}
