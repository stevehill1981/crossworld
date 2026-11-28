"""Three persistent worlds; replenishment through the unchanged competition client."""
import tempfile, uuid, urllib.request, json
from pathlib import Path
from federation_test import World, ok, reject
from private_commerce_walkthrough import setup, command, post, OWNER
from gcp_client import federation_action as action, federation_status as status
from gcp_compete import compete
from gcp_discover import discover


def run():
    with tempfile.TemporaryDirectory() as tmp:
        worlds=[]
        for name in ('cheap','dear','buyer'):
            path=Path(tmp)/name; path.mkdir(); worlds.append(World(path,'steam'))
        cheap,dear,buyer=worlds
        for supplier in (cheap,dear):
            supplier.trust(buyer); buyer.trust(supplier)
        try:
            for w in worlds: w.start()
            a,c,b=(w.client for w in worlds)
            setup(a,True); setup(c,True); setup(b)
            def firm(x): return next(y for y in x.business()['accounts'] if y['owner']==OWNER)
            def report():
                with urllib.request.urlopen(b.base+'/purchases/report',timeout=5) as r: return json.load(r)['entries']
            for supplier,cost in ((cheap,1),(dear,2)):
                terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=2,keep=0)
                post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=supplier.id,giveGood='tools',giveQuantity=3,wantGood='coal',wantQuantity=1,targetStock=1))
                post(supplier.client,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=buyer.id,giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=cost))
            assert discover(b.base)['federation']['purchaseNeeds']['profile']=='crossworld-purchase-needs/1'
            assert discover(b.base)['local']['profile']=='crossworld-local/15'
            for client in (a,c,b): command(client,'citizen','release',citizen=OWNER)
            for client in (a,c): command(client,'clock','advance')
            ra=next(iter(status(a)['transfers'].values())); rc=next(iter(status(c)['transfers'].values()))
            ka=cheap.id+':'+ra['terms']['id']; kc=dear.id+':'+rc['terms']['id']
            before=b.state(); money=[x.fiscal()['money'] for x in (a,c,b)]; old=firm(b)
            assert old['coal']==0 and old['tools']>=3,old
            result=ok(action(b,'match-purchase-batch',messages=[rc['offer'],ra['offer']]))['results']; assert [r['status'] for r in result]==['no-match','accepted']
            assert all(e['projectedImportStock']==1 and e['importDeficit']==0 for e in report())
            for w in worlds:w.restart()
            assert compete(b,[c,a])==[(ka,'finished')]
            saved=b.state(); assert compete(b,[a,c])==[(kc,'no-match')] and b.state()==saved
            assert firm(b)['coal']==1 and firm(b)['tools']==old['tools']-1
            assert b.state()['turn']==before['turn']
            # A normal production week uses the imported coal; the target reopens.
            command(b,'clock','advance')
            current=firm(b); print('After production week:',current,flush=True)
            assert current['coal']==0 and current['batches']>old['batches'],current
            assert all(e['importDeficit']==1 for e in report())
            assert compete(b,[a,c])==[(kc,'finished')]
            assert firm(b)['coal']==1 and firm(b)['tools']==current['tools']-2
            assert [x.fiscal()['money'] for x in (a,c,b)]==money
            assert b.state()['turn']==before['turn']+1
            for w in worlds:w.restart()
            assert compete(b,[a,c])==[]
            print('PASS: three worlds; variable signed prices; target prevents overbuying, autonomous forge production reopens deficit, second supplier replenishes; independent clocks, no money creation, restart-safe settlement')
        finally:
            for w in worlds:w.stop()

if __name__=='__main__':run()
