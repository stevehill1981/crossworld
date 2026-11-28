"""Three actual authorities; private commercial competition via public HTTP."""
import tempfile, uuid
from pathlib import Path
from federation_test import World, ok, reject
from private_commerce_walkthrough import setup, command, post
from gcp_client import federation_action as action, federation_status as status
from gcp_discover import discover
from gcp_compete import compete

OWNER = 'person-iron'

def run():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        worlds=[]
        for name in ('cheap','dear','buyer'):
            (root/name).mkdir(); worlds.append(World(root/name,'steam'))
        cheap,dear,buyer=worlds
        for supplier in (cheap,dear):
            supplier.trust(buyer); buyer.trust(supplier)
        try:
            for w in worlds: w.start()
            a,c,b=(w.client for w in worlds)
            setup(a); setup(c); setup(b,True)
            def firm(x): return next(y for y in x.business()['accounts'] if y['owner']==OWNER)
            def authorize(supplier,quantity):
                terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=1,keep=1)
                post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=supplier.id,giveGood='coal',giveQuantity=quantity,wantGood='tools',wantQuantity=2))
                post(supplier.client,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=buyer.id,giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=quantity,keep=0))
            authorize(cheap,1); authorize(dear,2)
            for client in (a,c,b): command(client,'citizen','release',citizen=OWNER)
            for client in (a,c): command(client,'clock','advance')
            ra=next(iter(status(a)['transfers'].values())); rc=next(iter(status(c)['transfers'].values()))
            ma,mc=ra['offer'],rc['offer']; ka=cheap.id+':'+ra['terms']['id']; kc=dear.id+':'+rc['terms']['id']
            before=b.state(); money=[x.fiscal()['money'] for x in (a,c,b)]; old_coal=firm(b)['coal']; old_tools=firm(b)['tools']
            assert discover(b.base)['federation']['purchaseCompetition']['maxOffers']==4
            for invalid in ([ma,ma], [ma,dict(mc,signature='A'*86)], [ma]*5, []):
                reject(action(b,'match-purchase-batch',messages=invalid)); assert b.state()==before
            # Deliberately present expensive first. Buyer itself chooses cheaply.
            result=ok(action(b,'match-purchase-batch',messages=[mc,ma]))['results']; bykey={r['transfer']:r for r in result}
            assert bykey[kc]['status']=='no-match' and bykey[ka]['status']=='accepted'
            assert firm(b)['coal']==old_coal-1 and firm(b)['tools']==old_tools
            saved=b.state(); replay=ok(action(b,'match-purchase-batch',messages=[ma,mc]))['results']
            assert {r['transfer']:r for r in replay}==bykey and b.state()==saved
            for w in worlds:w.restart()
            assert compete(b,[c,a])==[(ka,'finished')]
            assert firm(b)['tools']==old_tools+2 and firm(b)['coal']==old_coal-1
            assert status(c)['transfers'][kc]['status']=='offered'
            assert b.state()['turn']==before['turn'] and [t['stock'] for t in b.state()['towns']]==[t['stock'] for t in before['towns']]
            assert [x.fiscal()['money'] for x in (a,c,b)]==money
            # A subsequent pass can accept the remaining, independently authorized supplier.
            assert compete(b,[a,c])==[(kc,'finished')]
            assert firm(b)['tools']==old_tools+4 and firm(b)['coal']==old_coal-3
            assert compete(b,[c,a])==[]
            print('PASS: three independent worlds; 2 tools for 1 coal chosen over 2 tools for 2 coal; signed validation, input order, replay, recovery-only pass, losing offer preserved, separate clocks and money verified')
        finally:
            for w in worlds:w.stop()

if __name__=='__main__':run()
