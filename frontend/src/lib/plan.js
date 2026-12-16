export const overdue=(t,now)=>!t.done && Date.parse(t.due)<now
export const remaining=t=>Math.max(0,Math.ceil(t.minutes-t.spent/60))
export const levels=['Low','Moderate','High']
export function plan(tasks,budget,energy,now){
  const rank={High:3,Medium:2,Low:1}
  const score=t=>rank[t.priority]+(overdue(t,now)?4:Date.parse(t.due)-now<=86400000?2:0)
    +(t.paused?3:0)+(t.energy===energy?1:0)
  return tasks.filter(t=>!t.done && remaining(t)>0 && remaining(t)<=budget && levels.indexOf(t.energy)<=levels.indexOf(energy))
    .sort((a,b)=>score(b)-score(a)||a.due.localeCompare(b.due))
}

