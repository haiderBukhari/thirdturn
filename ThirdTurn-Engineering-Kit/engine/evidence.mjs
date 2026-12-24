// Semantic checks for the synthetic public facts. Run AFTER schema validation
// and independent source verification. Does not authenticate a provider.
// A rejected item removes only the options that depend on that item.
import {edgesFor,solve,days} from './cascade.mjs'
const minutes=t=> {
  if(typeof t!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t))throw Error('BAD_LOCAL_TIME')
  return Number(t.slice(0,2))*60+Number(t.slice(3))
}
export function fromFacts({now,request,ride,scan,jan14,jan21,sources,cleared,declines=[]}){
 if(!Number.isSafeInteger(now)||!request||request.scenario!=='DEMO_A7'||request.zone!=='America/Toronto'
  ||request.serviceDate!==days[0]||request.version!==1||request.from!=='ZONE_A'||request.to!=='STOP_C'
  ||request.accessible!==true||request.arriveBy!=='08:50'||request.returnFrom!=='12:15'||request.maxFareCADCents!==0)
   throw Error('WRONG_SCENARIO')
 const reasons=[]
 function check(f,key,id,date){
   // sources is provided by a trusted fixture adapter, never derived from the text of an LLM.
   const src=sources?.[key]
   if(!f||!src||!Number.isInteger(src.revision)||src.revision<1||typeof src.id!=='string'||!src.id||
      f.version!==1||f.scenario!==request.scenario||f.zone!==request.zone||f.serviceDate!==date||
      f.revision!==src.revision||f[id]!==src.id){reasons.push(key+'_UNVERIFIED');return false}
   if(!Number.isFinite(Date.parse(f.expiresAt))||Date.parse(f.expiresAt)<=now){reasons.push(key+'_EXPIRED');return false}
   return true
 }
 let rideOK=check(ride,'ride','offerId',days[0])
 if(rideOK){
  if(ride.accessible!==true||ride.fareCADCents!==0){rideOK=false;reasons.push('RIDE_COST_OR_ACCESS')}
  if(minutes(ride.arrive)>530){rideOK=false;reasons.push('RIDE_LATE')}
  if(minutes(ride.pickup)<735){rideOK=false;reasons.push('RETURN_TOO_EARLY')}
 }
 let scanOK=check(scan,'scan','windowId',days[0])
 if(scanOK && (scan.available!==true||scan.classCode!=='SCAN_A'||scan.start!=='09:00'||
   !Number.isInteger(scan.durationMin)||scan.durationMin<1||540+scan.durationMin+30>650)){
    scanOK=false;reasons.push('SCAN_UNUSABLE')
 }
 const language=(f,key,date)=>{
  if(!check(f,key,'coverageId',date))return false
  if(f.available===true&&f.language==='UR'&&minutes(f.start)<=530&&minutes(f.end)>=735)return true
  reasons.push(key+'_NO_COVERAGE');return false
 }
 if(cleared!==true)reasons.push('NO_CLEARANCE')
 const edges=edgesFor({arrive:rideOK?minutes(ride.arrive):540,pickup:rideOK?minutes(ride.pickup):0,
  current:rideOK,eligible:cleared===true,imaging7:scanOK,declines,
  interpreter14:language(jan14,'jan14',days[1]),interpreter21:language(jan21,'jan21',days[2])})
 return {plan:solve(edges),edges,reasons}
}
