// One unoccupied date. Each later slot has one occupant who may volunteer
// to move to earlier, already vetted dates. No names, prompts or network.
export function planChain({days, earlier, declined=[]}={}) {
  if (!Array.isArray(days) || days.length < 2 || days.length > 5001 ||
      !Array.isArray(earlier) || earlier.length !== days.length-1 || !Array.isArray(declined))
    throw new TypeError('Use 2 to 5001 dates, one vacancy and one row per occupied date')
  const n=days.length-1
  for (let i=0;i<=n;i++) {
    if (!Number.isSafeInteger(days[i]) || days[i]<0 || days[i]>1e8 || (i && days[i]<=days[i-1]))
      throw new TypeError('Day offsets must be strictly increasing nonnegative integers')
  }
  const frozen=new Set(declined)
  for(const id of frozen)if(!Number.isInteger(id)||id<1||id>n)throw new TypeError('Invalid declined slot')
  const length=new Uint32Array(n+1)
  const next=new Uint32Array(n+1)
  const last=Uint32Array.from(days,(_,i)=>i)
  // Work back from the latest possible vacancy. A move at i releases i.
  for (let i=n;i>0;i--) {
    const options=earlier[i-1]
    if(!Array.isArray(options)||options.length>i||new Set(options).size!==options.length)
      throw new TypeError('Each occupied slot requires a list of distinct earlier slots')
    for(const j of options){
      if(!Number.isInteger(j)||j<0||j>=i)throw new TypeError('Invalid earlier slot index')
      if(frozen.has(i))continue
      const longer=1+length[i]>length[j]
      const tied=1+length[i]===length[j]
      if(longer||(tied&&(last[i]>last[j]||(last[i]===last[j]&&i<next[j])))){
        length[j]=1+length[i];next[j]=i;last[j]=last[i]
      }
    }
  }
  const moves=[]
  let open=0
  while(next[open]){const i=next[open];moves.push({from:i,to:open,daysEarlier:days[i]-days[open]});open=i}
  return {count:moves.length,daysEarlier:days[open]-days[0],open,moves}
}
