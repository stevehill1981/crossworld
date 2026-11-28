'use strict';
const assert=require('node:assert/strict'),g=require('./engine'),business=require('./business'),market=require('./peer_market'),fiscal=require('./fiscal');
const mine='person-iron',shop='person-mill',buyer='person-ash';let n=0;
const c=(s,actor,type,extra={})=>g.dispatch(s,{id:'shop-'+ ++n,actor,type,...extra}),ok=r=>assert(r.ok,JSON.stringify(r)),no=r=>assert(!r.ok,JSON.stringify(r));
const person=(s,id)=>s.citizens.find(p=>p.id===id),firm=(s,id)=>business.account(s,person(s,id));
const s=g.createWorld('steam');for(const [citizen,job] of [[mine,'coal'],[shop,'food'],[buyer,'tools']]){ok(c(s,'citizen','take-control',{citizen}));ok(c(s,'citizen','choose-goal',{citizen,goal:'security'}));ok(c(s,'citizen','choose-job',{citizen,job}));}
for(const b of ['iron','ash'])ok(c(s,'rail','build',{a:'mill',b,good:'food'}));ok(c(s,'council','invest',{a:'mill',good:'food'}));for(let i=0;i<8;i++)ok(c(s,'clock','advance'));
for(const citizen of [mine,buyer])ok(c(s,'citizen','travel',{citizen,b:'mill'}));for(const citizen of [mine,shop])ok(c(s,'citizen','open-workshop',{citizen}));ok(c(s,'treasury','enable-circular'));for(const actor of ['labour','employment','business','market'])ok(c(s,actor,'enable'));
ok(c(s,'market','specialize',{citizen:mine,specialty:'mine'}));ok(c(s,'market','specialize',{citizen:shop,specialty:'shop'}));ok(c(s,'citizen','choose-job',{citizen:mine,job:'workshop'}));ok(c(s,'citizen','choose-job',{citizen:shop,job:'food'}));ok(c(s,'citizen','rent-home',{citizen:buyer}));ok(c(s,'citizen','choose-job',{citizen:buyer,job:'food'}));for(let i=0;i<3;i++)ok(c(s,'clock','advance'));
const b=firm(s,shop),m=firm(s,mine),p=person(s,shop);const policy={citizen:shop,enabled:true,targetStock:3,maxQuantity:2,maxUnitPrice:1,cashReserve:4};const retail={citizen:shop,enabled:true,unitPrice:2,maxQuantity:2,keep:0};
const valid=()=>{assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);};
ok(c(s,'business','fund',{citizen:shop,amount:5}));ok(c(s,'market','list',{citizen:mine,good:'coal',quantity:6,unitPrice:1}));
for(const extra of [{targetStock:25},{maxQuantity:0},{maxUnitPrice:4},{cashReserve:-1},{enabled:1},{citizen:mine}])no(c(s,'market','set-procurement',{...policy,...extra}));
no(c(s,'employment','post-job',{citizen:shop,wage:1}));assert(!business.viable(s,p));assert(!business.batch(s,p,p,0,()=>{}));assert.equal(b.batches,0);
ok(c(s,'market','set-procurement',policy));const snap=g.clone(s.business.accounts);market.stockShop(s,b,()=>{});assert.deepEqual(s.business.accounts,snap); // no retail or household consent
ok(c(s,'market','set-retail',retail));market.stockShop(s,b,()=>{});assert.deepEqual(b.coal,0); // no demand
ok(c(s,'citizen','set-household-budget',{citizen:buyer,enabled:true,savingsGoal:0,maxHeatPrice:3,privateHeat:true}));
// A loss-making quote cannot be accepted, even when it is under the wholesale ceiling.
ok(c(s,'market','set-retail',{...retail,unitPrice:1}));market.stockShop(s,b,()=>{});assert.equal(b.coal,0);ok(c(s,'market','set-retail',retail));
const personal=p.cash,municipal=g.clone(s.towns.find(t=>t.id==='mill'));
market.stockShop(s,b,()=>{});assert.equal(b.coal,1);assert.equal(b.cash,4);assert.equal(b.inputs,1);assert.equal(m.revenue,1);assert.equal(p.cash,personal);assert.deepEqual(s.towns.find(t=>t.id==='mill'),municipal);valid();
market.stockShop(s,b,()=>{});assert.equal(b.coal,1); // reserve blocks further buys
ok(c(s,'market','set-procurement',{...policy,cashReserve:0,maxQuantity:1}));market.stockShop(s,b,()=>{});assert.equal(b.coal,2);assert.equal(b.inputs,2);valid();
// Current supplier federation floors constrain new wholesale purchases.
const fed=require('./federation'),mandates=require('./mandates'),crypto=require('node:crypto');const ca=fed.createConfig('steam'),cb=fed.createConfig('steam'),idb=fed.identity(cb);ca.peers[idb.authority]=idb.publicKey;const a=fed.identity(ca);ok(c(s,'freight','enable'));ok(c(s,'shipments','enable'));fed.attach(s,a);
const before=g.clone(s.business.accounts);mandates.create(s,a,{id:crypto.randomUUID(),owner:mine,peer:idb.authority,localTown:'mill',remoteTown:'iron',giveGood:'coal',giveQuantity:m.coal,wantGood:'tools',wantQuantity:1,maxLots:1,keep:0});market.stockShop(s,b,()=>{});assert.deepEqual(s.business.accounts,before);valid();
// No implicit procurement on release or pause; malformed persisted policy rejected.
ok(c(s,'market','set-procurement',{...policy,enabled:false}));const paused=g.clone(s.business.accounts);market.stockShop(s,b,()=>{});assert.deepEqual(s.business.accounts,paused);const bad=g.clone(s);firm(bad,shop).procurement.cashReserve=-1;assert.throws(()=>g.migrate(bad),/Invalid peer market/);
valid();console.log('PASS: shop authorization, no production or employment, demand/retail consent, margin, cash floor, quantity cap, supplier federation floor, pause, persistence and conservation');
