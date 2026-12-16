// Parse only the review copy. Keep the original transcript available for corrections.
const units='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
const numbers=new Map(units.map((s,i)=>[s,i]))
for(let i=2;i<tens.length;i++){
  numbers.set(tens[i],i*10)
  for(let j=1;j<=9;j++)numbers.set(tens[i]+' '+units[j],i*10+j)
}
const weekdays='sunday monday tuesday wednesday thursday friday saturday'.split(' ')
const months='january february march april may june july august september october november december'.split(' ')
const spokenNumber=new RegExp('\\b('+[...numbers.keys()].reverse().join('|')+')(?=\\s*(?:hours?|minutes?|mins?|[ap]m|o.clock)\\b)','gi')
const specificDate=new RegExp('\\b(?:on\\s+)?(?:the\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?('+months.join('|')+')|('+months.join('|')+')\\s+(\\d{1,2})(?:st|nd|rd|th)?)(?:,?\\s+(\\d{4}))?\\b','i')
const cap=s=>s[0].toUpperCase()+s.slice(1).toLowerCase()

const hourWords=units.slice(1,13).join('|')
const timeWords=new RegExp('\\b('+hourWords+'|1[0-2]|[1-9])\\s+(fifteen|thirty|forty five|[0-5]\\d)(?=\\s*(?:[ap]m|in the|at night)\\b)','gi')
const partOfDay=new RegExp('\\b('+hourWords+'|\\d{1,2})(:\\d{2})?\\s+(?:o.clock\\s+)?(?:in the |at )?(morning|afternoon|evening|night)\\b','gi')
const action=/^(?:i (?:also )?(?:need|want|have)|call|email|send|submit|finish|complete|review|buy|meet|pick up|pay|prepare|read|write|study|go to|book|schedule|clean|walk|practice|update|upload|remind me to|revise|attend|work on|do|take|check|start|make|create|plan|visit|order|wash|water|collect|drop|return|watch|exercise|cook|reply|fix|solve|organize|download|print|bring|join|run|text|contact|deliver|renew|pack|design|build|test|edit|record|learn|go for|apply|file|arrange|discuss)\b/i
const metadata=/^(?:at |by |on |for |due |(?:high|low|medium) priority|(?:low|high|moderate) energy|priority |daily\b|weekly\b|\d+\s*(?:min|hour)|today\b|tomorrow\b)/i
function clean(s){
  return s.trim().replace(/^[,•\s-]*(?:\d+[.)]\s+)?(?:and\s+)?(?:please\s+)?(?:(?:i (?:also )?(?:want|need|have)|remind me)\s+to\s+)?/i,'').replace(/[,!?.\s]+$/,'').trim()
}

// Never treat a numbered list marker or a pause before a duration as a new task.
export function splitTasks(text,linesOnly=false){
  return text.split(/\r?\n/).flatMap(line=>{
    if(linesOnly)return [line.trim()]
    const source=line.replace(/^\s*\d+[.)]\s+/,'')
      .replace(/\b([ap])\.\s*m\.(?=\s*(?:$|,|;|and\b|next\b|for\b|high\b|low\b|medium\b|\d))/gi,'$1m')
    const parts=source.split(/(;|[!?]\s+|\.\s+|\b(?:and then|after that|next task|new task|next item|next one|and also|then)\b|,\s*(?:and\s+)?|\band\s+)/i)
    const result=[]
    let current=parts[0]
    for(let i=1;i<parts.length;i+=2){
      const separator=parts[i].trim().toLowerCase()
      const next=parts[i+1].trim()
      const soft=separator.startsWith(',')||separator==='and'
      const linked=/\b(?:research|design|review|write|read|test|plan|edit|buy)$/i.test(current.trim())
      const boundary=soft? action.test(next)&&!(linked&&separator==='and')
        : separator==='.'?!metadata.test(next):true
      if(boundary){
        result.push(clean(current))
        current=next
      }else current+=' '+(separator.includes('and')?'and ':'')+next
    }
    return [...result,clean(current)]
  }).filter(Boolean)
}

function normalize(line){
  return line.replace(/(\d)([ap])\.?\s*m\b/gi,'$1 $2m')
    .replace(/\b([ap])[ ]*\.?[ ]*m\b/gi,'$1m')
    .replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(?=[a-z])/gi,'$1 ')
    .replace(timeWords,(_,h,m)=>(numbers.get(h.toLowerCase())??h)+':'+(numbers.get(m.toLowerCase())??m))
    .replace(partOfDay,(_,h,m,period)=>(numbers.get(h.toLowerCase())??h)+(m||'')+(/^morning$/i.test(period)?' am':' pm'))
    .replace(spokenNumber,s=>numbers.get(s.toLowerCase()))
    .replace(/\b(?:an?|1) hour and a half\b/gi,'90 minutes')
    .replace(/\bhalf (?:an? )?hour\b/gi,'30 minutes')
    .replace(/\b(?:which |it )?(?:will |should )?take[s]?(?: about)? (?=\d+ (?:minutes?|hours?))/gi,'')
}

