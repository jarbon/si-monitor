import os,sys,sqlite3,json,plistlib,subprocess,fcntl,datetime,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from collect import SOURCES,collect,now
from reversal import analyze
os.umask(0o077)
BIN=Path(__file__).resolve().parent
HOME=Path.home()
ROOT=HOME/'Library/Application Support/SI Monitor'
LABEL='com.testerssi.monitor'
AGENT=HOME/'Library/LaunchAgents'/(LABEL+'.plist')
DOMAIN='gui/'+str(os.getuid())
TARGET=DOMAIN+'/'+LABEL
PERIOD=21600
def atomic(p,b):
    tmp=p.with_suffix('.tmp')
    tmp.write_bytes(b);tmp.replace(p)
def sync():
    dest=ROOT/'engine';dest.mkdir(exist_ok=True)
    for f in ('worker.py','collect.py','reversal.py','view.html','dashboard.js','example.json'):
        if BIN!=dest:atomic(dest/f,(BIN/f).read_bytes())
def active():
    return subprocess.run(['/bin/launchctl','print',TARGET],capture_output=True).returncode==0
def launch():
    AGENT.parent.mkdir(parents=True,exist_ok=True)
    plist=dict(Label=LABEL,ProgramArguments=['/usr/bin/python3','-I',str(ROOT/'engine/worker.py'),'tick'],
               StartInterval=PERIOD,RunAtLoad=True,ProcessType='Background',
               StandardErrorPath=str(ROOT/'worker.log'))
    # Isolated Python excludes the script directory. Load only our installed modules.
    atomic(AGENT,plistlib.dumps(plist))
    if not active():
        try:subprocess.run(['/bin/launchctl','bootstrap',DOMAIN,str(AGENT)],check=True)
        except Exception:
            AGENT.unlink(missing_ok=True)
            raise
def watch_data():
    # Only a deliberately placed regular file in our private directory.
    p=ROOT/'checkpoints.json'
    if p.is_symlink():return 'Import blocked. Use a regular file, not a symbolic link.'
    if not p.is_file():return None
    try:
        if p.stat().st_size>4_000_000:raise ValueError('File too large')
        result=analyze(json.loads(p.read_text()))
        if result['synthetic']:raise ValueError('Simulation data cannot replace a real series')
        prev=ROOT/'series.json'
        if not prev.exists() or json.loads(prev.read_text())['digest']!=result['digest']:
            atomic(prev,json.dumps(result,allow_nan=False).encode())
        return 'Watching checkpoints.json'
    except Exception as e:
        return 'Import blocked. '+str(e)[:140]+' Showing the last valid series, if available.'
def state(db):
    sources=[];events=[];last=None
    if db.execute("select count(*) from sqlite_master where name='polls'").fetchone()[0]:
        for name,url in SOURCES.items():
            attempt=db.execute('select at,err from polls where name=? order by id desc limit 1',(name,)).fetchone()
            good=db.execute('select at,payload,digest from polls where name=? and err is null order by id desc limit 1',(name,)).fetchone()
            if attempt:last=max(last or '',attempt[0])
            sources.append(dict(name=name,url=url,at=good[0] if good else None,error=attempt[1] if attempt else 'Not checked',rows=json.loads(good[1]) if good else [],digest=good[2] if good else None))
        for i,n,at,k,r,p in db.execute('select id,name,at,kind,item,previous from events order by id desc limit 150'):
            events.append(dict(id=i,source=n,at=at,kind=k,item=json.loads(r),previous=json.loads(p)))
    enabled=active()
    latest=datetime.datetime.fromisoformat(last) if last else None
    nextcheck=(latest+datetime.timedelta(seconds=PERIOD)).isoformat() if latest and enabled else None
    health='Stopped' if not enabled else 'Waiting' if not latest else 'Overdue' if (datetime.datetime.now(datetime.timezone.utc)-latest).total_seconds()>PERIOD+1800 else 'Partial' if any(s['error'] for s in sources) else 'Monitoring'
    saved=ROOT/'series.json'
    watch_file=ROOT/'watch-status.txt'
    return dict(watch=watch_file.read_text() if watch_file.exists() else None,status=health,checked=last,next=nextcheck,sources=sources,events=events,
                file=str(ROOT/'dashboard.html'),example=analyze(json.loads((BIN/'example.json').read_text())),
                series=json.loads(saved.read_text()) if saved.exists() else None)
def write_view(s):
    view=(BIN/'view.html').read_text().replace('APP_JS',(BIN/'dashboard.js').read_text(),1)
    atomic(ROOT/'dashboard.html',view.replace('<!--SNAPSHOT-->','<script>window.SNAPSHOT='+json.dumps(s).replace('<',r'\u003c')+'</script>').encode())
def run(cmd,packet=None):
    ROOT.mkdir(parents=True,exist_ok=True)
    with (ROOT/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        db=sqlite3.connect(ROOT/'monitor.sqlite')
        if cmd=='stop':
            if active():subprocess.run(['/bin/launchctl','bootout',TARGET],check=True)
            AGENT.unlink(missing_ok=True)
            if active():raise RuntimeError('Could not verify shutdown')
        if cmd=='monitor':
            sync();launch()
        if cmd in ('tick','monitor','refresh'):
            if cmd=='tick' and not AGENT.exists():return
            before=state(db)
            last=before['checked']
            if cmd=='refresh' or (cmd=='monitor' and before['status']=='Partial') or not last or (datetime.datetime.now(datetime.timezone.utc)-datetime.datetime.fromisoformat(last)).total_seconds()> 90:
                collect(db)
            watched=watch_data()
            atomic(ROOT/'watch-status.txt',(watched or '').encode())
        if cmd=='analyze':
            result=analyze(packet)
            if (ROOT/'checkpoints.json').exists():raise ValueError('A watched checkpoints.json is active. Update that file or move it out of the SI Monitor folder first.')
            if not result['synthetic']:
                atomic(ROOT/'series.json',json.dumps(result).encode())
            else:return result
        s=state(db)
        write_view(s)
        return s
if __name__=='__main__':
    cmd=sys.argv[1] if len(sys.argv)>1 else 'status'
    if cmd not in ('monitor','tick','stop','refresh','status','analyze','example','open'):sys.exit('Use monitor | status | refresh | stop | open | example | analyze FILE')
    try:
        if cmd=='example':s=analyze(json.loads((BIN/'example.json').read_text()))
        else:s=run(cmd,json.load(sys.stdin if len(sys.argv)<3 or sys.argv[2]=='-' else open(sys.argv[2])) if cmd=='analyze' else None)
        if cmd=='open':subprocess.run(['/usr/bin/open',s['file']],check=True)
        if s and os.environ.get('SI_JSON')!='1' and 'status' in s:
            print(s['status'], '·',s['checked'],'·',len(s['events']),'recent changes')
            for a in s['sources']:print(a['name'],a['error'] or len(a['rows']))
            if s.get('watch'):print(s['watch'])
            for e in s['events'][:5]:print(e['kind'],e['source'],e['item']['title'])
            print(s['file'])
            if cmd=='analyze':print(json.dumps(s['series']['events'],indent=2))
        elif s:print(json.dumps(s,ensure_ascii=False,allow_nan=False))
    except Exception as e:sys.exit(str(e))
