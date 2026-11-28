"""Two real Node authorities, plus independent Python signed request and Haven settlement."""
import base64,json,tempfile,uuid,urllib.error
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from federation_test import World,ok,action,status
from harbor_test import Harbor
from demand_walkthrough import prepare,firm
from private_commerce_walkthrough import setup,command,post,OWNER
from gcp_demand import request,exchange
from gcp_relay import relay
from gcp_discover import discover


def b64(b):return base64.urlsafe_b64encode(b).decode().rstrip('=')
def unb64(s):return base64.urlsafe_b64decode(s+'='*(-len(s)%4))


def run():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);(root/'b').mkdir();seller,buyer=World(root,'steam'),World(root/'b','steam')
        seller.trust(buyer);buyer.trust(seller)
        try:
            seller.start();buyer.start();a,b=seller.client,buyer.client
            prepare(a,b);clock=b.state()['turn'];money=[c.fiscal()['money'] for c in (a,b)]
            assert discover(a.base)['federation']['demand']['profile']=='gcp-demand/1'
            assert discover(b.base)['local']['profile']=='crossworld-local/20'
            assert not status(a)['transfers']
            [ad]=request(b,action='advertise',seller=seller.id)['requests']
            # Independently verify the exact bytes with Python, not a Node import.
            pub=serialization.load_pem_public_key(Path(str(buyer.identity)+'.pub.pem').read_bytes())
            pub.verify(unb64(ad['signature']),unb64(ad['payload']))
            t=json.loads(unb64(ad['payload']))['terms'];assert (t['maxImport'],t['maxExport'])==(4,3)
            old=a.state()
            try:request(a,action='respond',message=dict(ad,signature='aA'));raise AssertionError('tampering accepted')
            except urllib.error.HTTPError as e:assert e.code==400
            assert a.state()==old
            first=request(a,action='respond',message=ad);assert first['status']=='offered';seller.restart();buyer.restart()
            assert request(a,action='respond',message=ad)['transfer']==first['transfer']
            assert dict(exchange(b,[a]))=={first['transfer']:'finished'};assert firm(b)['coal']==3
            command(a,'clock','advance');assert request(a,action='respond',message=ad)['status']=='committed'
            [ad2]=request(b,action='advertise',seller=seller.id)['requests'];assert json.loads(unb64(ad2['payload']))['terms']['maxImport']==1
            result=exchange(b,[a]);assert len(result)==1 and result[0][1]=='finished'
            assert firm(b)['coal']==4 and firm(b)['tools']==0 and b.state()['turn']==clock and [c.fiscal()['money'] for c in (a,b)]==money
            seller.restart();buyer.restart();assert exchange(b,[a])==[]
            print('PASS: independently verified signed demand; unpinned 3-unit and 1-unit autonomous purchases, no unsolicited offer, restart/replay, independent clocks and money')
        finally:seller.stop();buyer.stop()


def interop():
    with tempfile.TemporaryDirectory() as tmp:
        seller,haven=World(Path(tmp),'steam'),Harbor(Path(tmp));seller.trust(haven);haven.trust(seller)
        try:
            seller.start();haven.start();a,b=seller.client,haven.client;setup(a,True)
            post(a,'/mandates/action',dict(action='create',id=str(uuid.uuid4()),owner=OWNER,localTown='iron',remoteTown='*',peer='*',giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=1,keep=0,maxLots=1,batchLimit=3,importTarget=4,onDemand=True))
            command(a,'citizen','release',citizen=OWNER);command(a,'clock','advance');assert not status(a)['transfers']
            # Simulate a third-party local authority implementing the documented advisory profile.
            # This is an explicit test/operator request, not automatic behavior in Haven.
            key=serialization.load_pem_private_key(json.loads(haven.identity.read_text())['privateKey'].encode(),None)
            t=dict(id='a'*64,buyer=haven.id,seller=seller.id,buyerTown='haven',sellerTown='*',importGood='coal',exportGood='tools',minImport=1,maxImport=2,maxExport=2)
            data=json.dumps(dict(protocol='gcp-demand/1',kind='request',terms=t)).encode();envelope=dict(payload=b64(data),signature=b64(key.sign(data)))
            r=request(a,action='respond',message=envelope);assert r['status']=='offered';before=b.state()
            offer=status(a)['transfers'][r['transfer']]['offer'];assert relay(a,b,r['transfer'])=='waiting for explicit buyer acceptance'
            ok(action(b,'accept',message=offer));assert relay(a,b,r['transfer'])=='finished';after=b.state()
            assert after['stock']['coal']==before['stock']['coal']+2 and after['stock']['tools']==before['stock']['tools']-2 and after['week']==before['week']
            print('PASS: independent Python signer produced advisory request; unchanged Haven accepted ordinary 2-unit GCP federation/1 offer explicitly')
        finally:seller.stop();haven.stop()

if __name__=='__main__':run();interop()
