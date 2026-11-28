"""Private jobs through actual HTTP, with independent cross-engine federation."""
import tempfile, urllib.request
from pathlib import Path
from federation_test import World, ok, reject, stock
from harbor_test import Harbor, offer, leg
from gcp_client import federation_action as action
from gcp_discover import discover


def prepare(client):
    def cmd(actor, kind, **fields):
        return ok(client.command(actor, kind, **fields))
    cmd('citizen','take-control',citizen='person-iron')
    cmd('citizen','choose-job',citizen='person-iron',job='coal')
    cmd('rail','build',a='iron',b='mill',good='food')
    for _ in range(4): cmd('clock','advance')
    cmd('citizen','open-workshop',citizen='person-iron')
    cmd('citizen','choose-job',citizen='person-iron',job='rest')
    cmd('treasury','enable-circular')
    cmd('labour','enable')
    cmd('citizen','take-control',citizen='person-mill')
    cmd('citizen','travel',citizen='person-mill',b='iron')


def run():
    with tempfile.TemporaryDirectory() as directory:
        a_world,b_world=World(Path(directory),'steam'),Harbor(Path(directory))
        a_world.trust(b_world); b_world.trust(a_world)
        a,b=a_world.client,b_world.client
        try:
            a_world.start(); b_world.start()
            initial=a.state(); assert not a.employment()['eligible']; assert a.state()==initial
            reject(a.command('employment','enable'))
            for endpoint in ('/employment','/employment.js','/citizen'):
                with urllib.request.urlopen(a.base+endpoint) as r: assert r.status==200 and len(r.read())>100
            prepare(a)
            o=offer(a,b_world.id,leg('iron','coal',4),leg('haven','tools',3)); acceptance=ok(action(b,'accept',message=o['message']))
            escrow=a.state()['federation']; opening=a.fiscal()['money']
            ok(a.command('employment','enable',command_id='enable-jobs')); assert a.state()['federation']==escrow
            manifest=discover(a.base); assert manifest['local']['profile']=='crossworld-local/7'; assert manifest['local']['employment']=='/employment/report'; assert any(r['id']=='employment' for r in manifest['local']['roles'])
            assert discover(b.base)['local'].get('employment') is None
            ok(a.command('employment','post-job',citizen='person-iron',wage=3))
            ok(a.command('employment','accept-job',citizen='person-mill',owner='person-iron',command_id='take-job')); a_world.restart()
            saved=a.state(); ok(a.command('employment','accept-job',citizen='person-mill',owner='person-iron',command_id='take-job')); assert a.state()==saved
            reject(a.command('citizen','choose-job',citizen='person-mill',job='coal'))
            ok(a.command('clock','advance')); report=a.employment(); job=report['offers'][0]; assert job['last']=={'week':5,'worker':'person-mill','produced':2,'wage':3,'profit':2}; assert job['paid']==3
            assert a.fiscal()['money']==opening and b.state()['week']==0
            a_world.restart(); assert a.employment()==report
            tools=stock(a,'iron','tools'); commit=ok(action(a,'commit',message=acceptance['message'])); ok(action(b,'finish',message=commit['message'])); assert stock(a,'iron','tools')==tools+3 and b.state()['stock']=={'food':12,'coal':6,'tools':9}
            ok(a.command('employment','quit-job',citizen='person-mill')); assert a.employment()['offers'][0]['worker'] is None
            ok(a.command('citizen','choose-job',citizen='person-mill',job='rest')); ok(a.command('employment','withdraw-job',citizen='person-iron')); assert not a.employment()['offers']; assert a.fiscal()['money']==opening
            print('PASS: live gameplay using only HTTP commands, private job discovery, paid batch, replay/restart, opt-out, activation with escrow and independent Node-Python barter')
        finally:
            a_world.stop(); b_world.stop()


if __name__=='__main__': run()
