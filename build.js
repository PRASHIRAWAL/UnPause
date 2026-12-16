import {build} from 'esbuild'
import {copyFileSync} from 'node:fs'
const output=process.env.PREVIEW_DIR||'dist'
await build({entryPoints:['app.tsx'],bundle:true,minify:true,outdir:output})
copyFileSync('index.html',output+'/index.html')
