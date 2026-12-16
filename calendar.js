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
