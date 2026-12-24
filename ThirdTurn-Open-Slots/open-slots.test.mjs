import assert from 'node:assert/strict'
import test from 'node:test'
import {planChain} from './open-slots.mjs'
const base={days:[0,7,14,21,28],earlier:[[0],[1],[1,2],[2,3]]}
test('routes around a refusal without changing those who decline',()=>{
 const x=planChain({...base,declined:[2]})
 assert.deepEqual([x.count,x.daysEarlier,x.open],[3,28,4])
 assert.deepEqual(x.moves.map(m=>m.from),[1,3,4])
 assert.equal(planChain({...base,declined:[1]}).count,0)
})
test('uneven day intervals favor more people and then more total days',()=>{
 const x=planChain({days:[0,1,3,10],earlier:[[0],[0],[1]]})
 assert.equal(x.daysEarlier,10)
 assert.equal(planChain({days:[0,1,3,10],earlier:[[0],[0],[]]}).open,2)
})
test('rejects later moves and invalid data',()=>{
 for(const x of [{days:[0,1],earlier:[[1]]},{days:[0,0],earlier:[[]]},{...base,declined:[5]},
  {...base,earlier:[[0],[1,1],[],[]]}])assert.throws(()=>planChain(x))
})
test('independent exhaustive comparison across 1024 graphs and 16 refusal sets',()=>{
 for(let mask=0;mask<1024;mask++){
  let bit=0
  const edges=[1,2,3,4].map(i=>Array.from({length:i},(_,d)=>d).filter(()=>mask&(1<<bit++)))
  for(let skip=0;skip<16;skip++){
   const rejected=[1,2,3,4].filter(i=>skip&(1<<(i-1)))
   const r=planChain({days:[0,2,5,9,12],earlier:edges,declined:rejected})
   let best=-1
   function assign(i,used,moved,saved){
    if(i===5){best=Math.max(best,100*moved+saved);return}
    const days=[0,2,5,9,12]
    for(const d of rejected.includes(i)?[i]:[i,...edges[i-1]])
     if(!used.includes(d))assign(i+1,[...used,d],moved+Number(d<i),saved+days[i]-days[d])
   }
   assign(1,[],0,0)
   assert.equal(100*r.count+r.daysEarlier,best)
   let open=0
   for(const m of r.moves){
    assert.equal(open,m.to);assert(!rejected.includes(m.from));assert(edges[m.from-1].includes(m.to));open=m.from
   }
   assert.equal(r.open,open)
  }
 }
})
test('5000 possible moves without recursive stack growth',()=>{
 const x=planChain({days:Array.from({length:5001},(_,i)=>i),earlier:Array.from({length:5000},(_,i)=>[i])})
 assert.equal(x.count,5000);assert.equal(x.open,5000)
})
