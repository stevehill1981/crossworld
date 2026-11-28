"""Recurring local tool purchases fund independent Haven coal imports and household retail."""
import tempfile, uuid
from pathlib import Path
from federation_test import World, ok, reject
from harbor_test import Harbor, offer, leg
from gcp_client import federation_status as status
from gcp_match import match
from gcp_discover import discover
from mandates_http_test import request


def play(c,h,restart=lambda:None,restart_h=lambda:None,carriage_work=False,carriage_schedule=False):
    def cmd(actor,kind,**kw):return ok(c.command(actor,kind,**kw))
    def firm(pid):return next(b for b in c.business()['accounts'] if b['owner']==pid)
    def person(pid):return next(p for p in c.state()['citizens'] if p['id']==pid)
    def journal():return request(c,'/purchases/report')['entries']
    forge,shop,tenant='person-iron','person-mill','person-ash'
    for pid,job in ((forge,'coal'),(shop,'food'),(tenant,'tools')):
        cmd('citizen','take-control',citizen=pid);cmd('citizen','choose-goal',citizen=pid,goal='security');cmd('citizen','choose-job',citizen=pid,job=job)
    for t in ('iron','ash'):cmd('rail','build',a='mill',b=t,good='food')
    cmd('council','invest',a='mill',good='food')
    for _ in range(8):cmd('clock','advance')
    cmd('citizen','travel',citizen=tenant,b='mill')
    for pid in (forge,shop):cmd('citizen','open-workshop',citizen=pid)
    cmd('treasury','enable-circular')
    for actor in ('labour','employment','business','market','freight','shipments'):cmd(actor,'enable')
    cmd('market','specialize',citizen=shop,specialty='shop')
    cmd('business','fund',citizen=forge,amount=6)
    cmd('business','buy-coal',citizen=forge,quantity=1)
    cmd('citizen','choose-job',citizen=forge,job='workshop')
    cmd('citizen','rent-home',citizen=tenant);cmd('citizen','choose-job',citizen=tenant,job='food')
    cmd('clock','advance')
    assert firm(forge)['tools']==2,firm(forge)
    cmd('market','list',citizen=forge,good='tools',quantity=2,unitPrice=1,remote=True,shipmentDelay=2)
    cmd('business','fund',citizen=shop,amount=6)
    cmd('freight','offer',a='iron',b='mill',fee=1,capacity=2,shipmentDelay=2)
    if carriage_work:
        ends=dict(a='iron',b='mill')
        cmd('freight','post-work',**ends,wage=1)
        work=next(x['policy']['work'] for x in c.freight()['lines'] if x['policy'] and x['policy'].get('work'))
        if carriage_schedule:
            cmd('freight','set-work-schedule',citizen=tenant,enabled=True,minWage=1,maxUnits=1)
        else:cmd('freight','accept-work',**ends,citizen=tenant,offer=work['id'])
    def earnings():return next(p['earned'] for p in c.freight()['carriage']['people'] if p['id']==tenant)
    cmd('citizen','choose-job',citizen=forge,job='coal')
    retail=dict(citizen=shop,enabled=True,unitPrice=3,maxQuantity=2,keep=0)
    policy=dict(citizen=shop,enabled=True,targetStock=1,maxQuantity=1,maxUnitPrice=2,cashReserve=2,allowFreight=True)
    cmd('market','set-retail',**retail);cmd('market','set-procurement',**policy)
    terms=dict(action='create',id=str(uuid.uuid4()),owner=shop,peer=status(h)['authority'],localTown='mill',remoteTown='haven',giveGood='tools',wantGood='coal',giveQuantity=1,wantQuantity=1,keep=0,maxLots=2,targetStock=1,shopRetail=True,advertiseDemand=True,replenishMaxPrice=2)
    cap=discover(c.base)['federation']['shopFederation']['replenishment'];assert cap['profile']=='crossworld-shop-barter-replenishment/1' and not cap['default']
    for bad in (0,4,True,'2',None):reject(request(c,'/purchases/action',dict(terms,replenishMaxPrice=bad)))
    reject(request(c,'/purchases/action',dict(terms,shopRetail=False)))
    ok(request(c,'/purchases/action',terms))
    def state():return journal()[0]['replenishment']
    def advance():cmd('clock','advance')
    opening=c.fiscal()['money']; initial_h=h.state()
    assert state()['status']=='no eligible household demand';advance();assert not c.shipments()['contracts']
    cmd('citizen','set-household-budget',citizen=tenant,enabled=True,savingsGoal=0,maxHeatPrice=3,privateHeat=True)
    cmd('citizen','release',citizen=shop);cmd('citizen','release',citizen=tenant)
    assert state()['status']=='seeking tools' and state()['target']==1
    first=offer(h,status(c)['authority'],leg('haven','coal',1),leg('mill','tools',1))
    assert match(h,c)==[(first['transfer'],'no-match')]
    # Replay of the advancing command must not create a second order.
    command_id=str(uuid.uuid4());receipt=ok(c.command('clock','advance',command_id=command_id));saved=c.state()
    assert c.command('clock','advance',command_id=command_id)==receipt and c.state()==saved
    assert firm(shop)['cash']==4 and firm(shop)['tools']==0 and c.shipments()['escrow']==2
    assert state()['status']=='tool target covered' and state()['projected']==1
    assert len(c.shipments()['contracts'])==1 and firm(forge)['revenue']==0
    if carriage_work:
        assert earnings()==0 and c.shipments()['contracts'][0]['worker']==tenant
    print('First autonomous tool order: 2 cash escrow, shop cash 6 -> 4, one tool inbound')
    restart();advance();assert len(c.shipments()['contracts'])==1 and firm(shop)['tools']==0
    # Pause procurement during carriage; delivery is still owed.
    cmd('citizen','take-control',citizen=shop);cmd('market','set-procurement',**dict(policy,enabled=False));cmd('citizen','release',citizen=shop)
    restart();advance();assert firm(shop)['tools']==1 and c.shipments()['escrow']==0 and firm(forge)['revenue']==1
    if carriage_work:assert earnings()==1
    assert match(h,c)==[(first['transfer'],'no-match')]
    cmd('citizen','take-control',citizen=shop);cmd('market','set-procurement',**policy);cmd('citizen','release',citizen=shop)
    clock=c.state()['turn'];assert match(h,c)==[(first['transfer'],'finished')];assert c.state()['turn']==clock
    restart();restart_h();assert firm(shop)['coal']==1 and firm(shop)['tools']==0
    advance();assert person(tenant)['householdBudget']['last']['seller']==shop
    # The same turn's retail sale releases working capital for the next order.
    assert firm(shop)['revenue']==3 and firm(shop)['cash']==5 and c.shipments()['escrow']==2 and len(c.shipments()['contracts'])==2
    print('First import consumed by household: 3 cash revenue, second tool ordered autonomously, shop cash 5')
    restart();advance();assert len(c.shipments()['contracts'])==2
    advance();assert firm(shop)['tools']==1 and firm(forge)['revenue']==2 and c.shipments()['escrow']==0
    second=offer(h,status(c)['authority'],leg('haven','coal',1),leg('mill','tools',1));assert match(h,c)==[(second['transfer'],'finished')]
    assert state()['status']=='budget exhausted';restart();restart_h();advance()
    assert person(tenant)['householdBudget']['last']['seller']==shop
    b=firm(shop);assert b['cash']==8 and b['inputs']==4 and b['revenue']==6 and b['batches']==0 and b['tools']==b['coal']==0
    assert c.fiscal()['money']==opening and h.state()['stock']['coal']==initial_h['stock']['coal']-2 and h.state()['stock']['tools']==initial_h['stock']['tools']+2
    assert h.state()['week']==initial_h['week'] and person(tenant)['workshop'] is None
    assert len(c.shipments()['contracts'])==2 and all(x['status']=='delivered' for x in c.shipments()['contracts'])
    if carriage_work:
        assert earnings()==2 and all(x['worker']==tenant for x in c.shipments()['contracts'])
        print('Ellen earned 2 cash from delivering tools used for independent Haven barter; no business ownership')
    if carriage_schedule:
        assigned=[e for e in c.state()['events'] if e['type']=='carriage.auto-assigned' and e['data']['citizen']==tenant]
        assert len(assigned)>=2
        print('Autonomous carriage schedule selected work across local weeks; no manual acceptance')
    print('Second household sale: shop cash 8, supplier revenue 2, freight fees 2, total retail revenue 6')
    print('PASS: two autonomous tool orders, two signed independent Haven trades, two heating purchases, pause/restart, exhausted budget, no manual tool orders, conserved cash and independent clocks')

def run():
    with tempfile.TemporaryDirectory() as d:
        w,h=World(Path(d),'steam'),Harbor(Path(d));w.trust(h);h.trust(w)
        try:
            w.start();h.start();play(w.client,h.client,w.restart,h.restart);w.restart();h.restart()
        finally:w.stop();h.stop()

if __name__=='__main__':run()
