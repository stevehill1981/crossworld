'use strict';
// Synthetic local stock fixture; real accounts, freight and signed transfers are
// exercised without fixture edits in barter_replenishment_http_test.py.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),g=require('./engine'),f=require('./federation'),purchases=require('./purchases'),market=require('./peer_market'),mandates=require('./mandates'),business=require('./business'),fiscal=require('./fiscal');
const cfg=f.createConfig('steam'),remote=f.identity(f.createConfig('steam'));cfg.peers[remote.authority]=remote.publicKey;const who=f.identity(cfg);
const s=f.attach(g.migrate(g.clone(require('./fixtures/v14-save.json'))),who),owner='person-iron',supplier='person-mill',tenant='person-ash';
const p=id=>s.citizens.find(p=>p.id===id),b=id=>s.business.accounts.find(b=>b.owner===id);
const cmd=(actor,type,citizen,extra={})=>assert(g.dispatch(s,{id:crypto.randomUUID(),actor,type,citizen,...extra}).ok);
cmd('employment','withdraw-job',owner);cmd('market','specialize',owner,{specialty:'shop'});
const retail={enabled:true,unitPrice:3,maxQuantity:2,keep:0},policy={enabled:true,targetStock:2,maxQuantity:1,maxUnitPrice:2,cashReserve:2};
cmd('market','set-retail',owner,retail);cmd('market','set-procurement',owner,policy);cmd('business','fund',owner,{amount:6});
p(supplier).town='iron';p(supplier).home=null;p(supplier).controlled=true;p(supplier).workshop='iron';business.opened(s,p(supplier));b(supplier).tools=6;
const list=(unitPrice)=>cmd('market','list',supplier,{good:'tools',quantity:b(supplier).tools,unitPrice});list(1);
p(tenant).town='iron';p(tenant).home='iron';p(tenant).controlled=true;
const heat={enabled:true,savingsGoal:0,maxHeatPrice:3,privateHeat:true};
const base={id:crypto.randomUUID(),owner,peer:remote.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',wantGood:'coal',giveQuantity:2,wantQuantity:1,keep:1,maxLots:2,targetStock:2,shopRetail:true};
const tick=(identity=who)=>purchases.tickReplenishment(s,identity);
const journal=()=>purchases.report(s,who).entries.at(-1);
// Opting in to barter alone never permits local cash spending.
const legacy=purchases.create(s,who,base).mandate;cmd('citizen','set-household-budget',tenant,heat);tick();assert.equal(b(owner).cash,6);assert.equal(journal().replenishment,undefined);purchases.revoke(s,legacy.id);
const terms={...base,id:crypto.randomUUID(),replenishMaxPrice:2};
assert.throws(()=>purchases.create(s,who,{...terms,shopRetail:false}),/invalid purchase terms/);
const m=purchases.create(s,who,terms).mandate;assert.equal(s.purchases.profile,'crossworld-purchase-mandates-replenish/1');
assert.throws(()=>purchases.create(s,who,{...terms,replenishMaxPrice:1}),/ID reused/);
assert.deepEqual(g.migrate(g.clone(s)),s);
for(const marker of ['crossworld-purchase-mandates-shop/1','gcp-purchase-mandates/1']){const bad=g.clone(s);bad.purchases.profile=marker;assert.throws(()=>g.migrate(bad),/Invalid purchase mandate/);}
for(const value of [0,4,false,'2',null]){const bad=g.clone(s);bad.purchases.entries.at(-1).replenishMaxPrice=value;assert.throws(()=>g.migrate(bad),/Invalid purchase mandate/);}
const noSpend=()=>assert.equal(b(owner).cash,6);
// Revoked trust, absent owner, paused retail, no household demand, full incoming
// coal target, cash reserve, and nonpositive worst-case margin independently stop buying.
tick({...who,peers:new Map()});noSpend();
p(owner).town='mill';tick();noSpend();p(owner).town='iron';
cmd('market','set-retail',owner,{...retail,enabled:false});tick();noSpend();cmd('market','set-retail',owner,retail);
cmd('citizen','set-household-budget',tenant,{...heat,enabled:false});tick();noSpend();cmd('citizen','set-household-budget',tenant,heat);
b(owner).coal=2;tick();noSpend();b(owner).coal=0;
cmd('market','set-procurement',owner,{...policy,cashReserve:6});tick();noSpend();cmd('market','set-procurement',owner,policy);
cmd('market','set-retail',owner,{...retail,unitPrice:2});tick();noSpend();assert.equal(journal().replenishment.status,'no positive prospective margin');cmd('market','set-retail',owner,retail);
list(2);tick();noSpend(); // user cap 2 but worst authorized exchange ratio caps at 1.
list(1);
// Local wholesale cannot deplete the supplier's protected export floor.
const seller=mandates.create(s,who,{id:crypto.randomUUID(),owner:supplier,peer:remote.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',wantGood:'coal',giveQuantity:2,wantQuantity:1,keep:3,maxLots:1}).mandate;
const opening=fiscal.money(s);tick();assert.equal(b(owner).tools,1);assert.equal(b(supplier).tools,5);assert.equal(b(owner).cash,5);assert.equal(b(supplier).cash,1);
tick();assert.equal(b(owner).tools,1);mandates.revoke(s,seller.id);
tick();assert.equal(b(owner).tools,3);assert.equal(b(owner).cash,3);assert.equal(journal().replenishment.status,'tool target covered');tick();assert.equal(b(owner).tools,3);
assert.equal(fiscal.money(s),opening);assert.deepEqual(g.migrate(g.clone(s)),s);
purchases.revoke(s,m.id);b(owner).tools=0;tick();assert.equal(b(owner).cash,3);assert.equal(journal().replenishment.status,'revoked');
console.log('PASS: opt-in, journal downgrade rejection, live trust and demand, presence, pause, price and prospective margin, cash and supplier reserves, bounded lot stock, revocation and conserved cash');
