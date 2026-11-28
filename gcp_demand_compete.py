"""Present competing signed demand to one explicitly selected supplier.

No signing, stock decisions, approvals or clock advancement in this relay.
"""
import argparse
import base64
import json
from gcp_client import GCP, federation_status as status
from gcp_discover import discover
from gcp_demand import request
from gcp_compete import compete


def exchange(seller, buyers):
    a = status(seller)
    profile = (discover(seller.base).get('federation') or {}).get('demand', {}).get('competition', {})
    if (profile.get('profile'), profile.get('action'), profile.get('maxRequests')) != ('gcp-demand-competition/1', 'respond-batch', 4):
        raise ValueError('Seller must support demand competition')
    peers = {}
    for buyer in buyers:
        b = status(buyer)
        if b['authority'] in peers or b['authority'] == a['authority'] or b['authority'] not in a['peers'] or a['authority'] not in b['peers']:
            raise ValueError('Distinct mutually trusted authorities required')
        cap = (discover(buyer.base).get('federation') or {})
        if cap.get('demand', {}).get('advertiseAction') != 'advertise' or cap.get('purchaseCompetition', {}).get('profile') != 'gcp-purchase-competition/1':
            raise ValueError('Buyer must support signed demand and purchase competition')
        peers[b['authority']] = (buyer, b)
    if not peers:
        raise ValueError('At least one buyer required')
    # Existing acceptances take precedence over all new solicitation.
    pending = [buyer for buyer,b in peers.values() if any(r.get('purchaseMandate') and r['status']=='accepted' and r['terms']['seller']==a['authority'] for r in b['transfers'].values())]
    if pending:
        return {'responses': [], 'settlements': [item for buyer in pending for item in compete(buyer, [seller])]}
    messages = []
    for buyer,b in peers.values():
        messages.extend(request(buyer, action='advertise', seller=a['authority'])['requests'])
    if len(messages)>4:
        raise ValueError('More than four requests; narrow selected buyers')
    rows = []
    if messages:
        # Decode only to correlate responses; the seller verifies signatures.
        keys = []
        for msg in messages:
            payload = msg['payload']; t=json.loads(base64.urlsafe_b64decode(payload+'='*(-len(payload)%4)))['terms']
            keys.append(t['buyer']+':'+t['id'])
        rows = request(seller, action='respond-batch', messages=messages)['results']
        if len(rows)!=len(keys) or [r['request'] for r in rows]!=keys or any(not r.get('ok') or r['status'] not in ('offered','no-match','committed','cancelled') for r in rows):
            raise ValueError('Invalid seller response')
    return {'responses': rows, 'settlements': [item for buyer,b in peers.values() for item in compete(buyer,[seller])]}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('seller');p.add_argument('buyers',nargs='+');args=p.parse_args()
    print(json.dumps(exchange(GCP(args.seller),[GCP(b) for b in args.buyers]),indent=2))
