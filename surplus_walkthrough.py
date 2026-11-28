"""Opt-in, fresh-world walkthrough for the persistent two-authority demo."""
from gcp_client import GCP, federation_status as status
from gcp_compete import compete
from private_commerce_walkthrough import command, OWNER
from surplus_scenario import prepare


def main():
    a,b=GCP('http://127.0.0.1:8081'),GCP('http://127.0.0.1:8082')
    sa,sb=status(a),status(b)
    if sa['authority']==sb['authority'] or sa['authority'] not in sb['peers'] or sb['authority'] not in sa['peers']:
        raise RuntimeError('Two separate, mutually trusted authorities required')
    if any(c.state()['turn']!=0 or c.state()['version']!=4 or status(c)['transfers'] for c in (a,b)):
        raise RuntimeError('Fresh demo worlds required; existing saves unchanged')
    prepare(a,b,sa['authority'],sb['authority'])
    clock=b.state()['turn']
    def firm(c):return next(x for x in c.business()['accounts'] if x['owner']==OWNER)
    for n in (3,1):
        pending=[(k,r) for k,r in status(a)['transfers'].items() if r['status']=='offered']
        assert len(pending)==1
        k,r=pending[0];assert r['terms']['give']['quantity']==r['terms']['want']['quantity']==n
        assert dict(compete(b,[a]))=={k:'finished'}
        print(f'Finished signed barter: {n} coal for {n} tools',flush=True)
        if n==3:command(a,'clock','advance')
    assert firm(b)['coal']==4 and firm(b)['tools']==0 and b.state()['turn']==clock
    print('Forge now has four coal; buyer clock unchanged. Both worlds are independently playable.')

if __name__=='__main__':main()
