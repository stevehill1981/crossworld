"""Direct business-to-business trade via GCP from an independent Python client."""
import tempfile
import urllib.request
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
        mine, forge = 'person-iron', 'person-ash'
        try:
            steam.start(); harbor.start()
            assert not a.market()['eligible']; reject(a.command('market','enable'))
            for endpoint in ('/market','/market.js'):
                with urllib.request.urlopen(a.base+endpoint) as r:
                    assert r.status == 200 and len(r.read()) > 100
            prepare(a)
            ok(a.command('employment','enable')); ok(a.command('business','enable'))
            o = offer(a,harbor.id,leg('iron','coal',4),leg('haven','tools',3))
            acceptance = ok(action(h,'accept',message=o['message']))
            escrow = a.state()['federation']; opening = a.fiscal()['money']
            ok(a.command('market','enable'))
            assert a.state()['federation'] == escrow
            manifest = discover(a.base)['local']; assert manifest['profile'] == 'crossworld-local/9' and manifest['market'] == '/market/report'
            assert 'market' not in discover(h.base)['local']
            ok(a.command('market','specialize',citizen=mine,specialty='mine'))
            ok(a.command('citizen','choose-job',citizen=mine,job='workshop'))
            ok(a.command('rail','build',a='ash',b='iron',good='food'))
            ok(a.command('citizen','take-control',citizen=forge))
            ok(a.command('citizen','travel',citizen=forge,b='iron'))
            ok(a.command('citizen','open-workshop',citizen=forge))
            ok(a.command('citizen','choose-job',citizen=forge,job='workshop'))
            ok(a.command('business','fund',citizen=forge,amount=4))
            ok(a.command('clock','advance'))
            ok(a.command('market','list',citizen=mine,good='coal',quantity=2,unitPrice=2))
            steam.restart(); listing = a.market()['offers'][0]
            before = stock(a,'iron','coal')
            terms = dict(citizen=forge,seller=mine,listing=listing['id'],good='coal',unitPrice=2,quantity=1)
            reject(a.command('market','buy',**dict(terms,unitPrice=3)))
            ok(a.command('market','buy',command_id='direct-purchase',**terms))
            assert stock(a,'iron','coal') == before
            steam.restart(); saved = a.state()
            ok(a.command('market','buy',command_id='direct-purchase',**terms)); assert a.state() == saved
            accounts = {b['owner']:b for b in a.market()['accounts']}
            assert accounts[mine]['cash'] == accounts[forge]['cash'] == 2
            assert accounts[mine]['coal'] == accounts[forge]['coal'] == 1
            ok(a.command('clock','advance'))
            accounts = {b['owner']:b for b in a.market()['accounts']}
            assert accounts[forge]['tools'] == 2 and accounts[forge]['inputs'] == 2
            assert accounts[mine]['revenue'] == 2
            public = stock(a,'iron','tools')
            commit = ok(action(a,'commit',message=acceptance['message'])); ok(action(h,'finish',message=commit['message']))
            assert stock(a,'iron','tools') == public + 3
            assert h.state()['week'] == 0 and a.fiscal()['money'] == opening
            steam.restart(); assert {b['owner']:b for b in a.market()['accounts']} == accounts
            print('PASS: live private mine and forge, discovery, standing offer, partial fill, stale price rejection, replay/restart, independent Harbor barter during market activation')
        finally:
            steam.stop(); harbor.stop()

if __name__ == '__main__': run()
