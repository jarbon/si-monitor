// MCP Apps 2026-01-26. This view only exchanges messages with its parent.
export class App {
  constructor(appInfo) {
    this.appInfo = appInfo
    this.pending = new Map()
    this.nextId = 0
    this.origin = null
  }
  send(message) {
    window.parent.postMessage({jsonrpc:'2.0', ...message}, this.origin && this.origin !== 'null' ? this.origin : '*')
  }
  request(method, params) {
    const id = ++this.nextId
    return new Promise((resolve,reject)=>{
      const timer = setTimeout(()=>{
        this.pending.delete(id)
        reject(new Error('No response from dashboard host'))
      },30000)
      this.pending.set(id,{resolve,reject,timer})
      this.send({id,method,params})
    })
  }
  async connect() {
    if (window.parent === window) throw Error('Open the dashboard in your host.')
    window.addEventListener('message',event=>{
      if (event.source !== window.parent || (this.origin !== null && event.origin !== this.origin)) return
      const m = event.data
      if (m?.jsonrpc !== '2.0') return
      if (m.method === 'ui/notifications/tool-result' && this.origin !== null) this.ontoolresult(m.params)
      if (m.method === 'ui/resource-teardown' || m.method === 'ping') {
        if (m.method === 'ui/resource-teardown') this.resize?.disconnect()
        this.send({id:m.id,result:{}})
      }
      if (m.method || !this.pending.has(m.id)) return
      this.origin = event.origin
      const pending = this.pending.get(m.id)
      this.pending.delete(m.id)
      clearTimeout(pending.timer)
      if (m.error) pending.reject(new Error(m.error.message))
      else pending.resolve(m.result)
    })
    const host = await this.request('ui/initialize',{
      protocolVersion:'2026-01-26', appInfo:this.appInfo, appCapabilities:{}
    })
    if (!host?.protocolVersion) throw Error('Missing dashboard protocol version')
    this.send({method:'ui/notifications/initialized',params:{}})
    this.resize = new ResizeObserver(()=>{
      const height = Math.ceil(document.body.getBoundingClientRect().height)
      if (height !== this.height) {
        this.height = height
        this.send({method:'ui/notifications/size-changed',params:{height}})
      }
    })
    this.resize.observe(document.body)
  }
  callServerTool({name}) {
    if (name !== 'si_status') throw Error('The view can only read status')
    return this.request('tools/call',{name,arguments:{}})
  }
  async openLink({url}) {
    if (new URL(url).protocol !== 'https:') throw Error('Expected HTTPS')
    const result = await this.request('ui/open-link',{url})
    if (result?.isError) throw Error('Link unavailable')
  }
}
