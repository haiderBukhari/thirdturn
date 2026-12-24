import {consult,questions,routerFor,runRead} from './gateway.mjs'
const $=s=>document.getElementById(s)
const display=(line,trace)=>{$('out').textContent=line;$('trace').textContent=trace}
function refresh(){
 $('prompt').textContent=questions[$('question').value]
 display('Ready to calculate','No result for these settings yet.')
}
function region(){
 try{$('region').textContent='Destination · '+routerFor($('secret').value.trim())}
 catch{$('region').textContent='US or EU is selected from the key.'}
}
const fields=['question','arrival','declined','model','secret','run','local']
for (const name of fields.slice(0,4))$(name).addEventListener('input',refresh)
$('secret').addEventListener('input',region)
window.addEventListener('pagehide',()=>{$('secret').value=''})
function fixture(){return {arrival:+$('arrival').value,declined:$('declined').checked}}
$('local').onclick=()=>{
 $('secret').value='';region()
 const tool=$('question').value==='current'?'check_current_plan':'minimum_shift'
 display(runRead(tool,fixture()).result,'Local comparison only · No Otari request')
}
$('run').onclick=async()=>{
 const key=$('secret').value.trim()
 $('secret').value=''
 fields.forEach(x=>$(x).disabled=true)
 display('Checking the request…','At most one request to the selected Otari region.')
 try{
  const response=await consult({key,consent:true,question:$('question').value,model:$('model').value.trim(),...fixture()})
  const {router,tool,model,status,totalTokens}=response.trace
  display(response.result,['Hosted Otari',router,model,'HTTP '+status,tool,totalTokens===null?'Usage unavailable':totalTokens+' tokens'].join(' · '))
 }catch(e){display('No verified result',e.message)}
 finally{region();fields.forEach(x=>$(x).disabled=false)}
}
refresh()
