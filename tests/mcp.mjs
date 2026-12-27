import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=process.argv[2]||'plugin'
const c=new Client({name:'si-integration',version:'1'})
await c.connect(new StdioClientTransport({command:process.execPath,args:[root+'/bin/server.cjs']}))
try{
const {tools}=await c.listTools()
assert.equal(tools.length,5)
await c.ping()
assert.equal((await c.listResources()).resources.length,1)
assert.deepEqual((await c.listResourceTemplates()).resourceTemplates,[])
await assert.rejects(c.readResource({uri:'file:///dev/null'}),/Unknown resource/)
await assert.rejects(c.callTool({name:'unknown',arguments:{}}),/Invalid tool/)
await assert.rejects(c.callTool({name:'si_monitor',arguments:{unexpected:true}}),/No arguments expected/)
await assert.rejects(c.callTool({name:'si_analyze',arguments:{packet:[]}}),/Expected a packet/)
const uri=tools.find(x=>x.name==='si_monitor')._meta.ui.resourceUri
const view=(await c.readResource({uri})).contents[0]
assert.match(view.mimeType,/mcp-app/)
assert.ok(view.text.includes('SI Monitor'))
const out=await c.callTool({name:process.argv[3]||'si_status',arguments:{}})
assert.ok(!out.isError,out.content[0].text)
const data=out._meta.dashboard
console.log(root,tools.map(t=>t.name),data.status,data.checked,data.sources.map(x=>x.rows.length))
assert(data.example.events.some(e=>e.kind==='Candidate reversal'))
assert(data.example.events.some(e=>e.kind==='Return to improving prediction'))
if(process.argv[4]){writeFileSync(process.argv[4]+'.html',view.text);writeFileSync(process.argv[4]+'.json',JSON.stringify(out),{mode:0o600})}
const bad=await c.callTool({name:'si_analyze',arguments:{packet:{checkpoints:[]}}})
assert(bad.isError)
}finally{await c.close()}
