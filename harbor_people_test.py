"""Real HTTP tests of personal agency, planning, accounting, and discovery."""
import json
import tempfile
import urllib.request
from pathlib import Path
from harbor_test import Harbor
from federation_test import World, ok, reject
from gcp_discover import discover

ROOT = Path(__file__).resolve().parent

def command(c, action, **fields):
    return c.command('cooperative', action, **fields)

def person(c, action, resident='crew-1', **fields):
    return c.command('resident', action, resident=resident, **fields)

def invariant(s):
    people=s['people']; baseline=s['individualHistory']; n=s['week']-baseline['sinceWeek']
    assert len(people)==len({p['id'] for p in people})==s['crew']==4
    assert s['allocation']=={j:sum(p['job']==j for p in people) for j in ('fish','salvage','forge')}
    assert sum(p['meals'] for p in people)+baseline['priorMeals']==s['fed']
    assert sum(p['missed'] for p in people)+baseline['priorMissed']==s['shortages']
    assert all(p['weeks']==p['meals']+p['missed']==n and p['hunger']>=0 for p in people)
    assert all(v>=0 for v in s['stock'].values())
    events=[e for e in s['events'] if e['type']=='cooperative.week' and e['week']>baseline['sinceWeek']]
    for e in events:
        outcomes=e['residents'].values()
        assert sum(p['ate'] for p in outcomes)==e['meals']
        assert sum(p['produced'] for p in outcomes if p['job']=='fish')==e['catch']
        assert sum(p['produced'] for p in outcomes if p['job']=='forge')==e['forged']
    assert sum(p['produced'] for p in people)==sum(p['produced'] for e in events for p in e['residents'].values())


def run():
    with tempfile.TemporaryDirectory() as directory:
        tmp=Path(directory); worlds=[]
        def make(name):
            path=tmp/name; path.mkdir(); w=Harbor(path); worlds.append(w); return w
        a,b,legacy,auto,control=[make(n) for n in ('a','b','legacy','auto','control')]
        steam=World(tmp,'steam'); worlds.append(steam)
        try:
            for w in (a,b,auto,control,steam): w.start()
            # Discovery from different engines, no peer pinning or command side effects.
            for w,expected,role,settlement in [(a,'harbor-local/1','resident','haven'),(steam,'crossworld-local/4','citizen','iron')]:
                before=w.client.state(); m=discover(w.client.base)
                assert m['authority']==w.id and m['local']['profile']==expected
                assert role in [r['id'] for r in m['local']['roles']]
                assert settlement in [t['id'] for v in m['worlds'] for t in v['settlements']]
                assert m['federation']['profile']=='gcp-federation/1' and w.client.state()==before
            with urllib.request.urlopen(a.client.base+'/resident') as response:
                assert b'Life in Haven' in response.read()
            assert next(r for r in discover(a.client.base)['local']['roles'] if r['id']=='resident')['page']=='/resident'
            print('PASS: read-only cross-engine capability discovery')
            for w in (a,b):
                c=w.client; ok(command(c,'allocate',allocation={'fish':0,'salvage':0,'forge':4}))
                for _ in range(3): ok(command(c,'tick'))
                assert c.state()['stock']['food']==0
            c=a.client; reject(person(c,'choose-job',job='fish')); ok(person(c,'take-control'))
            ok(person(c,'choose-job',job='fish',command_id='change-job')); before=c.state()
            assert person(c,'choose-job',job='fish',command_id='change-job')['ok'] and c.state()==before
            reject(person(c,'choose-job',job='salvage',command_id='change-job')); reject(command(c,'allocate',allocation={'fish':0,'salvage':0,'forge':4})); assert c.state()==before
            for w in (a,b): ok(command(w.client,'tick')); invariant(w.client.state())
            fed=lambda w:w.client.state()['events'][-1]['meals']
            assert fed(a)==3 and fed(b)==0
            print(f'PASS: identical depleted food stores, individual fisher feeds {fed(a)} vs {fed(b)} in week four')
            a.restart(); assert c.state()['people'][0]['controlled']; ok(person(c,'release')); ok(command(c,'allocate',allocation={'fish':0,'salvage':0,'forge':4}))
            # Autonomous plan protects meals even if a resident chooses to forge.
            for w in (auto,control):
                ok(command(w.client,'allocate',allocation={'fish':0,'salvage':0,'forge':4}))
                ok(person(w.client,'take-control'))
            c=auto.client; ok(command(c,'set-planning',planning='autonomous'))
            for _ in range(60):
                before=c.state(); ok(command(c,'tick')); s=c.state(); assert s['people'][0]['job']=='forge' and s['people'][0]['controlled']; invariant(s)
                e=s['events'][-1]; assert s['stock']['food']==before['stock']['food']+e['catch']-e['meals']
                assert s['stock']['coal']==before['stock']['coal']+s['allocation']['salvage']-2*(e['forged']//3)
                assert s['stock']['tools']==before['stock']['tools']+e['forged']
                ok(command(control.client,'tick'))
            assert c.state()['shortages']==0 and control.client.state()['fed']==12
            print(f"PASS: autonomous cooperative with one fixed forge worker: {c.state()['fed']}/240 meals, unchanged manual forge allocation {control.client.state()['fed']}/240 meals over 60 weeks")
            auto.restart(); ok(person(c,'release')); ok(command(c,'tick')); invariant(c.state())
            # A fully controlled crew cannot be reassigned even when hungry.
            c=b.client
            for i in range(1,5): ok(person(c,'take-control',resident=f'crew-{i}'))
            ok(command(c,'set-planning',planning='autonomous')); ok(command(c,'tick')); s=c.state()
            assert s['allocation']=={'fish':0,'salvage':0,'forge':4} and s['events'][-1]['meals']==0; invariant(s)
            # Genuine old-engine fixture, only its authority fingerprint replaced.
            old=json.loads((ROOT/'fixtures/harbor-v6-save.json').read_text()); old['authority']=legacy.id
            legacy.save.write_text(json.dumps(old)); legacy.start(); s=legacy.client.state()
            assert all(s[k]==v for k,v in old.items()) and s['individualHistory']=={'sinceWeek':4,'priorMeals':12,'priorMissed':4}
            assert all(p['weeks']==0 for p in s['people']) and s['planning']=='manual'
            assert command(legacy.client,'tick',command_id='old-week-3')==old['receipts']['old-week-3']['response']; assert legacy.client.state()==s
            ok(command(legacy.client,'tick')); invariant(legacy.client.state()); legacy.restart()
            print('PASS: genuine v0.6 save, historical totals and receipts retained, no invented personal history, persistent upgrade')
        finally:
            for w in worlds: w.stop()

if __name__=='__main__': run()
