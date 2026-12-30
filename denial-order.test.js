import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(readFileSync(new URL('./public/denial-messages.js',import.meta.url),'utf8'),context);
test('one random video opens each denial; later cycles shuffle graphics only',()=>{
 const seen=new Set(),selected=new Set();
 for(let i=0;i<50;i++){
   const result=vm.runInContext('({order:createDenialOrder(),repeat:createDenialOrder(Math.random,false),messages:denialMessages})',context);
   const {order,repeat,messages}=result;
   assert.equal(order.length,6);
   assert.equal(new Set(order).size,6);
   assert.ok(messages[order[0]].video);selected.add(order[0]);
   assert.ok(order.slice(1).every(i=>!messages[i].video));
   assert.equal(repeat.length,5);assert.equal(new Set(repeat).size,5);assert.ok(repeat.every(i=>!messages[i].video));
   seen.add(JSON.stringify(order));
 }
 assert.ok(seen.size>1);assert.equal(selected.size,3);
});
