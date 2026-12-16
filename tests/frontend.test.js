import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,remaining} from '../frontend/src/lib/plan.js'
import {parseQuick,rescue} from '../frontend/src/lib/planning.js'
import {dayKey,weekOf,stats,dueOn,nextDue} from '../frontend/src/lib/calendar.js'
import {parseList} from '../frontend/src/lib/dictation.js'

const task={title:'Eventify',minutes:30,energy:'Moderate',priority:'High',due:new Date().toISOString()}
test('time and energy are hard limits, completed work excluded',()=>{
  const paused={...task,paused:true,spent:300}
  assert.equal(remaining(paused),25)
  assert.deepEqual(plan([paused,task,{...paused,done:true}],25,'Moderate',Date.now()),[paused])
  assert.deepEqual(plan([paused],30,'Low',Date.now()),[])
})

test('quick add parses local deadlines and preserves title text',()=>{
  const now=new Date(2026,11,31,20)
  const result=parseQuick('Finish report tomorrow at 6pm !high 45m',now)
  assert.deepEqual(result,{title:'Finish report',minutes:45,priority:'High',due:new Date(2027,0,1,18).toISOString()})
  assert.equal(parseQuick('Review tomorrow meeting notes',now).title,'Review tomorrow meeting notes')
})
test('recovery preserves breaks and replaces skipped items',()=>{
  const items=[30,20,10].map(minutes=>({...task,minutes,spent:0,_id:String(minutes)}))
  const result=rescue(items,60,'Moderate',Date.now())
  assert.equal(result.used,50)
  assert.equal(result.buffer,10)
  assert.equal(rescue(items,60,'Moderate',Date.now(),['30']).used,30)
  assert.equal(rescue(items,60,'Low',Date.now()).used,0)
})

test('deadlines follow the local clock across midnight',()=>{
  const now=new Date(2026,11,31,23,52)
  assert.equal(new Date(parseQuick('Study 15m',now).due).getTime(),+new Date(2027,0,1,0,7))
  assert.equal(dayKey(parseQuick('Study today',now).due),'2026-12-31')
  assert.equal(dayKey(parseQuick('Study at 8am',now).due),'2027-01-01')
  assert.equal(weekOf('2027-01-01')[0],'2026-12-28')
  assert.equal(weekOf('2027-01-01')[6],'2027-01-03')
})
test('insights ignore untimed completions and unfinished sessions',()=>{
  assert.deepEqual(stats([]),{count:0,planned:0,seconds:0,moved:0})
  assert.deepEqual(stats([{done:true,spent:0,minutes:15},{done:true,spent:70,minutes:10},{done:false,spent:40,delays:2}]),{count:1,planned:10,seconds:70,moved:1})
})

test('calendar scheduling respects selected dates and skips missed weeks',()=>{
  const now=new Date(2026,11,16,23,55)
  assert.equal(dayKey(dueOn('2027-01-02',now)),'2027-01-02')
  const due=new Date(2026,11,2,9).toISOString()
  assert.equal(nextDue({due,repeat:'Weekly'},now),new Date(2026,11,23,9).toISOString())
  assert.equal(nextDue({due,repeat:'Daily'},now),new Date(2026,11,17,9).toISOString())
})

test('multiple spoken tasks share a local clock and keep distinct schedules',()=>{
  const now=new Date(2026,11,31,16)
  const rows=parseList('Finish my report tomorrow at six PM, high priority, forty five minutes. Next task, call Mom Friday at noon. Read daily at 9 pm. Buy milk and bread tomorrow at noon',now)
  assert.deepEqual(rows.map(r=>r.title),['Finish my report','call Mom','Read','Buy milk and bread'])
  assert.equal(rows[0].due,'2027-01-01T18:00')
  assert.equal(rows[0].priority,'High')
  assert.equal(rows[0].minutes,45)
  assert.equal(rows[1].due,'2027-01-01T12:00')
  assert.equal(rows[2].repeat,'Daily')
})
test('review flags missing or invalid deadlines and parses pasted lines',()=>{
  const rows=parseList('Review notes\nSubmit report on February 30 at 2 pm\nMeet team on 24 December at 16:30 weekly low energy for 1 hour and 15 minutes',new Date(2026,11,10,8))
  assert.equal(rows.length,3)
  assert.ok(rows[0].warnings.length)
  assert.equal(rows[1].due,'')
  assert.equal(rows[2].due,'2026-12-24T16:30')
  assert.equal(rows[2].repeat,'Weekly')
  assert.equal(rows[2].energy,'Low')
  assert.equal(rows[2].minutes,75)
  assert.equal(rows[2].title,'Meet team')
})

test('dictation keeps spoken times, task boundaries and compound shopping items',()=>{
  const now=new Date(2026,11,16,8)
  const list=parseList('Finish homework tomorrow at five thirty pm and revise maths on Friday at six in the evening next task buy milk and bread at noon',now)
  assert.deepEqual(list.map(t=>t.title),['Finish homework','revise maths','buy milk and bread'])
  assert.equal(list[0].due,'2026-12-17T17:30')
  assert.equal(list[1].due,'2026-12-18T18:00')
  assert.equal(list[2].due,'2026-12-16T12:00')
})
test('numbered lists and manual line breaks have predictable task counts',()=>{
  const now=new Date(2026,11,16,8)
  const lines='1. Review notes tomorrow at 4 pm\n2. Read daily at 7 am'
  assert.deepEqual(parseList(lines,now).map(t=>t.title),['Review notes','Read'])
  assert.deepEqual(parseList('Plan dinner and buy groceries\nCall Mom',now,true).map(t=>t.title),['Plan dinner and buy groceries','Call Mom'])
})
test('six realistic pasted tasks produce exactly six clean titles',()=>{
  const rows=parseList(`Submit internship report tomorrow at 6 PM high priority 45 minutes
Call the project mentor tomorrow at 11 AM 15 minutes
Review lecture notes Friday at 4 PM 30 minutes
Buy milk and bread today at 7 PM low priority 20 minutes
Practice coding daily at 9 PM 30 minutes
Plan next week Sunday at 5 PM 20 minutes`)
  assert.deepEqual(rows.map(t=>t.title),['Submit internship report','Call the project mentor','Review lecture notes','Buy milk and bread','Practice coding','Plan next week'])
  assert.deepEqual(rows.map(t=>t.minutes),[45,15,30,20,30,20])
})
