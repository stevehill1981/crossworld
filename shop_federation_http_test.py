"""A real Python Haven supplier, local forge, shop and tenant via public HTTP."""
import tempfile, uuid, json, base64
from pathlib import Path
from federation_test import World, ok, reject
from harbor_test import Harbor, offer, leg
from gcp_client import federation_action as action, federation_status as status
from gcp_match import match
from gcp_discover import discover
from mandates_http_test import request


def play(c,h,restart=lambda:None,restart_h=lambda:None):
    def cmd(actor,kind,**kw):return ok(c.command(actor,kind,**kw))
    def firm(pid):return next(b for b in c.business()['accounts'] if b['owner']==pid)
    def person(pid):return next(p for p in c.state()['citizens'] if p['id']==pid)
    def journal():return request(c,'/purchases/report')['entries']
    def advertise():return ok(request(c,'/demand/action',dict(action='advertise',seller=status(h)['authority'])))['requests']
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
    l=next(o for o in c.market()['offers'] if o['seller']==forge)
    q=next(x['policy'] for x in c.freight()['lines'] if x['policy'] and x['policy']['available']>=2)
    cmd('market','buy',citizen=shop,seller=forge,listing=l['id'],unitPrice=1,good='tools',quantity=2,freightId=q['id'],freightFee=1,shipmentDelay=2)
    cmd('citizen','choose-job',citizen=forge,job='coal')
    for _ in range(2):cmd('clock','advance')
    assert firm(shop)['tools']==2 and firm(shop)['cash']==2
    assert firm(forge)['revenue']==2 and c.shipments()['escrow']==0
    print('Local freight: two forged tools delivered to the shop, producer received 2 cash, railway received 2 cash, shop working capital 6 -> 2')
    retail=dict(citizen=shop,enabled=True,unitPrice=3,maxQuantity=2,keep=0)
    policy=dict(citizen=shop,enabled=True,targetStock=1,maxQuantity=1,maxUnitPrice=2,cashReserve=2)
    cmd('market','set-retail',**retail);cmd('market','set-procurement',**policy)
    terms=dict(action='create',id=str(uuid.uuid4()),owner=shop,peer=status(h)['authority'],localTown='mill',remoteTown='haven',giveGood='tools',wantGood='coal',giveQuantity=1,wantQuantity=1,keep=0,maxLots=2,targetStock=2,shopRetail=True,advertiseDemand=True)
    assert discover(c.base)['federation']['shopFederation']['profile']=='crossworld-shop-federation/1'
    opening=c.fiscal()['money']; initial_h=h.state();clock=c.state()['turn']
    old=offer(h,status(c)['authority'],leg('haven','coal',1),leg('mill','tools',1))
    assert match(h,c)==[(old['transfer'],'no-match')]
    reject(request(c,'/purchases/action',dict(terms,shopRetail='yes')))
    ok(request(c,'/purchases/action',terms));assert journal()[0]['readiness']=='no eligible household demand';assert not advertise()
    assert match(h,c)==[(old['transfer'],'no-match')]
    cmd('citizen','set-household-budget',citizen=tenant,enabled=True,savingsGoal=0,maxHeatPrice=3,privateHeat=True)
    cmd('citizen','release',citizen=shop);cmd('citizen','release',citizen=tenant)
    assert journal()[0]['effectiveTargetStock']==1
    [ad]=advertise();t=json.loads(base64.urlsafe_b64decode(ad['payload']+'='*(-len(ad['payload'])%4)))['terms'];assert t['maxImport']==1
    r=ok(action(c,'match-purchase',message=old['message']));assert r['status']=='accepted';assert firm(shop)['coal']==0 and firm(shop)['tools']==1
    assert not advertise();restart();restart_h()
    assert ok(action(c,'match-purchase',message=old['message']))==r
    # Pausing after acceptance cannot undo existing commitments.
    cmd('citizen','take-control',citizen=shop);cmd('market','set-procurement',**dict(policy,enabled=False));cmd('citizen','release',citizen=shop)
    assert match(h,c)==[(old['transfer'],'finished')];assert firm(shop)['coal']==1 and firm(shop)['cash']==2
    assert c.state()['turn']==clock and h.state()['week']==initial_h['week']
    print('First cross-world settlement: one Haven coal delivered for one locally purchased tool; procurement paused after acceptance; no clock advance')
    cmd('clock','advance');assert person(tenant)['householdBudget']['last']['seller']==shop,person(tenant)
    assert firm(shop)['coal']==0 and firm(shop)['revenue']==3 and firm(shop)['cash']==5
    print('First household sale:',person(tenant)['householdBudget']['last'],'shop cash',firm(shop)['cash'])
    second=offer(h,status(c)['authority'],leg('haven','coal',1),leg('mill','tools',1))
    assert match(h,c)==[(second['transfer'],'no-match')];assert not advertise()
    cmd('citizen','take-control',citizen=shop);cmd('market','set-procurement',**policy);cmd('citizen','release',citizen=shop)
    assert match(h,c)==[(second['transfer'],'finished')];restart();restart_h()
    assert journal()[0]['remainingLots']==0 and firm(shop)['coal']==1 and firm(shop)['tools']==0 and not advertise()
    cmd('clock','advance');assert person(tenant)['householdBudget']['last']['seller']==shop
    assert firm(shop)['cash']==8 and firm(shop)['inputs']==4 and firm(shop)['revenue']==6 and firm(shop)['batches']==0
    assert c.fiscal()['money']==opening and h.state()['stock']['coal']==initial_h['stock']['coal']-2 and h.state()['stock']['tools']==initial_h['stock']['tools']+2
    assert h.state()['week']==initial_h['week'] and person(tenant)['workshop'] is None
    print('Second household sale:',person(tenant)['householdBudget']['last'],'shop cash',firm(shop)['cash'])
    print('PASS: two signed Python-to-Node settlements, two household heating purchases, shop cash 6 -> 8 (gross surplus 2), two tools sourced locally, conserved cash and independent clocks; finite budget and pause honored')


def run():
    with tempfile.TemporaryDirectory() as d:
        w,h=World(Path(d),'steam'),Harbor(Path(d));w.trust(h);h.trust(w)
        try:
            w.start();h.start();play(w.client,h.client,w.restart,h.restart);w.restart();h.restart()
        finally:w.stop();h.stop()

if __name__=='__main__':run()
