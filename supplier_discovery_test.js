'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),g=require('./engine'),f=require('./federation'),buy=require('./purchases'),fiscal=require('./fiscal');
const cfg=Array.from({length:4},()=>f.createConfig('steam')),ids=cfg.map(f.identity);
// Buyer trusts only the first two suppliers; the fourth may address the buyer,
// but cannot grant itself trust.
for(const i of [0,2])cfg[1].peers[ids[i].authority]=ids[i].publicKey;
for(const i of [0,2,3])cfg[i].peers[ids[1].authority]=ids[1].publicKey;
const [a,b,c,d]=cfg.map(f.identity),owner='person-iron',firm=s=>s.business.accounts.find(x=>x.owner===owner),person=s=>s.citizens.find(x=>x.id===owner),setup=w=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),w);
const x=setup(a),y=setup(b),z=setup(c),u=setup(d);firm(x).tools=24;firm(z).tools=12;firm(u).tools=12;firm(y).coal=20;
const base={owner,localTown:'iron',remoteTown:'*',peer:'*',giveGood:'coal',wantGood:'tools',keep:2,maxLots:2,wantQuantity:2,giveQuantity:2,targetStock:6,reliabilityPremium:3};
const create=(extra={})=>buy.create(y,b,{...base,id:crypto.randomUUID(),...extra}).mandate;
assert.throws(()=>create({targetStock:undefined}),/invalid/);
assert.throws(()=>create({remoteTown:'iron'}),/invalid/);
assert.throws(()=>create({peer:a.authority}),/invalid/);
const m=create();assert.equal(y.version,18);assert.throws(()=>create({peer:a.authority,remoteTown:'iron'}),/one active/);
assert.throws(()=>buy.create(y,b,{...m,giveQuantity:3}),/reused/);
const leg=(good,quantity)=>({town:'iron',good,quantity});
const offer=(s,w,cost)=>f.apply(s,w,{action:'offer',id:crypto.randomUUID(),peer:b.authority,privateOwner:owner,give:leg('tools',2),want:leg('coal',cost)});
const settle=(s,w,r)=>f.apply(y,b,{action:'finish',message:f.apply(s,w,{action:'commit',message:r.message}).message});
const cheap=offer(x,a,1),dear=offer(z,c,2),unknown=offer(u,d,1),bad=offer(x,a,3);
person(y).controlled=false;const snapshot=g.clone(y);
assert.throws(()=>buy.matchBatch(y,b,[cheap.message,unknown.message]),/untrusted/);assert.deepEqual(y,snapshot);
assert.equal(buy.match(y,b,bad.message).status,'no-match');assert.deepEqual(y,snapshot);
for(const msgs of [[dear.message,cheap.message],[cheap.message,dear.message]]){const s=g.clone(y);assert.equal(buy.matchBatch(s,b,msgs).results.find(r=>r.status==='accepted').transfer,cheap.transfer);}
const first=buy.matchBatch(y,b,[dear.message,cheap.message]).results.find(r=>r.status==='accepted');assert.equal(first.transfer,cheap.transfer);
assert.equal(buy.match(y,b,dear.message).status,'no-match');
const cancel=f.apply(x,a,{action:'cancel',transfer:cheap.transfer});f.apply(y,b,{action:'unwind',message:cancel.message});f.apply(y,b,{action:'unwind',message:cancel.message});
const newCheap=offer(x,a,1);const second=buy.matchBatch(y,b,[newCheap.message,dear.message]).results.find(r=>r.status==='accepted');assert.equal(second.transfer,dear.transfer);settle(z,c,second);
assert.equal(firm(y).coal,18);assert.equal(firm(y).tools,2);assert.equal(buy.match(y,b,newCheap.message).status,'no-match');
const report=buy.report(y,b).entries[0];assert.equal(report.remainingLots,0);assert.deepEqual(report.discoveredSuppliers,[{peer:a.authority,finished:0,unwound:1},{peer:c.authority,finished:1,unwound:0}].sort((a,b)=>a.peer.localeCompare(b.peer)));
assert.deepEqual(g.migrate(g.clone(y)),y);assert.equal(fiscal.money(y),y.fiscal.openingMoney);
const invalid=g.clone(y);invalid.version=17;assert.throws(()=>g.migrate(invalid),/purchase mandate/);
assert.throws(()=>buy.revoke(y,m.id),/control/);person(y).controlled=true;buy.revoke(y,m.id);
const next=create({maxLots:1});person(y).controlled=false;assert.equal(buy.match(y,b,newCheap.message).status,'accepted');assert.equal(buy.report(y,b).entries.find(e=>e.id===next.id).remainingLots,0);
console.log('PASS: discovery opt-in, untrusted batch atomicity, price bound, per-supplier cancellation history, shared budget, replay, migration and monetary conservation');
