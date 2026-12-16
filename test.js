import test from 'node:test'
import assert from 'node:assert/strict'
import {preview} from './preview.js'
import {plan,remaining} from './plan.js'

const task={title:'Eventify',minutes:30,energy:'Moderate',priority:'High',due:new Date().toISOString()}
test('time and energy are hard limits, completed work excluded',()=>{
  const paused={...task,paused:true,spent:300}
  assert.equal(remaining(paused),25)
  assert.deepEqual(plan([paused,task,{...paused,done:true}],25,'Moderate',Date.now()),[paused])
  assert.deepEqual(plan([paused],30,'Low',Date.now()),[])
})
test('private task lifecycle across two accounts',async t=>{
  const server=preview().listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  t.after(()=>server.close())
  const base=process.env.TEST_URL||'http://127.0.0.1:'+server.address().port
  let cookie=''
  async function call(method,path,data,status=200){
    const res=await fetch(base+'/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
    const json=await res.json()
    assert.equal(res.status,status,JSON.stringify(json))
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
    return json
  }
  const a={name:'Sam',email:crypto.randomUUID()+'@example.org',password:crypto.randomUUID()}
  await call('GET','tasks',undefined,401)
  await call('POST','register',a)
  const first=cookie
  const created=await call('POST','tasks',{...task,owner:'fake'})
  const path='tasks/'+created._id
  await call('POST','register',{...a,email:'b'+a.email})
  assert.deepEqual(await call('GET','tasks'),[])
  for(const m of ['PUT','PATCH','DELETE'])await call(m,path,{...task,done:true,owner:created.owner},404)
  const other=cookie
  cookie=first
  await call('PUT',path,{...task,steps:[{title:'',done:false}]},400)
  const steps=[{title:'Connect form',done:true}]
  await call('PATCH',path,{done:false,seconds:300,next:'Wire up form',steps})
  assert.deepEqual((await call('GET','tasks'))[0].steps,steps)
  for(const days of [1,2])await call('PUT',path,{...task,next:'Wire up form',title:'Edited',due:new Date(Date.now()+days*86400000).toISOString()})
  const [saved]=await call('GET','tasks')
  assert.equal(saved.delays,2)
  assert.equal(saved.spent,300)
  assert.equal(saved.paused,true)
  for(const done of [true,false]){
    await call('PATCH',path,{done})
    assert.equal((await call('GET','tasks'))[0].done,done)
  }
  await call('DELETE',path)
  assert.deepEqual(await call('GET','tasks'),[])
  cookie=other
  await call('PATCH',path,{restore:true},404)
  cookie=first
  await call('PATCH',path,{restore:true})
  const [restored]=await call('GET','tasks')
  assert.equal(restored.spent,300)
  assert.equal(restored.title,'Edited')
  await call('PUT','me',{...a,name:'Updated'})
  const password=crypto.randomUUID()
  await call('PUT','password',{current:a.password,password})
  cookie=first
  await call('GET','me',undefined,401)
  await call('POST','login',a,401)
  assert.equal((await call('POST','login',{...a,password})).name,'Updated')
  await call('POST','logout',{})
  await call('GET','me',undefined,401)
})

import {parseQuick,rescue} from './planning.js'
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


import {dayKey,weekOf,stats} from './calendar.js'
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

import {dueOn,nextDue} from './calendar.js'
test('calendar scheduling respects selected dates and skips missed weeks',()=>{
  const now=new Date(2026,11,16,23,55)
  assert.equal(dayKey(dueOn('2027-01-02',now)),'2027-01-02')
  const due=new Date(2026,11,2,9).toISOString()
  assert.equal(nextDue({due,repeat:'Weekly'},now),new Date(2026,11,23,9).toISOString())
  assert.equal(nextDue({due,repeat:'Daily'},now),new Date(2026,11,17,9).toISOString())
})
test('repeating tasks preserve history without duplicating the next occurrence',async t=>{
  const server=preview().listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  t.after(()=>server.close())
  const base=process.env.TEST_URL||'http://127.0.0.1:'+server.address().port
  let cookie=''
  async function request(path,method='GET',data){
    const res=await fetch(base+'/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
    assert.equal(res.status,200)
    return res.json()
  }
  await request('register','POST',{name:'Test',email:crypto.randomUUID()+'@example.org',password:crypto.randomUUID()})
  const original=await request('tasks','POST',{...task,repeat:'Daily',steps:[{title:'Read',done:true}]})
  const path='tasks/'+original._id
  const due=nextDue(original)
  await request(path,'PATCH',{done:true,seconds:120,nextDue:due})
  await request(path,'PATCH',{done:false})
  await request(path,'PATCH',{done:true})
  const rows=await request('tasks')
  assert.equal(rows.length,2)
  const child=rows.find(t=>!t.done)
  assert.equal(child.due,due)
  assert.equal(child.repeat,'Daily')
  assert.equal(child.spent,0)
  assert.equal(child.steps[0].done,false)
  assert.equal(rows.find(t=>t.done).spent,120)
})

import {parseList} from './dictation.js'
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

import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('persistent preview restores sessions, credentials and paused tasks after restart',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'unpause-'))
  let server,base,cookie=''
  async function boot(){
    server=preview(join(dir,'test.sqlite')).listen(0,'127.0.0.1')
    await new Promise(resolve=>server.once('listening',resolve))
    base='http://127.0.0.1:'+server.address().port+'/api/'
  }
  const stop=()=>new Promise(resolve=>server.close(resolve))
  t.after(async()=>{
    if(server?.listening)await stop()
    await rm(dir,{recursive:true,force:true})
  })
  async function call(method,path,body,status=200){
    const res=await fetch(base+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
    const data=await res.json()
    assert.equal(res.status,status,JSON.stringify(data))
    return data
  }
  await boot()
  const account={name:'Test',email:'restart@example.org',password:crypto.randomUUID()}
  await call('POST','register',account)
  const { _id }=await call('POST','tasks',task)
  await call('PATCH','tasks/'+_id,{done:false,seconds:71,next:'Review notes',steps:[{title:'Draft',done:true}]})
  await stop()
  await boot()
  assert.equal((await call('GET','me')).email,account.email)
  await call('POST','register',account,409)
  await call('POST','logout',{})
  await call('POST','login',account)
  const [saved]=await call('GET','tasks')
  assert.equal(saved._id,_id)
  assert.equal(saved.next,'Review notes')
  assert.equal(saved.steps[0].done,true)
  assert.equal(saved.spent,71)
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

test('legacy transfer verifies ownership, preserves progress and refuses overwrites',async t=>{
  const legacy={user:{name:'Test',email:'legacy@example.org'},tasks:[
    {...task,_id:'old',owner:'previous',next:'Finish form',spent:60,delays:2,paused:true,done:false,steps:[{title:'Mockup',done:true}]}
  ]}
  const server=preview(':memory:',async req=>{
    if(req.headers.cookie!=='test-session')throw Object.assign(Error('Not signed in'),{status:400})
    return legacy
  }).listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  t.after(()=>server.close())
  const base='http://127.0.0.1:'+server.address().port+'/api/'
  const account={email:legacy.user.email,password:crypto.randomUUID()}
  const copy=(cookie,data)=>fetch(base+'transfer',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal((await copy('',account)).status,400)
  assert.equal((await copy('test-session',{...account,email:'other@example.org'})).status,400)
  const success=await copy('test-session',account)
  assert.equal(success.status,200)
  const cookie=success.headers.get('set-cookie').split(';')[0]
  assert.equal((await copy('test-session',account)).status,409)
  const rows=await (await fetch(base+'tasks',{headers:{cookie}})).json()
  assert.equal(rows.length,1)
  assert.notEqual(rows[0].owner,'previous')
  assert.equal(rows[0].next,'Finish form')
  assert.equal(rows[0].steps[0].done,true)
  assert.equal(rows[0].spent,60)
  assert.equal(rows[0].paused,true)
})
