import test from 'node:test'
import assert from 'node:assert/strict'
import {preview} from '../backend/preview/preview.js'

import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const task={title:'Eventify',minutes:30,energy:'Moderate',priority:'High',due:new Date().toISOString()}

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
  assert.deepEqual(await call('POST','register',a),{name:a.name,email:a.email})
  const first=cookie
  await call('POST','login',{...a,password:[a.password]},401)
  await call('PUT','password',{current:[a.password],password:crypto.randomUUID()},401)
  await call('POST','tasks',{...task,due:{toString:null}},400)
  const created=await call('POST','tasks',{...task,owner:'fake'})
  assert.notEqual(created.owner,'fake')
  const path='tasks/'+created._id
  assert.deepEqual(await call('GET',path),created)
  await call('POST','register',{...a,email:'b'+a.email})
  assert.deepEqual(await call('GET','tasks'),[])
  for(const m of ['PUT','PATCH','DELETE'])await call(m,path,{...task,done:true,owner:created.owner},404)
  await call('GET',path,undefined,404)
  await call('GET','tasks?owner='+created.owner,undefined,404)
  const own=await call('POST','tasks',{...task,owner:created.owner,userId:created.owner,_id:created._id})
  assert.notEqual(own.owner,created.owner)
  assert.notEqual(own._id,created._id)
  await call('PUT','tasks/'+own._id,{...task,owner:created.owner})
  assert.deepEqual(await call('GET','tasks'),[own])
  const other=cookie
  cookie=first
  assert.deepEqual(await call('GET','tasks'),[created])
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
    cookie=other
    await call('PATCH',path,{done:!done,owner:created.owner},404)
    cookie=first
    assert.equal((await call('GET','tasks'))[0].done,done)
  }
  await call('DELETE',path)
  await call('GET',path,undefined,404)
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
  const previous=cookie
  await call('POST','login',{...a,password})
  const replay=cookie
  cookie=previous
  await call('GET','tasks',undefined,401)
  cookie=replay
  await call('POST','logout',{})
  cookie=replay
  await call('GET','me',undefined,401)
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
  const due=new Date(Date.parse(original.due)+86400000).toISOString()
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
