import {build} from 'esbuild'
import {copyFileSync} from 'node:fs'
await build({entryPoints:['app.tsx'],bundle:true,minify:true,outdir:'dist'})
copyFileSync('index.html','dist/index.html')