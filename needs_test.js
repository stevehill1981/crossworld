'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),g=require('./engine'),f=require('./federation'),buy=require('./purchases'),sell=require('./mandates'),business=require('./business'),fiscal=require('./fiscal');
const configs=Array.from({length:3},()=>f.createConfig('steam')),ids=configs.map(f.identity);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)configs[i].peers[ids[j].authority]=ids[j].publicKey;
const [a,b,c]=configs.map(f.identity),owner='person-iron',firm=s=>s.business.accounts.find(x=>x.owner===owner),person=s=>s.citizens.find(x=>x.id===owner),leg=(good,quantity)=>({town:'iron',good,quantity});
const setup=w=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),w);
const x=setup(a),y=setup(b),z=setup(c);firm(x).coal=12;firm(y).tools=12;firm(y).coal=0;firm(z).coal=12;
const base={owner,localTown:'iron',remoteTown:'iron',giveGood:'tools',wantGood:'coal',giveQuantity:3,wantQuantity:1,keep:2,maxLots:3};
const exact=buy.create(y,b,{...base,id:crypto.randomUUID(),peer:c.authority}).mandate;assert.equal(y.version,14);assert.deepEqual(g.migrate(g.clone(y)),y);
assert.throws(()=>buy.create(y,b,{...base,id:crypto.randomUUID(),peer:a.authority,targetStock:null}),/invalid/);
const m=buy.create(y,b,{...base,id:crypto.randomUUID(),peer:a.authority,targetStock:2}).mandate;assert.equal(y.version,15);assert.deepEqual(g.migrate(g.clone(y)),y);
assert.throws(()=>buy.create(y,b,{...m,targetStock:3}),/reused/);
assert.equal(buy.exportFloor(y,owner,'tools'),5);
const offer=(s,w,cost,qty)=>f.apply(s,w,{action:'offer',id:crypto.randomUUID(),peer:b.authority,privateOwner:owner,give:leg('coal',qty),want:leg('tools',cost)});
const cheap=offer(x,a,2,2),tooExpensive=offer(x,a,4,1),tooLarge=offer(x,a,1,3),dear=offer(z,c,3,1);
const before=g.clone(y);for(const o of [tooExpensive,tooLarge])assert.equal(buy.match(y,b,o.message).status,'no-match');assert.deepEqual(y,before);
// A local delivery is part of projected stock, even before it arrives.
const staged=g.clone(y);staged.shipments.contracts.push({status:'in-transit',buyer:owner,good:'coal',quantity:1});assert.equal(buy.match(staged,b,cheap.message).status,'no-match');assert.equal(buy.report(staged,b).entries.find(e=>e.id===m.id).importDeficit,1);
person(y).controlled=false;const results=buy.matchBatch(y,b,[dear.message,cheap.message]).results;assert.equal(results[0].status,'no-match');assert.equal(results[1].status,'accepted');assert.equal(firm(y).tools,10);
assert.equal(buy.report(y,b).entries.find(e=>e.id===m.id).projectedImportStock,2);assert.deepEqual(g.migrate(g.clone(y)),y);
const ac=buy.match(y,b,cheap.message);assert.deepEqual(ac,results[1]);const co=f.apply(x,a,{action:'commit',message:ac.message});f.apply(y,b,{action:'finish',message:co.message});assert.equal(firm(y).coal,2);assert.equal(buy.exportFloor(y,owner,'tools'),0);
const next=offer(x,a,1,1);assert.equal(buy.match(y,b,next.message).status,'no-match');assert.equal(m.transfers.length,1);
// Actual workshop production consumes one input and opens the next deficit.
assert(business.batch(y,person(y),person(y),0,()=>{}));assert.equal(firm(y).coal,1);assert.equal(buy.exportFloor(y,owner,'tools'),5);assert.equal(buy.match(y,b,next.message).status,'accepted');
const cancellation=f.apply(x,a,{action:'cancel',transfer:next.transfer});f.apply(y,b,{action:'unwind',message:cancellation.message});assert.equal(firm(y).coal,1);assert.equal(m.transfers.length,2);assert.equal(buy.report(y,b).entries.find(e=>e.id===m.id).importDeficit,1);
assert.equal(fiscal.money(y),y.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(y)),y);
const broken=g.clone(y);broken.version=14;assert.throws(()=>g.migrate(broken),/purchase mandate/);
const invalid=g.clone(y);invalid.purchases.entries[1].giveQuantity=1;assert.throws(()=>g.migrate(invalid),/purchase mandate/);
person(y).controlled=true;buy.revoke(y,m.id);assert.equal(buy.exportFloor(y,owner,'tools'),0);assert.equal(buy.match(y,b,tooExpensive.message).status,'no-match');
// Creating an ordinary policy or seller mandate must not downgrade schema 15.
buy.revoke(y,exact.id);buy.create(y,b,{...base,id:crypto.randomUUID(),peer:c.authority});sell.create(y,b,{...base,id:crypto.randomUUID(),peer:a.authority});assert.equal(y.version,15);assert.deepEqual(g.migrate(g.clone(y)),y);
console.log('PASS: schema 14 coexistence and schema 15 validation; flexible signed bounds, competitive selection, actual input consumption, incoming delivery projection, replay, cancellation, budget, reserve, revocation and money');
