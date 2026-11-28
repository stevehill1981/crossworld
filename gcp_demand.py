"""One opt-in demand exchange pass. Only authorities sign, choose or reserve goods."""
import argparse
import json
import urllib.request
from gcp_client import GCP, federation_status as status
from gcp_discover import discover
from gcp_compete import compete


def request(client, **body):
    req = urllib.request.Request(client.base+'/demand/action', data=json.dumps(body).encode(), headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req, timeout=5) as res:
        result = json.load(res)
    if not result.get('ok'):
        raise ValueError(result)
    return result


def exchange(buyer, sellers):
    b = status(buyer)
    seen = set()
    for client in [buyer, *sellers]:
        profile = (discover(client.base).get('federation') or {}).get('demand', {})
        if (profile.get('profile'), profile.get('action'), profile.get('advertiseAction'), profile.get('respondAction')) != ('gcp-demand/1', '/demand/action', 'advertise', 'respond'):
            raise ValueError('Demand profile required')
    for seller in sellers:
        a = status(seller)
        if a['authority'] in seen or a['authority'] == b['authority'] or a['authority'] not in b['peers'] or b['authority'] not in a['peers']:
            raise ValueError('Distinct mutually trusted authorities required')
        seen.add(a['authority'])
    # Recover existing authorized acceptances before soliciting anything new.
    if any(r.get('purchaseMandate') and r['status']=='accepted' for r in b['transfers'].values()):
        return compete(buyer, sellers)
    for seller in sellers:
        for envelope in request(buyer, action='advertise', seller=status(seller)['authority'])['requests']:
            request(seller, action='respond', message=envelope)
    return compete(buyer, sellers)


if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('buyer');p.add_argument('sellers',nargs='+');args=p.parse_args()
    for key, result in exchange(GCP(args.buyer), [GCP(s) for s in args.sellers]):
        print(key,result)
