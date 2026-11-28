"""Public HTTP walkthrough: producer, retailer and household in an independent world."""
import tempfile, urllib.request
from pathlib import Path
from federation_test import World, ok, reject
from gcp_discover import discover


def play(c,restart=None):
    def cmd(actor,kind,**kw): return ok(c.command(actor,kind,**kw))
    def person(pid): return next(p for p in c.state()['citizens'] if p['id']==pid)
    def firm(pid): return next(b for b in c.business()['accounts'] if b['owner']==pid)
    mine,shop,buyer='person-iron','person-mill','person-ash'
    for pid,job in ((mine,'coal'),(shop,'food'),(buyer,'tools')):
        cmd('citizen','take-control',citizen=pid)
        cmd('citizen','choose-goal',citizen=pid,goal='security')
        cmd('citizen','choose-job',citizen=pid,job=job)
    cmd('rail','build',a='iron',b='mill',good='food')
    cmd('rail','build',a='mill',b='ash',good='food')
    cmd('council','invest',a='mill',good='food')
    for _ in range(8):cmd('clock','advance')
    for pid in (mine,buyer):cmd('citizen','travel',citizen=pid,b='mill')
    for pid in (mine,shop):cmd('citizen','open-workshop',citizen=pid)
    cmd('treasury','enable-circular')
    for actor in ('labour','employment','business','market'):cmd(actor,'enable')
    cmd('market','specialize',citizen=mine,specialty='mine')
    cmd('market','specialize',citizen=shop,specialty='shop')
    cmd('citizen','choose-job',citizen=mine,job='workshop')
    cmd('citizen','choose-job',citizen=shop,job='food')
    cmd('citizen','rent-home',citizen=buyer)
    cmd('citizen','choose-job',citizen=buyer,job='food')
    for _ in range(3):cmd('clock','advance')
    cmd('business','fund',citizen=shop,amount=5)
    cmd('market','list',citizen=mine,good='coal',quantity=6,unitPrice=1)
    retail=dict(citizen=shop,enabled=True,unitPrice=2,maxQuantity=2,keep=0)
    policy=dict(citizen=shop,enabled=True,targetStock=2,maxQuantity=2,maxUnitPrice=1,cashReserve=1)
    cmd('market','set-retail',**retail)
    cmd('market','set-procurement',**policy)
    cmd('citizen','set-household-budget',citizen=buyer,enabled=True,savingsGoal=0,maxHeatPrice=3,privateHeat=True)
    cmd('citizen','release',citizen=buyer)
    cmd('citizen','release',citizen=shop)
    opening=c.fiscal()['money'];cap=discover(c.base)['local']['householdBudget']['privateHeat']['retail']['shop']
    assert cap['profile']=='crossworld-shopkeeper/1' and cap['command']=='set-procurement'
    for endpoint in ('/market','/market.js'):
        with urllib.request.urlopen(c.base+endpoint) as r:assert b'shop-enable' in r.read()
    for i in range(1,6):
        cmd('clock','advance');b=firm(shop);m=firm(mine);p=person(buyer)
        print(f"Week {c.state()['turn']}: household {p['householdBudget']['last']['outcome']}, supplier revenue {m['revenue']}, shop cash {b['cash']}, inputs {b['inputs']}, revenue {b['revenue']}, coal {b['coal']}")
        assert p['householdBudget']['last']['seller']==shop and p['workshop'] is None
        assert b['revenue']==2*i and b['inputs']==i+1 and b['cash']==4+i and b['coal']==1
        assert b['contributed']==5 and b['batches']==0 and b['tools']==0 and m['revenue']==i+1
        assert c.fiscal()['money']==opening and not person(shop)['controlled']
        if i==2 and restart:restart()
    cmd('citizen','take-control',citizen=shop)
    cmd('market','set-procurement',**dict(policy,enabled=False))
    cmd('business','withdraw',citizen=shop,amount=4)
    assert firm(shop)['cash']==5 and firm(shop)['withdrawn']==4
    cmd('market','set-retail',**dict(retail,enabled=False))
    cmd('clock','advance')
    assert firm(shop)['revenue']==10 and firm(shop)['inputs']==6 and c.fiscal()['money']==opening
    print('PASS: five recurring retail sales, six real wholesale units, four cash withdrawn, zero manufactured goods, no automatic personal funding.')


def run():
    with tempfile.TemporaryDirectory() as d:
        a,b=World(Path(d),'steam'),World(Path(d),'electric');a.trust(b);b.trust(a)
        try:
            a.start();b.start();other=b.client.state();play(a.client,a.restart);a.restart();assert b.client.state()==other
            print('PASS: exact persisted restart; independent peer unchanged.')
        finally:a.stop();b.stop()

if __name__=='__main__':run()
