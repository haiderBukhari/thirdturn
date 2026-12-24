// How long one plan takes on this computer. Made-up calendars with a fixed seed, so every run plans the same ones.
import {planChain} from './open-slots.mjs'
export function calendar(size,options,seed=7){
  const random=()=>(seed=(seed*48271)%2147483647)/2147483647
  const earlier=Array.from({length:size},(_,i)=>{const row=new Set([i]);while(row.size<Math.min(options,i+1))row.add(Math.floor(random()*(i+1)));return [...row]})
  return {days:Array.from({length:size+1},(_,i)=>i*2),earlier,declined:Array.from({length:size},(_,i)=>i+1).filter(()=>random()<.1)}
}
if(globalThis.process?.argv?.[1]?.endsWith('bench.mjs')){
  console.log(`Node ${globalThis.process.version}, ${globalThis.process.arch}. Middle of 200 runs.`)
  for(const size of [10,100,1000,5000]){
    const input=calendar(size,8);for(let i=0;i<50;i++)planChain(input)
    const times=Array.from({length:200},()=>{const t=performance.now();planChain(input);return performance.now()-t}).sort((a,b)=>a-b)
    console.log(`${String(size).padStart(5)} booked dates, ${input.earlier.reduce((n,r)=>n+r.length,0)} options: ${times[100].toFixed(3)} ms, moves ${planChain(input).count}`)
  }
}
