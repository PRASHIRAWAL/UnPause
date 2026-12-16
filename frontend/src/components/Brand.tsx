import React from 'react'
import {tile,arc,bar,play,letters} from '../lib/identity.js'
import '../styles/brand.css'

export function Brand(){
  return <b className="brand">
    <svg role="img" aria-label="Unpause" viewBox="0 0 238 48" xmlns="http://www.w3.org/2000/svg">
      <path d={tile} fill="var(--tile)"/>
      <path d={arc+' '+bar} fill="none" stroke="var(--stroke)" strokeWidth="6" strokeLinecap="round"/>
      <path d={play} className="brand-play" fill="var(--play)"/>
      <g transform="translate(2.5 0) skewX(-5)" fill="none" stroke="currentColor" strokeWidth="5.35" strokeLinecap="round" strokeLinejoin="round">
        {letters.map((d,i)=><path d={d} key={i}/>)}
      </g>
    </svg>
  </b>
}
