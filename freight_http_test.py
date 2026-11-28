"""Actual local freight gameplay, persistence, discovery, and independent federation."""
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
            reject(a.command('freight','enable'))
            for endpoint in ('/freight','/freight.js','/market','/market.js'):
                with urllib.request.urlopen(a.base+endpoint) as r:
                    assert r.status == 200 and len(r.read()) > 100
            prepare(a)
            for actor in ('employment','business','market'):
                ok(a.command(actor,'enable'))
            o = offer(a,harbor.id,leg('iron','coal',4),leg('haven','tools',3))
            acceptance = ok(action(h,'accept',message=o['message']))
            escrow = a.state()['federation']; opening = a.fiscal()['money']
            ok(a.command('freight','enable'))
            assert a.state()['federation'] == escrow
            manifest = discover(a.base)['local']
            assert manifest['profile']=='crossworld-local/10' and manifest['freight']=='/freight/report'
            assert 'freight' not in discover(h.base)['local']
            ok(a.command('market','specialize',citizen=mine,specialty='mine'))
            ok(a.command('citizen','choose-job',citizen=mine,job='workshop'))
            ok(a.command('rail','build',a='ash',b='iron',good='food'))
            ok(a.command('citizen','take-control',citizen=forge))
            ok(a.command('citizen','open-workshop',citizen=forge))
            ok(a.command('citizen','choose-job',citizen=forge,job='workshop'))
            ok(a.command('business','fund',citizen=forge,amount=6))
            ok(a.command('clock','advance'))
            ok(a.command('market','list',citizen=mine,good='coal',quantity=2,unitPrice=2,remote=True))
            ok(a.command('freight','offer',a='iron',b='ash',fee=1,capacity=1))
            steam.restart(); listing=a.market()['offers'][0]
            q=next(r['policy'] for r in a.freight()['lines'] if r['policy'])
            terms=dict(citizen=forge,seller=mine,listing=listing['id'],good='coal',unitPrice=2,quantity=1,freightId=q['id'],freightFee=q['fee'])
            before=a.state(); reject(a.command('market','buy',**dict(terms,freightFee=2)))
            assert a.state()['business']==before['business']
            ok(a.command('market','buy',command_id='remote-order',**terms))
            after=a.state(); assert after['rail']==before['rail']+1 and after['towns']==before['towns']
            accounts={b['owner']:b for b in a.market()['accounts']}
            assert accounts[mine]['cash']==2 and accounts[forge]['cash']==3 and accounts[forge]['coal']==1
            steam.restart(); saved=a.state()
            ok(a.command('market','buy',command_id='remote-order',**terms)); assert a.state()==saved
            reject(a.command('market','buy',**terms))
            ok(a.command('clock','advance'))
            accounts={b['owner']:b for b in a.market()['accounts']}
            assert accounts[forge]['tools']==2 and accounts[forge]['inputs']==3
            assert next(r['policy'] for r in a.freight()['lines'] if r['policy'])['available']==1
            public=stock(a,'iron','tools')
            commit=ok(action(a,'commit',message=acceptance['message'])); ok(action(h,'finish',message=commit['message']))
            assert stock(a,'iron','tools')==public+3 and h.state()['week']==0 and a.fiscal()['money']==opening
            steam.restart(); assert {b['owner']:b for b in a.market()['accounts']}==accounts
            print('PASS: live remote mine and forge, opt-in carrier, stale fee, capacity, replay/restart, paid production, unchanged public stock and independent Harbor barter')
        finally:
            steam.stop(); harbor.stop()

if __name__=='__main__': run()
