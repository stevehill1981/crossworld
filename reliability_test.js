'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),g=require('./engine'),f=require('./federation'),buy=require('./purchases'),fiscal=require('./fiscal');
const cfg=Array.from({length:3},()=>f.createConfig('steam')),ids=cfg.map(f.identity);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)cfg[i].peers[ids[j].authority]=ids[j].publicKey;
const [a,b,c]=cfg.map(f.identity),owner='person-iron',firm=s=>s.business.accounts.find(x=>x.owner===owner),person=s=>s.citizens.find(x=>x.id===owner),setup=w=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),w);
const x=setup(a),y=setup(b),z=setup(c);firm(x).tools=24;firm(z).tools=12;firm(y).coal=20;
const base={owner,localTown:'iron',remoteTown:'iron',giveGood:'coal',wantGood:'tools',keep:0,maxLots:12,wantQuantity:2};
const create=(w,cost,extra={})=>buy.create(y,b,{...base,id:crypto.randomUUID(),peer:w.authority,giveQuantity:cost,...extra}).mandate;
for(const value of [0,-1,13,1.5,null,'3'])assert.throws(()=>create(a,1,{reliabilityPremium:value}),/invalid/);
const old=create(a,1);assert.equal(y.version,14);
const leg=(good,quantity)=>({town:'iron',good,quantity});
const offer=(s,w,cost)=>f.apply(s,w,{action:'offer',id:crypto.randomUUID(),peer:b.authority,privateOwner:owner,give:leg('tools',2),want:leg('coal',cost)});
const cancel=(o)=>{const result=f.apply(x,a,{action:'cancel',transfer:o.transfer});f.apply(y,b,{action:'unwind',message:result.message});return result;};
const settle=(s,w,r)=>{const commit=f.apply(s,w,{action:'commit',message:r.message});return f.apply(y,b,{action:'finish',message:commit.message});};
// History survives revocation/replacement, including pre-v22 transactions.
const cancelled=offer(x,a,1);const ac=buy.match(y,b,cancelled.message);assert.equal(ac.status,'accepted');const proof=cancel(cancelled);assert.equal(firm(y).coal,20);buy.revoke(y,old.id);
const m=create(a,1,{reliabilityPremium:3}),n=create(c,2,{reliabilityPremium:3});assert.equal(y.version,17);
assert.throws(()=>buy.create(y,b,{...m,reliabilityPremium:4}),/reused/);
const history=(s,mandate)=>buy.report(s,b).entries.find(e=>e.id===mandate.id).supplierHistory;
assert.deepEqual(history(y,m),{finished:0,unwound:1});assert.deepEqual(history(y,n),{finished:0,unwound:0});
f.apply(y,b,{action:'unwind',message:proof.message});assert.deepEqual(history(y,m),{finished:0,unwound:1});
const cheap=offer(x,a,1),dear=offer(z,c,2),snapshot=g.clone(y);
for(const messages of [[cheap.message,dear.message],[dear.message,cheap.message]]){
 const s=g.clone(snapshot);assert.equal(buy.matchBatch(s,b,messages).results.find(r=>r.status==='accepted').transfer,dear.transfer);
 assert.deepEqual(history(s,n),{finished:0,unwound:0}); // pending is neither success nor failure
 assert.deepEqual(g.migrate(g.clone(s)),s);
}
const priceOnly=g.clone(snapshot);for(const e of priceOnly.purchases.entries)delete e.reliabilityPremium;priceOnly.version=14;
assert.equal(buy.matchBatch(priceOnly,b,[dear.message,cheap.message]).results.find(r=>r.status==='accepted').transfer,cheap.transfer);
person(y).controlled=false;
const winner=buy.matchBatch(y,b,[cheap.message,dear.message]).results.find(r=>r.status==='accepted');settle(z,c,winner);assert.equal(firm(y).coal,18);assert.deepEqual(history(y,n),{finished:1,unwound:0});
// The cheaper supplier is still acceptable in isolation. Four successful
// deliveries dilute the penalty, eventually making its offer competitive again.
for(let i=0;i<4;i++){const o=i===0?cheap:offer(x,a,1);settle(x,a,buy.match(y,b,o.message));}
assert.deepEqual(history(y,m),{finished:4,unwound:1});
const next=offer(x,a,1),other=offer(z,c,2);assert.equal(buy.matchBatch(y,b,[other.message,next.message]).results.find(r=>r.status==='accepted').transfer,next.transfer);
assert.equal(fiscal.money(y),y.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(y)),y);
const invalid=g.clone(y);invalid.version=16;assert.throws(()=>g.migrate(invalid),/purchase mandate/);
const bad=g.clone(y);bad.purchases.entries.find(e=>e.id===m.id).reliabilityPremium=99;assert.throws(()=>g.migrate(bad),/purchase mandate/);
console.log('PASS: opt-in exact rational ranking, past revoked mandate memory, pending ignored, replay, price-only compatibility, recovery after success, schema 17 and conservation');
