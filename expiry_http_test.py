"""Black-box deadline and cancellation recovery in separate Node and Python worlds."""
import tempfile, uuid, urllib.request
from pathlib import Path
from federation_test import World, ok, reject, status
from harbor_test import Harbor
from private_commerce_walkthrough import setup, post, command, OWNER
from gcp_client import federation_action as action
from gcp_discover import discover
from gcp_relay import relay
from expiry_walkthrough import scenario, firm


def run():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp); (root/'buyer').mkdir(); (root/'haven').mkdir()
        seller,buyer=World(root,'steam'),World(root/'buyer','steam')
        seller.trust(buyer);buyer.trust(seller)
        try:
            seller.start();buyer.start();scenario(seller.client,buyer.client,lambda:[w.restart() for w in (seller,buyer)])
        finally:seller.stop();buyer.stop()
        # A separate fresh authority with the unchanged independent Python buyer.
        (root/'second').mkdir();seller=World(root/'second','steam');haven=Harbor(root/'haven');seller.trust(haven);haven.trust(seller)
        a,b=seller.client,haven.client
        try:
            seller.start();haven.start();setup(a)
            cap=discover(a.base)['federation']['offerExpiry'];assert cap['clock']=='seller-local-turn' and cap['profile']=='crossworld-offer-expiry/1'
            for endpoint in ('/mandates','/mandates.js'):
                with urllib.request.urlopen(a.base+endpoint) as r:assert b'offerLifetime' in r.read()
            terms=dict(action='create',id=str(uuid.uuid4()),owner=OWNER,peer=haven.id,localTown='iron',remoteTown='haven',maxLots=1,keep=0,giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=1,offerLifetime=1)
            post(a,'/mandates/action',terms);assert discover(a.base)['local']['profile']=='crossworld-local/21'
            command(a,'citizen','release',citizen=OWNER);command(a,'clock','advance')
            key=next(iter(status(a)['transfers']));offer=status(a)['transfers'][key]['offer'];stock=b.state()['stock'];week=b.state()['week']
            command(a,'clock','advance');assert status(a)['transfers'][key]['status']=='cancelled'
            seller.restart();haven.restart();assert relay(a,b,key)=='unwound';assert b.state()['stock']==stock and b.state()['week']==week
            reject(action(b,'accept',message=offer));saved=b.state();assert relay(a,b,key)=='unwound' and b.state()==saved
            print('PASS: unchanged Python Haven processes signed expiry before receiving the offer; tombstone rejects stale acceptance, stock and clock unchanged.')
        finally:seller.stop();haven.stop()

if __name__=='__main__':run()
