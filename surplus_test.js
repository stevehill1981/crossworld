'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),g=require('./engine'),f=require('./federation'),m=require('./mandates'),purchases=require('./purchases'),fiscal=require('./fiscal');
const configs=[f.createConfig('steam'),f.createConfig('steam')],initial=configs.map(f.identity);
configs.forEach((c,i)=>c.peers[initial[1-i].authority]=initial[1-i].publicKey);
const [a,b]=configs.map(f.identity),setup=w=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),w),s=setup(a),remote=setup(b),owner='person-iron',firm=s=>s.business.accounts.find(x=>x.owner===owner),person=s=>s.citizens.find(x=>x.id===owner);
const base={id:crypto.randomUUID(),owner,peer:b.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',giveQuantity:2,wantGood:'coal',wantQuantity:1,keep:1,maxLots:3,batchLimit:3,importTarget:3};
firm(s).tools=9;firm(s).coal=0;firm(remote).coal=12;firm(remote).tools=0;
const verify=()=>{assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(fiscal.money(s),s.fiscal.openingMoney);};
for(const bad of [{batchLimit:7},{importTarget:0},{batchLimit:undefined},{importTarget:undefined},{keep:23}])assert.throws(()=>m.create(s,a,{...base,...bad}),/invalid/);
person(s).controlled=false;assert.throws(()=>m.create(s,a,base),/controlled/);person(s).controlled=true;
const {mandate}=m.create(s,a,base);assert.equal(s.version,19);verify();assert.deepEqual(m.create(s,a,base).mandate,mandate);assert.throws(()=>m.create(s,a,{...base,batchLimit:2}),/reused/);
// Existing purchasing policy can coexist in schema 19 without a discovery policy.
purchases.create(s,a,{id:crypto.randomUUID(),owner,peer:b.authority,localTown:'iron',remoteTown:'iron',giveGood:'coal',giveQuantity:1,wantGood:'tools',wantQuantity:2,keep:0,maxLots:1});verify();
person(s).controlled=false;m.tick(s,a);assert.equal(mandate.offers.length,0);s.turn++;m.tick(s,a);assert.equal(firm(s).tools,3);const first=s.federation.transfers[mandate.offers[0].transfer];assert.equal(first.terms.give.quantity,6);assert.equal(first.terms.want.quantity,3);verify();
function settle(r){const accept=f.apply(remote,b,{action:'accept',message:r.offer,privateOwner:owner});const commit=f.apply(s,a,{action:'commit',message:accept.message});f.apply(remote,b,{action:'finish',message:commit.message});assert.deepEqual(f.apply(s,a,{action:'commit',message:accept.message}),commit);}
s.turn++;m.tick(s,a);assert.equal(mandate.offers.length,1);settle(first);assert.equal(firm(s).coal,3);m.tick(s,a);assert.equal(mandate.offers.length,1);assert.match(m.report(s,a).entries[0].readiness,/target/);assert.equal(m.exportFloor(s,owner,'tools'),0);verify();
// Consumption and further production enable a smaller offer. Limit by import room, not maximum batch.
firm(s).coal=2;firm(s).tools=7;s.turn++;m.tick(s,a);const second=s.federation.transfers[mandate.offers[1].transfer];assert.equal(second.terms.give.quantity,2);assert.equal(second.terms.want.quantity,1);assert.equal(firm(s).tools,5);verify();
f.apply(s,a,{action:'cancel',transfer:mandate.offers[1].transfer});assert.equal(firm(s).tools,7);m.tick(s,a);assert.equal(mandate.offers.length,2);
// Export reserve also limits the lot. Cancelled offers still consume one budget slot.
firm(s).coal=0;firm(s).tools=4;s.turn++;m.tick(s,a);const third=s.federation.transfers[mandate.offers[2].transfer];assert.equal(third.terms.give.quantity,2);assert.equal(firm(s).tools,2);assert.equal(m.report(s,a).entries[0].remainingLots,0);verify();
const bad=g.clone(s);bad.mandates.entries[0].batchLimit=2;assert.throws(()=>g.migrate(bad),/trade mandate/);const old=g.clone(s);old.version=18;assert.throws(()=>g.migrate(old),/mandate/);const missing=g.clone(s);delete missing.mandates;assert.throws(()=>g.migrate(missing),/mandate/);
person(s).controlled=true;m.revoke(s,base.id);assert.equal(third.status,'offered');verify();
// A real in-transit delivery consumes import headroom before the next offer.
const other=setup(a);firm(other).tools=9;firm(other).coal=1;
const next=m.create(other,a,{...base,id:crypto.randomUUID()}).mandate;
other.shipments.contracts.push({status:'in-transit',buyer:owner,good:'coal',quantity:2});other.turn++;m.tick(other,a);assert.equal(next.offers.length,0);assert.match(m.report(other,a).entries[0].readiness,/target/);
// An existing discovery save stays valid when the owner adds surplus selling.
const prior=setup(a);purchases.create(prior,a,{id:crypto.randomUUID(),owner,peer:'*',localTown:'iron',remoteTown:'*',giveGood:'coal',giveQuantity:1,wantGood:'tools',wantQuantity:2,keep:0,maxLots:1,targetStock:4});assert.equal(prior.version,18);assert.deepEqual(g.migrate(g.clone(prior)),prior);
m.create(prior,a,{...base,id:crypto.randomUUID()});assert.equal(prior.version,19);assert.deepEqual(g.migrate(g.clone(prior)),prior);
console.log('PASS: surplus opt-in, bounded integral batches, reserve, incoming target, pending and duplicate protection, exact settlement and cancellation, schema 19 coexistence, revocation, money');
