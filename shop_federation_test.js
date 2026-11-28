'use strict';
// Unit-level synthetic fixture, plus actual HTTP gameplay in companion test.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),g=require('./engine'),f=require('./federation'),purchases=require('./purchases'),market=require('./peer_market');
const cfgA=f.createConfig('steam'),cfgB=f.createConfig('steam');const a0=f.identity(cfgA),b0=f.identity(cfgB);cfgA.peers[b0.authority]=b0.publicKey;cfgB.peers[a0.authority]=a0.publicKey;const a=f.identity(cfgA),b=f.identity(cfgB);
const fresh=w=>f.attach(g.migrate(g.clone(require('./fixtures/v14-save.json'))),w),s=fresh(a),t=fresh(b),owner='person-iron',firm=s=>s.business.accounts[0],person=s=>s.citizens.find(p=>p.id===owner),tenant=s.citizens.find(p=>p.id==='person-mill');
const set=(type,extra)=>assert(g.dispatch(s,{id:crypto.randomUUID(),actor:'market',type,citizen:owner,...extra}).ok);
assert(g.dispatch(s,{id:crypto.randomUUID(),actor:'employment',type:'withdraw-job',citizen:owner}).ok);set('specialize',{specialty:'shop'});set('set-retail',{enabled:true,unitPrice:3,maxQuantity:2,keep:0});const policy={enabled:true,targetStock:2,maxQuantity:1,maxUnitPrice:2,cashReserve:0};set('set-procurement',policy);
firm(s).tools=5;firm(t).coal=5;
const terms={id:crypto.randomUUID(),owner,peer:b.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',wantGood:'coal',giveQuantity:2,wantQuantity:1,keep:1,maxLots:3,targetStock:4,shopRetail:true,advertiseDemand:true};
for(const change of [{shopRetail:false},{targetStock:undefined},{planningTurns:2},{giveGood:'coal',wantGood:'tools'}])assert.throws(()=>purchases.create(s,a,{...terms,...change}),/invalid purchase terms/);
const m=purchases.create(s,a,terms).mandate;assert.equal(s.purchases.profile,'crossworld-purchase-mandates-shop/1');assert.deepEqual(g.migrate(g.clone(s)),s);
const damaged=g.clone(s);damaged.purchases.profile='gcp-purchase-mandates/1';assert.throws(()=>g.migrate(damaged),/Invalid purchase mandate/);
const offer=(quantity,want=1)=>f.apply(t,b,{action:'offer',id:crypto.randomUUID(),peer:a.authority,privateOwner:owner,give:{town:'iron',good:'coal',quantity},want:{town:'iron',good:'tools',quantity:want}});
const readiness=()=>purchases.report(s,a).entries[0].readiness;
const big=offer(2),small=offer(1);assert.equal(readiness(),'no eligible household demand');assert.equal(purchases.match(s,a,small.message).status,'no-match');
tenant.town='iron';tenant.home='iron';tenant.householdBudget={enabled:true,privateHeat:true,maxHeatPrice:3};
assert.equal(readiness(),'ready');assert.equal(purchases.match(s,a,big.message).status,'no-match');assert.equal(m.transfers.length,0);
firm(s).coal=1;assert.equal(purchases.report(s,a).entries[0].effectiveTargetStock,2);const ad=purchases.demand(s,a,b.authority).requests[0];assert.equal(JSON.parse(Buffer.from(ad.payload,'base64url')).terms.maxImport,1);
// Local in-transit stock consumes the same target headroom. Synthetic reservation,
// deliberately not a persistence fixture (the HTTP suite exercises actual freight).
s.shipments.contracts.push({status:'in-transit',buyer:owner,good:'coal',quantity:1});assert.equal(readiness(),'import target reached or lot too large');assert.equal(purchases.match(s,a,small.message).status,'no-match');assert.equal(purchases.demand(s,a,b.authority).requests.length,0);s.shipments.contracts.pop();
firm(s).tools=1;assert.equal(readiness(),'insufficient export stock above reserve');firm(s).tools=5;
person(s).town='mill';assert.equal(readiness(),'shop procurement or retail unavailable');person(s).town='iron';
set('set-procurement',{...policy,enabled:false});assert.equal(readiness(),'shop procurement or retail unavailable');set('set-procurement',policy);
// Competitive matching observes the same live shop guards, not just single matching.
const ac=purchases.matchBatch(s,a,[big.message,small.message]);assert.deepEqual(ac.results.map(r=>r.status),['no-match','accepted']);assert.equal(m.transfers.length,1);assert.equal(firm(s).tools,4);assert.equal(readiness(),'awaiting settlement');
const co=f.apply(t,b,{action:'commit',message:ac.results[1].message});f.apply(s,a,{action:'finish',message:co.message});assert.equal(firm(s).coal,2);assert.equal(readiness(),'import target reached or lot too large');assert.equal(m.transfers.length,1);
console.log('PASS: strict opt-in, storage downgrade guard, demand eligibility, live target, consignment cap, local freight reservations, retained tools, owner presence, pause, competitive matching and committed stock');
