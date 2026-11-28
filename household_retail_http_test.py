"""Play local household commerce through public HTTP; no save mutations."""
import tempfile, urllib.request
from pathlib import Path
from federation_test import World, ok, reject
from gcp_discover import discover


def play(c,restart=None):
    def cmd(actor, kind, **kw): return ok(c.command(actor, kind, **kw))
    def person(pid): return next(p for p in c.state()['citizens'] if p['id']==pid)
    def firm(pid): return next(p for p in c.business()['accounts'] if p['owner']==pid)
    mine, customer = 'person-ash', 'person-iron'
    for pid in (mine,customer):
        cmd('citizen','take-control',citizen=pid)
        cmd('citizen','choose-goal',citizen=pid,goal='security')
    cmd('citizen','choose-job',citizen=mine,job='tools')
    cmd('citizen','choose-job',citizen=customer,job='coal')
    cmd('rail','build',a='iron',b='ash',good='coal')
    cmd('rail','build',a='mill',b='ash',good='food')
    cmd('council','invest',a='ash',good='food')
    for _ in range(4): cmd('clock','advance')
    cmd('citizen','travel',citizen=customer,b='ash')
    cmd('citizen','open-workshop',citizen=mine)
    for actor,kind in [('treasury','enable-circular'),('labour','enable')]: cmd(actor,kind)
    for actor in ('employment','business','market'): cmd(actor,'enable')
    cmd('market','specialize',citizen=mine,specialty='mine')
    cmd('citizen','choose-job',citizen=mine,job='workshop')
    cmd('citizen','choose-goal',citizen=customer,goal='security')
    cmd('citizen','rent-home',citizen=customer)
    cmd('citizen','choose-job',citizen=customer,job='tools')
    cmd('clock','advance')
    assert firm(mine)['coal']==2
    policy=dict(citizen=mine,enabled=True,unitPrice=1,maxQuantity=2,keep=2)
    params=dict(citizen=customer,enabled=True,savingsGoal=0,maxHeatPrice=3,privateHeat=True)
    cmd('market','set-retail',**policy)
    cmd('citizen','set-household-budget',**params)
    cmd('citizen','release',citizen=customer)
    opening=c.fiscal()['money']; initial=person(customer)
    assert not firm(mine)['automatic']
    cap=discover(c.base)['local']['householdBudget']['privateHeat']['retail']
    assert cap['profile']=='crossworld-household-retail/1' and cap['householdOnly'] and cap['command']=='set-retail'
    for endpoint in ('/market','/market.js'):
        with urllib.request.urlopen(c.base+endpoint) as r: assert b'retail-enable' in r.read()
    for i in range(1,5):
        cmd('clock','advance'); p=person(customer); seller=firm(mine); last=p['householdBudget']['last']
        print(f"Week {last['week']}: {last['outcome']}, source {last.get('seller')}, revenue {seller['revenue']}, retained coal {seller['coal']}, buyer cash {p['cash']}")
        assert last['seller']==mine and last['outcome']=='heated' and last['price']==1
        assert seller['revenue']==i and seller['coal']>=2 and seller['listing'] is None
        assert p['workshop'] is None and not p['controlled'] and c.fiscal()['money']==opening
        if i==2 and restart: restart()
    assert person(customer)['worked']==initial['worked']+4
    cmd('market','set-retail',**dict(policy,enabled=False))
    cmd('clock','advance');assert firm(mine)['revenue']==4 and not firm(mine)['retail']['enabled']
    assert 'seller' not in person(customer)['householdBudget']['last'] and c.fiscal()['money']==opening
    print('PASS: four replenished household sales, one authorization, retained stock, no buyer business, pause and fixed money.')
    return person(customer)


def run():
    with tempfile.TemporaryDirectory() as d:
        a,b=World(Path(d),'steam'),World(Path(d),'electric');a.trust(b);b.trust(a)
        try:
            a.start();b.start();other=b.client.state()
            p=play(a.client,a.restart);a.restart();assert next(x for x in a.client.state()['citizens'] if x['id']==p['id'])==p
            assert b.client.state()==other
            print('PASS: independent peer untouched; exact persisted restart mid-run and after pause.')
        finally:a.stop();b.stop()

if __name__=='__main__':run()
