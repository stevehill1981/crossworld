"""Fresh two-world gameplay: time-limited offers, late acceptance and recovery.
Uses public HTTP only. Explicitly authorizes the demo inhabitants on the player's behalf.
"""
import json, uuid, argparse
from gcp_client import GCP, federation_action as action, federation_status as status
from gcp_relay import relay
from private_commerce_walkthrough import command, setup, post, OWNER


def firm(c):
    return next(b for b in c.business()['accounts'] if b['owner']==OWNER)


def checked(result):
    if not result.get('ok'): raise RuntimeError(result)
    return result


def scenario(a,b,restart=lambda:None):
    sa,sb=status(a),status(b)
    if not (sa['authority']!=sb['authority'] and sa['authority'] in sb['peers'] and sb['authority'] in sa['peers']):
        raise RuntimeError('Explicit mutual trust required')
    if any(c.state()['turn']!=0 or c.state()['version']!=4 or status(c)['transfers'] for c in (a,b)):
        raise RuntimeError('Use fresh demo worlds; existing saves left unchanged.')
    setup(a);setup(b,True)
    terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=1,keep=0)
    seller=dict(terms,id=str(uuid.uuid4()),peer=sb['authority'],giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=1,offerLifetime=2)
    buyer=dict(terms,id=str(uuid.uuid4()),peer=sa['authority'],giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=2,maxLots=2)
    post(a,'/mandates/action',seller);post(b,'/purchases/action',buyer)
    for c in (a,b): command(c,'citizen','release',citizen=OWNER)
    money=[c.fiscal()['money'] for c in (a,b)];bt=b.state()['turn']
    before=firm(b).copy();command(a,'clock','advance')
    key=next(iter(status(a)['transfers']));r=status(a)['transfers'][key]
    first_turn=a.state()['turn'];assert r['status']=='offered'
    acceptance=checked(action(b,'match-purchase',message=r['offer']));assert acceptance['status']=='accepted'
    assert firm(b)['coal']==before['coal']-1
    restart();command(a,'clock','advance');assert status(a)['transfers'][key]['status']=='offered'
    command(a,'clock','advance',command_id='expiry-deadline');assert a.state()['turn']==first_turn+2
    expired=status(a)['transfers'][key];assert expired['status']=='cancelled'
    assert status(b)['transfers'][key]['status']=='accepted' and firm(b)['coal']==before['coal']-1
    print(f'Offer issued on seller turn {first_turn}; cancelled on seller turn {a.state()["turn"]}. Buyer still holds its reservation.',flush=True)
    saved=a.state();command(a,'clock','advance',command_id='expiry-deadline');assert a.state()==saved
    restart();late=checked(action(a,'commit',message=acceptance['message']));assert late['status']=='cancelled' and late['message']==expired['cancel']
    assert relay(a,b,key)=='unwound';assert firm(b)==before
    restart();saved=b.state();assert relay(a,b,key)=='unwound' and b.state()==saved
    print('Late acceptance returned the signed cancellation; buyer coal refunded exactly once after both worlds restarted.',flush=True)
    assert len(a.state()['mandates']['entries'][0]['offers'])==1
    # New consent, not a free retry of an exhausted budget.
    command(a,'citizen','take-control',citizen=OWNER)
    post(a,'/mandates/action',dict(seller,id=str(uuid.uuid4())))
    command(a,'citizen','release',citizen=OWNER);command(a,'clock','advance')
    new=next(k for k in status(a)['transfers'] if k!=key)
    assert checked(action(b,'match-purchase',message=status(a)['transfers'][new]['offer']))['status']=='accepted'
    assert relay(a,b,new)=='finished'
    for _ in range(2):command(a,'clock','advance')
    assert status(a)['transfers'][new]['status']=='committed'
    assert firm(b)['tools']==before['tools']+2 and firm(b)['coal']==before['coal']-1
    assert b.state()['turn']==bt and [c.fiscal()['money'] for c in (a,b)]==money
    print(f'Newly authorized trade settled: buyer {firm(b)["coal"]} coal, {firm(b)["tools"]} tools; buyer clock unchanged at {bt}. Committed trade survives its deadline. Money conserved.',flush=True)


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--seller',default='http://127.0.0.1:8081');p.add_argument('--buyer',default='http://127.0.0.1:8082');args=p.parse_args()
    scenario(GCP(args.seller),GCP(args.buyer))

if __name__=='__main__':main()
