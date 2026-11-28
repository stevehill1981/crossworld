"""Independent GCP federation/1 authority and a small cooperative game.
No imports from Crossworld's engine, federation code or client.
"""
import argparse
import base64
import copy
import hashlib
import json
import os
import re
import tempfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import harbor_people as people
import harbor_buying as buying
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization as ser
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

PROTOCOL = 'gcp-federation/1'
GOODS = ('food', 'coal', 'tools')
ROOT = Path(__file__).resolve().parent


def require(condition, error):
    if not condition:
        raise ValueError(error)


def matches(value, pattern):
    return isinstance(value, str) and re.fullmatch(pattern, value) is not None


def exact(value, keys):
    return isinstance(value, dict) and set(value) == set(keys.split())


def public(pem):
    key = ser.load_pem_public_key(pem.encode())
    require(isinstance(key, Ed25519PublicKey), 'Ed25519 key required')
    return key


def fingerprint(key):
    return hashlib.sha256(key.public_bytes(ser.Encoding.DER, ser.PublicFormat.SubjectPublicKeyInfo)).hexdigest()


def b64(data):
    return base64.urlsafe_b64encode(data).decode().rstrip('=')


def unb64(value, limit):
    require(matches(value, r'[A-Za-z0-9_-]+') and len(value) <= limit, 'invalid encoding')
    raw = base64.urlsafe_b64decode(value + '=' * (-len(value) % 4))
    require(b64(raw) == value, 'noncanonical encoding')
    return raw


def parse(raw):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            require(key not in result, 'duplicate JSON field')
            result[key] = value
        return result
    def reject_constant(value):
        raise ValueError('invalid JSON constant')
    return json.loads(raw, object_pairs_hook=unique, parse_constant=reject_constant)


def leg(value):
    require(exact(value, 'town good quantity'), 'invalid barter leg')
    require(matches(value['town'], r'[A-Za-z0-9_-]{1,80}') and value['good'] in GOODS
            and type(value['quantity']) is int and 1 <= value['quantity'] <= 12, 'invalid barter leg')
    return value


def terms(value):
    require(exact(value, 'id seller buyer give want'), 'invalid terms')
    require(matches(value['id'], r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}')
            and all(matches(value[k], r'[0-9a-f]{64}') for k in ('seller', 'buyer'))
            and value['seller'] != value['buyer'], 'invalid terms')
    leg(value['give']); leg(value['want'])
    return value


def atomic(path, value):
    # Same-directory replacement; fsync file contents before rename. No directory fsync.
    fd, name = tempfile.mkstemp(dir=path.parent, prefix=path.name + '.')
    try:
        with os.fdopen(fd, 'w') as output:
            json.dump(value, output, separators=(',', ':')); output.flush(); os.fsync(output.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name): os.unlink(name)


def init(path):
    key = Ed25519PrivateKey.generate()
    pem = key.public_key().public_bytes(ser.Encoding.PEM, ser.PublicFormat.SubjectPublicKeyInfo).decode()
    config = {'world': 'harbor', 'privateKey': key.private_bytes(ser.Encoding.PEM, ser.PrivateFormat.PKCS8, ser.NoEncryption()).decode(), 'peers': {}}
    pubpath = Path(str(path) + '.pub.pem')
    require(not path.exists() and not pubpath.exists(), 'identity already exists')
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as output: json.dump(config, output)
    with pubpath.open('x') as output: output.write(pem)
    return fingerprint(key.public_key())