export function parseList(text,now=new Date(),linesOnly=false){
  return splitTasks(text,linesOnly).map(source=>({...draft(normalize(source),now),source}))
}

function draft(source,now){
  let text=source
  function take(pattern){
    const found=text.match(pattern)
    if(found)text=text.replace(pattern,' ')
    return found
  }
  const priority=take(/\b(?:with\s+)?(high|medium|low)[ -]priority\b|\bpriority\s+(high|medium|low)\b|!(high|medium|low)\b|\b(urgent)\b/i)
  const level=priority?.slice(1).find(Boolean)
  const energy=take(/\b(low|moderate|high)[ -]energy\b/i)
  const repeat=take(/\b(daily|weekly|every day|every week)\b/i)
  const half=take(/\b(?:for\s+)?half an hour\b/i)
  const hours=take(/\b(?:for\s+)?(\d+|an?|one)\s*(?:hours?|hrs?)\b/i)
  const minutes=take(/\b(?:for\s+)?(\d+)\s*(?:minutes?|mins?|m)\b/i)
  const duration=(half?30:0)+(hours?(Number(hours[1])||1)*60:0)+Number(minutes?.[1]??0)
  const date=new Date(now)
  const exact=take(specificDate)
  const relative=take(/\b(day after tomorrow|tomorrow|today|tonight|in \d+ days?)\b/i)?.[1].toLowerCase()
  const weekday=take(/\b(?:on\s+)?(next\s+|every\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i)
  const warnings=[]
  let invalid=false
  if(exact){
    const month=months.indexOf((exact[2]||exact[3]).toLowerCase())
    const day=Number(exact[1]||exact[4])
    date.setFullYear(Number(exact[5]||now.getFullYear()),month,day)
    if(!exact[5]&&date<now)date.setFullYear(date.getFullYear()+1,month,day)
    invalid=date.getMonth()!==month||date.getDate()!==day
  }else if(relative){
    date.setDate(date.getDate()+(relative==='tomorrow'?1:relative==='day after tomorrow'?2:Number(relative.match(/\d+/)?.[0]||0)))
  }else if(weekday){
    const offset=(weekdays.indexOf(weekday[2].toLowerCase())-date.getDay()+7)%7
    date.setDate(date.getDate()+(offset||(/^next/i.test(weekday[1])?7:0)))
  }
  const clock=take(/\b(?:at\s+|by\s+)?(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i)
  const military=!clock&&take(/\b(?:at\s+|by\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/i)
  const named=!clock&&!military&&take(/\b(?:at\s+|by\s+|in the\s+)?(noon|midnight|morning|afternoon|evening|night)\b/i)?.[1].toLowerCase()
  const hasDate=!!(exact||weekday||relative)
  if(clock)date.setHours(+clock[1]%12+(clock[3].toLowerCase()==='pm'?12:0),Number(clock[2]||0),0,0)
  else if(military)date.setHours(+military[1],+military[2],0,0)
  else if(named||relative==='tonight'){
    date.setHours(({noon:12,midnight:0,morning:9,afternoon:14,evening:18,night:20})[named]??20,0,0,0)
    if(!['noon','midnight'].includes(named))warnings.push('Check suggested time')
  }else{
    date.setSeconds(0,0)
    if(!hasDate)date.setMinutes(date.getMinutes()+(duration||15)+1)
    warnings.push('Time not specified')
  }
  if(!hasDate){
    if(date<=now)date.setDate(date.getDate()+1)
    warnings.push('Check suggested day')
  }
  if(invalid)warnings.push('Choose a valid date')
  else if(date<=now)warnings.push('Deadline is in the past')
  const title=text.replace(/\b(?:due\s+)?(?:by|on|at|for)\s+(?=and\s*$)/gi,'').replace(/\bat\s+(?=(?:noon|midnight)\b)/i,'').replace(/\b(?:due(?:\s+(?:on|by|at))?|by|at|on|for|with|and|in the)\s*(?=,|$)/gi,' ')
    .replace(/^[,\s-]+|[,\s-]+$/g,'').replace(/\s+/g,' ').trim()
  return {title,source,warnings,minutes:duration||15,description:'',
    due:invalid?'':new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16),
    priority:level?(/^urgent$/i.test(level)?'High':cap(level)):'Medium',
    energy:energy?cap(energy[1]):'Moderate',
    repeat:/^every/i.test(weekday?.[1])?'Weekly':repeat?(/day|daily/i.test(repeat[1])?'Daily':'Weekly'):'Never'}
}
