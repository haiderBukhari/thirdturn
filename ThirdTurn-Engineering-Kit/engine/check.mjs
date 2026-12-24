import assert from 'node:assert/strict'
import {solve,edgesFor,names,smallestShift,days} from './cascade.mjs'
import {readFileSync} from 'node:fs'
// Independent exhaustive assignment oracle. It never follows a vacancy.
function oracle(e){
  let best={earlier:-1,waitDays:-1}
  function assign(a){
    const i=a.length
    if(i<4){
      for(const r of [...e[i],i+1]) if(!a.includes(r))assign([...a,r])
      return
    }
    const earlier=a.filter((d,i)=>i+1>d).length,waitDays=7*(10-a.reduce((a,b)=>a+b,0))
    if(earlier>best.earlier||earlier===best.earlier&&(waitDays>best.waitDays||
        waitDays===best.waitDays&&a.join('')<best.slots.join('')))best={earlier,waitDays,slots:a}
  }
  assign([]);return best
}
function permutations(a){
  return a.length?a.flatMap((v,i)=>permutations(a.filter((_,j)=>i!==j)).map(r=>[v,...r])):[[]]
}
function verify(e,res){
  assert.equal(new Set([...res.slots,res.open]).size,5)
  let open=0
  for(const hop of res.route) {
    assert.equal(hop.to,days[open]);open=days.indexOf(hop.from)
    assert.equal(names[open-1],hop.person)
  }
  assert.equal(open,res.open)
  assert.equal(res.earlier,res.slots.filter((r,i)=>r<i+1).length)
  assert.equal(res.waitDays,res.open*7)
  res.slots.forEach((r,i)=>assert(r===i+1||e[i].includes(r)))
}
const orders=permutations([0,1,2,3])
const result={graphs:1024,ordersPerGraph:24,instances:24576,summary:{},fixedCases:0,oracleAgreements:0}
for(const mode of ['direct','greedy','search'])result.summary[mode]={totalEarlier:0,totalDays:0,lowerCount:0,lowerDays:0,higherDays:0}
for(let mask=0;mask<1024;mask++){
  let b=0
  const e=names.map((_,i)=>Array.from({length:i+1},(_,d)=>d).filter(()=>Boolean(mask & 1<<b++)))
  const expected=oracle(e)
  for(const rank of orders){
    for(const mode of ['direct','greedy','search']){
      const v=solve(e,mode,rank);verify(e,v)
      if(mode==='search'){
        assert.deepEqual(v.slots,expected.slots)
        assert.equal(v.waitDays,expected.waitDays);assert.equal(v.earlier,expected.earlier)
        result.oracleAgreements++
      }
      const m=result.summary[mode];m.totalEarlier+=v.earlier;m.totalDays+=v.waitDays
      if(v.earlier<expected.earlier)m.lowerCount++
      if(v.waitDays<expected.waitDays)m.lowerDays++
      if(v.waitDays>expected.waitDays)m.higherDays++
    }
  }
}
for(const t of [540,531,530])for(const skip of [-1,0,1,2,3]){
  const s=solve(edgesFor({arrive:t,declines:skip<0?[]:[names[skip]]}))
  const expected=t>530||skip===0?[1,2,3,4]:skip===1?[0,2,1,3]:skip===2?[0,1,3,2]:skip===3?[0,1,2,4]:[0,1,2,3]
  assert.deepEqual(s.slots,expected);result.fixedCases++
}
assert.equal(smallestShift().delta,10)
assert.equal(smallestShift({arrive:530}).delta,0)
assert.equal(smallestShift({declines:['Bilal']}),null)
assert.equal(smallestShift({declines:['Bilal']},3).delta,10)
for(const fault of [{current:false},{imaging7:false},{eligible:false},{finish:736},{pickup:734}]){
  assert.equal(smallestShift(fault),null)
}
assert.equal(smallestShift({pickup:735}).delta,10)
assert.equal(solve(edgesFor({arrive:530,declines:['Bilal'],interpreter14:false})).earlier,1)
assert.throws(()=>solve([[1],[],[],[]]))
assert.throws(()=>edgesFor({arrive:'530'}))
assert.throws(()=>edgesFor({eligible:null}))
const counterexample=[[0],[0,1],[2],[3]]
assert.equal(solve(counterexample,'greedy',[1,0,2,3]).earlier,3)
assert.equal(solve(counterexample,'search').earlier,4)
const checks=JSON.parse(readFileSync(new URL('../evidence/cases.json',import.meta.url)))
for(const row of checks){const r=solve(edgesFor(row.inputs));assert.deepEqual([r.earlier,r.waitDays,days[r.open]],row.expect,row.id)}
result.namedCases=checks.length
console.log(JSON.stringify(result,null,2))
