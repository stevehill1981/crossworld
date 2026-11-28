"""Cross-engine private inventory binding via real HTTP, with no peer changes."""
import tempfile, uuid, urllib.request, json
from pathlib import Path
from employment_http_test import prepare
from federation_test import World, ok, reject, stock
from harbor_test import Harbor, offer, leg
from gcp_client import federation_action as action
from gcp_discover import discover


def run():
    with tempfile.TemporaryDirectory() as directory:
        steam, harbor = World(Path(directory), 'steam'), Harbor(Path(directory))
        steam.trust(harbor); harbor.trust(steam)
        a,h=steam.client,harbor.client; owner='person-iron'
        def cmd(actor,kind,**kw): return ok(a.command(actor,kind,**kw))
        def firm(): return next(b for b in a.business()['accounts'] if b['owner']==owner)
        def make(give,want): return dict(id=str(uuid.uuid4()),peer=harbor.id,privateOwner=owner,give=give,want=want)
        try:
            steam.start(); harbor.start(); prepare(a)
            for actor in ('employment','business','market','freight','shipments'): cmd(actor,'enable')
            assert discover(a.base)['federation']['privateInventory']['ownerField']=='privateOwner'
            assert 'privateInventory' not in discover(h.base)['federation']
            for endpoint in ('/private-border','/private-border.js','/private-border/report'):
                with urllib.request.urlopen(a.base+endpoint) as r: assert r.status==200 and len(r.read())>100
            cmd('business','fund',citizen=owner,amount=4)
            cmd('business','buy-coal',citizen=owner,quantity=1)
            cmd('citizen','choose-job',citizen=owner,job='workshop'); cmd('clock','advance')
            assert firm()['tools']==2 and firm()['coal']==0,firm()
            public={g:stock(a,'iron',g) for g in ('coal','tools')}; opening=a.fiscal()['money']; week=h.state()['week']; hs=h.state()['stock']
            terms=make(leg('iron','tools',2),leg('haven','coal',2))
            # Uncontrolled owners may not initiate private trade.
            cmd('citizen','release',citizen=owner); reject(action(a,'offer',**terms)); cmd('citizen','take-control',citizen=owner)
            reject(action(a,'offer',**dict(terms,privateOwner='person-mill')))
            o=ok(action(a,'offer',**terms)); assert a.state()['version']==12 and firm()['tools']==0
            assert discover(a.base)['local']['profile']=='crossworld-local/12'
            reject(a.command('citizen','close-workshop',citizen=owner))
            reject(a.command('market','specialize',citizen=owner,specialty='mine'))
            reject(action(a,'offer',**{k:v for k,v in terms.items() if k!='privateOwner'}))
            steam.restart(); assert action(a,'offer',**terms)==o
            ac=ok(action(h,'accept',message=o['message'])); harbor.restart()
            co=ok(action(a,'commit',message=ac['message'])); steam.restart(); assert action(a,'commit',message=ac['message'])==co
            ok(action(h,'finish',message=co['message'])); harbor.restart()
            assert firm()['coal']==2 and firm()['tools']==0
            assert {g:stock(a,'iron',g) for g in public}==public
            assert h.state()['stock']['coal']==hs['coal']-2 and h.state()['stock']['tools']==hs['tools']+2
            assert h.state()['week']==week and a.fiscal()['money']==opening
            print('PASS: private Node seller to unchanged Python buyer, exact stock conservation, no municipal transaction, restart and binding replay')
            # Reverse direction: private buyer reserves coal, refund on signed cancel.
            o=offer(h,steam.id,leg('haven','tools',1),leg('iron','coal',1)); ac=ok(action(a,'accept',privateOwner=owner,message=o['message']))
            assert firm()['coal']==1; reject(action(a,'accept',message=o['message']))
            steam.restart(); assert action(a,'accept',privateOwner=owner,message=o['message'])==ac
            ca=ok(action(h,'cancel',transfer=o['transfer'])); ok(action(a,'unwind',message=ca['message'])); steam.restart(); saved=a.state(); ok(action(a,'unwind',message=ca['message'])); assert a.state()==saved and firm()['coal']==2
            # Reverse successful exchange, then imported coal feeds another production batch.
            o=offer(h,steam.id,leg('haven','tools',1),leg('iron','coal',1)); ac=ok(action(a,'accept',privateOwner=owner,message=o['message'])); co=ok(action(h,'commit',message=ac['message'])); ok(action(a,'finish',message=co['message'])); steam.restart()
            assert firm()['tools']==1 and firm()['coal']==1
            cmd('clock','advance'); assert firm()['tools']==3 and firm()['coal']==0 and a.fiscal()['money']==opening and h.state()['week']==week
            print('PASS: private Node buyer, cancellation refund and replay, successful reverse exchange; imported coal makes two additional tools while Haven clock stays fixed')
        finally: steam.stop(); harbor.stop()

if __name__=='__main__': run()
