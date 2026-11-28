"""Live voluntary retailer freight, settlement and an independently operated world."""
import tempfile
from pathlib import Path
from federation_test import World, ok, reject
from gcp_discover import discover


def play(c, restart=lambda:None):
    def cmd(actor,kind,**kw): return ok(c.command(actor,kind,**kw))
    def firm(pid): return next(b for b in c.business()['accounts'] if b['owner']==pid)
    def person(pid): return next(p for p in c.state()['citizens'] if p['id']==pid)
    mine,shop,buyer='person-iron','person-mill','person-ash'
    for pid,job in ((mine,'coal'),(shop,'food'),(buyer,'tools')):
        cmd('citizen','take-control',citizen=pid)
        cmd('citizen','choose-goal',citizen=pid,goal='security')
        cmd('citizen','choose-job',citizen=pid,job=job)
    for t in ('iron','ash'):cmd('rail','build',a='mill',b=t,good='food')
    cmd('council','invest',a='mill',good='food')
    for _ in range(8):cmd('clock','advance')
    cmd('citizen','travel',citizen=buyer,b='mill')
    for pid in (mine,shop):cmd('citizen','open-workshop',citizen=pid)
    cmd('treasury','enable-circular')
    for actor in ('labour','employment','business','market','freight','shipments'):cmd(actor,'enable')
    cmd('market','specialize',citizen=mine,specialty='mine')
    cmd('market','specialize',citizen=shop,specialty='shop')
    cmd('citizen','choose-job',citizen=mine,job='workshop')
    cmd('citizen','rent-home',citizen=buyer)
    cmd('citizen','choose-job',citizen=buyer,job='food')
    for _ in range(3):cmd('clock','advance')
    cmd('business','fund',citizen=shop,amount=6)
    cmd('market','list',citizen=mine,good='coal',quantity=6,unitPrice=1,remote=True,shipmentDelay=2)
    cmd('freight','offer',a='iron',b='mill',fee=1,capacity=1,shipmentDelay=2)
    retail=dict(citizen=shop,enabled=True,unitPrice=3,maxQuantity=2,keep=0)
    policy=dict(citizen=shop,enabled=True,targetStock=2,maxQuantity=2,maxUnitPrice=2,cashReserve=2)
    cmd('market','set-retail',**retail)
    cmd('market','set-procurement',**policy)
    cmd('citizen','set-household-budget',citizen=buyer,enabled=True,savingsGoal=0,maxHeatPrice=3,privateHeat=True)
    cap=discover(c.base)['local']['householdBudget']['privateHeat']['retail']['shop']['freight'];assert cap['profile']=='crossworld-shop-freight/1' and cap['default'] is False
    opening=c.fiscal()['money'];cmd('clock','advance');assert not c.shipments()['contracts']
    print('Local-only policy: no remote booking despite available freight')
    reject(c.command('market','set-procurement',**policy,allowFreight='yes'))
    cmd('market','set-procurement',**policy,allowFreight=True)
    cmd('citizen','release',citizen=shop)
    cmd('citizen','release',citizen=buyer)
    cmd('clock','advance')
    a=c.shipments();assert a['escrow']==2 and len(a['contracts'])==1 and a['contracts'][0]['status']=='in-transit'
    assert firm(shop)['coal']==0 and firm(shop)['cash']==4 and firm(mine)['revenue']==0
    print('First booking: 1 coal, 2 cash escrow, supplier unpaid, no stock yet')
    restart();cmd('clock','advance');assert c.shipments()['escrow']==4 and len(c.shipments()['contracts'])==2 and firm(shop)['cash']==2
    print('Second booking: 2 coal in transit, 4 cash escrow, weekly carrier cap respected')
    cmd('freight','close',a='iron',b='mill');cmd('citizen','take-control',citizen=shop);cmd('market','set-procurement',**dict(policy,enabled=False),allowFreight=True)
    for i in (1,2):
        restart();cmd('clock','advance');b=firm(shop);m=firm(mine);p=person(buyer)
        print(f"Delivery {i}: escrow {c.shipments()['escrow']}, supplier revenue {m['revenue']}, shop cash {b['cash']}, shop sales {b['revenue']}, household {p['householdBudget']['last']}")
        assert m['revenue']==i and c.shipments()['escrow']==2*(2-i)
        assert p['householdBudget']['last']['seller']==shop and b['revenue']==3*i and b['cash']==2+3*i
        assert c.fiscal()['money']==opening and b['inputs']==4 and b['batches']==0
    assert all(x['status']=='delivered' for x in c.shipments()['contracts'])
    assert c.fiscal()['money']==opening
    print('PASS: paused procurement and closed route preserve two existing deliveries, real household purchases and conserved money')


def run():
    with tempfile.TemporaryDirectory() as d:
        a,b=World(Path(d),'steam'),World(Path(d),'electric');a.trust(b);b.trust(a)
        try:
            a.start();b.start();other=b.client.state();play(a.client,a.restart);a.restart();assert b.client.state()==other
            print('PASS: exact restart and independent peer unchanged')
        finally:a.stop();b.stop()
if __name__=='__main__':run()
