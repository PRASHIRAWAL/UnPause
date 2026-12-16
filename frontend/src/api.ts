export async function api(path:string,method='GET',body?:object){
  const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await res.json().catch(()=>({error:'Could not process request'}))
  if(!res.ok)throw Error(data.error)
  return data
}
