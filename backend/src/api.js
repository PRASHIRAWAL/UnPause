import {randomUUID,randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'

const derive = promisify(scrypt)
const digest = token => createHash('sha256').update(token).digest('hex')
function check(ok,message='Invalid input',status=400){
  if(!ok) throw Object.assign(new Error(message),{status})
}
function field(value,max,min=1){
  check(typeof value==='string' && value.trim().length>=min && value.length<=max)
  return value.trim()
}
function profile(body){
  const email=field(body.email,254).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email')
  return {email,name:field(body.name,60)}
}
async function credentials(password){
  check(typeof password==='string' && password.length>=8 && password.length<=128,'Use 8–128 characters')
  const salt=randomUUID()
  return {salt,hash:(await derive(password,salt,64)).toString('hex')}
}
async function verify(user,password){
  check(typeof password==='string' && password.length>=8 && password.length<=128,'Incorrect email or password',401)
  const key=await derive(password,user?.salt || 'missing',64)
  check(user && timingSafeEqual(key,Buffer.from(user.hash,'hex')),'Incorrect email or password',401)
}
function checklist(steps=[]){
  check(Array.isArray(steps)&&steps.length<=16,'Use up to 16 subtasks')
  return steps.map(step=>{
    check(typeof step?.done==='boolean','Invalid subtask')
    return {title:field(step.title,120),done:step.done}
  })
}
function task(body){
  check(typeof body.due==='string','Choose a due date and time')
  const due=new Date(body.due)
  check(Number.isFinite(+due),'Choose a due date and time')
  check(['High','Medium','Low'].includes(body.priority))
  check(Number.isInteger(body.minutes)&&body.minutes>0&&body.minutes<=1440,'Estimate 1–1440 minutes')
  check(['Low','Moderate','High'].includes(body.energy))
  const link=field(body.link??'',1000,0)
  check(!link || (/^https?:\/\//i.test(link)&&URL.canParse(link)),'Use an http or https link')
  const repeat=body.repeat??'Never'
  check(['Never','Daily','Weekly'].includes(repeat),'Invalid repeat interval')
  return {repeat,steps:checklist(body.steps),energy:body.energy,link,notes:field(body.notes??'',2000,0),next:field(body.next??'',300,0),title:field(body.title,120),description:field(body.description??'',2000,0),
    priority:body.priority,due:due.toISOString(),minutes:body.minutes}
}
export function api(db,readLegacy){
  const sessionName=process.env.PREVIEW_PORT?'sid'+Number(process.env.PREVIEW_PORT):'sid'
  const users=db.collection('users'), tasks=db.collection('tasks')
  return async (req,res)=>{
    res.setHeader('Content-Type','application/json')
    res.setHeader('Cache-Control','no-store')
    const send=data=>res.end(JSON.stringify(data))
    const cookie=token=>res.setHeader('Set-Cookie',sessionName+'='+token+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+(token?604800:0)+(process.env.NODE_ENV==='production'?'; Secure':''))
    try{
      const body=req.body||{}, route=req.method+' '+req.url
      if(req.method!=='GET'){
        check(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))
        check(typeof body==='object' && !Array.isArray(body))
      }
      if(route==='POST /transfer' && readLegacy){
        const {user:old,tasks:records}=await readLegacy(req)
        const details=profile(old)
        check(details.email===field(body.email,254).toLowerCase(),'Use the email signed in on the old preview')
        const token=randomBytes(32).toString('hex')
        const user={_id:randomUUID(),...details,...await credentials(body.password),
          session:digest(token),expires:Date.now()+604800000}
        const copies=records.map(t=>{
          check(Number.isSafeInteger(t.spent)&&t.spent>=0&&Number.isSafeInteger(t.delays)&&t.delays>=0)
          return {...task(t),_id:randomUUID(),owner:user._id,purgeAt:null,
            spent:t.spent,delays:t.delays,paused:t.paused===true,done:t.done===true}
        })
        db.importAccount(user,copies)
        cookie(token)
        return send(details)
      }
      if(route==='POST /register'||route==='POST /login'){
        let user
        if(route.endsWith('register')){
          user={_id:randomUUID(),...profile(body),...await credentials(body.password)}
          await users.insertOne(user)
        }else{
          user=await users.findOne({email:field(body.email,254).toLowerCase()})
          await verify(user,body.password)
        }
        const token=randomBytes(32).toString('hex')
        const result=await users.updateOne({_id:user._id,hash:user.hash},{$set:{session:digest(token),expires:Date.now()+604800000}})
        check(result.matchedCount,'Sign in again',401)
        cookie(token)
        return send({name:user.name,email:user.email})
      }
      const token=req.headers.cookie?.match(new RegExp('(?:^|; *)'+sessionName+'=([a-f0-9]{64})(?:;|$)'))?.[1]
      const user=token && await users.findOne({session:digest(token)})
      check(user?.expires>Date.now(),'Sign in again',401)
      const self={_id:user._id,session:user.session}
      if(route==='GET /me') return send({name:user.name,email:user.email})
      if(route==='POST /logout'||route==='PUT /password'){
        let changes={}
        if(route==='PUT /password'){
          await verify(user,body.current)
          changes=await credentials(body.password)
        }
        check((await users.updateOne(self,{$set:{...changes,session:null,expires:0}})).matchedCount,'Sign in again',401)
        cookie('')
        return send(true)
      }
      if(route==='PUT /me'){
        const data=profile(body)
        check((await users.updateOne(self,{$set:data})).matchedCount,'Sign in again',401)
        return send(data)
      }
      const owner=user._id
      if(route==='GET /tasks') return send(await tasks.find({owner,purgeAt:null}).toArray())
      if(route==='POST /tasks'){
        const data={_id:randomUUID(),owner,purgeAt:null,...task(body),done:false,spent:0,delays:0,paused:false}
        await tasks.insertOne(data)
        return send(data)
      }
      const id=req.url.match(/^\/tasks\/([a-f0-9-]+)$/)?.[1]
      check(id,'Not found',404)
      const filter={_id:id,owner,purgeAt:null}
      if(req.method==='GET'){
        const item=await tasks.findOne(filter)
        check(item,'Task not found',404)
        return send(item)
      }
      if(req.method==='PATCH' && body.restore===true){
        const deleted=await tasks.findOne({_id:id,owner})
        check(deleted?.purgeAt>Date.now(),'Undo expired',404)
        const restored=await tasks.updateOne({_id:id,owner,purgeAt:deleted.purgeAt},{$set:{purgeAt:null}})
        check(restored.matchedCount,'Undo expired',404)
        return send(true)
      }
      let result
      if(req.method==='DELETE') result=(await tasks.updateOne(filter,{$set:{purgeAt:new Date(Date.now()+30000)}})).matchedCount
      else{
        check(req.method==='PUT'||(req.method==='PATCH'&&typeof body.done==='boolean'))
        const old=await tasks.findOne(filter)
        check(old,'Task not found',404)
        let changes
        if(req.method==='PUT'){
          changes=task(body)
          if(old.done)changes.repeat=old.repeat??"Never"
          changes.delays=old.delays+Number(changes.due>old.due)
        }else{
          changes={done:body.done,paused:false}
          if(body.seconds!==undefined){
            check(Number.isInteger(body.seconds)&&body.seconds>=0&&body.seconds<=604800)
            changes.spent=old.spent+body.seconds
            changes.paused=!body.done
            if(body.steps!==undefined)changes.steps=checklist(body.steps)
            changes.notes=field(body.notes??'',2000,0)
            changes.next=field(body.next??'',300,body.done?0:1)
            changes.link=task({...old,link:body.link}).link
          }
        }
        // One stable child per occurrence makes retries and reopening idempotent.
        if(req.method==='PATCH' && body.done && !old.done && old.repeat && old.repeat!=='Never'){
          check(typeof body.nextDue==='string','Choose a later occurrence')
          const due=new Date(body.nextDue)
          check(due>new Date(old.due),'Choose a later occurrence')
          const childId=digest(owner+'-'+id)
          const child={...task({...old,due:due.toISOString()}),_id:childId,owner,purgeAt:null,
            next:'',notes:'',steps:old.steps.map(step=>({...step,done:false})),
            done:false,paused:false,delays:0,spent:0}
          await tasks.updateOne({_id:childId,owner},{$setOnInsert:child},{upsert:true})
          changes.repeat='Never'
        }
        result=(await tasks.updateOne(filter,{$set:changes})).matchedCount
      }
      check(result,'Task not found',404)
      send(true)
    }catch(e){
      const duplicate=e.code===11000 || e.errcode===2067
      res.statusCode=duplicate?409:e.status||500
      send({error:duplicate?'Email already registered':e.status?e.message:'Server error'})
    }
  }
}

