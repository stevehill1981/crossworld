"""Bilateral delegation over real independently persisted authorities."""
import tempfile, uuid, urllib.request, copy
from pathlib import Path
from federation_test import World, ok, reject
from harbor_test import Harbor, offer, leg
from employment_http_test import prepare
from mandates_http_test import request
from gcp_client import federation_action as action, federation_status as status
from gcp_match import match
from gcp_discover import discover


def run():
    with tempfile.TemporaryDirectory() as directory:
        steam, harbor = World(Path(directory), 'steam'), Harbor(Path(directory))
        steam.trust(harbor); harbor.trust(steam)
        a,h=steam.client,harbor.client; owner='person-iron'
        def cmd(actor,kind,**kw): return ok(a.command(actor,kind,**kw))
        def local(kind,**kw): return ok(h.command('cooperative',kind,**kw))
        def report(): return request(h,'/purchases/report')['entries']
        def terms(**kw): return dict(dict(peer=steam.id,remoteTown='iron',giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=2,keep=0,maxLots=2),**kw)
        def create(**kw):
            ident=str(uuid.uuid4()); local('authorize-purchase',command_id=ident,**terms(**kw)); return ident
        def public_offer(give=2,want=1): return offer(a,harbor.id,leg('iron','tools',give),leg('haven','coal',want))
        def attempt(o): return ok(action(h,'match-purchase',message=o['message']))
        try:
            steam.start();harbor.start()
            assert discover(h.base)['federation']['purchaseMandates']['profile']=='harbor-purchase-mandates/1'
            with urllib.request.urlopen(h.base+'/purchases') as r: assert r.status==200 and b'Authorize' in r.read()
            # No implicit purchase authority, including on a migrated existing save.
            initial=h.state(); o=public_offer(); assert attempt(o)['status']=='no-match' and h.state()==initial
            ok(action(a,'cancel',transfer=o['transfer']))
            reject(h.command('cooperative','authorize-purchase',**terms(peer='unknown')))
            reject(h.command('resident','authorize-purchase',resident='crew-1',**terms()))
            floor=create(keep=2); o=public_offer(); saved=h.state(); assert attempt(o)['status']=='no-match' and h.state()==saved
            local('revoke-purchase',mandate=floor); ok(action(a,'cancel',transfer=o['transfer']))
            wrong=public_offer(give=1); ident=create(); saved=h.state()
            assert attempt(wrong)['status']=='no-match' and h.state()==saved
            tamper=copy.deepcopy(wrong['message']); tamper['signature']=('A' if tamper['signature'][0]!='A' else 'B')+tamper['signature'][1:]
            reject(action(h,'match-purchase',message=tamper)); assert h.state()==saved
            reject(h.command('cooperative','authorize-purchase',**terms()))
            ok(action(a,'cancel',transfer=wrong['transfer']))
            # Idempotent local authorization and restart.
            local('authorize-purchase',command_id=ident,**terms()); assert len(report())==2; harbor.restart()
            prepare(a)
            for actor in ('employment','business','market','freight','shipments'): cmd(actor,'enable')
            cmd('business','fund',citizen=owner,amount=4);cmd('business','buy-coal',citizen=owner,quantity=2)
            cmd('citizen','choose-job',citizen=owner,job='workshop');cmd('clock','advance');cmd('clock','advance')
            mandate=dict(action='create',id=str(uuid.uuid4()),owner=owner,peer=harbor.id,localTown='iron',remoteTown='haven',giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=1,maxLots=2,keep=0)
            ok(request(a,'/mandates/action',mandate));cmd('citizen','release',citizen=owner)
            start=h.state(); money=a.fiscal()['money']; cmd('clock','advance')
            first=request(a,'/mandates/report')['entries'][0]['offers'][0]['transfer']
            # Buyer signs using local authorization; crash before transport is recoverable.
            e=status(a)['transfers'][first]['offer']; ans=ok(action(h,'match-purchase',message=e)); assert ans['status']=='accepted'
            saved=h.state(); assert ok(action(h,'match-purchase',message=e))==ans and h.state()==saved
            harbor.restart(); steam.restart(); assert match(a,h)==[(first,'finished')]
            assert match(a,h)==[]
            cmd('clock','advance'); second=request(a,'/mandates/report')['entries'][0]['offers'][1]['transfer']
            assert match(a,h)==[(second,'finished')]; assert match(a,h)==[]
            end=h.state(); assert end['week']==start['week'] and end['stock']['tools']==start['stock']['tools']+4 and end['stock']['coal']==start['stock']['coal']-2
            assert report()[-1]['remainingLots']==0 and a.fiscal()['money']==money
            print('PASS: two autonomous offers matched under independent buyer consent, 4 tools for 2 coal, no money creation or Harbor clock change; restart and replay')
            o=public_offer(); saved=h.state(); assert attempt(o)['status']=='no-match' and h.state()==saved; ok(action(a,'cancel',transfer=o['transfer']))
            # Replenish coal with an explicit manual trade; it must not consume delegated budget.
            refill=offer(a,harbor.id,leg('iron','coal',2),leg('haven','tools',1)); acc=ok(action(h,'accept',message=refill['message'])); commit=ok(action(a,'commit',message=acc['message']));ok(action(h,'finish',message=commit['message']))
            cancel_id=create(maxLots=2); o=public_offer(); assert attempt(o)['status']=='accepted'; reserved=h.state()['stock']['coal'];
            another=public_offer(); saved=h.state(); assert attempt(another)['status']=='no-match' and h.state()==saved
            local('revoke-purchase',mandate=cancel_id); assert attempt(another)['status']=='no-match'; ok(action(a,'cancel',transfer=another['transfer']))
            ok(action(a,'cancel',transfer=o['transfer'])); harbor.restart(); assert match(a,h)==[(o['transfer'],'unwound')]; assert h.state()['stock']['coal']==reserved+1
            assert report()[-1]['remainingLots']==1 and report()[-1]['revoked']; assert match(a,h)==[]
            assert attempt(o)['status']=='no-match'
            manual=public_offer(); ok(action(h,'accept',message=manual['message'])); saved=h.state(); assert match(a,h)==[] and h.state()==saved
            print('PASS: no mandate, exact terms, trusted peer, signature, reserve, budget, cancellation, manual trade and revocation safeguards')
        finally: steam.stop(); harbor.stop()

if __name__=='__main__': run()
