import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {api} from '../src/api.js'

import {previewStore} from './preview-store.js'
import {mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const root=fileURLToPath(new URL('../../',import.meta.url))

// Only the old in-memory preview can authorize an import. No passwords are forwarded.
export async function readOldPreview(req){
  const sid=req.headers.cookie?.match(/(?:^|; *)sid4175=([a-f0-9]{64})(?:;|$)/)?.[1]
  const fail=()=>{throw Object.assign(Error('Sign in on port 4175 in this browser first. Use the same hostname for both previews.'),{status:400})}
  if(!sid||!['http://localhost:4176','http://127.0.0.1:4176'].includes(req.headers.origin))fail()
  async function read(path){
    const r=await fetch('http://127.0.0.1:4175/api/'+path,{
      headers:{cookie:'sid4175='+sid},redirect:'error',signal:AbortSignal.timeout(5000)
    })
    if(!r.ok)fail()
    return r.json()
  }
  try{
    const user=await read('me')
    const tasks=await read('tasks')
    return {user,tasks}
  }catch{fail()}
}

export function preview(filename,readLegacy){
  const store=previewStore(filename)
  const handle=api(store,readLegacy)
  const server=createServer(async(req,res)=>{
    try{
      if(req.url.startsWith('/api/')){
        req.url=req.url.slice(4)
        let data=''
        for await(const chunk of req){data+=chunk;if(data.length>16384)throw Error()}
        req.body=JSON.parse(data||'{}')
        return await handle(req,res)
      }
      const type={'/':'text/html','/app.css':'text/css','/app.js':'text/javascript'}[req.url]
      if(!type)throw Error()
      res.setHeader('Content-Type',type+'; charset=utf-8')
      res.end(await readFile(resolve(root,process.env.PREVIEW_DIR||'dist',req.url==='/'?'index.html':req.url.slice(1))))
    }catch{res.writeHead(400).end()}
  })
  server.once('close',store.close)
  return server
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync(resolve(root,'.local'),{recursive:true})
  process.env.PREVIEW_PORT ||= '4176'
  const port=Number(process.env.PREVIEW_PORT)
  preview(resolve(root,'.local/unpause.sqlite'),port===4176?readOldPreview:undefined).listen(port,'127.0.0.1',()=>{
    console.log('Unpause · local SQLite preview · http://localhost:'+port)
  })
}
