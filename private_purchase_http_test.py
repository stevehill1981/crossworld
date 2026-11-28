"""Independent worlds, private owners, real HTTP and durable delegation."""
import tempfile, uuid
from pathlib import Path
from federation_test import World, ok, reject
from employment_http_test import prepare
from mandates_http_test import request
from gcp_client import federation_action as action, federation_status as status
from gcp_match import match
from gcp_relay import relay
from gcp_discover import discover
from harbor_test import leg


def run():
    with tempfile.TemporaryDirectory() as tmp:
        # Two distinct Steam authorities, not a shared simulation/save.
        root=Path(tmp); (root/'a').mkdir(); (root/'b').mkdir()
        seller,buyer=World(root/'a','steam'),World(root/'b','steam')
        seller.trust(buyer);buyer.trust(seller)
        a,b=seller.client,buyer.client; owner='person-iron'
        def cmd(c,actor,kind,**kw): return ok(c.command(actor,kind,**kw))
        def firm(c): return next(x for x in c.business()['accounts'] if x['owner']==owner)
        def setup(c,mine=False):
            prepare(c)
            for role in ('employment','business','market','freight','shipments'): cmd(c,role,'enable')
            cmd(c,'business','fund',citizen=owner,amount=4)
            if mine: cmd(c,'market','specialize',citizen=owner,specialty='mine')
            else: cmd(c,'business','buy-coal',citizen=owner,quantity=2)
            cmd(c,'citizen','choose-job',citizen=owner,job='workshop')
            cmd(c,'clock','advance');cmd(c,'clock','advance')
        def mandate(**kw):return request(b,'/purchases/action',kw)
        def journal():return request(b,'/purchases/report')['entries']
        def offer(q=2):return ok(action(a,'offer',id=str(uuid.uuid4()),peer=buyer.id,privateOwner=owner,give=leg('iron','tools',q),want=leg('iron','coal',1)))
        try:
            seller.start();buyer.start();setup(a);setup(b,True)
            assert firm(a)['tools']==4 and firm(b)['coal']==4,(firm(a),firm(b))
            assert discover(b.base)['federation']['purchaseMandates']['profile']=='gcp-purchase-mandates/1'
            for url in ('/purchases','/purchases.js'): assert len(__import__('urllib.request',fromlist=['urlopen']).urlopen(b.base+url).read())>100
            old=offer(1); before=b.state(); assert match(a,b)==[(old['transfer'],'no-match')] and b.state()==before
            terms=dict(action='create',id=str(uuid.uuid4()),owner=owner,peer=seller.id,localTown='iron',remoteTown='iron',giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=2,keep=1,maxLots=2)
            ok(mandate(**terms));assert b.state()['version']==14;ok(mandate(**terms));reject(mandate(**dict(terms,keep=0)));buyer.restart()
            assert journal()[0]['remainingLots']==2
            assert match(a,b)==[(old['transfer'],'no-match')];ok(action(a,'cancel',transfer=old['transfer']))
            cmd(b,'citizen','release',citizen=owner)
            reject(action(b,'accept',message=offer()['message'],privateOwner=owner,delegatedOwner=owner))
            # One outstanding offer, no private key access by the independent client.
            key=next(k for k,r in status(a)['transfers'].items() if r['status']=='offered')
            msg=status(a)['transfers'][key]['offer']; saved=b.state(); bad=dict(msg,signature='A'*86)
            reject(action(b,'match-purchase',message=bad));assert b.state()==saved
            opening=(a.fiscal()['money'],b.fiscal()['money']); turn=b.state()['turn']; public=[t['stock'] for t in b.state()['towns']]
            result=ok(action(b,'match-purchase',message=msg));assert result['status']=='accepted';saved=b.state();assert ok(action(b,'match-purchase',message=msg))==result and b.state()==saved
            buyer.restart();seller.restart();assert match(a,b)==[(key,'finished')]
            assert firm(b)['tools']==2 and firm(b)['coal']==3 and firm(a)['coal']==1
            second=offer();assert match(a,b)==[(second['transfer'],'finished')]
            buyer.restart();seller.restart();assert match(a,b)==[] and journal()[0]['remainingLots']==0
            assert firm(b)['tools']==4 and firm(b)['coal']==2 and firm(a)['coal']==2
            assert [t['stock'] for t in b.state()['towns']]==public and b.state()['turn']==turn
            assert (a.fiscal()['money'],b.fiscal()['money'])==opening
            cmd(b,'citizen','take-control',citizen=owner);ok(mandate(**dict(terms,id=str(uuid.uuid4()),maxLots=1,keep=2)))
            assert journal()[1]['readiness']=='insufficient export stock above reserve'
            ok(mandate(action='revoke',id=journal()[1]['id']));assert journal()[1]['revoked']
            print('PASS: two independent private firms traded 4 tools for 2 coal, no public stock, money or buyer clock changes; no consent, wrong terms, tampering, replay, restart, finite budget, stock floor and revocation verified')
        finally:seller.stop();buyer.stop()

if __name__=='__main__':run()
