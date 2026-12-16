export function dayKey(date){
  const d=new Date(date)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}

export function weekOf(key){
  const date=new Date(key+'T12:00:00')
  date.setDate(date.getDate()-(date.getDay()+6)%7)
  return Array.from({length:7},()=>{
    const key=dayKey(date)
    date.setDate(date.getDate()+1)
    return key
  })
}

export function stats(tasks){
  const timed=tasks.filter(t=>t.done && t.spent>0)
  return {
    count:timed.length,
    planned:timed.reduce((sum,t)=>sum+t.minutes,0),
    seconds:timed.reduce((sum,t)=>sum+t.spent,0),
    moved:tasks.filter(t=>!t.done&&t.delays>=2).length
  }
}

// Advance by local calendar days to preserve wall time across clock changes.
export function nextDue(task,now=new Date()){
  const due=new Date(task.due)
  const interval=task.repeat==='Weekly'?7:1
  const ordinal=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())
  const difference=(ordinal(now)-ordinal(due))/86400000
  const periods=Math.max(1,Math.floor(difference/interval))
  due.setDate(due.getDate()+periods*interval)
  if(due<=now)due.setDate(due.getDate()+interval)
  return due.toISOString()
}

export function dueOn(key,now=new Date()){
  const date=new Date(key+'T00:00:00')
  date.setHours(now.getHours(),now.getMinutes()+15,0,0)
  if(dayKey(date)!==key)date.setMinutes(-1)
  return date.toISOString()
}
