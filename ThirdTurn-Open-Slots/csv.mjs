// Reads a small table of dates into the input planChain takes. The text stays where this runs.
// Header: date,label,earlier,declined. The row with no label is the empty date.
import {planChain} from './open-slots.mjs'
const DAY=86400000
const dayOf=(text,line)=>{
  const at=/^\d{4}-\d\d-\d\d$/.test(text)?Date.parse(text+'T00:00:00Z'):NaN
  if(Number.isNaN(at)||new Date(at).toISOString().slice(0,10)!==text)throw new TypeError(`Line ${line}: write dates like 2027-01-07`)
  return at/DAY
}
function cells(line,number){
  const out=[];let cell='',quoted=false
  for(let i=0;i<line.length;i++){
    const c=line[i]
    if(quoted){if(c==='"'&&line[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}
    else if(c==='"'&&!cell.trim()){quoted=true;cell=''}
    else if(c===','){out.push(cell.trim());cell=''}
    else cell+=c
  }
  if(quoted)throw new TypeError(`Line ${number}: a quote is not closed`)
  return [...out,cell.trim()]
}
export function parseCsv(text){
  if(typeof text!=='string'||text.length>2_000_000)throw new TypeError('Give the table as text, up to 2 million characters')
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).map((line,i)=>[line,i+1]).filter(([line])=>line.trim())
  if(lines.length<3)throw new TypeError('Give a header, the empty date and at least one occupied date')
  const header=cells(...lines[0]).map(c=>c.toLowerCase()),col=name=>header.indexOf(name)
  for(const need of ['date','label','earlier'])if(col(need)<0)throw new TypeError(`The header needs a "${need}" column`)
  const rows=lines.slice(1).map(([line,number])=>{
    const c=cells(line,number),no=(c[col('declined')]??'').toLowerCase()
    if(!['','yes','no','true','false'].includes(no))throw new TypeError(`Line ${number}: "declined" is yes or no`)
    return {number,date:c[col('date')]??'',day:dayOf(c[col('date')]??'',number),label:c[col('label')]??'',wants:(c[col('earlier')]??'').split(/[;\s]+/).filter(Boolean),no:no==='yes'||no==='true'}
  }).sort((a,b)=>a.day-b.day)
  const empty=rows.filter(r=>!r.label)
  if(empty.length!==1||empty[0]!==rows[0])throw new TypeError('Exactly one row has no label, and it is the first date. That is the empty one')
  const slot=new Map()
  for(const r of rows){if(slot.has(r.date))throw new TypeError(`Line ${r.number}: two rows share ${r.date}. Use one table per calendar`);slot.set(r.date,slot.size)}
  const earlier=rows.slice(1).map((r,i)=>r.wants.map(d=>{
    const to=slot.get(d);dayOf(d,r.number)
    if(to===undefined)throw new TypeError(`Line ${r.number}: ${d} is not a date in this table`)
    if(to>i)throw new TypeError(`Line ${r.number}: ${d} is not earlier than ${r.date}`)
    return to
  }))
  const input={days:rows.map(r=>r.day-rows[0].day),earlier,declined:rows.flatMap((r,i)=>r.no?[i]:[])}
  planChain(input) // The same checks the planner makes, before anyone relies on this.
  return {input,dates:rows.map(r=>r.date),labels:rows.map(r=>r.label)}
}
