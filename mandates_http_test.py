"""Live delegated commerce against the unchanged independent Python world."""
import json, tempfile, uuid, urllib.request, urllib.error
from pathlib import Path
from employment_http_test import prepare
from federation_test import World, ok, reject
from harbor_test import Harbor, offer, leg
from gcp_client import federation_action as action, federation_status as status
from gcp_discover import discover
from gcp_relay import relay


def request(client, path, body=None):
    req=urllib.request.Request(client.base+path, data=None if body is None else json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=5) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        assert e.code==400; return json.load(e)


def run():
    with tempfile.TemporaryDirectory() as directory:
        steam, harbor=World(Path(directory),'steam'),Harbor(Path(directory))
        steam.trust(harbor); harbor.trust(steam); a,h=steam.client,harbor.client; owner='person-iron'
        def cmd(actor,kind,**kw): return ok(a.command(actor,kind,**kw))
        def firm(): return next(b for b in a.business()['accounts'] if b['owner']==owner)
        def journal(): return request(a,'/mandates/report')['entries']
        def mandate(**kw): return request(a,'/mandates/action',kw)
        def record(key): return status(a)['transfers'][key]
        try:
            steam.start(); harbor.start()
            old=h.state()['stock']; outgoing=offer(a,harbor.id,leg('iron','coal',1),leg('haven','tools',1)); ok(action(h,'accept',message=outgoing['message'])); ok(action(a,'cancel',transfer=outgoing['transfer']))
            assert relay(a,h,outgoing['transfer'])=='unwound' and h.state()['stock']==old
            saved=h.state(); assert relay(a,h,outgoing['transfer'])=='unwound' and h.state()==saved
            print('PASS: relay of signed cancellation restores buyer inventory and is idempotent on replay')
            prepare(a)
            for actor in ('employment','business','market','freight','shipments'): cmd(actor,'enable')
            assert discover(a.base)['federation']['tradeMandates']['action']=='/mandates/action'
            assert 'tradeMandates' not in discover(h.base)['federation']
            for url in ('/mandates','/mandates.js'):
                with urllib.request.urlopen(a.base+url) as r: assert r.status==200 and len(r.read())>100
            cmd('business','fund',citizen=owner,amount=4); cmd('business','buy-coal',citizen=owner,quantity=2)
            cmd('citizen','choose-job',citizen=owner,job='workshop'); cmd('clock','advance'); cmd('clock','advance')
            assert firm()['tools']==4,firm()
            terms=dict(action='create',id=str(uuid.uuid4()),owner=owner,peer=harbor.id,localTown='iron',remoteTown='haven',giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=1,maxLots=2,keep=0)
            ok(mandate(**terms)); assert a.state()['version']==13; steam.restart(); assert journal()[0]['remainingLots']==2
            assert discover(a.base)['local']['profile']=='crossworld-local/13'
            cmd('citizen','release',citizen=owner); initial=h.state(); money=a.fiscal()['money']
            # Untrusted local HTTP callers cannot use the internal delegation path.
            reject(action(a,'offer',id=str(uuid.uuid4()),peer=harbor.id,privateOwner=owner,delegatedOwner=owner,give={'town':'iron','good':'tools','quantity':1},want={'town':'haven','good':'coal','quantity':1}))
            cmd('clock','advance',command_id='mandate-turn-1'); key=journal()[0]['offers'][0]['transfer']; assert record(key)['status']=='offered'
            assert relay(a,h,key)=='waiting for explicit buyer acceptance' and h.state()==initial
            saved=a.state(); cmd('clock','advance',command_id='mandate-turn-1'); assert a.state()==saved
            cmd('clock','advance'); assert len(journal()[0]['offers'])==1
            steam.restart(); ok(action(h,'accept',message=record(key)['offer'])); harbor.restart()
            assert relay(a,h,key)=='finished'; steam.restart(); harbor.restart(); after=h.state(); assert relay(a,h,key)=='finished' and h.state()==after
            cmd('clock','advance')
            assert len(journal()[0]['offers'])==2,journal()
            key2=journal()[0]['offers'][1]['transfer']; ok(action(h,'accept',message=record(key2)['offer'])); assert relay(a,h,key2)=='finished'
            cmd('clock','advance'); assert len(journal()[0]['offers'])==2 and journal()[0]['remainingLots']==0
            assert h.state()['stock']['coal']==initial['stock']['coal']-2 and h.state()['stock']['tools']==initial['stock']['tools']+4
            assert h.state()['week']==initial['week'] and a.fiscal()['money']==money
            cmd('citizen','take-control',citizen=owner); next_terms=dict(terms,id=str(uuid.uuid4()),maxLots=1); ok(mandate(**next_terms)); ok(mandate(action='revoke',id=next_terms['id'])); steam.restart(); cmd('clock','advance'); assert journal()[1]['offers']==[] and journal()[1]['revoked']
            print('PASS: two delegated offers after release, explicit independent Haven consent, restart-safe relay, duplicate clock retry, budget and revocation; 4 tools for 2 coal, fixed money and independent clocks')
        finally: steam.stop(); harbor.stop()

if __name__=='__main__': run()
