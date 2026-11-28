"""Optional local cooperative purchase authority; no new federation envelope kinds."""
PROFILE = 'harbor-purchase-mandates/1'
GOODS = ('food', 'coal', 'tools')
FIELDS = ('peer', 'remoteTown', 'giveGood', 'giveQuantity', 'wantGood', 'wantQuantity', 'keep', 'maxLots')


def entries(s):
    return s.get('purchaseMandates', [])


def require(condition, error):
    if not condition:
        raise ValueError(error)


def integer(x, low, high):
    return type(x) is int and low <= x <= high


def create(s, r, peers):
    import re
    m = {k: r.get(k) for k in FIELDS}
    require(isinstance(m['peer'], str) and m['peer'] in peers, 'untrusted authority')
    require(isinstance(m['remoteTown'], str) and re.fullmatch(r'[A-Za-z0-9_-]{1,80}', m['remoteTown']), 'invalid settlement')
    require(m['giveGood'] in GOODS and m['wantGood'] in GOODS and m['giveGood'] != m['wantGood'], 'invalid goods')
    require(all(integer(m[k], 1, 12) for k in ('giveQuantity', 'wantQuantity', 'maxLots')) and integer(m['keep'], 0, 1000000), 'invalid quantities or reserve')
    require(not any(not x['revoked'] and len(x['transfers']) < x['maxLots'] for x in entries(s)), 'one active purchase mandate per cooperative')
    s.setdefault('purchaseMandates', []).append(dict(m, id=r['id'], revoked=False, transfers=[]))


def revoke(s, ident):
    m = next((m for m in entries(s) if m['id'] == ident), None)
    require(m is not None, 'unknown purchase mandate')
    m['revoked'] = True


def matching(s, t):
    for m in entries(s):
        if m['revoked'] or len(m['transfers']) >= m['maxLots']:
            continue
        if t['seller'] != m['peer'] or t['give'] != dict(town=m['remoteTown'], good=m['wantGood'], quantity=m['wantQuantity']) or t['want'] != dict(town='haven', good=m['giveGood'], quantity=m['giveQuantity']):
            continue
        if any(s['transfers'][k]['status'] == 'accepted' for x in entries(s) for k in x['transfers']):
            continue
        floor = max(m['keep'], s['crew'] if m['giveGood'] == 'food' else 0)
        if s['stock'][m['giveGood']] - m['giveQuantity'] >= floor:
            return m
    return None


def report(s):
    return dict(profile=PROFILE, entries=[dict(m, remainingLots=m['maxLots']-len(m['transfers'])) for m in entries(s)])
