import {build} from 'esbuild'
import fs from 'node:fs'
const result=await build({entryPoints:['dev/ui.js'],bundle:true,platform:'browser',format:'iife',minify:false,write:false})
fs.writeFileSync('plugin/bin/view.html',fs.readFileSync('dev/view.html','utf8').replace('OWL',()=>fs.readFileSync('dev/owl.jpg').toString('base64').match(/.{1,76}/g).join('\n')).replace('APP_JS',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')))
