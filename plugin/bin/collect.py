from html.parser import HTMLParser
import hashlib, re, datetime, json, http.client, time
from urllib.parse import urljoin,urlsplit
from xml.etree import ElementTree as ET
from email.utils import parsedate_to_datetime
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
SOURCES={
 'OpenAI':'https://deploymentsafety.openai.com/',
 'Anthropic':'https://www.anthropic.com/system-cards',
 'DeepMind':'https://deepmind.google/models/model-cards/',
 'OpenAI News':'https://openai.com/news/rss.xml',
 'DeepMind News':'https://deepmind.google/blog/rss.xml',
 'Anthropic News':'https://www.anthropic.com/news',
 'Loss study':'https://www.anthropic.com/research/measuring-capabilities-pacing-frontier'}
HOSTS={'www.anthropic.com','anthropic.com','assets.claude.com','deploymentsafety.openai.com','deepmind.google','ai.google.dev','storage.googleapis.com','openai.com','www.openai.com'}
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
def clean(s):return ' '.join(s.split())[:225]
def safe(url):
    p=urlsplit(url)
    return p.scheme=='https' and p.hostname in HOSTS and p.username is None and p.password is None and not any(ch in url for ch in '\r\n\\')
class Read(HTMLParser):
    def __init__(self):
        super().__init__();self.links=[];self.labels=[];self.words=[];self.anchor=None;self.skip=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag in ('script','style'):self.skip=True
        if tag=='a':self.anchor=(a.get('href',''),len(self.words))
        if 'aria-label' in a:self.labels.append(a['aria-label'] or '')
    def handle_data(self,s):
        if not self.skip and s.strip():self.words.append(s.strip())
    def handle_endtag(self,tag):
        if tag in ('script','style'):self.skip=False
        if tag=='a' and self.anchor:
            url,i=self.anchor;self.anchor=None
            self.links.append((url,clean(' '.join(self.words[i:])),clean(' '.join(self.words[max(0,i-6):i]))))
MONTHS='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
def date(s):
    m=re.search(r'(?:(\d{1,2}) )?([A-Z][a-z]{2})[a-z]* (?:(\d{1,2}), )?(20\d\d)',s)
    if not m or m[2] not in MONTHS:return ''
    return '%s-%02d'%(m[4],MONTHS.index(m[2])+1)+('-%02d'%int(m[1] or m[3]) if m[1] or m[3] else '')
def parse(name,raw):
    base=SOURCES[name];rows=[]
    if name in ('OpenAI News','DeepMind News'):
        if b'<!DOCTYPE' in raw.upper():raise ValueError('Unsupported feed')
        for i in ET.fromstring(raw).findall('./channel/item')[:80]:
            url=i.findtext('link') or '';title=clean(i.findtext('title') or '')
            if safe(url) and title:rows.append(dict(title=title,url=url,date=parsedate_to_datetime(i.findtext('pubDate')).date().isoformat()))
    else:
        h=Read();h.feed(raw.decode('utf-8'))
        if name=='Loss study':
            series={'Released models':'OpenAI','Unreleased internal model':'OpenAI','Internal models':'Anthropic','Released, lowest loss so far':'Anthropic','Other released models':'Anthropic'}
            for label in h.labels:
                m=re.fullmatch(r'(.+?) · (.+): ([0-9]+[.][0-9]+) ([A-Z][a-z]{2} 20\d\d)',label)
                if not m or m[1] not in series:continue
                rows.append(dict(title=clean(m[2]),url=base,date=date(m[4]),lab=series[m[1]],value=float(m[3]),internal='internal' in m[1].lower(),label=label))
            if {r['lab'] for r in rows}!={'Anthropic','OpenAI'}:raise ValueError('Missing lab series')
        else:
            for href,txt,prior in h.links:
                url=urljoin(base,href).replace('http://anthropic.com/','https://anthropic.com/')
                if not safe(url):continue
                if name=='Anthropic News':
                    if not re.fullmatch('/news/[a-z0-9-]{10,}',href) or len(txt)<12 or href in ('/news/announcements','/news/partnerships') or any(row['url']==url for row in rows):continue
                    title=txt if len(txt)<120 else href[6:].replace("-"," ").capitalize()
                    stamp=''
                elif name=='OpenAI':
                    if not re.match(r'^[A-Z][a-z]+ \d+, 20\d\d',txt):continue
                    title=re.sub('^.*?20[0-9]{2} *','',txt);stamp=date(txt)
                else:
                    if txt.lower()!=('read system card' if name=='Anthropic' else 'view model card'):continue
                    field=re.split('Read system card|View model card|Link to model card|System card',prior)[-1].strip()
                    field=re.sub('^(Published or updated date|Date) ','',field)
                    stamp=date(field) if name=="DeepMind" else date(" ".join(field.split()[-2:]))
                    title=field.rsplit(' ',2)[0] if name=='Anthropic' and stamp else re.sub(r'\s+(?:Updated |Published )?(?:\d{1,2} )?[A-Z][a-z]+ 20\d\d.*$','',field).strip()
                if title:rows.append(dict(title=title,url=url,date=stamp))
    if len(rows)<2:raise ValueError('Index changed or incomplete')
    return rows
