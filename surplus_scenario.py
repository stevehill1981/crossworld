"""Prepare two independently owned private businesses via their public APIs."""
import uuid
from private_commerce_walkthrough import setup, command, post, OWNER


def prepare(seller,buyer,seller_id,buyer_id):
    setup(seller,True);setup(buyer)
    common=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',keep=0,maxLots=2)
    post(seller,'/mandates/action',dict(common,id=str(uuid.uuid4()),peer=buyer_id,giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=1,batchLimit=3,importTarget=4))
    post(buyer,'/purchases/action',dict(common,id=str(uuid.uuid4()),peer=seller_id,giveGood='tools',giveQuantity=3,wantGood='coal',wantQuantity=1,targetStock=4))
    for c in (seller,buyer):command(c,'citizen','release',citizen=OWNER)
    command(seller,'clock','advance')
