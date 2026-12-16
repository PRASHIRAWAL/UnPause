import React,{useState} from 'react'
import {Plus,X,CalendarDays,Inbox,CheckCircle2,Clock3,CalendarClock,AlertCircle,LifeBuoy} from 'lucide-react'
import {parseQuick,rescue} from './planning'
import {remaining,levels} from './plan'
import type {Task} from './app'

export function Sidebar({groups,filter,choose,launch}){
  const icons=[Inbox,CalendarDays,Clock3,CalendarClock,AlertCircle,CheckCircle2]
  const total=groups.All.length,done=groups.Completed.length
  return <nav className="sidebar" aria-label="Task views">
    <button className="rescue" onClick={launch}><LifeBuoy/>Rescue my day</button>
    {Object.keys(groups).map((name,i)=>{
      const Icon=icons[i]
      return <button key={name} aria-pressed={filter===name} onClick={()=>choose(name)}>
        <Icon/>{name}<b>{groups[name].length}</b>
      </button>
    })}
    <aside>{done} of {total} complete<progress max={total||1} value={done}/></aside>
  </nav>
}

export function QuickAdd({create,busy}){
  const [value,set]=useState('')
  const draft=parseQuick(value)
  const valid=draft.title && draft.title.length<=120 && draft.minutes>0 && draft.minutes<=1440
  return <form className="quick" onSubmit={async e=>{
    e.preventDefault()
    if(valid && await create(draft))set('')
  }}>
    <div><Plus/><input aria-label="Quick add" value={value} disabled={busy} onChange={e=>set(e.target.value)}
      placeholder="Try “Finish report tomorrow at 6pm !high 45m”"/>
    <button className="primary" disabled={!valid||busy}>Add</button></div>
    {value&&<aside aria-live="polite">{valid?draft.title+' · '+new Date(draft.due).toLocaleString()+' · '+draft.priority+' priority · '+draft.minutes+' min · Moderate energy':'Enter a title up to 120 characters and 1–1440 minutes.'}</aside>}
  </form>
}

export function Steps({task,change,focus=false}:{task:Task,change:(s:Task['steps'])=>void,focus?:boolean}){
  const steps=task.steps||[]
  if(focus&&!steps.length)return null
  return <fieldset><legend>Subtasks · {steps.filter(s=>s.done).length}/{steps.length}</legend>
    {steps.map((step,i)=>{
      const patch=data=>change(steps.map((s,j)=>i===j?{...s,...data}:s))
      return <div key={i} className="step">
        <input type="checkbox" aria-label={'Complete '+step.title} checked={step.done} onChange={()=>patch({done:!step.done})}/>
        {focus?<label className={step.done?'done':''}>{step.title}</label>:<>
          <input required maxLength={120} aria-label={'Subtask '+(i+1)} value={step.title} onChange={e=>patch({title:e.target.value})}/>
          <button type="button" title="Remove subtask" onClick={()=>change(steps.filter((_,j)=>j!==i))}><X/></button>
        </>}
      </div>
    })}
    {!focus&&steps.length<16&&<button type="button" onClick={()=>change([...steps,{title:'',done:false}])}><Plus/>Add subtask</button>}
    {focus&&<aside>Changes save when you pause or complete.</aside>}
  </fieldset>
}

export function Recovery({tasks,now,budget,energy,start,active}){
  const [minutes,setMinutes]=useState(budget)
  const [level,setLevel]=useState(energy)
  const [skip,setSkip]=useState<string[]>([])
  const valid=Number.isInteger(minutes)&&minutes>=5&&minutes<=720
  const {selected,used,buffer}=rescue(tasks,valid?minutes:0,level,now,skip)
  return <section className="recovery">
    <p>Choose a time window. Your deadlines stay unchanged.</p>
    <div className="settings"><label>Available minutes<input type="number" min="5" max="720" value={minutes||''} onChange={e=>setMinutes(+e.target.value)}/></label>
    <label>Energy<select value={level} onChange={e=>setLevel(e.target.value)}>{levels.map(l=><option key={l}>{l}</option>)}</select></label></div>
    {valid?<><b>{used} min planned · {minutes-used} min free</b>
    <progress max={minutes} value={used}/>
    <aside>At least {buffer} min reserved for breaks. Remove a task to try another fit.</aside>
    {selected.map((t:Task,i:number)=><div className="step" key={t._id}>
      <strong>{i+1}. {t.title}</strong>{remaining(t)}m
      <button title="Skip this task" onClick={()=>setSkip([...skip,t._id])}><X/></button>
    </div>)}
    {!selected.length&&<p>No tasks fit. Try more minutes or review your estimates.</p>}
    {!!skip.length&&<button onClick={()=>setSkip([])}>Restore skipped tasks</button>}
    <button className="primary" disabled={!selected.length} onClick={()=>start(selected)}>Start plan</button>
    </>:<p>Choose 5–720 minutes.</p>}
    {active&&<button onClick={()=>start([])}>End current plan</button>}
  </section>
}
