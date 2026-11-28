"""Fresh-world demonstration of voluntary, unpinned signed demand and responses."""
import uuid
from gcp_client import GCP, federation_status as status
from gcp_demand import exchange, request
from private_commerce_walkthrough import setup, command, post, OWNER


def prepare(a,b):
    setup(a,True);setup(b)
    common=dict(action='create',owner=OWNER,localTown='iron',remoteTown='*',peer='*',keep=0,maxLots=2)
    post(a,'/mandates/action',dict(common,id=str(uuid.uuid4()),giveGood='coal',giveQuantity=1,wantGood='tools',wantQuantity=1,batchLimit=3,importTarget=4,onDemand=True))
    post(b,'/purchases/action',dict(common,id=str(uuid.uuid4()),giveGood='tools',giveQuantity=3,wantGood='coal',wantQuantity=1,targetStock=4,advertiseDemand=True))
    for c in (a,b):command(c,'citizen','release',citizen=OWNER)
    command(a,'clock','advance')


def firm(c):return next(x for x in c.business()['accounts'] if x['owner']==OWNER)


def main():
    a,b=GCP('http://127.0.0.1:8081'),GCP('http://127.0.0.1:8082')
    sa,sb=status(a),status(b)
    if sa['authority']==sb['authority'] or sa['authority'] not in sb['peers'] or sb['authority'] not in sa['peers']:
        raise RuntimeError('Two independent mutually trusted worlds required')
    if any(c.state()['turn']!=0 or c.state()['version']!=4 or status(c)['transfers'] for c in (a,b)):
        raise RuntimeError('Fresh demo worlds required; existing saves unchanged')
    prepare(a,b);clock=b.state()['turn'];money=[c.fiscal()['money'] for c in (a,b)]
    assert not status(a)['transfers']
    for n in (3,1):
        result=exchange(b,[a]);assert len(result)==1 and result[0][1]=='finished',result
        r=status(a)['transfers'][result[0][0]];assert r['terms']['give']['quantity']==r['terms']['want']['quantity']==n
        print(f'Demand-led settlement: {n} coal for {n} tools; forge stock {firm(b)["coal"]}',flush=True)
        if n==3:command(a,'clock','advance')
    assert firm(b)['coal']==4 and b.state()['turn']==clock and [c.fiscal()['money'] for c in (a,b)]==money
    assert request(b,action='advertise',seller=sa['authority'])['requests']==[]
    assert exchange(b,[a])==[]
    print('Demand satisfied, both budgets exhausted, no further trade; independent clocks and money preserved.',flush=True)

if __name__=='__main__':main()
