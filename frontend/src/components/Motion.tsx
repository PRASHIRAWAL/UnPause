import React,{useLayoutEffect,useRef} from 'react'
import {Check} from 'lucide-react'
import '../styles/motion.css'

// Animate the distance between the old and new positions, never the page scroll.
export function useTaskMotion(order:string){
  const previous=useRef(new Map<string,number>())
  useLayoutEffect(()=>{
    const positions=new Map<string,number>()
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.querySelectorAll<HTMLElement>('[data-task]').forEach(row=>{
      const id=row.dataset.task!
      const y=row.offsetTop
      const before=previous.current.get(id)
      positions.set(id,y)
      if(!reduced&&before!==undefined&&before!==y&&row.animate){
        row.animate([{translate:'0 '+(before-y)+'px'},{translate:'0 0'}],
          {duration:370,easing:'cubic-bezier(.2,.75,.2,1)'})
      }
    })
    previous.current=positions
  },[order])
}

export function Success({message}:{message:string}){
  return <div className="notice" role="status">
    <div className="celebration" aria-hidden="true">
      <Check/>
      {Array.from({length:10},(_,i)=><div key={i} style={{rotate:(i*36)+'deg'}}/>)}
    </div>
    {message}
  </div>
}

export function FocusClock({seconds}:{seconds:number}){
  return <div className="focus-clock">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44"/>
      <circle key={Math.floor(seconds/60)} cx="50" cy="50" r="44" pathLength="60"
        strokeDasharray="60" strokeDashoffset={60-seconds%60}/>
    </svg>
    <strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>
    <small>ELAPSED</small>
  </div>
}

export function Listening(){
  return <div className="sound" aria-hidden="true">
    {[8,18,12,22,15,9].map((h,i)=><div key={i} style={{height:h,animationDelay:(-i*.17)+'s'}}/>)}
  </div>
}

export function TaskFinder({tasks,choose}){
  const [query,setQuery]=React.useState('')
  const [index,select]=React.useState(0)
  const matches=tasks.filter(t=>[t.title,t.description,t.next,t.notes].join(' ').toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>Number(a.done)-Number(b.done)||a.due.localeCompare(b.due)).slice(0,8)
  return <section className="finder">
    <input autoFocus aria-label="Find a task" placeholder="Search titles, notes or next steps…" value={query}
      onChange={e=>{setQuery(e.target.value);select(0)}}
      onKeyDown={e=>{
        if(!matches.length)return
        if(e.key==='Enter'){e.preventDefault();choose(matches[index])}
        if(['ArrowDown','ArrowUp'].includes(e.key)){
          e.preventDefault()
          select((index+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length)
        }
      }}/>
    {!matches.length&&<p>No matching tasks.</p>}
    {matches.map((t,i)=><button key={t._id} className={index===i?'highlight':''} onClick={()=>choose(t)}>
      <b>{t.title}</b><aside>{t.done?'Completed':new Date(t.due).toLocaleDateString()}</aside>
    </button>)}
    <aside>↑ ↓ Navigate · Enter to open · Esc to close</aside>
  </section>
}