class Authority:
    def __init__(self, identity, save):
        config = parse(identity.read_text())
        require(config['world'] == 'harbor', 'wrong world identity')
        self.key = ser.load_pem_private_key(config['privateKey'].encode(), password=None)
        require(isinstance(self.key, Ed25519PrivateKey), 'Ed25519 key required')
        self.id = fingerprint(self.key.public_key())
        self.peers = {ident: public(pem) for ident, pem in config['peers'].items()}
        require(all(ident == fingerprint(key) and ident != self.id for ident, key in self.peers.items()), 'invalid peer fingerprint')
        self.save = save
        if save.exists():
            self.state = parse(save.read_text())
            require(self.state['authority'] == self.id and self.state['schema'] == 'harbor/1', 'wrong save authority or schema')
        else:
            self.state = {'schema': 'harbor/1', 'authority': self.id, 'week': 0, 'stock': {'food': 12, 'coal': 2, 'tools': 12},
                          'crew': 4, 'allocation': {'fish': 2, 'salvage': 1, 'forge': 1}, 'fed': 0, 'shortages': 0,
                          'breakwater': 0, 'events': [], 'transfers': {}, 'receipts': {}}
            people.upgrade(self.state)
            atomic(save, self.state)
        if people.upgrade(self.state):
            atomic(save, self.state)

    def capabilities(self):
        return dict(profile='gcp-capabilities/1', implementation='harbor-python', authority=self.id,
                    worlds=[dict(id='harbor', settlements=[dict(id='haven', name='Haven')])],
                    local=dict(profile='harbor-local/1', state='/state', command='/command', roles=[
                        dict(id='cooperative',page='/',commands=['allocate','tick','build-breakwater','set-planning','authorize-purchase','revoke-purchase']),
                        dict(id='resident',page='/resident',commands=['take-control','release','choose-job'])]),
                    federation=dict(profile=PROTOCOL,status='/federation/status',action='/federation/action',page='/',goods=list(GOODS),maxQuantity=12, purchaseMandates=dict(profile=buying.PROFILE, report='/purchases/report', page='/purchases', action='/federation/action', matchAction='match-purchase')))

    def status(self):
        return dict(enabled=True, protocol=PROTOCOL, authority=self.id, world='harbor', peers=list(self.peers), transfers=self.state['transfers'])

    def sign(self, kind, t):
        raw = json.dumps(dict(protocol=PROTOCOL, kind=kind, terms=t), separators=(',', ':')).encode()
        return dict(payload=b64(raw), signature=b64(self.key.sign(raw)))

    def verify(self, envelope, kind):
        require(exact(envelope, 'payload signature'), 'invalid envelope')
        raw = unb64(envelope['payload'], 4096)
        signature = unb64(envelope['signature'], 128)
        data = parse(raw.decode('utf-8'))
        require(exact(data, 'protocol kind terms') and data['protocol'] == PROTOCOL and data['kind'] == kind, 'wrong protocol or kind')
        t = terms(data['terms'])
        issuer, recipient = (t['buyer'], t['seller']) if kind == 'accept' else (t['seller'], t['buyer'])
        require(recipient == self.id and issuer in self.peers, 'wrong recipient or untrusted issuer')
        try: self.peers[issuer].verify(signature, raw)
        except InvalidSignature: raise ValueError('invalid signature') from None
        return t

    @staticmethod
    def reserve(s, l):
        require(l['town'] == 'haven', 'unknown local settlement')
        floor = {'food': s['crew'], 'coal': 0, 'tools': 0}[l['good']]
        require(s['stock'][l['good']] - floor >= l['quantity'], 'insufficient exportable surplus')
        s['stock'][l['good']] -= l['quantity']

    @staticmethod
    def credit(s, l):
        require(s['stock'][l['good']] + l['quantity'] <= 2**53-1, 'stock overflow')
        s['stock'][l['good']] += l['quantity']

    def transact(self, s, request):
        action = request.get('action'); records = s['transfers']
        def key(t): return t['seller'] + ':' + t['id']
        def result(record, message=None):
            return dict(ok=True, status=record['status'], transfer=key(record['terms']), **({'message': message} if message else {}))
        def event(record): s['events'].append(dict(week=s['week'], type='federation.'+record['status'], transfer=key(record['terms'])))
        if action == 'offer':
            t = terms(dict(id=request.get('id'), seller=self.id, buyer=request.get('peer'), give=request.get('give'), want=request.get('want')))
            require(t['buyer'] in self.peers, 'untrusted authority')
            r = records.get(key(t))
            if r:
                require(r['terms'] == t, 'conflicting offer')
                return result(r, r.get('cancel') or r.get('commit') or r['offer'])
            self.reserve(s,t['give']); r = dict(terms=t,status='offered',offer=self.sign('offer',t)); records[key(t)]=r; event(r)
            return result(r,r['offer'])
        if action == 'cancel':
            r=records.get(request.get('transfer')); require(r and r['terms']['seller']==self.id, 'unknown seller transfer')
            if r['status']=='cancelled': return result(r,r['cancel'])
            require(r['status']=='offered','cannot cancel after commit')
            t=r['terms']; self.credit(s,t['give']); r.update(status='cancelled',cancel=self.sign('cancel',t)); event(r)
            return result(r,r['cancel'])
        if action == 'match-purchase':
            t = self.verify(request.get('message'), 'offer')
            k = key(t); r = records.get(k)
            if r:
                require(r['terms'] == t, 'conflicting terms')
                if r.get('purchaseMandate') and r['status'] == 'accepted':
                    return result(r, r['accept'])
                return dict(ok=True, status='no-match', transfer=k)
            m = buying.matching(s, t)
            if m is None: return dict(ok=True, status='no-match', transfer=k)
            accepted = self.transact(s, dict(action='accept', message=request['message']))
            records[k]['purchaseMandate'] = m['id']; m['transfers'].append(k)
            return accepted
        kinds={'accept':'offer','commit':'accept','finish':'commit','unwind':'cancel'}
        require(action in kinds,'unknown federation action')
        message=request.get('message'); t=self.verify(message,kinds[action]); r=records.get(key(t))
        require(not r or r['terms']==t,'conflicting terms')
        if action=='accept':
            if r:
                require('accept' in r,'transfer closed'); return result(r,r['accept'])
            self.reserve(s,t['want']); r=dict(terms=t,status='accepted',offer=message,accept=self.sign('accept',t)); records[key(t)]=r; event(r)
            return result(r,r['accept'])
        if action=='commit':
            require(r,'unknown offer')
            if r['status']=='committed': return result(r,r['commit'])
            if r['status']=='cancelled': return result(r,r['cancel'])
            require(r['status']=='offered','offer not open'); self.credit(s,t['want']); r.update(status='committed',accept=message,commit=self.sign('commit',t)); event(r)
            return result(r,r['commit'])
        if action=='finish':
            require(r,'unknown acceptance')
            if r['status']=='finished': return result(r)
            require(r['status']=='accepted','acceptance not open'); self.credit(s,t['give']); r.update(status='finished',commit=message); event(r); return result(r)
        if not r:
            r=dict(terms=t,status='unwound',cancel=message); records[key(t)]=r; event(r); return result(r)
        if r['status']=='unwound': return result(r)
        require(r['status']=='accepted','cannot unwind a finished trade'); self.credit(s,t['want']); r.update(status='unwound',cancel=message); event(r); return result(r)

    def local(self, s, r):
        ident=r.get('id'); require(matches(ident,r'[A-Za-z0-9_-]{1,80}'),'invalid command ID')
        if ident in s['receipts']:
            old=s['receipts'][ident]; require(old['request']==r,'command ID conflict'); return old['response']
        actor=r.get('actor'); action=r.get('type'); stock=s['stock']
        if actor=='resident':
            p=next((p for p in s['people'] if p['id']==r.get('resident')),None)
            require(p is not None,'unknown resident')
            if action=='take-control':
                require(not p['controlled'],'already controlled'); p['controlled']=True
            elif action=='release':
                require(p['controlled'],'not controlled'); p['controlled']=False
            elif action=='choose-job':
                require(p['controlled'] and r.get('job') in people.JOBS,'control resident and choose a valid job')
                p['job']=r['job']; s['allocation']=people.counts(s['people'])
            else: raise ValueError('unknown resident command')
        elif actor!='cooperative': raise ValueError('unknown actor')
        elif action=='authorize-purchase': buying.create(s, r, self.peers)
        elif action=='revoke-purchase': buying.revoke(s, r.get('mandate'))
        elif action=='set-planning':
            require(r.get('planning') in ('manual','autonomous'),'invalid planning mode'); s['planning']=r['planning']
        elif action=='allocate':
            a=r.get('allocation'); require(exact(a,'fish salvage forge') and all(type(x) is int and 0<=x<=s['crew'] for x in a.values()) and sum(a.values())==s['crew'],'allocate exactly four crew')
            people.allocate(s,a); s['planning']='manual'
        elif action=='build-breakwater':
            require(s['breakwater']<1 and stock['tools']>=3,'need three tools and an unbuilt level'); stock['tools']-=3; s['breakwater']+=1
        elif action=='tick':
            s['week']+=1; storm=s['week']%3==0
            if s['planning']=='autonomous': people.plan(s,storm)
            a=s['allocation']; catch,batches=people.forecast(s,a,storm)
            stock['food']+=catch; stock['coal']+=a['salvage']; stock['coal']-=2*batches; stock['tools']+=3*batches
            meals=min(stock['food'],s['crew']); stock['food']-=meals; s['fed']+=meals; s['shortages']+=s['crew']-meals
            outcomes=people.record_week(s,catch,batches,meals)
            s['events'].append(dict(week=s['week'],type='cooperative.week',storm=storm,catch=catch,forged=3*batches,meals=meals,residents=outcomes))
        else: raise ValueError('unknown command')
        response={'ok':True,'week':s['week']}; s['receipts'][ident]={'request':r,'response':response}; return response

    def apply(self, endpoint, request):
        require(isinstance(request,dict),'object required'); next_state=copy.deepcopy(self.state)
        result=self.transact(next_state,request) if endpoint=='/federation/action' else self.local(next_state,request)
        if next_state != self.state: atomic(self.save,next_state); self.state=next_state
        return result


