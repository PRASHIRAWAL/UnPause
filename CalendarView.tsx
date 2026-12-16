import React from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {dayKey,weekOf,stats} from './calendar'
import type {Task} from './app'

export function Week({tasks,selected,today,choose}:{
  tasks:Task[],selected:string,today:string,choose:(key:string)=>void
}){
  const days=weekOf(selected)
  function move(offset:number){
    const date=new Date(selected+'T12:00:00')
    date.setDate(date.getDate()+offset)
    choose(dayKey(date))
  }
  return <section className="week">
    <div className="spread">
      <input type="date" aria-label="Calendar date" value={selected} onChange={e=>{if(e.target.value)choose(e.target.value)}}/>
      <div><button title="Previous week" onClick={()=>move(-7)}><ChevronLeft/></button>
      <button onClick={()=>choose(today)}>Today</button>
      <button title="Next week" onClick={()=>move(7)}><ChevronRight/></button></div>
    </div>
    <div className="days">{days.map(key=>{
      const date=new Date(key+'T12:00:00')
      const due=tasks.filter(t=>dayKey(t.due)===key)
      const left=due.filter(t=>!t.done).length
      return <button key={key} aria-label={date.toLocaleDateString()+' · '+left+' pending'} aria-current={key===today?'date':undefined} aria-pressed={key===selected} onClick={()=>choose(key)}>
        {date.toLocaleDateString(undefined,{weekday:'short'})}
        <strong>{date.getDate()}</strong>
        <em>{left|| (due.length?'✓':'–')}</em>
      </button>
    })}</div>
    <aside>Numbers show pending deadlines. A check means everything due that day is complete.</aside>
  </section>
}

export function Insights({tasks}:{tasks:Task[]}){
  const {count,planned,seconds,moved}=stats(tasks)
  return <details className="insights">
    <summary>Planning insights · {count} timed {count===1?'completion':'completions'}</summary>
    {count?<p>Across completed tasks with saved focus time, you tracked <b>{Math.floor(seconds/60)}m {seconds%60}s</b> against {planned} minutes estimated.</p>:
      <p>Complete a task in Focus mode to compare your estimate with the time you tracked.</p>}
    {moved>0&&<p>{moved} pending {moved===1?'task has':'tasks have'} moved at least twice. Try making the next step smaller.</p>}
  </details>
}
