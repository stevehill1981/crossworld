"""Live three-world experiment: cancellation changes the next supplier choice."""
import json, tempfile, urllib.request
from pathlib import Path
from federation_test import World
from private_commerce_walkthrough import OWNER
from gcp_client import federation_status as status
from gcp_discover import discover
from gcp_compete import compete


from reliability_scenario import prepare


def run():
    with tempfile.TemporaryDirectory() as tmp:
        worlds=[]
        for name in ('cheap','dear','buyer'):
            path=Path(tmp)/name;path.mkdir();worlds.append(World(path,'steam'))
        cheap,dear,buyer=worlds
        for w in (cheap,dear):w.trust(buyer);buyer.trust(w)
        try:
            for w in worlds:w.start()
            a,c,b=(w.client for w in worlds)
            cancelled=prepare(a,c,b,cheap.id,dear.id,buyer.id)
            def firm():return next(y for y in b.business()['accounts'] if y['owner']==OWNER)
            def report():
                with urllib.request.urlopen(b.base+'/purchases/report',timeout=5) as r:return {e['peer']:e for e in json.load(r)['entries']}
            assert discover(b.base)['federation']['purchaseReliability']['profile']=='crossworld-purchase-reliability/1'
            assert discover(b.base)['local']['profile']=='crossworld-local/17'
            assert report()[cheap.id]['supplierHistory']=={'finished':0,'unwound':1}
            assert report()[dear.id]['supplierHistory']=={'finished':0,'unwound':0}
            assert status(b)['transfers'][cancelled]['status']=='unwound'
            ka=next(k for k,r in status(a)['transfers'].items() if r['status']=='offered')
            kc=next(k for k,r in status(c)['transfers'].items() if r['status']=='offered')
            for w in worlds:w.restart()
            before=firm();money=[x.fiscal()['money'] for x in (a,c,b)];clocks=[x.state()['turn'] for x in (a,c,b)]
            result=dict(compete(b,[a,c]));assert result=={ka:'no-match',kc:'finished'},result
            after=firm();assert after['tools']==before['tools']+2 and after['coal']==before['coal']-2
            assert report()[dear.id]['supplierHistory']=={'finished':1,'unwound':0}
            assert status(a)['transfers'][ka]['status']=='offered'
            assert [x.fiscal()['money'] for x in (a,c,b)]==money and [x.state()['turn'] for x in (a,c,b)]==clocks
            for w in worlds:w.restart()
            assert report()[cheap.id]['supplierHistory']=={'finished':0,'unwound':1}
            assert report()[dear.id]['supplierHistory']=={'finished':1,'unwound':0}
            print('PASS: 1 coal / 2 tools + 1 reliability penalty loses to 2 coal / 2 tools; buyer coal',before['coal'],'->',after['coal'],'tools',before['tools'],'->',after['tools'],'; independent clocks, money, restart and replay')
        finally:
            for w in worlds:w.stop()

if __name__=='__main__':run()
