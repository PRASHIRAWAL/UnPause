import {FocusClock,Success,TaskFinder,useTaskMotion} from './Motion'
import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Play,Pause,Plus,UserRound,LogOut,Search,Check,Circle,Pencil,Trash2,X,Shuffle,Moon,Sun,Clock3,SlidersHorizontal,Leaf,Zap,Flame,ArrowUpRight} from 'lucide-react'
import {remaining,plan,levels,overdue} from './plan'
import './style.css'
import {VoiceTasks} from './VoiceTasks'
import {Mic} from 'lucide-react'
import {QuickAdd,Steps,Recovery} from './Workspace'
import './workspace.css'
import {Navigation,Progress,Report,Month,currentPage} from './Pages'
import './design.css'
import {Brand} from './Brand'
import {dayKey,nextDue,dueOn} from './calendar'
import {parseQuick} from './planning'

export type Task={repeat?:string,steps?:{title:string,done:boolean}[],_id:string,title:string,description:string,priority:string,due:string,minutes:number,energy:string,spent:number,done:boolean,paused:boolean,notes:string,next:string,link:string,delays:number}
const local=(date:Date)=>new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
const blank=():Task=>({_id:'',title:'',description:'',priority:'Medium',due:parseQuick('').due,minutes:15,energy:'Moderate',spent:0,done:false,paused:false,notes:'',next:'',link:'',delays:0})
async function api(path:string,method='GET',body?:object){
  const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await res.json().catch(()=>({error:'Could not process request'}))
  if(!res.ok)throw Error(data.error)
  return data
}
function Landscape(){
  return <svg className="land" viewBox="0 0 420 300" aria-hidden="true">
    <circle cx="278" cy="128" r="76" fill="#ffc887"/>
    <path fill="#789986" d="M0 240 Q70 95 160 160T320 140T460 105V320H0"/>
    <path fill="#467361" d="M0 145 Q90 125 180 210T420 155V300H0"/>
    <path fill="#244f43" d="M0 285Q110 220 220 226T420 175V300H0"/>
    <path fill="#eed9ae" d="M250 197 Q340 211 224 239T190 300H94Q55 268 201 238T250 197"/>
    <g fill="#153c34">{[30,65,356,389,327].map((x,i)=><path key={x} transform={'translate('+x+' '+(237+i%2*23)+') scale('+(1+i%2*.4)+')'} d="M0 0v-85l-19 42h9l-17 33h54L10-43h9L0-85"/>)}</g>
    <path stroke="#224c42" strokeWidth="3" fill="none" d="M244 105q8-3 13 5q3-10 12-10m7-17q7-2 11 4q3-7 9-8"/>
  </svg>
}
function Timer({start}:{start:number}){
  const [s,set]=useState(0)
  useEffect(()=>{const id=setInterval(()=>set(Math.floor((Date.now()-start)/1000)),1000);return()=>clearInterval(id)},[start])
  return <FocusClock seconds={Math.max(0,s)}/>
}
const localPreview=['localhost','127.0.0.1'].includes(location.hostname)
const oldPreview=localPreview&&location.port==='4175'
const persistent=localPreview&&location.port==='4176'
const savedUrl='http://'+location.hostname+':4176/'
const oldUrl='http://'+location.hostname+':4175/'

