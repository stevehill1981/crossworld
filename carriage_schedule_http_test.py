"""Live autonomous carriage schedule for an ordinary inhabitant, through a retailer supply chain."""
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
    ends=dict(a='iron',b='mill')
    post=cmd('freight','post-work',**ends,wage=1)
    from urllib.request import urlopen
    import json
    def freight():
        with urlopen(c.base+'/freight/report') as r:return json.load(r)
    offer=next(r['policy']['work']['id'] for r in freight()['lines'] if r['policy'] and r['policy'].get('work'))
    reject(c.command('freight','accept-work',**ends,citizen=buyer,offer='stale'))
    reject(c.command('freight','set-work-schedule',citizen=buyer,enabled=True,minWage=0,maxUnits=1))
    cmd('freight','set-work-schedule',citizen=buyer,enabled=True,minWage=1,maxUnits=1)
    assert next(r for r in freight()['lines'] if r['policy'] and r['policy'].get('work'))['policy']['work']['worker'] is None
    assert discover(c.base)['local']['carriage']['schedule']['profile']=='crossworld-carriage-schedule/1'
    assert person(buyer)['workshop'] is None
    assert discover(c.base)['local']['carriage']['profile']=='crossworld-carriage-work/1'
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
    assert a['contracts'][0]['worker']==buyer and a['contracts'][0]['unitWage']==1
    x=next(p for p in freight()['carriage']['people'] if p['id']==buyer)['schedule'];assert x['used']==1 and x['maxUnits']==1
    assert any(e['type']=='carriage.auto-assigned' and e['data']['citizen']==buyer for e in c.state()['events'])
    assert next(p for p in freight()['carriage']['people'] if p['id']==buyer)['earned']==0
    print('First booking: 1 coal, 2 cash escrow, 1 cash committed to Ellen on delivery')
    restart();cmd('clock','advance');assert c.shipments()['escrow']==4 and len(c.shipments()['contracts'])==2 and firm(shop)['cash']==2
    print('Second booking: 2 coal in transit, 4 cash escrow, weekly worker and carrier caps respected')
    assert all(x['worker']==buyer for x in c.shipments()['contracts'])
    cmd('citizen','take-control',citizen=buyer);cmd('freight','set-work-schedule',citizen=buyer,enabled=False);cmd('citizen','release',citizen=buyer);cmd('freight','withdraw-work',**ends)
    cmd('freight','close',a='iron',b='mill');cmd('citizen','take-control',citizen=shop);cmd('market','set-procurement',**dict(policy,enabled=False),allowFreight=True)
    for i in (1,2):
        restart();cmd('clock','advance');b=firm(shop);m=firm(mine);p=person(buyer)
        print(f"Delivery {i}: escrow {c.shipments()['escrow']}, supplier revenue {m['revenue']}, shop cash {b['cash']}, shop sales {b['revenue']}, household {p['householdBudget']['last']}")
        assert m['revenue']==i and c.shipments()['escrow']==2*(2-i)
        assert p['householdBudget']['last']['seller']==shop and b['revenue']==3*i and b['cash']==2+3*i
        assert c.fiscal()['money']==opening and b['inputs']==4 and b['batches']==0
        assert next(p for p in freight()['carriage']['people'] if p['id']==buyer)['earned']==i
        assert p['workshop'] is None
        print(f'Ellen earned {i} cumulative carriage cash; no business ownership')
    assert all(x['status']=='delivered' for x in c.shipments()['contracts'])
    assert c.fiscal()['money']==opening
    print('PASS: two committed wages survive schedule pause, withdrawal, closure and restart; real household purchases and conserved money')


def run():
    with tempfile.TemporaryDirectory() as d:
        a,b=World(Path(d),'steam'),World(Path(d),'electric');a.trust(b);b.trust(a)
        try:
            a.start();b.start();other=b.client.state();play(a.client,a.restart);a.restart();assert b.client.state()==other
            print('PASS: exact restart and independent peer unchanged')
        finally:a.stop();b.stop()
if __name__=='__main__':run()
