import {room} from './rehearsal.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('Refusal clears every vote and the new plan skips the refuser',()=>{
 const r=room();r.update(0,530,0);r.vote(1,'Mina',true,1);r.vote(1,'Bilal',false,2)
 assert.deepEqual(r.state().votes,[]);assert.equal(r.propose(3).earlier,3)
 assert.throws(()=>r.vote(1,'Jo',true,4),/CONFLICT/)
 assert.throws(()=>r.vote(2,'Bilal',true,4),/NOT_AFFECTED/)
 for(const name of ['Mina','Jo','Noor'])r.vote(2,name,true,5)
 assert.deepEqual(r.finish(2,'a',true,6).slots,[0,2,1,3])
})
test('A new quote invalidates approvals and an old revision',()=>{
 const r=room();r.update(0,530,0);r.vote(1,'Mina',true,2);r.update(1,531,3)
 assert.throws(()=>r.finish(1,'a',true,6),/CONFLICT/)
 assert.throws(()=>r.finish(2,'a',true,7),/INCOMPLETE/)
 assert.deepEqual(r.state().votes,[])
})
test('Missing approval, staff check and exact expiry block synthetic finish',()=>{
 const r=room();r.update(0,530,0)
 assert.throws(()=>r.finish(1,'b',false,55),/STAFF_REQUIRED/)
 assert.throws(()=>r.finish(1,'b',true,55),/INCOMPLETE/)
 assert.throws(()=>r.finish(1,'b',true,120000),/EXPIRED/)
 assert.equal(r.receipt('b'),null)
})
test('A receipt resolves a missing reply, duplicate key does not duplicate changes',()=>{
 const r=room();r.update(0,530,0)
 for(const x of r.propose(2).route)r.vote(1,x.person,true,3)
 r.finish(1,'q',true,4)
 const receipt=r.receipt('q')
 assert.equal(receipt.status,'SIMULATED_CLINIC_CHANGE')
 assert.equal(receipt,r.finish(1,'q',true,5))
 assert.throws(()=>r.finish(2,'q',true,6),/KEY_REUSED/)
 assert.throws(()=>r.finish(1,'p',true,6),/CONFLICT/)
})
