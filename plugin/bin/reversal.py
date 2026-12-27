"""Exploratory checkpoint analysis. No inferred SI or intent."""
import math, json, hashlib

FIELDS=('lineage','stage','corpus','tokenizer','scoring','context','task_suite','quality_bar','verifier','budget_unit','budget','protocol')
def num(x):
    if type(x) not in (float,int) or not math.isfinite(x): raise ValueError('Expected a finite number')
    return x

def slope(points,key):
    t=sum(p['t'] for p in points)/len(points)
    return sum((p['t']-t)*p[key] for p in points)/sum((p['t']-t)**2 for p in points)

def analyze(data):
    if not isinstance(data,dict):raise ValueError('Expected a JSON object')
    win=data.get('window',3)
    if type(win)!=int or not 3<=win<=100: raise ValueError('window must be 3 to 100 checkpoints per side')
    dl=num(data.get('loss_margin',0));dq=num(data.get('q_margin',0))
    if min(dl,dq)<0:raise ValueError('Margins must be nonnegative')
    rows=data.get('checkpoints')
    if not isinstance(rows,list) or not 1<=len(rows)<=2000: raise ValueError('Supply 1–2000 ordered checkpoints')
    pts=[];alerts=[];ids=set()
    for row in rows:
        if not isinstance(row,dict):raise ValueError("Expected checkpoint object")
        for k in FIELDS+('id','receipt'):
            if not isinstance(row.get(k),str) and k!='budget':raise ValueError('Missing text field '+k)
            if not str(row[k]).strip():raise ValueError('Empty field '+k)
            if k in FIELDS and row[k]!=rows[0][k]:raise ValueError('Incomparable '+k+' — start a separate series or rescore')
        if row['id'] in ids:raise ValueError('Duplicate checkpoint')
        ids.add(row['id'])
        t=num(row['t']);n=num(row.get('tokens'));nll=num(row.get('total_nll_nats'))
        q=num(row.get('verified'));budget=num(row.get('budget'))
        if pts and t<=pts[-1]['t']:raise ValueError('Time must strictly increase')
        if type(n)!=int or n<=0 or n!=rows[0]['tokens'] or nll<0 or budget<=0 or q<0:raise ValueError('Check token counts, losses and budgets')
        if row.get('all_targets_scored') is not True or row.get('independent_verifier') is not True:
            raise ValueError('Exact reference scores and independent verification required')
        loss=nll/n
        pts.append(dict(t=t,id=row['id'],loss=loss,ppl=math.exp(loss) if loss<709 else None,q=num(q/budget)))
    for i in range(win-1,len(pts)-win+1):
        a=pts[i-win+1:i+1];b=pts[i:i+win]
        l,r,u,v=[num(slope(group,k)) for k in ('loss','q') for group in (a,b)]
        kind=None
        if l < -dl and r>dl:kind='Candidate reversal' if min(u,v)>dq else 'Loss turn only'
        if l > dl and r < -dl:kind='Return to improving prediction'
        if kind and (pts[i]['loss']==(max if l>0 else min)(p['loss'] for p in pts[i-1:i+2])): alerts.append(dict(kind=kind,interval=[pts[i-1]['t'],pts[i+1]['t']],center=pts[i]['t'],observed_at=b[-1]['t'],loss_slopes=[l,r],q_slopes=[u,v]))
    return dict(points=pts,events=alerts,window=win,loss_margin=dl,q_margin=dq,unit=rows[0]['budget_unit'],
                stage=rows[0]['stage'],lineage=rows[0]['lineage'],synthetic=data.get('synthetic') is True,
                digest=hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest(),
                interpretation='Exploratory only. No statistical confirmation, inference of intent or SI verdict. Repeat with a second corpus, independent tasks and frozen controls.')
