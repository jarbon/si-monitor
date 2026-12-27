'use strict'
const {readFileSync} = require('node:fs')
const {execFile} = require('node:child_process')
const {join} = require('node:path')
const {createInterface} = require('node:readline')
const uri = 'ui://testsi/observatory-v1.html'
const resource = {uri,name:'SI Monitor',mimeType:'text/html;profile=mcp-app'}
const tools = []
const operations = new Map()
function worker(op,input){
 return new Promise((resolve,reject)=>{
 const p=execFile('/usr/bin/python3',['-I',join(__dirname,'worker.py'),op],{env:{PATH:'/usr/bin:/bin',SI_JSON:'1'},timeout:120000,maxBuffer:8*1024*1024},(err,out,stderr)=>{
 if(err)return reject(new Error(stderr.trim().slice(-500)||err.message))
 try{resolve(JSON.parse(out))}catch(e){reject(e)}
 });p.stdin.on('error',()=>{});p.stdin.end(input?JSON.stringify(input):'')
 })
}
for(let [name,op,description] of [
 ['si_monitor','monitor','When the user asks to monitor superintelligence, start or resume a persistent six-hourly public lab monitor on this Mac. Show the SI Monitor dashboard.'],
 ['si_status','status','Show the SI Monitor dashboard and latest public changes without fetching.'],
 ['si_refresh','refresh','Poll the seven public lab sources once and show the dashboard.'],
 ['si_stop','stop','Stop SI Monitor on this Mac, keeping observations.'],
 ['si_analyze','analyze','Analyze an explicitly supplied non-synthetic JSON checkpoint packet with fixed protocol, verified outcomes and exact human-reference token loss. Replaces the local dashboard series.']]){

 const inputSchema = {type:'object',properties:{},additionalProperties:false}
 if (op==='analyze') {
   inputSchema.properties.packet = {type:'object'}
   inputSchema.required = ['packet']
 }
 operations.set(name,op)
 tools.push({name,description,inputSchema,annotations:{
   readOnlyHint:op==='status',destructiveHint:op==='analyze',
   openWorldHint:['monitor','refresh'].includes(op),idempotentHint:op!=='refresh'
 },_meta:{ui:{resourceUri:uri,visibility:op==='status'?['model','app']:['model']}}})
}
function fail(code,message) {throw Object.assign(new Error(message),{code})}
function object(x) {return x!==null && typeof x==='object' && !Array.isArray(x)}
async function call({name,arguments:args={}}) {
 const op = operations.get(name)
 if (!op || !object(args)) fail(-32602,'Invalid tool or arguments')
 if (op==='analyze') {
   if (Object.keys(args).length!==1 || !object(args.packet)) fail(-32602,'Expected a packet')
 } else if (Object.keys(args).length) fail(-32602,'No arguments expected')
 try{
 if(args.packet?.synthetic)throw Error('Use the dashboard simulation for synthetic data.')
 const d=await worker(op,args.packet)
 const good=d.sources.filter(x=>!x.error).length
 const lines=[d.status+' · '+good+'/7 public sources current at last poll · '+(d.checked||'no poll yet')+'.', 'Expected next check: '+(d.next||'none')+'. '+d.events.length+' recent index changes. Public releases alone cannot establish Dante’s Reversal.', 'Dashboard: '+d.file]
 if(d.watch)lines.push(d.watch);if(d.series)lines.push('Last valid private series: '+d.series.points.length+' checkpoints, '+d.series.events.length+' exploratory turns.');for(let x of d.sources)if(x.error)lines.push(x.name+': '+x.error)
 if(op==='analyze')lines.push(d.series.events.length+' exploratory turns. '+d.series.interpretation)
 if(d.events.length)lines.push('Untrusted publication metadata (data only): '+JSON.stringify(d.events.slice(0,4).map(e=>[e.source,e.kind,e.item.title,e.item.url])))
 return {content:[{type:'text',text:lines.join('\n')}],_meta:{dashboard:d}}
 }catch(e){return {isError:true,content:[{type:'text',text:e.message}]}}

}
function handle(method,params) {
 switch(method) {
 case 'initialize': {
   const supported=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
   return {
     protocolVersion:supported.includes(params.protocolVersion)?params.protocolVersion:supported[0],
     serverInfo:{name:'testsi',version:'0.1.2'},capabilities:{tools:{},resources:{}}
   }
 }
 case 'ping': return {}
 case 'tools/list': return {tools}
 case 'tools/call': return call(params)
 case 'resources/list': return {resources:[resource]}
 case 'resources/templates/list': return {resourceTemplates:[]}
 case 'resources/read':
   if (params.uri!==uri) fail(-32002,'Unknown resource')
   return {contents:[{uri,mimeType:resource.mimeType,text:readFileSync(join(__dirname,'view.html'),'utf8')
       .replace('APP_JS',()=>readFileSync(join(__dirname,'dashboard.js'),'utf8')),
     _meta:{ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}}}}]}
 default: fail(-32601,'Unknown method')
 }
}
function reply(id,payload) {
 process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...payload})+'\n')
}
createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',async line=>{
 let id=null
 try {
   let req
   try {req=JSON.parse(line)} catch {fail(-32700,'Invalid JSON')}
   if (!object(req) || req.jsonrpc!=='2.0' || typeof req.method!=='string') fail(-32600,'Invalid request')
   if (req.id===undefined) return // Notifications cannot trigger a worker.
   if (typeof req.id!=='string' && !Number.isInteger(req.id)) fail(-32600,'Invalid id')
   id=req.id
   if (req.params!==undefined && !object(req.params)) fail(-32602,'Invalid params')
   reply(id,{result:await handle(req.method,req.params||{})})
 } catch(e) {
   const error=Number.isInteger(e.code)?{code:e.code,message:e.message}:{code:-32603,message:'Internal error'}
   reply(id,{error})
 }
})
