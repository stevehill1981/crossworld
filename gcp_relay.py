"""Explicit point-to-point relay for an already authorized federation exchange.
Never creates offers or acceptances, discovers endpoints, or accesses keys.
"""
import argparse
from gcp_client import GCP, federation_action, federation_status


def relay(seller, buyer, transfer):
    a, b = federation_status(seller), federation_status(buyer)
    if not (a.get('enabled') and b.get('enabled') and a['authority'] in b['peers'] and b['authority'] in a['peers']):
        raise ValueError('Explicit mutual trust required')
    r = a['transfers'].get(transfer)
    if not r or (r['terms']['seller'], r['terms']['buyer']) != (a['authority'], b['authority']):
        raise ValueError('Transfer does not belong to this seller/buyer pair')
    q = b['transfers'].get(transfer)
    if r['status'] == 'offered':
        if not q or q['status'] != 'accepted':
            return 'waiting for explicit buyer acceptance'
        result = federation_action(seller, 'commit', message=q['accept'])
        if not result.get('ok'):
            raise ValueError(result)
        kind = result['status']
        envelope = result['message']
    elif r['status'] in ('committed', 'cancelled'):
        kind, envelope = r['status'], r['commit' if r['status']=='committed' else 'cancel']
    else:
        raise ValueError('Invalid seller transfer status')
    action = {'committed':'finish','cancelled':'unwind'}[kind]
    result = federation_action(buyer, action, message=envelope)
    if not result.get('ok'):
        raise ValueError(result)
    return result['status']


if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('seller');p.add_argument('buyer');p.add_argument('transfer')
    args=p.parse_args()
    print(relay(GCP(args.seller),GCP(args.buyer),args.transfer))
