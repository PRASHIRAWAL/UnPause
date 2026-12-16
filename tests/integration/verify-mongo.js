import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'

// Run only against a dedicated local Compose test project. Never restart the user's workspace.
const project=process.env.COMPOSE_PROJECT_NAME
assert.ok(project==='unpause_ci'||project==='unpause_test',
  'Use an isolated Compose project named unpause_test or unpause_ci.')
const base='http://127.0.0.1:3000'
const compose=(...args)=>execFileSync('docker',['compose',...args],{encoding:'utf8'})
assert.equal(compose('port','app','3000').trim(),'127.0.0.1:3000')
async function waitUntilReady(){
  for(let i=0;i<60;i++){
    try{
      const res=await fetch(base+'/api/me',{signal:AbortSignal.timeout(1500)})
      if(res.status===401)return
    }catch{}
    await delay(1000)
  }
  throw Error('Express did not become ready')
}
let cookie=''
async function request(method,path,data){
  const response=await fetch(base+'/api/'+path,{
    method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)
  })
  assert.equal(response.status,200,method+' '+path)
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
  return response.json()
}
await waitUntilReady()
execFileSync(process.execPath,['--test','tests/backend.test.js'],{
  stdio:'inherit',env:{...process.env,TEST_URL:base}
})
const account={name:'Restart test',email:randomUUID()+'@example.org',password:randomUUID()}
await request('POST','register',account)
const original=await request('POST','tasks',{
  title:'Verify persistence',energy:'Moderate',priority:'Medium',
  due:new Date(Date.now()+3600000).toISOString(),minutes:15
})
await request('PATCH','tasks/'+original._id,{done:false,seconds:25,next:'Resume after restart'})
compose('stop','app','mongo')
compose('up','-d','--wait')
await waitUntilReady()
assert.equal((await request('GET','me')).email,account.email)
await request('POST','logout',{})
await request('POST','login',account)
const [saved]=await request('GET','tasks')
assert.equal(saved._id,original._id)
assert.equal(saved.next,'Resume after restart')
assert.equal(saved.spent,25)
assert.equal(saved.paused,true)
console.log('MongoDB restart, session, fresh login and task checks passed')
