import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {api} from './api.js'

// Ephemeral stand-in for the small MongoDB surface used by the API.
function collection(){
  const rows=new Map()
  const matches=q=>[...rows.values()].filter(row=>Object.entries(q).every(([k,v])=>row[k]===v))
  function save(row){
    if(row.email && matches({email:row.email}).some(r=>r._id!==row._id))
      throw Object.assign(Error(),{code:11000})
    rows.set(row._id,row)
  }
  return {
    insertOne:save,find:q=>({toArray:()=>matches(q)}),findOne:q=>matches(q)[0],
    updateOne(q,update,options={}){
      const row=matches(q)[0]
      if(row && update.$set)save({...row,...update.$set})
      if(!row && options.upsert)save(update.$setOnInsert)
      if(row && update.$set?.purgeAt){
        const expiry=update.$set.purgeAt
        setTimeout(()=>{
          if(rows.get(row._id)?.purgeAt===expiry)rows.delete(row._id)
        },30000).unref()
      }
      return {matchedCount:Number(!!row)}
    },
    deleteOne:q=>({deletedCount:Number(rows.delete(matches(q)[0]?._id))})
  }
}
export function preview(){
  const tables={tasks:collection(),users:collection()}
  const handle=api({collection:key=>tables[key]})
  return createServer(async(req,res)=>{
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
      res.end(await readFile((process.env.PREVIEW_DIR||'dist')+(req.url==='/'?'/index.html':req.url)))
    }catch{res.writeHead(400).end()}
  })
}
if(process.argv[1]?.endsWith('preview.js')) preview().listen(Number(process.env.PREVIEW_PORT||4173),'127.0.0.1')

