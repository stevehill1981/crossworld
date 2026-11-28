'use strict';
// GCP federation/1: signed, manually relayed, bilateral goods escrow.
const crypto = require('node:crypto');
const g = require('./engine');
const border = require('./private_border');
const invariant = (condition, message) => { if (!condition) throw new Error(message); };
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const exact = (x, keys) => plain(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const fp = key => {
  const pub = crypto.createPublicKey(key);
  invariant(pub.asymmetricKeyType === 'ed25519', 'Ed25519 key required');
  return crypto.createHash('sha256').update(pub.export({type:'spki',format:'der'})).digest('hex');
};
const idOK = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x);
const authorityOK = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
const transferOK = x => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
function identity(config) {
  invariant(plain(config) && ['steam','electric'].includes(config.world), 'invalid identity world');
  const key = crypto.createPrivateKey(config.privateKey);
  invariant(key.asymmetricKeyType === 'ed25519', 'Ed25519 private key required');
  const publicKey = crypto.createPublicKey(key).export({type:'spki',format:'pem'});
  const authority = fp(publicKey);
  invariant(plain(config.peers), 'invalid peers');
  const peers = new Map();
  for (const [id,pem] of Object.entries(config.peers)) {
    invariant(id === fp(pem) && id !== authority, 'invalid peer fingerprint');
    peers.set(id, pem);
  }
  return {key, publicKey, authority, peers, world:config.world};
}
function createConfig(world) {
  invariant(['steam','electric'].includes(world), 'world must be steam or electric');
  const {privateKey} = crypto.generateKeyPairSync('ed25519');
  return {world,privateKey:privateKey.export({type:'pkcs8',format:'pem'}),peers:{}};
}
function attach(state, who) {
  invariant(state.worlds.length===1 && state.worlds[0].id===who.world, 'federation requires a separate matching world save');
  if (state.federation) invariant(state.federation.authority===who.authority, 'save belongs to another authority');
  else state.federation={authority:who.authority,transfers:{}};
  invariant(border.valid(state),'invalid private border reservations');
  return state;
}
function leg(x) {
  invariant(exact(x,['town','good','quantity']) && idOK(x.town) && g.goods.includes(x.good) && Number.isInteger(x.quantity) && x.quantity>=1 && x.quantity<=12, 'invalid barter leg');
  return {town:x.town,good:x.good,quantity:x.quantity};
}
function terms(x) {
  invariant(exact(x,['id','seller','buyer','give','want']) && transferOK(x.id) && authorityOK(x.seller) && authorityOK(x.buyer) && x.seller!==x.buyer, 'invalid barter terms');
  return {id:x.id,seller:x.seller,buyer:x.buyer,give:leg(x.give),want:leg(x.want)};
}
const transferKey = t => t.seller+':'+t.id;
const types = ['offer','accept','commit','cancel'];
function issuer(kind,t) {return kind==='accept'?t.buyer:t.seller;}
function signed(who,kind,t) {
  invariant(issuer(kind,t)===who.authority,'incorrect signing authority');
  const bytes=Buffer.from(JSON.stringify({protocol:'gcp-federation/1',kind,terms:t}));
  return {payload:bytes.toString('base64url'),signature:crypto.sign(null,bytes,who.key).toString('base64url')};
}
function decode64(s,max) {
  invariant(typeof s==='string' && s.length>0 && s.length<=max && /^[A-Za-z0-9_-]+$/.test(s),'invalid message encoding');
  const b=Buffer.from(s,'base64url');invariant(b.toString('base64url')===s,'noncanonical encoding');return b;
}
function verify(who,msg,kind) {
  invariant(exact(msg,['payload','signature']), 'invalid message envelope');
  const bytes=decode64(msg.payload,4096), signature=decode64(msg.signature,128);
  const data=JSON.parse(bytes.toString('utf8'));
  invariant(exact(data,['protocol','kind','terms']) && data.protocol==='gcp-federation/1' && types.includes(data.kind) && data.kind===kind, 'wrong message type or protocol');
  const t=terms(data.terms), from=issuer(kind,t), to=kind==='accept'?t.seller:t.buyer;
  invariant(to===who.authority,'message addressed to another authority');
  const peer=who.peers.get(from);invariant(peer,'untrusted authority');
  invariant(crypto.verify(null,bytes,peer,signature),'invalid signature');
  return t;
}
function findTown(s,leg) {const t=s.towns.find(t=>t.id===leg.town);invariant(t,'unknown local town');return t;}
function reserve(s,l) {
  const t=findTown(s,l);invariant(t.stock[l.good]-g.need(s,t,l.good)>=l.quantity,'insufficient unreserved surplus');t.stock[l.good]-=l.quantity;
}
function credit(s,l) {const t=findTown(s,l);invariant(Number.isSafeInteger(t.stock[l.good]+l.quantity),'stock overflow');t.stock[l.good]+=l.quantity;}
function event(s,action,t) {s.events.push({seq:++s.seq,turn:s.turn,type:'federation.'+action,data:{transfer:transferKey(t),terms:t}});}
function result(r,message) {return {ok:true,status:r.status,transfer:transferKey(r.terms),...(message?{message}: {})};}
function apply(s,who,request,delegatedOwner) {
  invariant(s.federation && s.federation.authority===who.authority,'federation disabled');
  invariant(plain(request),'invalid request');
  const records=s.federation.transfers;
  const owner=request.privateOwner;
  invariant(owner===undefined||(['offer','accept'].includes(request.action)&&idOK(owner)),'invalid private owner');
  const bind=(t)=>{if(owner===undefined)reserve(s,t.seller===who.authority?t.give:t.want);else border.reserve(s,t,owner,delegatedOwner===owner);};
  const destination=(r,l)=>{if(r.privateOwner===undefined)credit(s,l);else border.credit(s,r,l);};
  const sameOwner=r=>invariant(r.privateOwner===owner,'transfer inventory binding conflict');
  const binding=owner===undefined?{}:{privateOwner:owner};
  if(request.action==='offer') {
    const t=terms({id:request.id,seller:who.authority,buyer:request.peer,give:request.give,want:request.want});
    invariant(who.peers.has(t.buyer),'untrusted authority');
    const k=transferKey(t), old=records[k];
    if(old) {sameOwner(old);invariant(JSON.stringify(old.terms)===JSON.stringify(t),'transfer ID reused with different terms');return result(old,old.cancel||old.commit||old.offer);}
    bind(t);
    const r=records[k]={...binding,terms:t,status:'offered',offer:signed(who,'offer',t)};event(s,'offered',t);return result(r,r.offer);
  }
  if(request.action==='cancel') {
    invariant(typeof request.transfer==='string' && Object.hasOwn(records,request.transfer),'unknown transfer');
    const r=records[request.transfer], t=r.terms;invariant(t.seller===who.authority,'only seller can cancel');
    if(r.status==='cancelled')return result(r,r.cancel);
    invariant(r.status==='offered','cannot cancel after commit');
    destination(r,t.give);r.cancel=signed(who,'cancel',t);r.status='cancelled';event(s,'cancelled',t);return result(r,r.cancel);
  }
  const expected={accept:'offer',commit:'accept',finish:'commit',unwind:'cancel'};
  invariant(Object.hasOwn(expected,request.action),'unknown action');
  const t=verify(who,request.message,expected[request.action]),k=transferKey(t);let r=records[k];
  if(r)invariant(JSON.stringify(r.terms)===JSON.stringify(t),'message terms conflict');
  if(request.action==='accept') {
    if(r){sameOwner(r);invariant(r.accept,'transfer already closed');return result(r,r.accept);}
    bind(t);r=records[k]={...binding,terms:t,status:'accepted',offer:request.message,accept:signed(who,'accept',t)};event(s,'accepted',t);return result(r,r.accept);
  }
  if(request.action==='commit') {
    invariant(r,'unknown offer');if(r.status==='committed')return result(r,r.commit);
    // A late acceptance after cancellation gets the cancellation evidence, not a commit.
    if(r.status==='cancelled')return result(r,r.cancel);
    invariant(r.status==='offered','offer not open');destination(r,{...t.want,town:t.give.town});
    r.accept=request.message;r.commit=signed(who,'commit',t);r.status='committed';event(s,'committed',t);return result(r,r.commit);
  }
  if(request.action==='finish') {
    invariant(r,'unknown acceptance');if(r.status==='finished')return result(r);
    invariant(r.status==='accepted','acceptance not open');destination(r,{...t.give,town:t.want.town});r.commit=request.message;r.status='finished';event(s,'finished',t);return result(r);
  }
  // Cancellation may arrive before the buyer sees the original offer. Keep a tombstone.
  if(!r){r=records[k]={terms:t,status:'unwound',cancel:request.message};event(s,'unwound',t);return result(r);}
  if(r.status==='unwound')return result(r);
  invariant(r.status==='accepted','cannot unwind a finished trade');destination(r,t.want);r.cancel=request.message;r.status='unwound';event(s,'unwound',t);return result(r);
}
function held(s) {
  return Object.values(s.federation?.transfers||{}).filter(r=>['offered','accepted'].includes(r.status)).map(r=>r.status==='offered'?r.terms.give:r.terms.want);
}
module.exports={fp,identity,createConfig,attach,apply,held,verify};
