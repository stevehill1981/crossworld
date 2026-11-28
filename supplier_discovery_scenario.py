"""Explicit one-policy buyer setup; two independent suppliers advertise signed offers."""
import uuid
from private_commerce_walkthrough import setup, command, post, OWNER


def prepare(a,c,b,buyer_id):
    setup(a);setup(c);setup(b,True)
    terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',keep=0,maxLots=1)
    # No seller fingerprint or settlement pinned on the buyer policy.
    post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer='*',remoteTown='*',giveGood='coal',giveQuantity=2,wantGood='tools',wantQuantity=2,targetStock=4,maxLots=2,reliabilityPremium=3))
    for client,cost in ((a,1),(c,2)):
        post(client,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=buyer_id,giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=cost))
    for client in (a,c,b):command(client,'citizen','release',citizen=OWNER)
    for client in (a,c):command(client,'clock','advance')
