"""Live v9 authority, discovery, independent Python client and signed barter."""
import tempfile, urllib.request
from pathlib import Path
from federation_test import World, ok, reject, stock
from harbor_test import Harbor, offer, leg
from gcp_client import federation_action as action
from gcp_discover import discover

with tempfile.TemporaryDirectory() as directory:
    a_world,b_world=World(Path(directory),'steam'),Harbor(Path(directory))
    a_world.trust(b_world); b_world.trust(a_world)
    a,b=a_world.client,b_world.client
    try:
        a_world.start(); b_world.start()
        before=a.state(); assert a.labour()['eligible'] is False; assert a.state()==before
        reject(a.command('labour','enable'))
        for endpoint in ('/labour','/labour.js'):
            with urllib.request.urlopen(a.base+endpoint) as r: assert r.status==200 and len(r.read())>100
        ok(a.command('treasury','enable-circular'))
        o=offer(a,b_world.id,leg('iron','coal',4),leg('haven','tools',3)); acceptance=ok(action(b,'accept',message=o['message']))
        escrow=a.state()['federation']; ok(a.command('labour','enable',command_id='enable-labour')); assert a.state()['federation']==escrow
        assert a.state()['version']==6 and discover(a.base)['local']['profile']=='crossworld-local/6'
        assert discover(a.base)['local']['labour']=='/labour/report'; assert any(r['id']=='labour' for r in discover(a.base)['local']['roles'])
        a_world.restart(); saved=a.state(); ok(a.command('labour','enable',command_id='enable-labour')); assert a.state()==saved
        commit=ok(action(a,'commit',message=acceptance['message'])); ok(action(b,'finish',message=commit['message']))
        assert stock(a,'iron','coal')==16 and stock(a,'iron','tools')==13
        assert b.state()['stock']=={'food':12,'coal':6,'tools':9}
        ok(a.command('labour','set-priority',a='ash',priority='tools'))
        ok(a.command('clock','advance')); r=a.labour(); t=next(t for t in r['towns'] if t['id']=='ash'); assert t['labour']['priority']=='tools' and t['labour']['last']['hired']['tools']==3
        assert a.fiscal()['money']==550 and b.state()['week']==0
        a_world.restart(); assert a.labour()==r
        print('PASS: live labour discovery and assets, activation with escrow, cross-engine barter, priority, actual hiring, replay and restart')
    finally:
        a_world.stop(); b_world.stop()
