import React,{useEffect,useRef,useState} from 'react'
import {Listening} from './Motion'
import {Mic,Square,Trash2,ArrowRight,Check} from 'lucide-react'
import {parseList,splitTasks} from '../lib/dictation'
import '../styles/voice.css'

type Draft=ReturnType<typeof parseList>[number] & {id:number}
type Props={busy:boolean,save:(rows:Draft[],saved:(id:number)=>void)=>void}
const options={priority:['Low','Medium','High'],energy:['Low','Moderate','High'],repeat:['Never','Daily','Weekly']}

export function VoiceTasks({busy,save}:Props){
  const [text,setText]=useState('')
  const [linesOnly,lockLines]=useState(false)
  const [locale,setLocale]=useState(['en-US','en-IN','en-GB','en-AU'].includes(navigator.language)?navigator.language:'en-IN')
  const detected=React.useMemo(()=>splitTasks(text,linesOnly),[text,linesOnly])
  const [preview,setPreview]=useState('')
  const [listening,listen]=useState(false)
  const [status,message]=useState('')
  const [rows,setRows]=useState<Draft[]>([])
  const [partial,setPartial]=useState(false)
  const session=useRef<any>(null)
  const speech=window as Window & {SpeechRecognition?:any,webkitSpeechRecognition?:any}
  const Recognition=speech.SpeechRecognition||speech.webkitSpeechRecognition
  useEffect(()=>()=>{const active=session.current;session.current=null;active?.abort()},[])

  function toggle(){
    if(session.current){session.current.stop();return}
    try{
      const mic=new Recognition()
      session.current=mic
      mic.lang=locale
      mic.continuous=true
      mic.interimResults=true
      let received=false,failed=false
      mic.onresult=event=>{
        if(session.current!==mic)return
        // Rebuild from the recognition session so revised results are not appended twice.
        const final=[],interim=[]
        for(let i=0;i<event.results.length;i++){
          const item=event.results[i]
          const words=item[0].transcript.trim()
          if(words)(item.isFinal?final:interim).push(words)
        }
        if(final.length){
          setText([text.trim(),final.join(' ')].filter(Boolean).join('\n'))
          received=true
        }
        setPreview(interim.join(' '))
      }
      mic.onerror=e=>{
        if(session.current!==mic)return
        failed=true
        message(e.error==='not-allowed'?'Microphone access was blocked. Allow it in your browser or paste your list.':
          'Could not transcribe audio. Check your microphone and connection, or paste your list.')
      }
      mic.onend=()=>{
        if(session.current!==mic)return
        session.current=null;listen(false);setPreview('')
        if(!received&&!failed)message('No speech detected. Try again or paste your list.')
      }
      message('');listen(true);mic.start()
    }catch{
      session.current=null;listen(false);message('Dictation is unavailable. You can still type or paste your list.')
    }
  }
  function review(){
    const drafts=parseList(text,new Date(),linesOnly)
    if(!drafts.length){message('Add at least one task to review.');return}
    setRows(drafts.map((d,id)=>({...d,id})))
    message('')
  }
  function edit(id:number,changes:Partial<Draft>){
    setRows(old=>old.map(r=>r.id===id?{...r,...changes}:r))
  }
  function remove(id:number){
    setRows(old=>old.filter(row=>row.id!==id))
  }

  if(!rows.length)return <section className="capture">
    <p>Say <b>“next task”</b> between tasks, or paste one per line. You’ll review everything before saving.</p>
    <blockquote>Finish my report tomorrow at 6 PM, high priority, 45 minutes. Next task, call Mom Friday at noon.</blockquote>
    {Recognition?<><label className="speech-language">Speech language
      <select value={locale} disabled={listening} onChange={e=>setLocale(e.target.value)}>
        <option value="en-IN">English (India)</option><option value="en-US">English (US)</option>
        <option value="en-GB">English (UK)</option><option value="en-AU">English (Australia)</option>
      </select>
    </label><button className="record" aria-pressed={listening} onClick={toggle}>
      {listening?<><Listening/><Square/>Stop listening</>:<><Mic/>Start speaking</>}
    </button>
    <aside>English dictation uses your browser’s speech service, which may process audio online. Unpause does not save audio.</aside></>:
      <aside>Voice recognition is unavailable here. Try Chrome or paste your list below.</aside>}
    <label>Task list<textarea rows={5} readOnly={listening} value={text} placeholder="Speak, type or paste your tasks…" onChange={e=>setText(e.target.value)}/></label>
    <div role="status">{preview||status||(listening?'Listening…':'')}</div>
    {!listening&&text.trim()&&<section className="boundaries">
      <b>{detected.length} {detected.length===1?'task':'tasks'} detected</b>
      {linesOnly?<aside>Press Enter to split tasks. Delete a line break to join them.</aside>:<>
        <ol>{detected.map((line,i)=><li key={i}>{line}</li>)}</ol>
        <button type="button" onClick={()=>{setText(detected.join('\n'));lockLines(true)}}>Adjust task breaks</button>
      </>}
      <label><input type="checkbox" checked={linesOnly} onChange={e=>lockLines(e.target.checked)}/>Use one task per line</label>
    </section>}
    <button className="primary" disabled={listening||!detected.length} onClick={review}>Review tasks <ArrowRight/></button>
  </section>

  return <form className="review" onSubmit={e=>{e.preventDefault();if(!busy)save(rows,id=>{setPartial(true);remove(id)})}}>
    <p>{partial?'Saved tasks have been removed from this review.':'Check each deadline and edit any details below.'} Unspecified estimates start at 15 minutes, with medium priority and moderate energy.</p>
    {rows.map((r,i)=><fieldset key={r.id} disabled={busy}>
      <legend>Task {i+1}</legend>
      <div><label>Title<input required maxLength={120} pattern=".*\S.*" value={r.title} onChange={e=>edit(r.id,{title:e.target.value})}/></label>
      <button title="Remove draft" type="button" disabled={partial&&rows.length===1} onClick={()=>remove(r.id)}><Trash2/></button></div>
      <div><label>Due date & time<input type="datetime-local" required value={r.due} onChange={e=>edit(r.id,{due:e.target.value,warnings:[]})}/></label>
      <label>Minutes<input required type="number" min="1" max="1440" value={r.minutes||''} onChange={e=>edit(r.id,{minutes:Number(e.target.value)})}/></label></div>
      {!!r.warnings.length&&<aside>{r.warnings.join(' · ')}</aside>}
      <div>{Object.entries(options).map(([key,choices])=><label key={key}>{key[0].toUpperCase()+key.slice(1)}
        <select value={r[key]} onChange={e=>edit(r.id,{[key]:e.target.value})}>{choices.map(c=><option key={c}>{c}</option>)}</select>
      </label>)}</div>
      <details><summary>Description & source</summary><p>{r.source}</p>
        <textarea aria-label="Description" maxLength={2000} value={r.description} onChange={e=>edit(r.id,{description:e.target.value})}/>
      </details>
    </fieldset>)}
    <footer>{!partial&&<button type="button" disabled={busy} onClick={()=>setRows([])}>Edit transcript</button>}
      <button className="primary" disabled={busy}><Check/>{busy?'Saving…':'Save '+rows.length+(rows.length===1?' task':' tasks')}</button></footer>
  </form>
}
