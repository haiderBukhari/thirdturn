import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {parseCsv} from './csv.mjs'
import {planChain} from './open-slots.mjs'
const table=readFileSync(new URL('./examples/clinic.csv',import.meta.url),'utf8')
test('the clinic table gives the same plan as the numbers in the README',()=>{
 const {input,labels,dates}=parseCsv(table)
 assert.deepEqual(input,{days:[0,7,14,21,28],earlier:[[0],[1],[1,2],[2,3]],declined:[2]})
 assert.deepEqual(labels,['','A','B','C','D']);assert.equal(dates[0],'2027-01-07')
 const p=planChain(input);assert.deepEqual([p.count,p.daysEarlier,p.open],[3,28,4])
})
test('every example table can be planned',()=>{
 for(const [file,count] of [['interviews',4],['repairs',3]])assert.equal(planChain(parseCsv(readFileSync(new URL(`./examples/${file}.csv`,import.meta.url),'utf8')).input).count,count,file)
})
test('row order, quotes, Windows line ends and a missing last column are fine',()=>{
 const t=parseCsv('\uFEFFdate,label,earlier\r\n2027-03-08,"B, late",2027-03-07 2027-03-06\r\n2027-03-06,,\r\n2027-03-07,"A ""1""",2027-03-06\r\n')
 assert.deepEqual(t.labels,['','A "1"','B, late']);assert.deepEqual(t.input.earlier,[[0],[1,0]]);assert.deepEqual(t.input.days,[0,1,2])
})
test('a wrong table is refused with the line to fix',()=>{
 const h='date,label,earlier,declined\n2027-01-07,,\n'
 for(const [text,why] of [['',/header/],['date,name\n1,2\n3,4',/"label"/],[h+'2027-02-30,A,',/Line 3: write dates/],[h+'2027-01-14,A,2027-01-21\n2027-01-21,B,',/Line 3.*not earlier/],[h+'2027-01-14,A,2027-01-08',/Line 3.*not a date in this table/],[h+'2027-01-14,,',/Exactly one row/],[h+'2027-01-14,A,\n2027-01-14,B,',/share/],[h+'2027-01-14,"A,',/quote/],[h+'2027-01-14,A,,maybe',/yes or no/],[h+'2027-01-14,A,2027-01-07;2027-01-07',/distinct/]])assert.throws(()=>parseCsv(text),why,text)
})
