import test from 'node:test'
import assert from 'node:assert/strict'
import {consult,routerFor} from './gateway.mjs'
const params={key:['otk','example'].join('_'),consent:true,arrival:540,declined:false,question:'change'}
const tool=(name='minimum_shift',args='{}')=>({type:'function',function:{name,arguments:args}})
const ok=(calls=[tool()])=>({ok:true,status:200,json:async()=>({choices:[{message:{tool_calls:calls}}],usage:{total_tokens:80}})})
test('direct request, no private data in the body or result',async()=>{
 let count=0
 const result=await consult(params,async(url,req)=>{
  count++;assert.equal(url,'https://api.otari.ai/api/v1/chat/completions')
  assert.equal(req.headers.Authorization,'Bearer '+params.key)
  assert.equal(req.credentials,'omit');assert.equal(req.redirect,'error')
  assert(!req.body.includes(params.key));assert(!/Bilal|Mina|Noor|Jo |2027-01|540/.test(req.body));return ok()
 })
 assert.equal(count,1);assert.equal(result.plan.count,4);assert.equal(result.trace.totalTokens,80)
 assert.match(result.result,/10 min/);assert(!JSON.stringify(result).includes(params.key))
})
test('EU keys use the EU host',async()=>{
 const s={...params,key:['otk','v1','eu','example'].join('_'),question:'current',arrival:530,declined:true}
 const result=await consult(s,async(url)=>{assert.equal(url,'https://eu.api.otari.ai/api/v1/chat/completions');return ok([tool('check_current_plan')])})
 assert.equal(result.plan.count,3);assert.equal(result.plan.daysEarlier,28)
})
test('a refusal remains binding even when four were requested',async()=>{
 const result=await consult({...params,declined:true},async()=>ok());assert.match(result.result,/impossible/)
})
test('no permission, wrong key or invalid question makes no calls',async()=>{
 let sent=0
 for(const input of [{consent:false},{key:''},{question:'write'},{model:'otk_hidden/message'}]){
   await assert.rejects(()=>consult({...params,...input},async()=>{sent++;return ok()}))
 }
 assert.equal(sent,0);assert.throws(()=>routerFor('demo'))
})
test('ignore text-only answers, wrong tool, multiple calls and injected arguments',async()=>{
 for(const list of [[],[tool('book_now')],[tool(),tool()],[tool('minimum_shift','{"override":true}')],[tool('minimum_shift','bad')]]){
  await assert.rejects(()=>consult(params,async()=>ok(list)))
 }
})
test('no retry or exposure of provider error body',async()=>{
 let n=0
 await assert.rejects(()=>consult(params,async()=>{n++;return {status:421,ok:false,text:async()=>params.key}}),/421/)
 assert.equal(n,1)
 await assert.rejects(()=>consult(params,async()=>{throw Error(params.key)}),/Connection failed/)
})
