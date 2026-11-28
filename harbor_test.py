"""Black-box interop tests: Python authority and unchanged Node authority."""
import base64
import json
import subprocess
import tempfile
import time
import uuid
from pathlib import Path
from federation_test import World, port_number, ok, reject, stock
from gcp_client import GCP, federation_action as action, federation_status as status

ROOT=Path(__file__).resolve().parent

class Harbor:
    def __init__(self,tmp):
        self.identity=tmp/'harbor.identity.json'; self.save=tmp/'harbor.save.json'; self.port=port_number()
        self.client=GCP(f'http://127.0.0.1:{self.port}')
        self.id=subprocess.check_output(['python','harbor.py','init',str(self.identity)],cwd=ROOT,text=True).strip(); self.process=None
    def trust(self,peer):
        subprocess.check_call(['python','harbor.py','trust',str(self.identity),str(peer.identity)+'.pub.pem'],cwd=ROOT,stdout=subprocess.DEVNULL)
    def start(self):
        self.process=subprocess.Popen(['python','harbor.py','serve',str(self.identity),str(self.save),'--port',str(self.port)],cwd=ROOT)
        for _ in range(100):
            if self.process.poll() is not None: raise RuntimeError('harbor exited')
            try:
                assert status(self.client)['authority']==self.id; return
            except OSError: time.sleep(.05)
        raise RuntimeError('harbor not ready')
    stop=World.stop
    restart=World.restart


def offer(a, peer, give, want):
    return ok(action(a,'offer',id=str(uuid.uuid4()),peer=peer,give=give,want=want))

def leg(town,good,quantity): return dict(town=town,good=good,quantity=quantity)

def run():
    with tempfile.TemporaryDirectory() as directory:
        tmp=Path(directory); steam=World(tmp,'steam'); harbor=Harbor(tmp); isolated=None
        steam.trust(harbor); harbor.trust(steam); a,b=steam.client,harbor.client
        try:
            steam.start(); harbor.start()
            assert b.state()['schema']=='harbor/1' and status(b)['world']=='harbor'
            import urllib.request
            with urllib.request.urlopen(b.base+'/') as response: assert b'Haven Cooperative' in response.read()
            initial_a,initial_b=a.state(),b.state()
            assert 'PRIVATE KEY' not in json.dumps(initial_b)+json.dumps(status(b))
            # Node seller, Python buyer: verify both signature directions, restart all phases.
            o=offer(a,harbor.id,leg('iron','coal',4),leg('haven','tools',3))
            message=o['message']; data=json.loads(base64.urlsafe_b64decode(message['payload']+'='*(-len(message['payload'])%4)))
            data['terms']['give']['quantity']=5
            tampered=dict(message,payload=base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('='))
            reject(action(b,'accept',message=tampered)); reject(action(a,'accept',message=message)); assert b.state()==initial_b
            steam.restart(); accept=ok(action(b,'accept',message=message)); harbor.restart(); assert action(b,'accept',message=message)==accept
            commit=ok(action(a,'commit',message=accept['message'])); steam.restart(); assert action(a,'commit',message=accept['message'])==commit
            finish=ok(action(b,'finish',message=commit['message'])); harbor.restart(); saved=b.state(); assert action(b,'finish',message=commit['message'])==finish and b.state()==saved
            assert stock(a,'iron','coal')==16 and stock(a,'iron','tools')==13
            assert b.state()['stock']=={'food':12,'coal':6,'tools':9}
            print('PASS: Node seller / Python buyer, signature tampering, replay, restart and commodity conservation')
            # Python seller, Node buyer; cancellation after acceptance, late acceptance.
            o=offer(b,steam.id,leg('haven','tools',2),leg('iron','coal',2)); accept=ok(action(a,'accept',message=o['message']))
            cancelled=ok(action(b,'cancel',transfer=o['transfer'])); harbor.restart()
            assert action(b,'commit',message=accept['message'])==cancelled
            ok(action(a,'unwind',message=cancelled['message'])); assert b.state()['stock']==saved['stock'] and stock(a,'iron','coal')==16
            # Python seller successful, then Node seller cancellation before Python sees offer.
            o=offer(b,steam.id,leg('haven','tools',1),leg('iron','coal',1)); ac=ok(action(a,'accept',message=o['message'])); co=ok(action(b,'commit',message=ac['message'])); harbor.restart(); ok(action(a,'finish',message=co['message']))
            assert b.state()['stock']=={'food':12,'coal':7,'tools':8} and stock(a,'iron','coal')==15 and stock(a,'iron','tools')==14
            o=offer(a,harbor.id,leg('iron','coal',1),leg('haven','tools',1)); ca=ok(action(a,'cancel',transfer=o['transfer'])); ok(action(b,'unwind',message=ca['message'])); harbor.restart(); reject(action(b,'accept',message=o['message']))
            # Node seller cancellation after Python acceptance.
            o=offer(a,harbor.id,leg('iron','coal',1),leg('haven','tools',1)); ac=ok(action(b,'accept',message=o['message'])); assert b.state()['stock']['tools']==7
            ca=ok(action(a,'cancel',transfer=o['transfer'])); ok(action(b,'unwind',message=ca['message'])); harbor.restart(); ok(action(b,'unwind',message=ca['message'])); assert b.state()['stock']['tools']==8
            print('PASS: Python seller / Node buyer, both cancellation directions, tombstones and refunds')
            # Control authority from a clean save with no trade, same commands and weeks.
            (tmp/'control').mkdir(); isolated=Harbor(tmp/'control'); isolated.start(); c=isolated.client
            for client in (b,c):
                ok(client.command('cooperative','allocate',allocation={'fish':2,'salvage':0,'forge':2})); reject(client.command('cooperative','allocate',allocation={'fish':True,'salvage':1,'forge':2}))
                ok(client.command('cooperative','build-breakwater'))
                for i in range(2):
                    cmd_id=f'week-{i}'; r=ok(client.command('cooperative','tick',command_id=cmd_id)); assert client.command('cooperative','tick',command_id=cmd_id)==r
                    reject(client.command('cooperative','build-breakwater',command_id=cmd_id))
            # Isolate the production effect by counting actual forged tools, not stock (trade alters stock).
            produced=lambda client:sum(e['forged'] for e in client.state()['events'] if e['type']=='cooperative.week')
            assert produced(b)==9 and produced(c)==3, (b.state(),c.state())
            assert b.state()['week']==c.state()['week']==2 and a.state()['worlds'][0]['week']==0
            print(f'PASS: same two-week production plan: traded Harbor forged {produced(b)} tools; isolated Harbor forged {produced(c)}')
            # Both can operate without any peer. Third week storm protected, no shortage.
            steam.stop(); ok(b.command('cooperative','tick')); ok(c.command('cooperative','tick'))
            assert b.state()['events'][-1]['storm'] and b.state()['events'][-1]['catch']==6
            assert b.state()['shortages']==0
            harbor.restart(); print('PASS: peer offline, local play and persistence, independent clocks, command idempotency')
        finally:
            steam.stop(); harbor.stop()
            if isolated: isolated.stop()

if __name__=='__main__': run()
