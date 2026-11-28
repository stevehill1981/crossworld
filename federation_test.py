"""Exercise federation through two separately persisted Node processes via Python HTTP.
No shared engine imports, private keys or direct save writes in the relay client.
"""
import base64
import json
import os
import socket
import subprocess
import tempfile
import time
import uuid
from pathlib import Path
from gcp_client import GCP, federation_action as action, federation_status as status

ROOT = Path(__file__).resolve().parent

def port_number():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def ok(result):
    assert result['ok'], result
    return result


def reject(result):
    assert not result['ok'], result


def town(state, ident):
    return next(t for t in state['towns'] if t['id'] == ident)


def stock(client, ident, good):
    return town(client.state(), ident)['stock'][good]


class World:
    def __init__(self, tmp, world):
        self.world = world
        self.identity = tmp / (world + '.identity.json')
        self.save = tmp / (world + '.save.json')
        self.port = port_number()
        self.client = GCP(f'http://127.0.0.1:{self.port}')
        self.id = subprocess.check_output(['node', 'federation_cli.js', 'init', world, str(self.identity)], cwd=ROOT, text=True).strip()
        self.process = None

    def trust(self, other):
        subprocess.check_output(['node', 'federation_cli.js', 'trust', str(self.identity), str(other.identity)+'.pub.pem'], cwd=ROOT)

    def start(self):
        env = dict(os.environ, IDENTITY=str(self.identity), SAVE=str(self.save), PORT=str(self.port))
        self.process = subprocess.Popen(['node', 'server.js'], env=env, cwd=ROOT)
        for _ in range(100):
            if self.process.poll() is not None:
                raise RuntimeError('server exited')
            try:
                assert status(self.client)['authority'] == self.id
                return
            except OSError:
                time.sleep(.05)
        raise RuntimeError('server not ready')

    def stop(self):
        if self.process is not None and self.process.poll() is None:
            self.process.terminate()
            self.process.wait(timeout=5)

    def restart(self):
        saved = self.client.state()
        self.stop()
        self.start()
        assert self.client.state() == saved


