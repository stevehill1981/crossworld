"""Live cross-engine interoperability and fiscal save/HTTP regression."""
import tempfile
import urllib.request
from pathlib import Path
from federation_test import World, ok, reject, stock
from harbor_test import Harbor, offer, leg
from gcp_client import federation_action as action
from gcp_discover import discover

with tempfile.TemporaryDirectory() as directory:
    steam, harbor = World(Path(directory), 'steam'), Harbor(Path(directory))
    steam.trust(harbor); harbor.trust(steam)
    a,b=steam.client,harbor.client
    try:
        steam.start(); harbor.start()
        before=a.state(); report=a.fiscal(); assert report['money']==550 and report['profile']=='legacy/1'
        assert a.state()==before
        manifest=discover(a.base); assert manifest['local']['fiscal']=='/fiscal'
        assert 'treasury' in [r['id'] for r in manifest['local']['roles']]
        for endpoint in ('/treasury','/treasury.js'):
            with urllib.request.urlopen(a.base+endpoint) as response: assert response.status==200 and len(response.read())>100
        o=offer(a,harbor.id,leg('iron','coal',4),leg('haven','tools',3))
        acceptance=ok(action(b,'accept',message=o['message']))
        # Enable with a pending signed exchange; neither balances nor escrow are reinitialized.
        prior=a.state(); ok(a.command('treasury','enable-circular',command_id='enable-fiscal'))
        assert a.state()['federation']==prior['federation']
        assert a.state()['version']==5 and discover(a.base)['local']['profile']=='crossworld-local/5'
        assert a.fiscal()['money']==a.fiscal()['openingMoney']==550
        steam.restart(); saved=a.state(); ok(a.command('treasury','enable-circular',command_id='enable-fiscal')); assert a.state()==saved
        commit=ok(action(a,'commit',message=acceptance['message'])); ok(action(b,'finish',message=commit['message']))
        assert stock(a,'iron','coal')==16 and stock(a,'iron','tools')==13
        assert b.state()['stock']=={'food':12,'coal':6,'tools':9}
        assert a.fiscal()['money']==550
        ok(a.command('treasury','set-wage',a='ash',wage=2)); reject(a.command('treasury','set-wage',a='ash',wage=5))
        for _ in range(10):
            ok(a.command('clock','advance')); assert a.fiscal()['money']==550
        steam.restart(); assert next(t for t in a.fiscal()['towns'] if t['id']=='ash')['household']['wage']==2
        assert b.state()['week']==0
        print('PASS: live fiscal discovery, pages, activation during escrow, restart, replay, Node-Python barter and fixed money with independent clocks')
    finally:
        steam.stop(); harbor.stop()