function App(){
  const [transfer,setTransfer]=useState(persistent&&location.hash==='#/transfer')
  const [user,U]=useState<{name:string,email:string}|null>(null),[tasks,T]=useState<Task[]>([])
  const [busy,B]=useState(true),[error,E]=useState(''),[register,R]=useState(false)
  const [modal,M]=useState(''),[task,D]=useState<Task>(blank),[start,S]=useState(0)
  const [budget,A]=useState(30),[energy,H]=useState('Moderate'),[index,I]=useState(0)
  const [filter,F]=useState('All'),[query,Q]=useState(''),[priority,P]=useState('Any priority')
  const [dark,K]=useState(localStorage.theme==='dark'),[now,N]=useState(Date.now())
  const [page,setPage]=useState(currentPage)
  const calendar=page==='Calendar',home=page==='Today'
  const [notice,announce]=useState('')
  useEffect(()=>{
    const navigate=()=>{
      setPage(currentPage());Q('');P('Any priority');F('All')
      window.scrollTo(0,0)
    }
    window.addEventListener('hashchange',navigate)
    return ()=>window.removeEventListener('hashchange',navigate)
  },[])
  useEffect(()=>{document.title='Unpause | '+page},[page])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>announce(''),2300)
    return ()=>clearTimeout(timer)
  },[notice])
  const [date,selectDate]=useState('')
  const [removed,setRemoved]=useState<{task:Task,until:number}[]>([])
  const [queue,setQueue]=useState<string[]>([])
  const [stuck,G]=useState(false)
  async function run(fn:()=>Promise<void>){
    B(true);E('')
    try{await fn()}catch(e){E((e as Error).message)}finally{B(false)}
  }
  function reset(){
    setTransfer(false);setRemoved([]);announce('');location.hash='/today';selectDate('');setQueue([]);U(null);T([]);D(blank());M('');Q('');F('All');P('Any priority');R(false);I(0);A(30);H('Moderate')
  }
  async function reload(){T(await api('tasks'));N(Date.now())}
  useEffect(()=>{
    run(async()=>{try{U(await api('me'));await reload()}catch(e){if((e as Error).message!=='Sign in again')throw e}})
    const sync=()=>N(Date.now())
    const id=setInterval(sync,1000)
    window.addEventListener('focus',sync)
    document.addEventListener('visibilitychange',sync)
    return ()=>{
      clearInterval(id)
      window.removeEventListener('focus',sync)
      document.removeEventListener('visibilitychange',sync)
    }
  },[])
  const alert=error&&<p role="alert">{error} {error==='Sign in again'&&<button onClick={()=>location.reload()}>Sign in</button>}</p>
  const logo=<Brand/>
  const theme=<button title="Toggle theme" onClick={()=>{localStorage.theme=dark?'light':'dark';K(!dark)}}>{dark?<Sun/>:<Moon/>}</button>
  useTaskMotion([page,filter,query,priority,date,...tasks.map(t=>t._id+t.done+t.due)].join('|'))
  useEffect(()=>{
    if(!user||modal)return
    const shortcut=(event:KeyboardEvent)=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault()
        open('Find task')
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[user,modal])
  if(!user)return <main className={dark?'dark':''}><header>{logo}{theme}</header>
    <section className="auth"><article><Landscape/><small>PERSONAL TASK PLANNER</small><h1>Pick up exactly<br/>where you left off.</h1><p>Save your next step. Find work that fits your time and energy.</p></article>
    <form key={transfer?'transfer':register?'register':'login'} onSubmit={e=>{
      e.preventDefault()
      const data=Object.fromEntries(new FormData(e.currentTarget))
      run(async()=>{
        U(await api(transfer?'transfer':register?'register':'login','POST',data))
        if(transfer){setTransfer(false);location.hash='/tasks';announce('Account and tasks copied')}
        await reload()
      })
    }}>
    <h2>{oldPreview?'Previous preview':transfer?'Copy your account':register?'Create account':'Welcome back'}</h2>
    {oldPreview&&<aside>This preview keeps data only while running. Sign in here to copy your tasks, or <a href={savedUrl}>use the saved preview</a>.</aside>}
    {transfer&&<aside>First <a href={oldUrl} target="_blank" rel="noreferrer">sign in on the old preview</a> in this browser. Enter the same email and choose a password for the saved copy. The original stays unchanged.</aside>}
    {register&&<label>Name<input name="name" required maxLength={60}/></label>}
    <label>Email<input autoComplete="username" name="email" type="email" required/></label>
    <label>{transfer?'Password for saved account':'Password'}<input autoComplete={transfer||register?'new-password':'current-password'} name="password" type="password" required minLength={8} maxLength={128}/></label>
    {alert}<button className="primary" disabled={busy}>{busy?'Loading…':transfer?'Copy account and tasks':register?'Create account':'Sign in'}</button>
    {!oldPreview&&<button type="button" disabled={busy} onClick={()=>{if(transfer){setTransfer(false);location.hash='/today'}else R(!register);E('')}}>{transfer?'Back to sign in':register?'Already registered? Sign in':'New here? Create account'}</button>}
    {persistent&&!transfer&&!register&&<button type="button" disabled={busy} onClick={()=>{setTransfer(true);E('')}}>Copy from previous preview</button>}
    </form></section></main>
  const picks=plan(tasks,budget,energy,now),pick:Task=picks[index%picks.length]
  const active=queue.map(id=>tasks.find(t=>t._id===id&&!t.done)).filter(Boolean) as Task[]
  const groups={All:tasks,Today:tasks.filter(t=>!t.done&&new Date(t.due).toDateString()===new Date(now).toDateString()),Pending:tasks.filter(t=>!t.done),Upcoming:tasks.filter(t=>!t.done&&!overdue(t,now)),Overdue:tasks.filter(t=>overdue(t,now)),Completed:tasks.filter(t=>t.done)}
  const today=dayKey(now)
  const selected=date||today
  const daily=tasks.filter(t=>dayKey(t.due)===today)
  const shown=(home?tasks.filter(t=>dayKey(t.due)===today||overdue(t,now)):calendar?tasks.filter(t=>dayKey(t.due)===selected):groups[filter as keyof typeof groups]).filter(t=>(priority==='Any priority'||t.priority===priority)&&[t.title,t.description,t.next,t.notes,...(t.steps||[]).map(s=>s.title)].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(calendar?0:Number(a.done)-Number(b.done))||a.due.localeCompare(b.due))
  function open(view:string,t=blank()){
    if(view==='New task'&&calendar)t.due=dueOn(selected)
    D(t);M(view);E('');G(false);S(Date.now())}
  function save(t:Task,method:string,data?:object){
    run(async()=>{
      const path='tasks'+(t._id?'/'+t._id:'')
      const repeating=t.repeat==='Daily'||t.repeat==='Weekly'
      const payload=method==='PATCH' && repeating && (data as {done?:boolean})?.done
        ? {...data,nextDue:nextDue(t)} : data
      await api(path,method,payload)
      if(method==='DELETE'){
        const until=Date.now()+30000
        setRemoved(list=>[...list.filter(r=>r.until>Date.now()),{task:t,until}])
        setTimeout(()=>setRemoved(list=>list.filter(r=>r.until!==until||r.task._id!==t._id)),30000)
      }
      if(method==='POST'){Q('');P('Any priority');F('All');if(calendar)selectDate(dayKey(t.due))}
      if(method==='PATCH'&&(data as {done?:boolean})?.done)announce(repeating?'Completed · Next task scheduled':'Task completed')
      if(method==='POST'){
        announce('Task added')
        if(page==='Insights'||(home&&dayKey(t.due)!==today))location.hash='/tasks'
      }
      M('');I(0);await reload()
    })
  }
  const finish=(done:boolean)=>save(task,'PATCH',{...task,done,seconds:Math.max(0,Math.floor((Date.now()-start)/1000))})
  const context=(t:Task)=><>{t.notes&&<p><small>WHERE YOU STOPPED</small>{t.notes}</p>}{t.next&&<p><small>NEXT STEP</small>{t.next}</p>}{t.link&&<a href={t.link} target="_blank" rel="noreferrer">Open resource <ArrowUpRight/></a>}</>
  const update=(key:string,value:string|number)=>D({...task,[key]:value})
  const details=<><label>Where you stopped<textarea maxLength={2000} value={task.notes} onChange={e=>update('notes',e.target.value)}/></label>
    <label>Next action<input required={modal==='Pause'} maxLength={300} value={task.next} onChange={e=>update('next',e.target.value)} placeholder="e.g. Connect the form to the API"/></label>
    <label>Resource link<input type="url" value={task.link} onChange={e=>update('link',e.target.value)} placeholder="https://…"/></label></>
  const hour=new Date(now).getHours()
  return <main className={'shell '+(dark?'dark':'')}>
  <Navigation logo={logo} page={page} launch={()=>open('Rescue my day')}/>
  <div className="content">
  <header><div className="mobile-brand">{logo}</div>
  <time className="clock" dateTime={new Date(now).toISOString()}><Clock3/>{new Date(now).toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'})}</time>
  <div><button className="find-key" title="Find task" aria-label="Find task" onClick={()=>open('Find task')}><Search/><kbd>Ctrl K</kbd></button>{theme}<button title="Profile" onClick={()=>open('Profile')}><UserRound/>{user.name.split(' ')[0]}</button><button title="Sign out" onClick={()=>run(async()=>{await api('logout','POST');reset()})}><LogOut/></button></div></header>
  <div className="board" key={page}>
  {oldPreview&&<div className="queue"><p>This preview is temporary. Copy your account and tasks before the server stops.</p><a href={savedUrl+'#/transfer'}>Copy to saved preview →</a></div>}
  <div className="spread heading"><h1>{home?'Good '+(hour<12?'morning':hour<17?'afternoon':'evening')+', '+user.name.split(' ')[0]+'.':page}</h1><div className="add-options">
    <button className="voice-entry" onClick={()=>open('Voice & bulk add')}><Mic/>Voice add</button>
    <button className="primary" onClick={()=>open('New task')}><Plus/>New task</button></div></div>
  {!modal&&alert}
  {page==='Insights'?<Report tasks={tasks} today={today} edit={t=>open('Edit task',t)}/>:<>
  {!calendar&&<QuickAdd busy={busy} create={async draft=>{
    let ok=false
    await run(async()=>{
      await api('tasks','POST',{...blank(),...draft})
      ok=true;announce('Task added');if(home&&dayKey(draft.due)!==today)location.hash='/tasks';F('All');Q('');P('Any priority');I(0);await reload()
    })
    return ok
  }}/>}
  {home&&<>
  {!!active.length&&<section className="queue"><div className="spread"><b>Recovery plan · {active.length} left</b><button onClick={()=>setQueue([])}>End plan</button></div>
  {active.map((t,i)=><button key={t._id} onClick={()=>open('Focus',t)}><Play/>{i+1}. {t.title}</button>)}</section>}
  <div className="feature">
  <article key={pick?._id||'empty'}><Landscape/>{pick?<><small>{pick.paused?'PICK UP WHERE YOU LEFT OFF':'SUGGESTED FOR YOU'}</small><h2>{pick.title}</h2>
  <div>{pick.priority} priority {overdue(pick,now)?'· Overdue':Date.parse(pick.due)-now<=86400000?'· Due soon':''}</div>
  {context(pick)}<div className="actions"><button className="bright" onClick={()=>open('Focus',pick)}><Play/>{pick.paused?'Resume task':'Start focus'}</button>
  {picks.length>1&&<button onClick={()=>I(index+1)}><Shuffle/>Suggest another</button>}</div></>:<>
  <small>YOUR NEXT MOVE</small><h2>{groups.Pending.length?'No matching tasks':tasks.length?'All caught up':'Start with one task'}</h2>
  <p>{groups.Pending.length?'Adjust your preferences or break a task into smaller steps.':'Add a task and we’ll help you choose where to start.'}</p>
  <button className="bright" onClick={()=>open('New task')}><Plus/>Add a task</button>
  </>}
  {!!groups.Pending.length&&<button className="tailor" onClick={()=>open('Tailor suggestions')}><SlidersHorizontal/>Tailor suggestions</button>}
  </article>
  <Progress tasks={daily}/>
  </div></>}
  {calendar&&<Month tasks={tasks} today={today} selected={selected} choose={key=>selectDate(key===today?'':key)}/>}
  {page==='Tasks'&&<div className="tabs">{Object.entries(groups).map(([name,list])=><button key={name} aria-pressed={filter===name} onClick={()=>F(name)}>{name} {list.length}</button>)}</div>}
  <div className="spread"><h2>{calendar?new Date(selected+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}):home?'Today & overdue':filter==='All'?'All tasks':filter}</h2><div><label className="search"><Search/><input placeholder="Search tasks" value={query} onChange={e=>Q(e.target.value)}/></label><select aria-label="Priority filter" value={priority} onChange={e=>P(e.target.value)}>{['Any priority','High','Medium','Low'].map(p=><option key={p}>{p}</option>)}</select></div></div>

  {calendar&&<button className="day-add" onClick={()=>open('New task')}><Plus/>Add a task for {new Date(selected+'T12:00:00').toLocaleDateString(undefined,{month:'long',day:'numeric'})}</button>}
  {!shown.length&&<p>{calendar&&!query&&priority==='Any priority'?'No deadlines on this day.':home&&!query&&priority==='Any priority'?'No deadlines left for today.':tasks.length?'No tasks match this view.':'Your tasks will appear here.'}</p>}
  {shown.map(t=><div key={t._id} data-task={t._id} className={t.done?"row finished":"row"}>
    <button disabled={busy} title={t.done?'Reopen':'Complete'} onClick={()=>save(t,'PATCH',{done:!t.done})}>{t.done?<Check/>:<Circle/>}</button>
    <section><button className={t.done?'done':''} onClick={()=>open('Edit task',t)}>{t.title}</button>
    <aside className={overdue(t,now)?'late':''}>{t.paused?'Paused · ':''}{overdue(t,now)?'Overdue · ':''}{new Date(t.due).toLocaleString([], {month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})}{t.done?' · '+(t.spent?Math.ceil(t.spent/60)+' min tracked vs '+t.minutes+' planned':'Time untracked'):remaining(t)?'':' · Review estimate'}</aside>
    {t.repeat&&t.repeat!=='Never'&&<aside className="repeat">↻ Repeats {t.repeat.toLowerCase()}</aside>}
    {!!t.steps?.length&&<aside>{t.steps.filter(s=>s.done).length}/{t.steps.length} subtasks complete</aside>}
    {!t.done&&t.delays>=2&&<button onClick={()=>open('Edit task',t)}>Moved {t.delays} times. Shrink the next step or rethink the deadline →</button>}</section>
    <span className={t.priority}>{t.priority}</span>
    {!t.done&&<button title="Focus" onClick={()=>open('Focus',t)}><Play/></button>}
    <button title="Edit" onClick={()=>open('Edit task',t)}><Pencil/></button><button title="Delete" onClick={()=>open('Delete',t)}><Trash2/></button></div>)}</>}
  </div></div>
  {notice&&<Success key={notice} message={notice}/>}
  {!!removed.length&&<div className="undo-stack" aria-live="polite">
    {removed.map(({task:t,until})=><div key={t._id}>
      <strong>Deleted “{t.title}”</strong>
      <button disabled={busy} onClick={()=>run(async()=>{
        await api('tasks/'+t._id,'PATCH',{restore:true})
        setRemoved(list=>list.filter(r=>r.task._id!==t._id))
        await reload()
      })}>Undo ({Math.max(0,Math.ceil((until-now)/1000))}s)</button>
    </div>)}
  </div>}
  {modal&&<dialog aria-label={modal} className={modal==="Focus"?"focus-dialog":modal==="Voice & bulk add"?"voice-dialog":""} ref={d=>{if(d&&!d.open)d.showModal()}} onCancel={e=>{e.preventDefault();if(busy)return;if(modal==='Pause')M('Focus');else if(modal!=='Focus')M('')}}>
  <div className="spread"><h2>{modal}</h2>{modal==='Focus'?<Timer start={start}/>:<button title="Close" disabled={busy} onClick={()=>{M(modal==='Pause'?'Focus':'');E('')}}><X/></button>}</div>{alert}
  {modal==='Find task'?<TaskFinder tasks={tasks} choose={t=>open('Edit task',t)}/>:modal==='Voice & bulk add'?<VoiceTasks busy={busy} save={(rows,saved)=>run(async()=>{
    for(const row of rows){
      const {title,description,priority,minutes,repeat,energy,due}=row
      const created=await api('tasks','POST',{title,description,priority,minutes,repeat,energy,due:new Date(due).toISOString()})
      T(list=>[...list,created])
      saved(row.id)
    }
    M('');F('All');P('Any priority');Q('');I(0)
    location.hash='/tasks'
    announce(rows.length===1?'Task added':rows.length+' tasks added')
  })}/>:modal==='Tailor suggestions'?<section className="preferences">
    <p>Choose what fits your day. Rescue my day also starts with these preferences.</p>
    <fieldset><legend>Available time</legend><div>{[15,30,60].map(n=><button key={n} aria-pressed={budget===n} onClick={()=>{A(n);I(0)}}>{n} min</button>)}</div></fieldset>
    <fieldset><legend>Energy level</legend><div>{levels.map((l,i)=><button key={l} aria-pressed={energy===l} onClick={()=>{H(l);I(0)}}>{[<Leaf/>,<Zap/>,<Flame/>][i]}{l}</button>)}</div></fieldset>
    <p aria-live="polite">{picks.length} {picks.length===1?'task fits':'tasks fit'} your preferences.</p>
    <button className="primary" onClick={()=>M('')}>Done</button>
  </section>:modal==='Rescue my day'?<Recovery tasks={tasks} now={now} budget={budget} energy={energy} active={!!active.length} start={list=>{
    if(list.length)location.hash="/today"
    setQueue(list.map(t=>t._id))
    if(list.length)open('Focus',list[0]);else M('')
  }}/>:modal==='Profile'?<>{['Profile','Password'].map(mode=><form key={mode} onSubmit={e=>{
    e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget))
    run(async()=>{if(mode==='Profile'){U(await api('me','PUT',data));M('')}else{await api('password','PUT',data);reset()}})
  }}>{mode==='Profile'?<><label>Name<input name="name" required defaultValue={user.name}/></label><label>Email<input type="email" name="email" required defaultValue={user.email}/></label></>:<><label>Current password<input type="password" name="current" required/></label><label>New password<input type="password" name="password" minLength={8} required/></label></>}<button className="primary" disabled={busy}>{mode==='Profile'?'Save profile':'Change password & sign out'}</button></form>)}</>:modal==='Delete'?<><p>Delete “{task.title}”? You can undo for 30 seconds.</p><button disabled={busy} onClick={()=>save(task,'DELETE')}>Confirm delete</button></>:modal==='Focus'?<>
  <h2>{task.title}</h2><p>{task.description}</p>{context(task)}
  <Steps focus task={task} change={steps=>D({...task,steps})}/>
  <button onClick={()=>G(!stuck)}>I’m stuck</button>
  {stuck&&<form onSubmit={e=>{e.preventDefault();const step=new FormData(e.currentTarget).get('step') as string;update('next',step);G(false)}}>
    <p>What could you do in five minutes?</p>
    <select name="step">{['List three things needed for ','Write a rough first version of ','Identify one unanswered question about '].map(s=><option key={s}>{s+task.title}</option>)}</select><button>Use this first step</button></form>}
  <div className="actions"><button onClick={()=>M('Pause')}><Pause/>Pause & save</button><button className="primary" disabled={busy} onClick={()=>finish(true)}><Check/>Complete</button></div></>:<form onSubmit={e=>{e.preventDefault();modal==='Pause'?finish(false):save(task,task._id?'PUT':'POST',task)}}>
  {modal!=='Pause'&&<><label>Title<input required maxLength={120} value={task.title} onChange={e=>update('title',e.target.value)}/></label>
  <Steps task={task} change={steps=>D({...task,steps})}/>
  <label>Description<textarea value={task.description} onChange={e=>update('description',e.target.value)}/></label>
  <div><label>Priority<select value={task.priority} onChange={e=>update('priority',e.target.value)}>{['High','Medium','Low'].map(p=><option key={p}>{p}</option>)}</select></label>
  <label>Energy<select value={task.energy} onChange={e=>update('energy',e.target.value)}>{levels.map(p=><option key={p}>{p}</option>)}</select></label>
  <label>Total minutes<input type="number" required min="1" max="1440" value={task.minutes||''} onChange={e=>update('minutes',+e.target.value)}/></label></div>
  {!task.done&&<label>Repeat<select value={task.repeat||'Never'} onChange={e=>update('repeat',e.target.value)}>
    <option>Never</option><option>Daily</option><option>Weekly</option>
  </select>{task.repeat&&task.repeat!=='Never'&&<aside>Completing this task creates the next one with a fresh checklist. Missed dates are skipped.</aside>}</label>}
  <label>Due date & time<input type="datetime-local" required value={local(new Date(task.due))} onChange={e=>{if(e.target.value)update('due',new Date(e.target.value).toISOString())}}/></label></>}
  {details}<button disabled={busy} className="primary">{modal==='Pause'?'Save stopping point':'Save task'}</button></form>}</dialog>}
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)



