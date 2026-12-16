export const tile='M24 0C43 0 48 5 48 24S43 48 24 48 0 43 0 24 5 0 24 0Z'
export const arc='M12 12V25.5C12 40.6 33 41.1 35.8 28.8'
export const bar='M22.4 12V23'
export const play='M30 10.4C30 8.8 31.7 8 33 8.9L41.2 14.8C42.2 15.6 42.2 17 41.2 17.8L33 23.6C31.7 24.5 30 23.7 30 22.1Z'

// Rounded single-stroke lettering, with an open counter on the final e.
export const letters=[
  'M63 10V25C63 38.5 83 38.5 83 25V10',
  'M92 34V17M92 25C92 14 108 13 108 24V34',
  'M117 17V42M117 25.5C117 13 135 13 135 25.5S117 38 117 25.5Z',
  'M160 17V34M160 25.5C160 13 142 13 142 25.5S160 38 160 25.5Z',
  'M169 17V27C169 38 185 37 185 26V17M185 17V34',
  'M206 18.5C201 15.3 193.5 16.1 193.5 20.6C193.5 26.4 207 23.3 207 29.6C207 35.3 198 35.8 192.8 32.4',
  'M215 25H232C232 13.3 214.7 13.7 214.7 25.5C214.7 35.2 225 36.7 230.4 32.2'
]

export const favicon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#185447" d="${tile}"/><path d="${arc} ${bar}" fill="none" stroke="#edfae6" stroke-width="6" stroke-linecap="round"/><path d="${play}" fill="#ffbd69"/></svg>`
