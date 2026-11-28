"""Explicit player-authorized setup for three fresh demand competition worlds."""
import uuid
from private_commerce_walkthrough import setup, command, post, OWNER

def prepare(seller, small, large):
    setup(seller,True)
    common=dict(action='create',owner=OWNER,localTown='iron',remoteTown='*',peer='*',keep=0,maxLots=2)
    post(seller,'/mandates/action',dict(common,id=str(uuid.uuid4()),giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=1,batchLimit=3,importTarget=4,onDemand=True))
    for buyer,target in ((small,1),(large,3)):
        setup(buyer)
        post(buyer,'/purchases/action',dict(common,id=str(uuid.uuid4()),giveGood='tools',giveQuantity=3,wantGood='coal',wantQuantity=1,targetStock=target,advertiseDemand=True))
        command(buyer,'citizen','release',citizen=OWNER)
    command(seller,'citizen','release',citizen=OWNER);command(seller,'clock','advance')

