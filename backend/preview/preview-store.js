import {DatabaseSync} from 'node:sqlite'

// Local preview only. The production server uses the MongoDB driver.
export function previewStore(filename=':memory:'){
  const db=new DatabaseSync(filename)
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, doc TEXT NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS email ON users(json_extract(doc,'$.email'));
    CREATE INDEX IF NOT EXISTS session ON users(json_extract(doc,'$.session'));
    CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, doc TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS owner ON tasks(json_extract(doc,'$.owner'));
    CREATE INDEX IF NOT EXISTS expiry ON tasks(json_extract(doc,'$.purgeAt'));
  `)
  const purge=db.prepare("DELETE FROM tasks WHERE json_extract(doc,'$.purgeAt') <= ?")
  const sweep=()=>purge.run(new Date().toISOString())
  sweep()
  const interval=setInterval(sweep,15000).unref()

  function collection(table){
    if(!['users','tasks'].includes(table))throw Error('Unknown collection')
    const insert=db.prepare('INSERT INTO '+table+'(id,doc) VALUES (?,?)')
    const replace=db.prepare('UPDATE '+table+' SET doc=? WHERE id=? AND doc=?')
    function query(filter){
      const values=[]
      const terms=Object.entries(filter).map(([key,value])=>{
        if(!['_id','email','hash','session','owner','purgeAt'].includes(key))throw Error('Unsupported field')
        values.push(value instanceof Date?value.toISOString():value)
        return (key==='_id'?'id':"json_extract(doc,'$."+key+"')")+' IS ?'
      })
      return db.prepare('SELECT doc FROM '+table+' WHERE '+terms.join(' AND ')).all(...values)
    }
    function decode({doc}){
      const item=JSON.parse(doc)
      if(item.purgeAt)item.purgeAt=new Date(item.purgeAt)
      return item
    }
    function insertOne(item){insert.run(item._id,JSON.stringify(item))}
    return {
      insertOne,
      find:q=>({toArray:()=>query(q).map(decode)}),
      findOne:q=>query(q).map(decode)[0],
      updateOne(q,update,options={}){
        const [row]=query(q)
        if(!row){
          if(options.upsert)insertOne(update.$setOnInsert)
          return {matchedCount:0}
        }
        if(!update.$set)return {matchedCount:1}
        const item={...decode(row),...update.$set}
        return {matchedCount:replace.run(JSON.stringify(item),item._id,row.doc).changes}
      }
    }
  }
  function importAccount(user,tasks){
    db.exec('BEGIN IMMEDIATE')
    try{
      collection('users').insertOne(user)
      const dest=collection('tasks')
      for(const task of tasks)dest.insertOne(task)
      db.exec('COMMIT')
    }catch(e){
      db.exec('ROLLBACK')
      throw e
    }
  }
  return {collection,importAccount,close(){clearInterval(interval);db.close()}}
}
