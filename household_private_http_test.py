"""Play local household commerce through public HTTP; no save mutations."""
import tempfile, urllib.request
from pathlib import Path
from federation_test import World, ok, reject
from gcp_discover import discover


def play(c):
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
    cmd('market','list',citizen=mine,good='coal',quantity=2,unitPrice=1,households=True)
    params=dict(citizen=customer,enabled=True,savingsGoal=0,maxHeatPrice=3,privateHeat=True)
    reject(c.command('citizen','set-household-budget',**dict(params,privateHeat='yes')))
    cmd('citizen','set-household-budget',**params)
    cmd('citizen','release',citizen=customer)
    opening=c.fiscal()['money']; before=firm(mine)['revenue']; initial=person(customer)
    cap=discover(c.base)['local']['householdBudget']['privateHeat'];assert cap['scope']=='same-town' and cap['sellerField']=='households'
    for endpoint in ('/citizen','/citizen.js'):
        with urllib.request.urlopen(c.base+endpoint) as r: assert b'budget-private' in r.read()
    for endpoint in ('/market','/market.js'):
        with urllib.request.urlopen(c.base+endpoint) as r: assert b'households' in r.read()
    for i in range(2):
        cmd('clock','advance'); p=person(customer); b=p['householdBudget']; last=b['last']; seller=firm(mine)
        print(f"Week {last['week']}: {last['outcome']}, buyer cash {p['cash']}, seller revenue {seller['revenue']}, seller coal {seller['coal']}, source {last.get('seller')}")
        assert last['outcome']=='heated' and last['seller']==mine and last['price']==1
        assert p['workshop'] is None and not p['controlled'] and seller['revenue']==before+i+1
        assert c.fiscal()['money']==opening
    assert firm(mine)['listing'] is None and person(customer)['worked']==initial['worked']+2
    cmd('citizen','take-control',citizen=customer)
    cmd('citizen','set-household-budget',**dict(params,privateHeat=False))
    cmd('market','list',citizen=mine,good='coal',quantity=1,unitPrice=1,households=True)
    cmd('clock','advance'); assert firm(mine)['revenue']==before+2 and 'seller' not in person(customer)['householdBudget']['last']
    assert c.fiscal()['money']==opening
    return person(customer)


def run():
    with tempfile.TemporaryDirectory() as d:
        a,b=World(Path(d),'steam'),World(Path(d),'electric');a.trust(b);b.trust(a)
        try:
            a.start();b.start();other=b.client.state()
            p=play(a.client);a.restart();assert next(x for x in a.client.state()['citizens'] if x['id']==p['id'])==p
            assert b.client.state()==other
            print('PASS: two autonomous household purchases paid a private producer, no customer business, opt-out, independent peer unchanged, exact persisted restart, money conserved.')
        finally:a.stop();b.stop()

if __name__=='__main__':run()
