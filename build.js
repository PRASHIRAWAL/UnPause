import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {favicon} from './identity.js'
const output=process.env.PREVIEW_DIR||'dist'
await build({entryPoints:['app.tsx'],bundle:true,minify:true,outdir:output})
const icon='<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,'+encodeURIComponent(favicon)+'">'
writeFileSync(output+'/index.html',readFileSync('index.html','utf8').replace('</head>',icon+'</head>'))