def serve(authority, port):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def send(self, code, content, mime='application/json'):
            data=json.dumps(content).encode() if mime=='application/json' else content
            self.send_response(code); self.send_header('Content-Type',mime); self.send_header('Content-Length',str(len(data))); self.end_headers(); self.wfile.write(data)
        def do_GET(self):
            if self.path=='/state': self.send(200,authority.state)
            elif self.path=='/gcp/capabilities': self.send(200,authority.capabilities())
            elif self.path=='/federation/status': self.send(200,authority.status())
            elif self.path=='/purchases/report': self.send(200,buying.report(authority.state))
            elif self.path=='/purchases': self.send(200,(ROOT/'harbor_purchases.html').read_bytes(),'text/html; charset=utf-8')
            elif self.path in ('/','/resident'):
                page='harbor.html' if self.path=='/' else 'harbor_resident.html'
                self.send(200,(ROOT/page).read_bytes(),'text/html; charset=utf-8')
            else: self.send(404,{'error':'not found'})
        def do_POST(self):
            if self.path not in ('/command','/federation/action'): return self.send(404,{'error':'not found'})
            try:
                require(self.headers.get_content_type()=='application/json','application/json required')
                require(not self.headers.get('Origin') or self.headers['Origin']=='http://'+self.headers.get('Host',''),'origin rejected')
                length=int(self.headers.get('Content-Length','0')); require(0<length<=8192,'invalid body length')
                request=parse(self.rfile.read(length).decode('utf-8')); result=authority.apply(self.path,request)
            except (ValueError,TypeError,KeyError,OverflowError,RecursionError) as e: return self.send(400,{'ok':False,'error':str(e)})
            except OSError: return self.send(500,{'ok':False,'error':'persistence failed'})
            self.send(200,result)
    HTTPServer(('127.0.0.1',port),Handler).serve_forever()


def main():
    p=argparse.ArgumentParser(); sub=p.add_subparsers(dest='action',required=True)
    for name in ('init','trust','serve'):
        q=sub.add_parser(name); q.add_argument('identity',type=Path)
        if name=='trust': q.add_argument('peer',type=Path)
        if name=='serve': q.add_argument('save',type=Path); q.add_argument('--port',type=int,default=8083)
    args=p.parse_args()
    if args.action=='init': print(init(args.identity))
    elif args.action=='trust':
        config=parse(args.identity.read_text()); pem=args.peer.read_text(); ident=fingerprint(public(pem))
        own=ser.load_pem_private_key(config['privateKey'].encode(),None); require(ident!=fingerprint(own.public_key()),'cannot trust self')
        config['peers'][ident]=pem; atomic(args.identity,config); print(ident)
    else: serve(Authority(args.identity,args.save),args.port)


if __name__=='__main__': main()
