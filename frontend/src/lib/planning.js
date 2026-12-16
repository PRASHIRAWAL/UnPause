import {plan,remaining} from './plan.js'

// Treat only a trailing sequence of recognised tokens as scheduling instructions.
export function parseQuick(text, now=new Date()){
  let title=text.trim(), minutes=15, priority='Medium', day, hour, minute=0
  while(title){
    const match=title.match(/(?:^|\s+)(?:(today|tomorrow)|!(high|medium|low)|(\d{1,4})m|(?:at\s+)?(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm))$/i)
    if(!match)break
    const [,date,level,duration,h,m,period]=match
    if(date) day=date.toLowerCase()
    if(level) priority=level[0].toUpperCase()+level.slice(1).toLowerCase()
    if(duration) minutes=Number(duration)
    if(h){
      hour=Number(h)%12+(period.toLowerCase()==='pm'?12:0)
      minute=Number(m||0)
    }
    title=title.slice(0,match.index).trim()
  }
  const due=new Date(now)
  if(day==='tomorrow') due.setDate(due.getDate()+1)
  if(hour!==undefined)due.setHours(hour,minute,0,0)
  else{
    const endOfDay=new Date(due)
    endOfDay.setHours(23,59,0,0)
    const finish=Math.ceil(+due/60000)*60000+minutes*60000
    due.setTime(day?Math.min(finish,+endOfDay):finish)
  }
  if(!day && due<=now)due.setDate(due.getDate()+1)
  return {title,minutes,priority,due:due.toISOString()}
}

export function rescue(tasks,budget,energy,now,skip=[]){
  const buffer=Math.ceil(budget/6)
  let free=budget-buffer
  const selected=[]
  for(const task of plan(tasks,free,energy,now)){
    if(skip.includes(task._id)||remaining(task)>free)continue
    selected.push(task)
    free-=remaining(task)
  }
  return {selected,used:budget-buffer-free,buffer}
}
