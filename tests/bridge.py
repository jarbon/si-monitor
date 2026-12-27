from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os
TMP=Path(os.environ["TMPDIR"])
(TMP/'si-bridge-shell.html').write_text('<iframe width="980" height="800" sandbox="allow-scripts"></iframe>')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 t=b.new_page(viewport=dict(width=1024,height=850));errors=[];t.on('pageerror',lambda err:errors.append(str(err)))
 t.on("console",lambda x:print(x.text[:130],flush=True));t.on("crash",lambda x:print("crashed"));t.goto((TMP/"si-bridge-shell.html").as_uri())
 t.evaluate("""([html,result])=>{
 window.addEventListener('message',evt=>{
 const m=evt.data;const send=v=>evt.source.postMessage({jsonrpc:'2.0',...v},'*')
 if(m.method==='ui/initialize') send({id:m.id,result:{protocolVersion:m.params.protocolVersion,hostInfo:{name:'test',version:'1'},hostCapabilities:{serverTools:{}},hostContext:{theme:'light'}}})
 if(m.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:result})
 if(m.method==='ui/open-link'){window.opened=m.params.url;send({id:m.id,result:{}})}
 if(m.method==='tools/call'){window.called=m.params.name;send({id:m.id,result})}
 });document.querySelector('iframe').srcdoc=html
 }""",[(TMP/'si-bridge.html').read_text(),json.loads((TMP/'si-bridge.json').read_text())])
 f=t.frame_locator('iframe');f.get_by_text('Source health',exact=True).first.wait_for(timeout=5000)
 f.locator('.hero img').evaluate('img=>img.decode()')
 f.locator('#reload').click(timeout=3000);t.wait_for_function("window.called==='si_status'",timeout=3000)
 if f.locator('a.entry').count():
  f.locator('a.entry').first.click(timeout=3000)
  t.wait_for_function("window.opened?.startsWith('https://')",timeout=3000)
  print("Host link passed")
 assert not errors,errors
 print('MCP Apps sandbox handshake, view and refresh passed')
