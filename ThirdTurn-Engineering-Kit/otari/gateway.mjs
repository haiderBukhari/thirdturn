import {edgesFor,smallestShift} from '../engine/cascade.mjs'
import {planChain} from '../community/open-slots/open-slots.mjs'

export const routerFor=key=>{
 if(typeof key!=='string'||!/^otk_[!-~]+$/.test(key))throw Error('Enter an Otari key locally. Do not send it in chat.')
 return key.startsWith('otk_v1_eu_')?'https://eu.api.otari.ai/api/v1':'https://api.otari.ai/api/v1'
}
export const questions=Object.freeze({
 current:'How many people can move earlier with the current shuttle and existing permissions?',
 change:'What minimum improvement to the shuttle arrival would allow four people to move earlier?'
})
const definition=(name,description)=>({type:'function',function:{name,description,parameters:{type:'object',properties:{},additionalProperties:false}}})
const tools=[
 definition('check_current_plan','Calculate the feasible chain using the present schedule and current permissions.'),
 definition('minimum_shift','Find the minimum earlier arrival that makes a target of four possible.')
]
export function runRead(tool,{arrival,declined}){
 if(![530,531,540].includes(arrival)||typeof declined!=='boolean')throw Error('Unsupported fixture')
 const constraints={arrive:arrival,declines:declined?['Bilal']:[]}
 if(tool==='check_current_plan'){
  const plan=planChain({days:[0,7,14,21,28],earlier:edgesFor(constraints)})
  return {result:plan.count+' of 4 people could move earlier. '+plan.daysEarlier+' total days saved in the proposal.',plan}
 }
 if(tool==='minimum_shift'){
  const change=smallestShift(constraints,4)
  if(!change)return {result:'Four earlier visits are impossible with this refusal. Keep the original bookings.'}
  const proposal=planChain({days:[0,7,14,21,28],earlier:edgesFor({...constraints,arrive:change.arrive})})
  if(proposal.count!==4)throw Error('The independent scheduling checks disagree.')
  return {result:change.delta===0?'The current arrival already works for four.':('Ask for '+change.delta+' min earlier, by 08:50. Four earlier visits would then be possible.'),plan:proposal}
 }
 throw Error('Unknown action')
}
export async function consult({key,model='alibaba/qwen3.8-flash',question,arrival,declined,consent=false},send=globalThis.fetch){
 if(consent!==true)throw Error('Permission required')
 if(!Object.hasOwn(questions,question)||typeof question!=='string'||![530,531,540].includes(arrival)||typeof declined!=='boolean')throw Error('Unsupported fixture')
 const base=routerFor(key)
 if(!/^[a-z0-9._-]+\/[a-z0-9._:-]+$/i.test(model)||model.length>120||model.includes(key)||model.toLowerCase().includes('otk_'))throw Error('Enter a provider/model ID only.')
 const body={model,max_tokens:512,stream:false,tools,messages:[
   {role:'system',content:'For this synthetic scheduling exercise, choose exactly one read-only function. Use the current plan function for present availability, the minimum shift function for hypothetical changes. Return one tool call with an empty argument object. Never invent a count or perform a write.'},
   {role:'user',content:questions[question]}]}
 let resp
 try {
   resp=await send(base+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)})
 }catch{throw Error('Connection failed or timed out. Check network, provider and browser origin. No retry was sent.')}
 if(!resp.ok){
   const known={400:'Check model capability and context limits.',401:'Check your key.',402:'Check available credit.',403:'Check key permissions.',421:'Confirm the account region.',429:'Rate or budget limit. Check the dashboard first.'}
   throw Error('Otari HTTP '+resp.status+'. '+(known[resp.status]||'Inspect the provider status.'))
 }
 let json
 try{json=await resp.json()}catch{throw Error('The router response was not JSON.')}
 const calls=json?.choices?.[0]?.message?.tool_calls
 if(!Array.isArray(calls)||calls.length!==1||calls[0]?.type!=='function')throw Error('Expected a single function call. Try a tool-capable chat model.')
 const fn=calls[0].function
 const expected=question==='current'?'check_current_plan':'minimum_shift'
 if(fn?.name!==expected)throw Error('Tool call did not match the requested calculation. No action ran.')
 let args
 try{args=JSON.parse(fn.arguments)}catch{throw Error('Invalid tool arguments.')}
 if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).length!==0)throw Error('Unexpected arguments. No action ran.')
 const answer=runRead(fn.name,{arrival,declined})
 const tokens=json?.usage?.total_tokens
 return {...answer,trace:{router:base,model,tool:fn.name,status:resp.status,totalTokens:Number.isSafeInteger(tokens)&&tokens>=0?tokens:null}}
}
