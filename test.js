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
