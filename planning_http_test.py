"""Live production drives the forecast; independent signed suppliers and relay."""
import tempfile, uuid, urllib.request, json
from pathlib import Path
from federation_test import World, ok
from private_commerce_walkthrough import setup, command, post, OWNER
from gcp_client import federation_status as status
from gcp_compete import compete
from gcp_discover import discover

def run():
    with tempfile.TemporaryDirectory() as tmp:
        worlds=[]
        for name in ('cheap','dear','buyer'):
            path=Path(tmp)/name; path.mkdir(); worlds.append(World(path,'steam'))
        cheap,dear,buyer=worlds
        for supplier in (cheap,dear):supplier.trust(buyer);buyer.trust(supplier)
        try:
            for w in worlds:w.start()
            a,c,b=(w.client for w in worlds)
            setup(a,True);setup(c,True);setup(b)
            def firm():return next(y for y in b.business()['accounts'] if y['owner']==OWNER)
            def report():
                with urllib.request.urlopen(b.base+'/purchases/report',timeout=5) as r:return json.load(r)['entries']
            def check(target,used):
                rows=report();assert all(e['effectiveTargetStock']==target and e['observedCoal']==used for e in rows),rows
                print('turn',b.state()['turn'],'observed',used,'target',target,'stock',firm()['coal'],flush=True)
            for supplier,qty,cost in ((cheap,2,1),(dear,1,2)):
                terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=2,keep=0)
                post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=supplier.id,giveGood='tools',giveQuantity=3,wantGood='coal',wantQuantity=1,targetStock=3,planningTurns=4))
                post(supplier.client,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=buyer.id,giveGood='coal',giveQuantity=qty,wantGood='tools',wantQuantity=cost))
            assert discover(b.base)['federation']['purchasePlanning']['profile']=='crossworld-purchase-planning/1'
            assert discover(b.base)['local']['profile']=='crossworld-local/16'
            check(2,2)
            for client in (a,c,b):command(client,'citizen','release',citizen=OWNER)
            for client in (a,c):command(client,'clock','advance')
            key=lambda w: w.id+':'+next(iter(status(w.client)['transfers'].values()))['terms']['id']
            ka,kc=key(cheap),key(dear)
            money=[x.fiscal()['money'] for x in (a,c,b)];clocks=[x.state()['turn'] for x in (a,c,b)]
            assert dict(compete(b,[c,a]))=={ka:'finished',kc:'no-match'}
            assert firm()['coal']==2
            saved=b.state();assert compete(b,[a,c])==[(kc,'no-match')] and b.state()==saved
            check(2,2)
            command(b,'clock','advance');check(3,3);assert firm()['coal']==1
            for w in worlds:w.restart()
            assert compete(b,[a,c])==[(kc,'finished')];assert firm()['coal']==2
            check(3,3)
            # Idle controlled owner: history ages out, but goods are not destroyed.
            command(b,'citizen','take-control',citizen=OWNER);command(b,'citizen','choose-job',citizen=OWNER,job='rest')
            for _ in range(4):command(b,'clock','advance')
            check(1,0);assert firm()['coal']==2
            assert all(e['importDeficit']==0 for e in report())
            assert [x.fiscal()['money'] for x in (a,c,b)]==money
            assert [x.state()['turn'] for x in (a,c)]==clocks[:2]
            for w in worlds:w.restart()
            check(1,0);assert compete(b,[a,c])==[]
            print('PASS: forecast grows with actual production, rejects imports above learned target, then shrinks after idleness; conserved money, independent clocks, restart')
        finally:
            for w in worlds:w.stop()

if __name__=='__main__':run()
