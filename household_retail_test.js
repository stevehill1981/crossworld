'use strict';
const assert=require('node:assert/strict'),g=require('./engine'),budget=require('./household_budget'),market=require('./peer_market'),business=require('./business'),fiscal=require('./fiscal');
let n=0;const c=(s,actor,type,extra={})=>g.dispatch(s,{id:'privateheat-'+ ++n,actor,type,...extra}),ok=r=>assert(r.ok,JSON.stringify(r));
const seller='person-ash',buyer='person-iron',find=(s,id)=>s.citizens.find(p=>p.id===id),firm=(s,id)=>business.account(s,find(s,id)),town=s=>s.towns.find(t=>t.id==='ash');
const params={citizen:buyer,enabled:true,savingsGoal:0,maxHeatPrice:3,privateHeat:true};
const fresh=()=>{
 const s=g.createWorld('steam');for(const id of [seller,buyer]){ok(c(s,'citizen','take-control',{citizen:id}));ok(c(s,'citizen','choose-goal',{citizen:id,goal:'security'}));}
 ok(c(s,'citizen','choose-job',{citizen:seller,job:'tools'}));ok(c(s,'citizen','choose-job',{citizen:buyer,job:'coal'}));ok(c(s,'rail','build',{a:'iron',b:'ash',good:'coal'}));ok(c(s,'rail','build',{a:'mill',b:'ash',good:'food'}));ok(c(s,'council','invest',{a:'ash',good:'food'}));for(let i=0;i<4;i++)ok(c(s,'clock','advance'));
 ok(c(s,'citizen','travel',{citizen:buyer,b:'ash'}));ok(c(s,'citizen','open-workshop',{citizen:seller}));ok(c(s,'treasury','enable-circular'));for(const actor of ['labour','employment','business','market'])ok(c(s,actor,'enable'));ok(c(s,'market','specialize',{citizen:seller,specialty:'mine'}));ok(c(s,'citizen','choose-job',{citizen:seller,job:'workshop'}));ok(c(s,'citizen','rent-home',{citizen:buyer}));ok(c(s,'citizen','choose-job',{citizen:buyer,job:'tools'}));ok(c(s,'clock','advance'));ok(c(s,'citizen','set-household-budget',params));return s;
};
const policy={citizen:seller,enabled:true,unitPrice:1,maxQuantity:2,keep:2};
const s=fresh(),b=firm(s,seller),p=find(s,buyer);const verify=()=>{assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);};
assert(!c(s,'market','set-retail',{...policy,keep:25}).ok);assert(!c(s,'market','set-retail',{...policy,unitPrice:0}).ok);assert(!c(s,'market','set-retail',{...policy,enabled:'yes'}).ok);
ok(c(s,'market','list',{citizen:seller,good:'coal',quantity:1,unitPrice:1}));assert(!c(s,'market','set-retail',policy).ok);ok(c(s,'market','cancel',{citizen:seller}));ok(c(s,'market','set-retail',policy));assert(!c(s,'market','list',{citizen:seller,good:'coal',quantity:1,unitPrice:1}).ok);
assert.equal(b.automatic,false);assert.equal(b.listing,null);
for(let i=1;i<=3;i++){ok(c(s,'clock','advance'));assert.equal(b.revenue,i);assert.equal(p.householdBudget.last.seller,seller);assert.equal(b.listing,null);assert(b.coal>=2);verify();}
// A retailer cannot sell retained stock even when the physical stock changes after publication.
const fed=require('./federation'),m=require('./mandates'),crypto=require('node:crypto');const ca=fed.createConfig('steam'),cb=fed.createConfig('steam'),idb=fed.identity(cb);ca.peers[idb.authority]=idb.publicKey;const a=fed.identity(ca);ok(c(s,'freight','enable'));ok(c(s,'shipments','enable'));fed.attach(s,a);
const priorStock=b.coal;market.retailList(s,b,()=>{});assert(b.listing?.retail);const listing=g.clone(b.listing);const wanted={id:crypto.randomUUID(),owner:seller,peer:idb.authority,localTown:'ash',remoteTown:'iron',giveGood:'coal',giveQuantity:priorStock-1,wantGood:'tools',wantQuantity:1,maxLots:1,keep:1};const mandate=m.create(s,a,wanted).mandate;
assert.equal(market.householdCoal(s,p),undefined);assert(!market.consumeCoal(s,p,{...listing,seller},0,()=>{}));assert.equal(b.coal,priorStock);verify();
market.retailList(s,b,()=>{});assert.equal(b.listing,null);ok(c(s,'citizen','release',{citizen:seller}));s.turn++;m.tick(s,a);assert.equal(mandate.offers.length,1);const key=mandate.offers[0].transfer,commit=g.clone(s.federation.transfers[key]);assert.equal(b.coal,1);market.retailList(s,b,()=>{});assert.equal(b.listing,null);assert.deepEqual(s.federation.transfers[key],commit);verify();
fed.apply(s,a,{action:'cancel',transfer:key});assert.equal(b.coal,priorStock);market.retailList(s,b,()=>{});assert(b.listing?.retail);assert.equal(market.bestCoal(s,{owner:buyer,town:'ash'}),undefined);
const malformed=g.clone(s);firm(malformed,seller).listing.retail=false;assert.throws(()=>g.migrate(malformed),/Invalid peer market/);
const malformed2=g.clone(s);firm(malformed2,seller).retail.keep=-1;assert.throws(()=>g.migrate(malformed2),/Invalid peer market/);
ok(c(s,'citizen','take-control',{citizen:seller}));ok(c(s,'market','cancel',{citizen:seller}));assert.equal(b.retail.enabled,false);assert.equal(b.listing,null);const revenue=b.revenue;ok(c(s,'clock','advance'));assert.equal(b.revenue,revenue);verify();
console.log('PASS: recurring replenishment from production, separate consent, current reserve and signed federation floor, cancellation, validation and conservation');
