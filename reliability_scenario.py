"""Explicit opt-in preparation for the local three-world reliability demo."""
import uuid
from private_commerce_walkthrough import setup, command, post, OWNER
from gcp_client import federation_status as status, federation_action as action
from gcp_relay import relay


def ok(result):
    if not result.get('ok'): raise RuntimeError(result)
    return result


def prepare(a,c,b,cheap_id,dear_id,buyer_id):
    """Explicit player setup on fresh worlds; one deliberately cancelled trade."""
    setup(a);setup(c);setup(b,True)
    terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=2,keep=0)
    for supplier,peer,cost in ((a,cheap_id,1),(c,dear_id,2)):
        post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=peer,giveGood='coal',giveQuantity=cost,wantGood='tools',wantQuantity=2,reliabilityPremium=3))
        post(supplier,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=buyer_id,giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=cost))
    for client in (a,c,b):command(client,'citizen','release',citizen=OWNER)
    command(a,'clock','advance')
    key,r=next(iter(status(a)['transfers'].items()))
    assert ok(action(b,'match-purchase',message=r['offer']))['status']=='accepted'
    assert ok(action(a,'cancel',transfer=key))['status']=='cancelled'
    assert relay(a,b,key)=='unwound'
    assert relay(a,b,key)=='unwound'
    for client in (a,c):command(client,'clock','advance')
    return key

