"""Playable API walkthrough for fresh local private_commerce_demo.py worlds.
Explicitly authorizes both businesses on behalf of the player running this demo.
No key, engine or save-file access. Refuses to run on a previously advanced world.
"""
import json, uuid, urllib.request
from gcp_client import GCP, federation_status
from gcp_match import match

OWNER='person-iron'

def command(c, actor, kind, **kw):
    result=c.command(actor,kind,**kw)
    if not result.get('ok'): raise RuntimeError(result)
    return result

def post(c,path,body):
    req=urllib.request.Request(c.base+path,data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=5) as r: result=json.load(r)
    if not result.get('ok'): raise RuntimeError(result)
    return result

def setup(c,mine=False):
    def cmd(actor,kind,**kw):return command(c,actor,kind,**kw)
    cmd('citizen','take-control',citizen=OWNER)
    cmd('citizen','choose-job',citizen=OWNER,job='coal')
    cmd('rail','build',a='iron',b='mill',good='food')
    for _ in range(4):cmd('clock','advance')
    cmd('citizen','open-workshop',citizen=OWNER)
    cmd('citizen','choose-job',citizen=OWNER,job='rest')
    cmd('treasury','enable-circular');cmd('labour','enable')
    cmd('citizen','take-control',citizen='person-mill');cmd('citizen','travel',citizen='person-mill',b='iron')
    for actor in ('employment','business','market','freight','shipments'):cmd(actor,'enable')
    cmd('business','fund',citizen=OWNER,amount=4)
    if mine:cmd('market','specialize',citizen=OWNER,specialty='mine')
    else:cmd('business','buy-coal',citizen=OWNER,quantity=2)
    cmd('citizen','choose-job',citizen=OWNER,job='workshop')
    cmd('clock','advance');cmd('clock','advance')

def main():
    a,b=GCP('http://127.0.0.1:8081'),GCP('http://127.0.0.1:8082')
    sa,sb=federation_status(a),federation_status(b)
    if not(sa['authority'] in sb['peers'] and sb['authority'] in sa['peers'] and sa['authority']!=sb['authority']):raise RuntimeError('Explicit mutual trust required')
    if any(c.state()['turn']!=0 or c.state()['version']!=4 or federation_status(c)['transfers'] for c in (a,b)):raise RuntimeError('This walkthrough is for fresh demo worlds only; existing saves left unchanged.')
    setup(a);setup(b,True)
    terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=2,keep=0)
    post(a,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=sb['authority'],giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=1))
    post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=sa['authority'],giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=2))
    for c in (a,b):command(c,'citizen','release',citizen=OWNER)
    before=b.state()['turn']
    for i in range(2):
        command(a,'clock','advance');result=match(a,b)
        if len(result)!=1 or result[0][1]!='finished':raise RuntimeError(result)
        print('Lot',i+1,result)
    buyer=next(x for x in b.business()['accounts'] if x['owner']==OWNER)
    assert buyer['coal']==2 and buyer['tools']==4 and b.state()['turn']==before
    print('Buyer inventory:',buyer['coal'],'coal,',buyer['tools'],'tools. Buyer clock unchanged:',before)

if __name__=='__main__':main()
