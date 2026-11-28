"""Real HTTP private accounts, restart and independent Harbor trade."""
import tempfile, urllib.request, uuid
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
        a, h = steam.client, harbor.client
        try:
            steam.start(); harbor.start()
            initial = a.state(); assert not a.business()['eligible']; assert a.state() == initial
            reject(a.command('business', 'enable'))
            for endpoint in ('/business','/business.js'):
                with urllib.request.urlopen(a.base+endpoint) as r: assert r.status==200 and len(r.read())>100
            prepare(a)
            ok(a.command('employment','enable'))
            ok(a.command('employment','post-job',citizen='person-iron',wage=3))
            ok(a.command('employment','accept-job',citizen='person-mill',owner='person-iron'))
            o=offer(a,harbor.id,leg('iron','coal',4),leg('haven','tools',3))
            acceptance=ok(action(h,'accept',message=o['message']))
            escrow=a.state()['federation']; opening=a.fiscal()['money']
            ok(a.command('business','enable',command_id='private-business'))
            assert a.state()['federation']==escrow
            m=discover(a.base)['local']; assert m['profile']=='crossworld-local/8' and m['business']=='/business/report'
            assert 'business' not in discover(h.base)['local']
            before=stock(a,'iron','coal')
            ok(a.command('business','fund',citizen='person-iron',amount=6))
            ok(a.command('business','buy-coal',citizen='person-iron',quantity=1,command_id='purchase-coal'))
            assert stock(a,'iron','coal')==before-1
            steam.restart(); saved=a.state(); ok(a.command('business','buy-coal',citizen='person-iron',quantity=1,command_id='purchase-coal')); assert a.state()==saved
            public=stock(a,'iron','tools'); ok(a.command('clock','advance'))
            ledger=a.business()['accounts'][0]; assert ledger['tools']==2 and ledger['coal']==0 and ledger['payroll']==3 and ledger['revenue']==0
            assert stock(a,'iron','tools')==public and a.employment()['offers'][0]['last']['profit'] is None
            assert public<12
            reject(action(a,'offer',id=str(uuid.uuid4()),peer=harbor.id,give=leg('iron','tools',public+1),want=leg('haven','coal',1)))
            assert stock(a,'iron','tools')==public and a.business()['accounts'][0]==ledger
            assert a.fiscal()['money']==opening and a.fiscal()['businessCash']==ledger['cash']
            steam.restart(); assert a.business()['accounts'][0]==ledger
            ok(a.command('business','sell-tools',citizen='person-iron',quantity=2))
            assert stock(a,'iron','tools')==public+2 and a.business()['accounts'][0]['tools']==0
            commit=ok(action(a,'commit',message=acceptance['message'])); ok(action(h,'finish',message=commit['message']))
            assert stock(a,'iron','tools')==public+5 and h.state()['stock']=={'food':12,'coal':6,'tools':9}
            assert a.fiscal()['money']==opening and h.state()['week']==0
            ok(a.command('citizen','close-workshop',citizen='person-iron'))
            assert not a.business()['accounts'] and not a.employment()['offers'] and a.fiscal()['money']==opening
            print('PASS: HTTP funded business, private production, sale, restart, replay, active escrow, cross-engine barter and closure')
        finally:
            steam.stop(); harbor.stop()

if __name__=='__main__': run()
