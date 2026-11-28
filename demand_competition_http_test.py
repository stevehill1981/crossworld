"""Live three-world playable scenario. Buyers are independent and need not trust one another."""
import tempfile, urllib.error
from pathlib import Path
from federation_test import World, status
from private_commerce_walkthrough import command
from gcp_client import federation_action
from demand_walkthrough import firm
from gcp_demand import request
from gcp_demand_compete import exchange
from gcp_discover import discover


from demand_competition_scenario import prepare


def scenario(a,b,c, restart=lambda:None):
    prepare(a,b,c); before=[x.state()['turn'] for x in (a,b,c)];money=[x.fiscal()['money'] for x in (a,b,c)]
    assert not status(a)['transfers']
    assert discover(a.base)['federation']['demand']['competition']['maxRequests']==4
    [one]=request(b,action='advertise',seller=status(a)['authority'])['requests']
    [three]=request(c,action='advertise',seller=status(a)['authority'])['requests']
    old=a.state()
    try:request(a,action='respond-batch',messages=[one,dict(three,signature='aA')]);raise AssertionError('tampered batch accepted')
    except urllib.error.HTTPError as e:assert e.code==400
    assert a.state()==old
    r=exchange(a,[b,c]);assert [x['status'] for x in r['responses']]==['no-match','offered'],r
    assert len(r['settlements'])==1 and r['settlements'][0][1]=='finished',r
    assert (firm(b)['coal'],firm(c)['coal'])==(0,3)
    print('First pass: small request presented first, larger three-unit exchange selected and settled',flush=True)
    restart();assert request(a,action='respond-batch',messages=[three])['results'][0]['status']=='committed'
    command(a,'clock','advance')
    # Interrupt after independent buyer acceptance; recover before new solicitation.
    [ad]=request(b,action='advertise',seller=status(a)['authority'])['requests']
    row=request(a,action='respond-batch',messages=[ad])['results'][0]
    assert row['status']=='offered'
    accepted=federation_action(b,'match-purchase',message=row['message']);assert accepted['status']=='accepted'
    restart();r=exchange(a,[b,c]);assert r['responses']==[] and r['settlements']==[(row['transfer'],'finished')],r
    assert (firm(b)['coal'],firm(c)['coal'])==(1,3)
    assert [x.state()['turn'] for x in (b,c)]==before[1:] and [x.fiscal()['money'] for x in (a,b,c)]==money
    assert exchange(a,[b,c])=={'responses':[],'settlements':[]}
    print('Second pass: smaller one-unit demand settled; buyer clocks unchanged, money conserved, budgets exhausted',flush=True)


def run():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);(root/'small').mkdir();(root/'large').mkdir()
        seller,small,large=World(root,'steam'),World(root/'small','steam'),World(root/'large','steam')
        for buyer in (small,large):seller.trust(buyer);buyer.trust(seller)
        try:
            for w in (seller,small,large):w.start()
            scenario(seller.client,small.client,large.client,lambda:[w.restart() for w in (seller,small,large)])
        finally:
            for w in (seller,small,large):w.stop()

if __name__=='__main__':run()
