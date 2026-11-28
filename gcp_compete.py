"""One competitive matching pass across explicitly selected independent sellers.
Only the buyer chooses among signed offers; this client never signs or authorizes.
"""
import argparse
from gcp_client import GCP, federation_status, federation_action
from gcp_discover import discover
from gcp_relay import relay


def compete(buyer, sellers):
    b = federation_status(buyer)
    profile = discover(buyer.base).get('federation', {}).get('purchaseCompetition', {})
    if (profile.get('profile'), profile.get('action'), profile.get('matchAction')) != ('gcp-purchase-competition/1', '/federation/action', 'match-purchase-batch'):
        raise ValueError('Buyer does not advertise competition profile')
    limit = profile.get('maxOffers')
    if type(limit) is not int or not 1 <= limit <= 4:
        raise ValueError('Unsupported batch limit')
    if not b.get('enabled') or not sellers:
        raise ValueError('Explicit federated buyer and sellers required')
    peers, offers, pending = {}, {}, {}
    for seller in sellers:
        a = federation_status(seller)
        if not a.get('enabled') or a['authority'] == b['authority'] or a['authority'] in peers or a['authority'] not in b['peers'] or b['authority'] not in a['peers']:
            raise ValueError('Distinct, explicitly mutually trusted authorities required')
        peers[a['authority']] = seller
        for key, r in a['transfers'].items():
            if (r['terms']['seller'], r['terms']['buyer']) != (a['authority'], b['authority']):
                continue
            q = b['transfers'].get(key)
            if q and q.get('purchaseMandate') and q['status'] == 'accepted':
                pending[key] = seller
            elif q is None and r['status'] == 'offered':
                offers[key] = (seller, r['offer'])
    # Recover only acceptances authorized by the buyer. A recovery pass never
    # opens new commitments, even if settling frees the owner's inventory.
    if pending:
        return [(key, relay(pending[key], buyer, key)) for key in sorted(pending)]
    if len(offers) > limit:
        raise ValueError('Too many simultaneous offers; narrow the explicitly selected seller set')
    if not offers:
        return []
    keys = sorted(offers)
    answer = federation_action(buyer, 'match-purchase-batch', messages=[offers[k][1] for k in keys])
    if not answer.get('ok'):
        raise ValueError(answer)
    rows = answer['results']
    if len(rows) != len(keys) or {r['transfer'] for r in rows} != set(keys) or any(not r.get('ok') or r['status'] not in ('accepted', 'no-match') for r in rows):
        raise ValueError('Invalid competition response')
    return [(r['transfer'], relay(offers[r['transfer']][0], buyer, r['transfer']) if r['status']=='accepted' else 'no-match') for r in rows]


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('buyer'); p.add_argument('sellers', nargs='+')
    args = p.parse_args()
    for key, result in compete(GCP(args.buyer), [GCP(s) for s in args.sellers]):
        print(key, result)
