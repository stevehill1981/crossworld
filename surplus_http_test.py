"""Public HTTP gameplay, independent saves, stock-sized signed offers and matching."""
import tempfile, uuid
from pathlib import Path
from federation_test import World, ok
from gcp_client import federation_status as status, federation_action as action
from gcp_discover import discover
from gcp_compete import compete
from mandates_http_test import request
from private_commerce_walkthrough import command, post, setup, OWNER
from harbor_test import Harbor
from gcp_relay import relay
from surplus_scenario import prepare


def run():
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp);(p/'seller').mkdir();(p/'buyer').mkdir()
        seller,buyer=World(p/'seller','steam'),World(p/'buyer','steam')
        seller.trust(buyer);buyer.trust(seller)
        try:
            seller.start();buyer.start();a,b=seller.client,buyer.client
            prepare(a,b,seller.id,buyer.id)
            def firm(c):return next(x for x in c.business()['accounts'] if x['owner']==OWNER)
            def journal():return request(a,'/mandates/report')['entries'][0]
            def offered():return [(k,r) for k,r in status(a)['transfers'].items() if r['status']=='offered']
            assert discover(a.base)['local']['profile']=='crossworld-local/19'
            assert discover(a.base)['federation']['surplusMandates']['profile']=='crossworld-surplus-mandates/1'
            assert journal()['batchLimit']==3 and journal()['importTarget']==4
            start=firm(b);money=[x.fiscal()['money'] for x in (a,b)];clock=b.state()['turn']
            k,r=offered()[0];assert (r['terms']['give']['quantity'],r['terms']['want']['quantity'])==(3,3),r
            print('First signed offer:',r['terms']['give']['quantity'],'coal for',r['terms']['want']['quantity'],'tools',flush=True)
            seller.restart();buyer.restart();assert dict(compete(b,[a]))=={k:'finished'}
            print('After first settlement:',firm(a),firm(b),flush=True)
            assert firm(b)['coal']==start['coal']+3 and firm(b)['tools']==start['tools']-3
            command(a,'clock','advance');k,r=offered()[0]
            print('Second signed offer:',r['terms']['give']['quantity'],'coal for',r['terms']['want']['quantity'],'tools',flush=True)
            assert (r['terms']['give']['quantity'],r['terms']['want']['quantity'])==(1,1),r
            seller.restart();buyer.restart();assert dict(compete(b,[a]))=={k:'finished'}
            end=firm(b);assert end['coal']==start['coal']+4 and end['tools']==start['tools']-4
            assert journal()['remainingLots']==0 and b.state()['turn']==clock
            assert [x.fiscal()['money'] for x in (a,b)]==money
            seller.restart();buyer.restart();assert firm(b)==end and compete(b,[a])==[]
            command(a,'clock','advance');assert not offered()
            print('PASS: two different sized signed offers from one voluntary policy, buyer coal',start['coal'],'->',end['coal'],'tools',start['tools'],'->',end['tools'],'; independent clock, money, restarts and budget')
        finally:seller.stop();buyer.stop()

def cross_engine():
    with tempfile.TemporaryDirectory() as tmp:
        seller,haven=World(Path(tmp),'steam'),Harbor(Path(tmp))
        seller.trust(haven);haven.trust(seller)
        try:
            seller.start();haven.start();a,b=seller.client,haven.client
            setup(a,True)
            post(a,'/mandates/action',dict(action='create',id=str(uuid.uuid4()),owner=OWNER,localTown='iron',remoteTown='haven',peer=haven.id,giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=1,keep=0,maxLots=1,batchLimit=3,importTarget=4))
            command(a,'citizen','release',citizen=OWNER);command(a,'clock','advance')
            k,r=next((k,r) for k,r in status(a)['transfers'].items() if r['status']=='offered')
            assert r['terms']['give']['quantity']==r['terms']['want']['quantity']==3
            before=b.state();assert relay(a,b,k)=='waiting for explicit buyer acceptance' and b.state()==before
            ok(action(b,'accept',message=r['offer']));haven.restart();seller.restart()
            assert relay(a,b,k)=='finished';after=b.state()
            assert after['stock']['coal']==before['stock']['coal']+3 and after['stock']['tools']==before['stock']['tools']-3 and after['week']==before['week']
            assert relay(a,b,k)=='finished' and b.state()==after
            print('PASS: unchanged Python Haven independently accepts a variable-size signed offer; 3 coal for 3 tools, restart and replay safe')
        finally:seller.stop();haven.stop()

if __name__=='__main__':run();cross_engine()
