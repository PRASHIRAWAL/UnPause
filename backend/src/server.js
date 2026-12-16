import {fileURLToPath} from 'node:url'
import express from 'express'
import {MongoClient} from 'mongodb'
import {api} from './api.js'

const client = await MongoClient.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/unpause')
const db = client.db()
await db.collection('users').createIndex({email:1},{unique:true})
await db.collection('tasks').createIndex({owner:1,due:1})
await db.collection('tasks').createIndex({purgeAt:1},{expireAfterSeconds:0})
const app = express()
app.disable('x-powered-by')
app.use(express.json({limit:'16kb'}))
app.use((error,req,res,next)=>{
  const status=error.status===413?413:error.status===415?415:error.status===400?400:500
  res.set('Cache-Control','no-store').status(status).json({
    error:status===413?'Request too large':status===500?'Server error':'Invalid JSON request'
  })
})
app.use('/api',api(db))
app.use(express.static(fileURLToPath(new URL('../../dist/',import.meta.url))))
app.listen(process.env.PORT || 3000)
