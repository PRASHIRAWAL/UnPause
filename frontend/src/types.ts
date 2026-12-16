export type Task = {
  repeat?:string
  steps?: {title:string, done:boolean}[]
  _id:string
  title:string
  description:string
  priority:string
  due:string
  minutes:number
  energy:string
  spent:number
  done:boolean
  paused:boolean
  notes:string
  next:string
  link:string
  delays:number
}
