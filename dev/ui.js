import {App} from '@modelcontextprotocol/ext-apps'
let data,tab=0,lab='OpenAI',feed='All',mode='Latest',example=true,sparse=false,record=false,app
const $=x=>document.querySelector(x),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const when=s=>s?new Date(s).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—'
const toggle=(v,t)=>'<button data-choice="'+esc(v)+'" aria-pressed="'+(t===v)+'">'+esc(v)+'</button>'
function plot(rows,curve,key='v',events=[]){
 if(!rows.length)return '<p>No observations yet.</p>'
 let ys=rows.map(r=>r[key]),low=Math.min(...ys),high=Math.max(...ys),pad=(high-low)*.1||.05
 let min=low-pad,max=high+pad,x=t=>66+481*((t-rows[0].t)/(rows.at(-1).t-rows[0].t||1)),y=v=>165-143*(v-min)/(max-min)
 let out='<svg class="figure" viewBox="0 0 580 203" role="img" aria-label="Trend chart. Data below.">'
 for(let i=0;i<4;i++){let val=min+(max-min)*i/3,h=y(val);out+='<path d="M66 '+h+'H547" stroke="#e8e0d8"/><text x="60" y="'+(h+5)+'" text-anchor="end">'+Number(val.toPrecision(3))+'</text>'}
 if(!record&&!sparse)for(const event of events.slice(0,30)){
 const [l,r]=event.interval.map(x)
 out+='<rect x="'+l+'" y="17" width="'+(r-l)+'" height="153" fill="'+(event.kind.startsWith('Return')?'#186854':'#a6410d')+'" opacity=".08"/><path d="M'+x(event.center)+' 17v153" stroke="#996d52" stroke-dasharray="3 4"><title>'+esc(event.kind)+'</title></path>'
 }
 let best=Infinity,d=''
 for(let r of rows){if(curve==='step'&&r.internal)continue
 best=Math.min(best,r[key]);let v=curve==='step'?best:r[key]
 d+=(d?(curve==='step'?' H':' L'):'M')+x(r.t)+(curve==='step'&&d?' V':' ')+y(v)}
 out+='<path d="'+d+'" fill="none" stroke="'+(key==='q'?'#186854':'#a6410d')+'" stroke-width="2.7" '+(curve==='step'?'stroke-dasharray="6 5"':'')+'/>'
 rows.forEach((r,i)=>{let a=x(r.t),b=y(r[key]);out+='<circle cx="'+a+'" cy="'+b+'" r="4.5" stroke="#34231c" fill="'+(r.internal?'white':'#34231c')+'" stroke-width="2"><title>'+esc(r.title)+' · '+esc(r.date)+' · '+r[key]+'</title></circle>'
 if(i===0||i===rows.length-1||i===Math.floor(rows.length/2)&&Math.min(a-66,547-a)>85)out+='<text x="'+a+'" y="193" text-anchor="'+(i===0?'start':i===rows.length-1?'end':'middle')+'">'+esc(r.date)+'</text>'})
 return out+'</svg>'
}
function watch(){
 const ok=data.sources.filter(s=>!s.error).length,all=data.sources.filter(s=>s.name!=='Loss study').flatMap(s=>s.rows.map(r=>({...r,source:s.name}))).sort((a,b)=>b.date.localeCompare(a.date))
 let filters=['All','OpenAI','Anthropic','DeepMind']
 $('main').innerHTML='<div class="tiles">'+[['Source health',ok+' / 7','Successful checks'],['Lab loss',losses().length,'Reported points'],['Changes',data.events.length+(data.events.length===150?'+':''),'Since baseline']].map(([k,n,desc])=>'<div class="tile"><small>'+k+'</small><strong>'+n+'</strong><span class="dim">'+desc+'</span></div>').join('')+'</div><div class="grid"><article><div class="spread"><h2>Frontier watch</h2><select aria-label="Filter publications">'+['Latest','Changes','Cards','News'].map(v=>'<option '+(mode===v?'selected':'')+'>'+v+'</option>').join('')+'</select></div><div class="tabs">'+filters.map(k=>toggle(k,feed)).join('')+'</div><input type="search" placeholder="Search titles…" aria-label="Search titles"><div class="list" id="list"></div></article><aside><div><small>Field Notes 33</small><h3>Can we see a reversal?</h3><p>Public releases mix model versions. We need matched checkpoints and independently verified work to test Dante’s hypothesis.</p></div><button class="primary" data-tab="2">Explore the test →</button><hr><div><small>Source health</small>'+data.sources.map(s=>'<div class="lab"><a href="'+esc(s.url)+'" target="_blank" rel="noreferrer">'+esc(s.name)+' ↗</a><span class="'+(s.error?'err':'light')+'">'+(s.error?'Check failed':s.rows.length+' items')+'</span></div>'+(s.error?'<div class="err">'+esc(s.error)+' · Last good '+when(s.at)+'</div>':'')).join('')+'</div><p class="meta">Checks every 6 hours while signed in on this Mac. '+(data.next?'Next expected around '+when(data.next):'No check scheduled.')+'</p></aside></div>'
 function update(){
 let entries=(mode==='Changes'?data.events.map(e=>({...e.item,source:e.source,kind:e.kind,at:e.at,previous:e.previous})):all).filter(r=>(feed==='All'||(r.lab||r.source).startsWith(feed))&&(mode!=='Cards'||!r.source.includes('News'))&&(mode!=='News'||r.source.includes('News'))&&r.title.toLowerCase().includes($('input').value.toLowerCase()))
 $('#list').innerHTML=entries.map(r=>'<a class="entry" target="_blank" rel="noreferrer" href="'+esc(r.url)+'"><small>'+esc(r.kind? r.kind+' · '+when(r.at)+' · ':'')+esc(r.source)+'</small><strong>'+esc(r.title)+' ↗</strong><div class="meta">'+esc(r.date||'No date extracted')+(r.value!=null?' · loss '+esc(r.value):'')+(r.previous&&r.kind==='Revised'?' · previously '+esc(r.previous.value??r.previous.title)+' '+esc(r.previous.date):'')+'</div></a>').join('')||'<p>'+(mode==='Changes'?'No matching changes. The first successful poll establishes a baseline.':'No matching headlines.')+'</p>'
 }
 $('select').onchange=e=>{mode=e.target.value;update()};$('input').oninput=update;update()
}
function losses(){return data.sources.find(s=>s.name==='Loss study')?.rows||[]}
function labs(){
 let pts=losses().filter(r=>r.lab===lab).map(r=>({...r,v:r.value,t:Date.parse(r.date+'-01')})).sort((a,b)=>a.t-b.t||a.v-b.v)
 $('main').innerHTML='<div class="grid"><article><small>Figure 1 · Lower is better</small><h2>Pretraining loss</h2><div class="tabs">'+['OpenAI','Anthropic'].map(k=>toggle(k,lab)).join('')+'</div>'+plot(pts,'step')+'<div class="legend"><span>● Released</span><span>○ Internal</span><b>– – Best released to date</b></div><p class="note">Each lab uses its own scale. Dates are reported to the month. The line shows the record, including months when it didn’t change.</p><details><summary>Inspect '+pts.length+' observations</summary>'+pts.map(r=>'<p class="entry">'+esc(r.label)+'</p>').join('')+'</details></article><aside><small>Measurement limits</small><h3>What can the record hide?</h3><p>A release can score worse than the previous one without changing the best score. These observations alone cannot identify a reversal within one evolving model.</p><a href="https://www.anthropic.com/research/measuring-capabilities-pacing-frontier" target="_blank" rel="noreferrer">Read the source comparison ↗</a><button data-tab="2">Try matched checkpoints →</button></aside></div>'
}
function dante(){
 let a=example?data.example:data.series
 if(!a){$('main').innerHTML='<article><small>Private checkpoints</small><h2>Bring your own measurements</h2><p>Ask your agent to set up Dante’s Reversal. You’ll need frozen human text, the loss of every actual reference token, saved versions and independently verified results at matched budgets.</p><p class="note">Use <code>testsi analyze checkpoints.json</code> locally. Keep raw text and source code out of the packet.</p><button data-example>Try the simulation</button></article>';return}
 let best=Infinity,pts=a.points.map(p=>{best=Math.min(best,p.loss);return {...p,title:p.id,date:String(p.t),v:record?best:p.loss}}).filter((p,i)=>!sparse||i===0||i===a.points.length-1)
 $('main').innerHTML='<div class="grid"><article><div class="spread"><small>'+(example?'Simulation · invented values':'Imported · exploratory')+'</small><button data-example>'+(example?'My checkpoints':'Simulation')+'</button></div><h2>Dante’s Reversal</h2><p>'+esc(a.lineage)+' · '+esc(a.stage)+'</p><div class="tabs"><label><input id="record" type="checkbox" '+(record?'checked':'')+'> Best loss only</label> &nbsp; <label><input id="sparse" type="checkbox" '+(sparse?'checked':'')+'> Endpoints only</label></div><b>Human-text loss · nats per token</b>'+plot(pts,'line','v',a.events)+'<b>Verified outcomes per '+esc(a.unit)+'</b>'+plot(pts,'line','q',a.events)+'<p class="meta">Observation time in supplied units. Shading marks candidate turns on unfiltered plots.</p><details><summary>Inspect all '+a.points.length+' checkpoints</summary>'+a.points.map(p=>'<div class="entry">'+esc(p.id)+' · t '+p.t+' · loss '+p.loss.toPrecision(4)+' · perplexity '+(p.ppl?.toPrecision(4)??'out of range')+' · Q '+p.q.toPrecision(4)+'</div>').join('')+'</details></article><aside><small>Full observations · '+a.window+' points per side</small><h3>'+(record||sparse?'Filtering can hide a turn.':'What changed?')+'</h3>'+(a.events.map(e=>'<div class="note"><b>'+esc(e.kind)+'</b><p>Interval '+e.interval.join(' – ')+' · seen by '+e.observed_at+'</p><p class="meta">Loss slopes '+e.loss_slopes.map(x=>x.toPrecision(3)).join(' → ')+'<br>Q slopes '+e.q_slopes.map(x=>x.toPrecision(3)).join(' → ')+'</p></div>').join('')||'<p>No qualifying turn at the selected margins. This does not establish safety.</p>')+'<hr><b>What else could explain it?</b><p>Specialization, forgetting, changed training objectives or ordinary recovery. A second turn alone tells us nothing about intent.</p><p>'+esc(a.interpretation)+'</p></aside></div>'
 $('#record').onchange=e=>{record=e.target.checked;dante()};$('#sparse').onchange=e=>{sparse=e.target.checked;dante()}
}
function render(){
 document.querySelectorAll('nav button').forEach((el,i)=>el.setAttribute('aria-pressed',i===tab))
 let status=data.status;if(data.checked&&status==='Monitoring'&&Date.now()-Date.parse(data.checked)>23400000)status='Overdue'
 $('#state').textContent=status;$('#state').className='status '+(status==='Monitoring'?'light':'err')
 $('#checked').textContent='Last poll · '+when(data.checked)
 $('#msg').textContent=[data.watch,...data.sources.filter(s=>s.error).map(s=>s.name+' unavailable. Showing saved data where available.')].filter(Boolean).join(' ')
 ;[watch,labs,dante][tab]()
}
function accept(result){
 let d=result?._meta?.dashboard
 if(!d){$('#msg').textContent=result?.content?.[0]?.text||'Refresh to load the latest saved report.';return}
 if(!data&&d.series)example=false;data=d;render()
}
document.onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 if(b.dataset.tab!=null){tab=Number(b.dataset.tab);if(data)render()}
 if(b.dataset.choice!=null){if(tab===0)feed=b.dataset.choice;else lab=b.dataset.choice;render()}
 if(b.hasAttribute('data-example')){example=!example;dante()}
}
$('#reload').onclick=async()=>{
 if(!app){location.reload();return}
 $('#reload').disabled=true
 try{accept(await app.callServerTool({name:'si_status',arguments:{}}))}catch(e){$('#msg').textContent=e.message}finally{$('#reload').disabled=false}
}
if(window.SNAPSHOT){data=window.SNAPSHOT;example=!data.series;render()}
else{
 app=new App({name:'SI Monitor',version:'0.1.1'})
 app.ontoolresult=accept
 app.connect().catch(e=>$('#msg').textContent=e.message)
 document.addEventListener('click',e=>{let a=e.target.closest('a');if(a){e.preventDefault();app.openLink({url:a.href}).catch(()=>$('#msg').textContent=a.href)}})
}