def run():
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        steam, electric = World(tmp, 'steam'), World(tmp, 'electric')
        steam.trust(electric)
        electric.trust(steam)
        a, b = steam.client, electric.client
        try:
            steam.start(); electric.start()
            assert [w['id'] for w in a.state()['worlds']] == ['steam']
            assert [w['id'] for w in b.state()['worlds']] == ['electric']
            assert {t['id'] for t in a.state()['towns']}.isdisjoint(t['id'] for t in b.state()['towns'])
            assert 'PRIVATE KEY' not in json.dumps(a.state()) + json.dumps(status(a))
            assert 'PRIVATE KEY' not in json.dumps(b.state()) + json.dumps(status(b))
            import urllib.request
            for endpoint in ('/federation','/federation.js'):
                with urllib.request.urlopen(a.base+endpoint) as response:
                    assert response.status == 200 and len(response.read()) > 100
            initial_a, initial_b = a.state(), b.state()
            reject(a.command('merchant','open'))
            assert not a.state()['gate']
            initial_a=a.state()
            def proposal(**kwargs):
                return dict(dict(id=str(uuid.uuid4()),peer=electric.id,give=dict(town='iron',good='coal',quantity=4),want=dict(town='port',good='tools',quantity=3)),**kwargs)
            request = proposal()
            unknown = dict(request, peer='0'*64)
            reject(action(a,'offer',**unknown))
            reject(action(a,'offer',**dict(request,give=dict(town='port',good='coal',quantity=4))))
            assert a.state()==initial_a
            offered = ok(action(a,'offer',**request))
            assert stock(a,'iron','coal')==16 and stock(b,'port','tools')==10
            saved=a.state()
            assert action(a,'offer',**request)==offered and a.state()==saved
            reject(action(a,'offer',**dict(request,give=dict(town='iron',good='coal',quantity=5))))
            assert a.state()==saved
            # Change a signed quantity but retain its original signature.
            message=offered['message']
            data=json.loads(base64.urlsafe_b64decode(message['payload']+'='*((-len(message['payload']))%4)))
            data['terms']['give']['quantity']=12
            tampered=dict(message,payload=base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('='))
            reject(action(b,'accept',message=tampered))
            reject(action(a,'accept',message=message))
            assert b.state()==initial_b and a.state()==saved
            steam.restart()
            accepted=ok(action(b,'accept',message=message))
            assert stock(b,'port','tools')==7 and stock(a,'iron','tools')==10
            saved=b.state(); assert action(b,'accept',message=message)==accepted and b.state()==saved
            electric.restart()
            committed=ok(action(a,'commit',message=accepted['message']))
            assert stock(a,'iron','tools')==13 and stock(b,'port','coal')==20
            saved=a.state();assert action(a,'commit',message=accepted['message'])==committed and a.state()==saved
            reject(action(a,'cancel',transfer=offered['transfer']))
            steam.restart()
            finished=ok(action(b,'finish',message=committed['message']))
            assert stock(b,'port','coal')==24
            saved=b.state();assert action(b,'finish',message=committed['message'])==finished and b.state()==saved
            electric.restart()
            for good in ['food','coal','tools']:
                assert sum(t['stock'][good] for s in [a.state(),b.state()] for t in s['towns'])==sum(t['stock'][good] for s in [initial_a,initial_b] for t in s['towns'])
            assert a.state()['rail']==initial_a['rail'] and b.state()['rail']==initial_b['rail']
            print('PASS: separate processes/saves, pinned authorities, exact retries, signature tampering, recipient binding, restart at every phase, end-to-end commodity conservation')
            # Reserved tools cannot be spent on ordinary council investments.
            reserved=ok(action(a,'offer',**proposal(give=dict(town='iron',good='tools',quantity=12),want=dict(town='port',good='coal',quantity=1))))
            assert stock(a,'iron','tools')==1
            reject(a.command('council','invest',a='iron',good='food'))
            ok(action(a,'cancel',transfer=reserved['transfer']))
            assert stock(a,'iron','tools')==13
            print('PASS: escrow is unavailable to ordinary council investment')
            # Test cancellation after acceptance; buyer cannot unilaterally recover escrow.
            baseline_a,baseline_b=a.state(),b.state()
            offered=ok(action(a,'offer',**proposal()))
            accepted=ok(action(b,'accept',message=offered['message']))
            reject(action(b,'cancel',transfer=offered['transfer']))
            cancelled=ok(action(a,'cancel',transfer=offered['transfer']))
            assert stock(a,'iron','coal')==town(baseline_a,'iron')['stock']['coal']
            assert stock(b,'port','tools')==town(baseline_b,'port')['stock']['tools']-3
            assert action(a,'commit',message=accepted['message'])==cancelled
            reject(action(b,'finish',message=cancelled['message']))
            steam.restart();electric.restart()
            unwound=ok(action(b,'unwind',message=cancelled['message']))
            saved=b.state(); assert action(b,'unwind',message=cancelled['message'])==unwound and b.state()==saved
            assert a.state()['towns']==baseline_a['towns'] and b.state()['towns']==baseline_b['towns']
            # Cancellation may be relayed before offer: retain a durable tombstone.
            offered=ok(action(a,'offer',**proposal()))
            cancelled=ok(action(a,'cancel',transfer=offered['transfer']))
            ok(action(b,'unwind',message=cancelled['message']))
            electric.restart(); saved=b.state()
            reject(action(b,'accept',message=offered['message']))
            assert b.state()==saved
            # Or an out-of-order acceptance can be refunded by later cancellation.
            offered=ok(action(a,'offer',**proposal()))
            cancelled=ok(action(a,'cancel',transfer=offered['transfer']))
            accepted=ok(action(b,'accept',message=offered['message']))
            assert action(a,'commit',message=accepted['message'])==cancelled
            ok(action(b,'unwind',message=cancelled['message']))
            assert a.state()['towns']==baseline_a['towns'] and b.state()['towns']==baseline_b['towns']
            print('PASS: cancellation before/after acceptance, late acceptance, replayed refund, restart-safe cancellation tombstones')
            # Trade changes available construction supplies on one authority only.
            before=stock(a,'iron','tools'); assert before==13
            ok(a.command('council','invest',a='iron',good='food'))
            assert stock(a,'iron','tools')==before-2
            ok(a.command('citizen','take-control',citizen='person-iron'))
            ok(a.command('citizen','choose-job',citizen='person-iron',job='food'))
            snapshot=b.state();ok(a.command('clock','advance'))
            assert b.state()==snapshot
            assert a.state()['worlds'][0]['week']==1
            assert next(p for p in a.state()['citizens'] if p['id']=='person-iron')['lastJob']=='food'
            ok(b.command('clock','advance'))
            assert b.state()['worlds'][0]['week']==2 and a.state()['worlds'][0]['week']==1
            print('PASS: imported tools fund local investment, citizen employment, independently advanced clocks')
            # A separate, unconnected Steam instance provides a counterfactual.
            control_dir=tmp/'control';control_dir.mkdir()
            control=World(control_dir,'steam')
            control.trust(electric)
            try:
                control.start();c=control.client
                # Electric did not reciprocally trust this new authority.
                untrusted=ok(action(c,'offer',**proposal()))
                saved=b.state();reject(action(b,'accept',message=untrusted['message']));assert b.state()==saved
                ok(action(c,'cancel',transfer=untrusted['transfer']))
                ok(c.command('council','invest',a='iron',good='food'))
                ok(c.command('citizen','take-control',citizen='person-iron'))
                ok(c.command('citizen','choose-job',citizen='person-iron',job='food'))
                ok(c.command('clock','advance'))
                def build_until(client):
                    for _ in range(20):
                        t=town(client.state(),'iron')
                        if t['industry']['food']>=6:break
                        if t['cash']>=25 and t['stock']['tools']>=2:
                            ok(client.command('council','invest',a='iron',good='food'))
                        ok(client.command('clock','advance'))
                    return town(client.state(),'iron')
                connected,isolated=build_until(a),build_until(c)
                assert connected['industry']['food']==6 and isolated['industry']['food']==5
                assert isolated['cash']>=25 and isolated['stock']['tools']==0
                reject(c.command('council','invest',a='iron',good='food'))
                print('PASS: cross-world tools enable sixth farm investment; isolated counterfactual limited to five despite available cash')
            finally:control.stop()
        finally:
            steam.stop();electric.stop()
        # Refuse to open the save with another identity, or without identity.
        for identity in [str(electric.identity),str(control.identity),'']:
            env=dict(os.environ,SAVE=str(steam.save),PORT=str(steam.port))
            env.pop('IDENTITY',None)
            if identity:env['IDENTITY']=identity
            result=subprocess.run(['node','server.js'],cwd=ROOT,env=env,capture_output=True,text=True,timeout=5)
            assert result.returncode!=0
        print('PASS: save authority binding and refusal of identity-free restart')


if __name__=='__main__':run()
