// Pure browser-compatible scheduling core. No dependencies, prompts or network I/O.
// Person i currently owns date i+1. Only date 0 starts open. One date = one bundle.
// Each earlier edge must have been cleared by every required service and policy.
export const days = ['2027-01-07','2027-01-14','2027-01-21','2027-01-28','2027-02-04']
export const names = ['Mina','Bilal','Jo','Noor']
const originals = [1,2,3,4]
const integer = Number.isInteger

export function edgesFor({arrive=540, pickup=750, finish=720, declines=[], interpreter14=true, interpreter21=true, imaging7=true, current=true, eligible=true}={}) {
  if (![arrive,pickup,finish].every(t=>integer(t)&&t>=0&&t<=1439) ||
     ![interpreter14,interpreter21,imaging7,current,eligible].every(v=>typeof v==='boolean') ||
     !Array.isArray(declines)||declines.some(n=>!names.includes(n))) throw new TypeError('Invalid fixture')
  const ok=eligible && current && imaging7 && arrive<=530 && pickup>=finish+15
  const choices=[ok?[0]:[], [1], [1,2].filter(d=>d===1?interpreter14:interpreter21), [2,3]]
  return choices.map((row,i)=>declines.includes(names[i])?[]:row)
}
function validate(e) {
  if(!Array.isArray(e)||e.length!==4) throw new TypeError('Four lists required')
  for(let i=0;i<4;i++){
    const row=e[i]
    if (!Array.isArray(row)||new Set(row).size!==row.length||
       row.some(d=>!integer(d)||d<0||d>i)) throw new TypeError('Invalid date list')
  }
}
function prefer(a,b) {
  if(a.earlier!==b.earlier) return a.earlier>b.earlier
  if(a.waitDays!==b.waitDays) return a.waitDays>b.waitDays
  return a.slots.join('')<b.slots.join('')
}
function pack(slots,open,route){
  return {slots,open,route,earlier:route.length,waitDays:slots.reduce((n,r,i)=>n+7*(i+1-r),0)}
}
// A week always moves forward when its booking is freed. This graph is acyclic.
// direct takes the first willing visitor once. greedy repeats this choice in the given order.
// rank is a tie order for two baselines, never authority to violate a clinic restriction.
export function solve(edges,mode='search',rank=[0,1,2,3]){
  validate(edges)
  if(!['direct','greedy','search'].includes(mode)||!Array.isArray(rank)||rank.length!==4||
    new Set(rank).size!==4||rank.some(n=>!integer(n)||n<0||n>3))throw new TypeError('Bad mode or order')
  function visit(slots,open,route){
    let best=pack(slots,open,route)
    if(mode==='direct'&&route.length)return best
    for(const i of rank){
      if(!edges[i].includes(open))continue
      const copy=slots.slice()
      copy[i]=open
      const option=visit(copy,i+1,route.concat({person:names[i],from:days[i+1],to:days[open]}))
      if(mode!=='search')return option
      if(prefer(option,best))best=option
    }
    return best
  }
  return visit(originals.slice(),0,[])
}
// Only compares the stated action family: advance the inbound ride by 0..30 minutes.
// This makes a hypothetical question. A provider must separately verify feasibility.
export function smallestShift(base={},target=4){
  if(!integer(target)||target<1||target>4)throw new TypeError('target 1..4')
  const start=base.arrive===undefined?540:base.arrive
  edgesFor(base)
  for(let delta=0;delta<=30&&delta<=start;delta++){
    const result=solve(edgesFor({...base,arrive:start-delta}))
    if(result.earlier>=target)return {delta,arrive:start-delta,result}
  }
  return null
}
