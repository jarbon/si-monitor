import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {registerAppTool,registerAppResource,RESOURCE_MIME_TYPE} from '@modelcontextprotocol/ext-apps/server'
import {readFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {z} from 'zod'
const server=new McpServer({name:'testsi',version:'0.1.1'})
const uri='ui://testsi/observatory-v1.html'
registerAppResource(server,'SI Monitor',uri,{mimeType:RESOURCE_MIME_TYPE},async()=>({contents:[{uri,mimeType:RESOURCE_MIME_TYPE,text:readFileSync(join(__dirname,'view.html'),'utf8'),_meta:{ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}}}}]}))
function worker(op,input){
 return new Promise((resolve,reject)=>{
 const p=execFile('/usr/bin/python3',['-I',join(__dirname,'worker.py'),op],{env:{...process.env,SI_JSON:'1'},timeout:120000,maxBuffer:8*1024*1024},(err,out,stderr)=>{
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
 registerAppTool(server,name,{description,inputSchema:op==='analyze'?{packet:z.record(z.string(),z.unknown())}:{},annotations:{readOnlyHint:op==='status',destructiveHint:op==='analyze',openWorldHint:['monitor','refresh'].includes(op),idempotentHint:op!=='refresh'},_meta:{ui:{resourceUri:uri,visibility:op==='status'?['model','app']:['model']}}},async args=>{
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
 })
}
server.connect(new StdioServerTransport()).catch(e=>{console.error(e);process.exitCode=1})
