"""Three independently persisted authorities, no buyer-side pinned supplier."""
import json, tempfile, urllib.request
from pathlib import Path
from federation_test import World
from private_commerce_walkthrough import OWNER
from gcp_client import federation_status as status
from gcp_discover import discover
from gcp_compete import compete
from supplier_discovery_scenario import prepare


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
            prepare(a,c,b,buyer.id)
            def firm():return next(y for y in b.business()['accounts'] if y['owner']==OWNER)
            def report():
                with urllib.request.urlopen(b.base+'/purchases/report',timeout=5) as r:
                    entries=json.load(r)['entries'];assert len(entries)==1;return entries[0]
            assert discover(b.base)['federation']['purchaseDiscovery']['profile']=='crossworld-purchase-discovery/1'
            assert discover(b.base)['local']['profile']=='crossworld-local/18'
            assert report()['peer']==report()['remoteTown']=='*' and report()['discoveredSuppliers']==[]
            ka=next(k for k,r in status(a)['transfers'].items() if r['status']=='offered')
            kc=next(k for k,r in status(c)['transfers'].items() if r['status']=='offered')
            before=firm();money=[x.fiscal()['money'] for x in (a,c,b)];clocks=[x.state()['turn'] for x in (a,c,b)]
            assert dict(compete(b,[c,a]))=={ka:'finished',kc:'no-match'}
            assert report()['remainingLots']==1 and firm()['tools']==before['tools']+2
            for w in worlds:w.restart()
            assert dict(compete(b,[a,c]))=={kc:'finished'}
            after=firm();assert after['tools']==before['tools']+4 and after['coal']==before['coal']-3
            assert report()['remainingLots']==0
            assert {x['peer']:x['finished'] for x in report()['discoveredSuppliers']}=={cheap.id:1,dear.id:1}
            assert compete(b,[a,c])==[]
            assert [x.fiscal()['money'] for x in (a,c,b)]==money and [x.state()['turn'] for x in (a,c,b)]==clocks
            for w in worlds:w.restart()
            assert report()['remainingLots']==0 and firm()==after
            print('PASS: one buyer mandate, two newly discovered suppliers, shared budget exhausted; coal',before['coal'],'->',after['coal'],'tools',before['tools'],'->',after['tools'],'; clocks and money unchanged')
        finally:
            for w in worlds:w.stop()

if __name__=='__main__':run()
