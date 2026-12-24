// In-memory lifecycle example for a single synthetic room. No authentication,
// persistence or network. The future API must derive actors from their sessions.
import {solve,edgesFor} from './cascade.mjs'
export function room(){
  let rev=0,quote=null,decisions=new Set(),no=[],locked=false,deadline=0
  const receipts=new Map()
  const state=()=>({rev,deadline,locked,quote,declined:no.slice(),votes:[...decisions]})
  function check(v){if(locked||v!==rev)throw Error('CONFLICT')}
  function shift(){++rev;decisions.clear()}
  function propose(now){
    if(locked)throw Error('ROOM_DONE')
    if(!Number.isSafeInteger(now)||now<0)throw Error('BAD_CLOCK')
    if(!quote||now>=deadline)throw Error('EXPIRED_OR_MISSING')
    return solve(edgesFor({arrive:quote.arrive,declines:no}))
  }
  function update(v,arrive,now){
    check(v)
    if(!Number.isInteger(arrive)||arrive<510||arrive>540||!Number.isSafeInteger(now)||now<0)throw Error('BAD_INPUT')
    quote=Object.freeze({arrive});deadline=now+120000
    shift();return state()
  }
  function vote(v,who,choice,now){
    check(v)
    if(!propose(now).route.some(x=>x.person===who)||typeof choice!=='boolean')throw Error('NOT_AFFECTED')
    if(choice)decisions.add(who)
    else {no.push(who);shift()}
    return state()
  }
  function finish(v,id,staff,now){
    if(typeof id!=='string'||!id||staff!==true)throw Error('STAFF_REQUIRED')
    if(receipts.has(id)){
      const seen=receipts.get(id)
      if(seen.rev!==v)throw Error('KEY_REUSED')
      return seen
    }
    check(v)
    const plan=propose(now)
    if(!plan.earlier||!plan.route.every(x=>decisions.has(x.person)))throw Error('INCOMPLETE')
    const receipt=Object.freeze({rev,id,slots:Object.freeze(plan.slots.slice()),status:'SIMULATED_CLINIC_CHANGE'})
    receipts.set(id,receipt);locked=true;return receipt
  }
  return {state,propose,update,vote,finish,receipt:id=>receipts.get(id)??null}
}
