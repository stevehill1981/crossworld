"""One explicitly selected pair, one pass. Relay only buyer-authorized matches."""
import argparse
from gcp_client import GCP, federation_action, federation_status
from gcp_discover import discover
from gcp_relay import relay


def match(seller, buyer):
    a, b = federation_status(seller), federation_status(buyer)
    if not (a.get('enabled') and b.get('enabled') and a['authority'] in b['peers'] and b['authority'] in a['peers']):
        raise ValueError('Explicit mutual trust required')
    extension = discover(buyer.base).get('federation', {}).get('purchaseMandates', {})
    if extension.get('profile') not in ('harbor-purchase-mandates/1', 'gcp-purchase-mandates/1') or extension.get('matchAction') != 'match-purchase' or extension.get('action') != '/federation/action':
        raise ValueError('Buyer does not advertise supported purchase mandate profile')
    results = []
    for key, r in a['transfers'].items():
        if (r['terms']['seller'], r['terms']['buyer']) != (a['authority'], b['authority']):
            continue
        q = b['transfers'].get(key)
        if q and q.get('purchaseMandate') and q['status'] == 'accepted':
            results.append((key, relay(seller, buyer, key)))
        elif q is None and r['status'] == 'offered':
            answer = federation_action(buyer, 'match-purchase', message=r['offer'])
            if not answer.get('ok'):
                raise ValueError(answer)
            if answer['status'] == 'accepted':
                results.append((key, relay(seller, buyer, key)))
            else:
                results.append((key, answer['status']))
    return results


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('seller'); p.add_argument('buyer')
    args = p.parse_args()
    for key, status in match(GCP(args.seller), GCP(args.buyer)):
        print(key, status)
