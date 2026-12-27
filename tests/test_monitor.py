import sys,json,sqlite3,tempfile,unittest,math
from pathlib import Path
from unittest.mock import patch
BIN=Path(__file__).resolve().parents[1]/'plugin/bin'
sys.path.insert(0,str(BIN))
import worker
from reversal import analyze
from collect import collect,parse,SOURCES
class TestSI(unittest.TestCase):
 def setUp(self):
  self.d=json.loads((BIN/'example.json').read_text())
 def test_two_turns(self):
  r=analyze(self.d)
  self.assertEqual([(e['center'],e['observed_at']) for e in r['events']],[(4,7),(7,10)])
  self.assertAlmostEqual(r['points'][0]['ppl'],math.exp(1.05))
 def test_incomparable(self):
  for k,v in [('stage','changed'),('budget',23),('all_targets_scored',False),('independent_verifier',False),('tokens',0),('total_nll_nats',float('nan')),('receipt',''),('q_margin',0),('t',0)]:
   if k=='q_margin':continue
   packet=json.loads(json.dumps(self.d));packet['checkpoints'][1][k]=v
   with self.assertRaises(ValueError):analyze(packet)
 def test_flat_work(self):
  for row in self.d['checkpoints']:row['verified']=4
  self.assertEqual(analyze(self.d)['events'][0]['kind'],'Loss turn only')
 def test_missing_and_sparse(self):
  self.d['checkpoints']=self.d['checkpoints'][::10]
  self.assertFalse(analyze(self.d)['events'])
  self.d['checkpoints'][0].pop('total_nll_nats')
  with self.assertRaises(ValueError):analyze(self.d)
 def test_dates(self):
  h='<div>Claude 3 March 2024<a href="/a">Read system card</a>Claude 5.6 December 2026<a href="/b">Read system card</a></div>'
  self.assertEqual([(r['title'],r['date'])for r in parse('Anthropic',h.encode())],[('Claude 3','2024-03'),('Claude 5.6','2026-12')])
 def test_revisions_and_outage(self):
  db=sqlite3.connect(':memory:')
  def load(n):
   if n=='OpenAI' and rev==2:raise ValueError('unavailable')
   return [dict(title=str(rev if n=='OpenAI' else 1),url=SOURCES[n])],str(rev)
  for rev in (1,1,2,3,3):collect(db,load)
  self.assertEqual(db.execute('select name,kind from events').fetchall(),[('OpenAI','Revised')])
  self.assertEqual(db.execute('select count(*) from polls where err is not null').fetchone()[0],1)
 def test_watch(self):
  with tempfile.TemporaryDirectory() as t,patch.object(worker,'ROOT',Path(t)):
   p=Path(t)/'checkpoints.json';saved=Path(t)/'series.json'
   self.assertIsNone(worker.watch_data())
   p.write_text(json.dumps(self.d));self.assertIn('blocked',worker.watch_data())
   self.d['synthetic']=False;p.write_text(json.dumps(self.d))
   self.assertIn('Watching',worker.watch_data());previous=saved.read_bytes()
   p.write_text('bad');self.assertIn('blocked',worker.watch_data());self.assertEqual(previous,saved.read_bytes())
