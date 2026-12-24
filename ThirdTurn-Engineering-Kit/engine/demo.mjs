import {edgesFor, solve, smallestShift, days} from './cascade.mjs'
const ask = smallestShift()
console.log('Dispatch question in a synthetic room only')
console.log('Minimum earlier arrival for 4 people within a 30-minute search:',ask.delta,'minutes')
for (const [label,config] of [
  ['Existing shuttle',{arrive:540}],['One minute late',{arrive:531}],['Offered change',{arrive:530}],
  ['Bilal declines',{arrive:530,declines:['Bilal']}],['No interpreter on Jan 14',{arrive:530,declines:['Bilal'],interpreter14:false}],
  ['Machine offline',{arrive:530,imaging7:false}],['Too late home',{arrive:530,finish:780}]]){
  const plan=solve(edgesFor(config))
  console.log('\n'+label+' | '+plan.earlier+' proposed earlier visits | '+plan.waitDays+' person-days | open '+days[plan.open])
  for(const x of plan.route)console.log('  ',x.person,x.from,'->',x.to)
}
console.log('\nNothing was booked.')
