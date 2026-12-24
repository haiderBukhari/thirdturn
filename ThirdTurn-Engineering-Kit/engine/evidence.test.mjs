import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fromFacts} from './evidence.mjs'
const example=key=>JSON.parse(readFileSync(new URL('../contracts/'+key+'.example.json',import.meta.url)))
function fixture(){return {
 now:Date.parse('2027-01-04T15:00:00Z'),cleared:true,
 request:example('ride-request'),ride:example('ride-quote'),scan:example('imaging-window'),
 jan14:example('coverage'),jan21:{...example('coverage'),serviceDate:'2027-01-21',coverageId:'I21'},
 sources:{ride:{id:'Q7',revision:3},scan:{id:'S7',revision:4},jan14:{id:'I14',revision:5},jan21:{id:'I21',revision:5}}
}}
test('current facts enable all four proposals',()=>{
 const v=fromFacts(fixture())
 assert.deepEqual(v.reasons,[])
 assert.equal(v.plan.earlier,4)
})
for(const [label,patch,reason] of [
 ['one minute late',p=>p.ride.arrive='08:51','RIDE_LATE'],
 ['price above budget',p=>p.ride.fareCADCents=1,'RIDE_COST_OR_ACCESS'],
 ['wrong day',p=>p.scan.serviceDate='2027-01-08','scan_UNVERIFIED'],
 ['unverified source',p=>delete p.sources.ride,'ride_UNVERIFIED'],
 ['late source revision',p=>p.sources.scan.revision++,'scan_UNVERIFIED'],
 ['exact expiry',p=>p.now+=120000,'ride_EXPIRED'],
 ['unusable scan',p=>p.scan.durationMin=81,'SCAN_UNUSABLE'],
 ['no clinical clearance',p=>delete p.cleared,'NO_CLEARANCE'],
 ['early pickup',p=>p.ride.pickup='12:14','RETURN_TOO_EARLY'],
 ['missing accessibility',p=>p.ride.accessible=false,'RIDE_COST_OR_ACCESS']
])test(label,()=>{
 const p=fixture();patch(p);const v=fromFacts(p)
 assert(v.reasons.includes(reason));assert.equal(v.plan.earlier,0)
})
test('language limitation is local to the affected path',()=>{
 const p=fixture();p.jan14.available=false;assert.equal(fromFacts(p).plan.earlier,4)
 p.declines=['Bilal'];assert.equal(fromFacts(p).plan.earlier,1)
})
test('another public route cannot be substituted',()=>{
 const p=fixture();p.request.to='OTHER';assert.throws(()=>fromFacts(p),/WRONG_SCENARIO/)
})