def fetch(url):
    target=urlsplit(url)
    if not safe(url) or url not in SOURCES.values():
        raise ValueError('Unexpected source')
    connection=http.client.HTTPSConnection(target.hostname, timeout=23)
    try:
        connection.request('GET', target.path or '/',headers={'User-Agent':'SI-Monitor/0.1.2'})
        with connection.getresponse() as response:
            if response.status!=200:
                raise ValueError('Source HTTP '+str(response.status))
            raw=response.read(6000001)
            if len(raw)>6000000:
                raise ValueError('Source too large')
            return raw
    finally:
        connection.close()

def get(name):
    try:
        raw=fetch(SOURCES[name])
    except (OSError,http.client.HTTPException):
        time.sleep(1)
        raw=fetch(SOURCES[name])
    return parse(name,raw),hashlib.sha256(raw).hexdigest()
def key(r):
    return json.dumps([r['lab'],r['title'],r['date'],r['internal']]) if 'lab'in r else r['url']
def collect(db,load=get):
    db.executescript('''CREATE TABLE IF NOT EXISTS polls (id INTEGER PRIMARY KEY, name TEXT, at TEXT, digest TEXT, err TEXT, payload TEXT);
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, poll INTEGER, name TEXT, at TEXT, kind TEXT, item TEXT, previous TEXT);''')
    with ThreadPoolExecutor(max_workers=5) as pool:
        fs={n:pool.submit(load,n) for n in SOURCES}
        for name,f in fs.items():
            prev=db.execute('select payload from polls where name=? and err is null order by id desc limit 1',(name,)).fetchone()
            old={key(r):r for r in json.loads(prev[0])} if prev else {}
            try:
                rows,digest=f.result()
                cur={key(r):r for r in rows}
                if len(cur)<len(old)*.7:raise ValueError('Index shrank unexpectedly. Review source.')
                if name=='Loss study' and len(cur)!=len(rows):raise ValueError('Ambiguous loss labels')
            except Exception as e:
                db.execute('insert into polls(name,at,err) values(?,?,?)',(name,now(),str(e)[:185]));continue
            at=now()
            poll=db.execute('insert into polls(name,at,digest,payload) values(?,?,?,?)',(name,at,digest,json.dumps(list(cur.values())))).lastrowid
            if prev:
                for k in sorted(old.keys()|cur.keys()):
                    if old.get(k)==cur.get(k):continue
                    # A parser correction to identical upstream bytes is not a new publication.
                    if k in old and k in cur and db.execute("select digest from polls where name=? and err is null and id<? order by id desc limit 1",(name,poll)).fetchone()[0]==digest:continue
                    kind='Added' if k not in old else 'Left index' if k not in cur else 'Revised'
                    db.execute('insert into events(poll,name,at,kind,item,previous) values(?,?,?,?,?,?)',(poll,name,at,kind,json.dumps(cur.get(k) or old[k]),json.dumps(old.get(k))))
    db.commit()
