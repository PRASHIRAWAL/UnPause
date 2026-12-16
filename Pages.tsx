import React from 'react'
import {Sun, ListChecks, CalendarDays, ChartNoAxesColumn, LifeBuoy, ArrowUpRight, ChevronLeft, ChevronRight, Clock3, CheckCheck, CalendarClock} from 'lucide-react'
import {dayKey,stats,weekOf} from './calendar'
import {remaining} from './plan'
import type {Task} from './app'

const routes={Today:Sun,Tasks:ListChecks,Calendar:CalendarDays,Insights:ChartNoAxesColumn}
export type Page=keyof typeof routes
export function currentPage():Page{
  const hash=location.hash.slice(2).toLowerCase()
  return Object.keys(routes).find(k=>k.toLowerCase()===hash) as Page || 'Today'
}

export function Navigation({page,launch,logo}:{page:Page,launch:()=>void,logo:React.ReactNode}){
  return <nav className="rail" aria-label="Main">
    {logo}
    <small>WORKSPACE</small>
    {(Object.keys(routes) as Page[]).map(name=>{
      const Icon=routes[name]
      return <a key={name} href={'#/'+name.toLowerCase()} aria-current={name===page?'page':undefined}><Icon/>{name}</a>
    })}
    <button className="lifeline" onClick={launch}><LifeBuoy/>Rescue my day</button>
  </nav>
}

export function Progress({tasks}:{tasks:Task[]}){
  const done=tasks.filter(t=>t.done).length
  const pct=tasks.length?Math.round(100*done/tasks.length):0
  const left=tasks.reduce((sum,t)=>sum+(t.done?0:remaining(t)),0)
  return <section className="day-progress">
    <b>Due today</b>
    <div className="dial">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <circle cx="55" cy="55" r="47" />
        <circle cx="55" cy="55" r="47" pathLength="100" strokeDasharray="100" strokeDashoffset={100-pct}/>
      </svg>
      <strong>{pct}%</strong>
    </div>
    <b>{done} of {tasks.length} complete</b>
    <div>{left?left+' min estimated left':tasks.length===done?'Nothing pending':'Review estimates'}</div>
  </section>
}

export function Month({tasks,selected,today,choose}:{tasks:Task[],selected:string,today:string,choose:(key:string)=>void}){
  const anchor=new Date(selected+'T12:00:00')
  const first=new Date(anchor.getFullYear(),anchor.getMonth(),1,12)
  const start=new Date(weekOf(dayKey(first))[0]+'T12:00:00')
  const length=(first.getDay()+6)%7+new Date(first.getFullYear(),first.getMonth()+1,0).getDate()
  const byDate=new Map<string,Task[]>()
  for(const t of tasks){
    const key=dayKey(t.due)
    if(!byDate.has(key))byDate.set(key,[])
    byDate.get(key)!.push(t)
  }
  const change=(offset:number)=>choose(dayKey(new Date(first.getFullYear(),first.getMonth()+offset,1,12)))
  return <section className="month">
    <div className="spread">
      <h2>{first.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2>
      <div><input className="jump-date" aria-label="Calendar date" type="date" value={selected} onChange={e=>{if(e.target.value)choose(e.target.value)}}/>
      <button title="Previous month" onClick={()=>change(-1)}><ChevronLeft/></button>
      <button onClick={()=>choose(today)}>Today</button>
      <button title="Next month" onClick={()=>change(1)}><ChevronRight/></button></div>
    </div>
    <div className="grid-month" key={dayKey(first)}>
      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><b key={d}>{d}</b>)}
      {Array.from({length:Math.ceil(length/7)*7},(_,i)=>{
        const date=new Date(start)
        date.setDate(start.getDate()+i)
        const key=dayKey(date),list=byDate.get(key)||[],pending=list.filter(t=>!t.done).length
        return <button key={key} className={date.getMonth()===anchor.getMonth()?'':'outside'}
          aria-label={key+', '+pending+' pending, '+(list.length-pending)+' complete'}
          aria-current={key===today?'date':undefined} aria-pressed={selected===key} onClick={()=>choose(key)}>
          <strong>{date.getDate()}</strong>
          {!!list.length&&<em>{pending||'✓'}<span>{pending?' pending':' done'}</span></em>}
        </button>
      })}
    </div>
  </section>
}

export function Report({tasks,today,edit}:{tasks:Task[],today:string,edit:(t:Task)=>void}){
  const {count,planned,seconds}=stats(tasks)
  const moved=tasks.filter(t=>!t.done&&t.delays>=2)
  const week=weekOf(today).map(key=>{
    const list=tasks.filter(t=>dayKey(t.due)===key)
    return {key,total:list.length,done:list.filter(t=>t.done).length}
  })
  const max=Math.max(1,...week.map(d=>d.total))
  return <div className="report">
    <div className="metrics">
      <section><CheckCheck/>Completed<strong>{tasks.filter(t=>t.done).length} / {tasks.length}</strong>All tasks</section>
      <section><Clock3/>Tracked time<strong>{Math.floor(seconds/60)}m {seconds%60}s</strong>{count} timed completions</section>
      <section><CalendarClock/>Postponed<strong>{moved.length}</strong>Moved twice or more</section>
    </div>
    <section><h2>This week’s deadlines</h2>
      <p>Tasks grouped by due date. The darker portion shows completed work.</p>
      <div className="weekly">{week.map(d=><div key={d.key} aria-label={d.done+' of '+d.total+' complete'}>
        <div className="column"><div style={{height:d.total/max*100+'%'}}><div style={{height:(d.total?d.done/d.total:0)*100+'%'}}/></div></div>
        <b>{new Date(d.key+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</b>
        <div>{d.done}/{d.total}</div>
      </div>)}</div>
    </section>
    <section><h2>Estimate check</h2>
      {count?<p>You planned {planned} minutes and tracked {Math.floor(seconds/60)}m {seconds%60}s across {count} completed {count===1?'task':'tasks'}.</p>:<p>Complete a task in Focus mode to compare tracked time with your estimate.</p>}
    </section>
    {!!moved.length&&<section><h2>Worth revisiting</h2>{moved.map(t=><button key={t._id} onClick={()=>edit(t)}>{t.title} · moved {t.delays} times <ArrowUpRight/></button>)}</section>}
  </div>
}
