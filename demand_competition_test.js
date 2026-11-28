'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),g=require('./engine'),f=require('./federation'),m=require('./mandates'),d=require('./demand'),fiscal=require('./fiscal');
const configs=Array.from({length:4},()=>f.createConfig('steam')),ids=configs.map(f.identity);
for(let i=1;i<3;i++){configs[0].peers[ids[i].authority]=ids[i].publicKey;configs[i].peers[ids[0].authority]=ids[0].publicKey;}configs[3].peers[ids[0].authority]=ids[0].publicKey;
const [seller,small,large,outsider]=configs.map(f.identity),owner='person-iron';
const a=f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),seller),firm=s=>s.business.accounts.find(x=>x.owner===owner);
firm(a).tools=9;firm(a).coal=0;
const mandate=m.create(a,seller,{id:crypto.randomUUID(),owner,peer:'*',localTown:'iron',remoteTown:'*',keep:1,maxLots:2,giveGood:'tools',giveQuantity:2,wantGood:'coal',wantQuantity:1,batchLimit:3,importTarget:4,onDemand:true}).mandate;a.turn++;
const make=(who,id,n)=>d.sign(who,{id:id.repeat(64),buyer:who.authority,seller:seller.authority,buyerTown:'iron',sellerTown:'*',importGood:'tools',exportGood:'coal',minImport:2,maxImport:n*2,maxExport:n});
const one=make(small,'a',1),three=make(large,'b',3),bad=make(outsider,'c',3),two=make(small,'d',3);
const baseline=g.clone(a);
for(const batch of [[],[one,one],[one,bad],[one,{...three,signature:'aA'}],Array(5).fill(one)]){assert.throws(()=>m.respondBatch(a,seller,batch));assert.deepEqual(a,baseline);}
for(const batch of [[one,three],[three,one]]){const copy=g.clone(a),rows=m.respondBatch(copy,seller,batch).results;const chosen=rows.find(r=>r.status==='offered');assert.equal(chosen.request,large.authority+':'+ 'b'.repeat(64));assert.equal(copy.federation.transfers[chosen.transfer].terms.give.quantity,6);assert.equal(firm(copy).tools,3);assert.equal(rows.filter(r=>r.status==='no-match').length,1);assert.deepEqual(g.migrate(g.clone(copy)),copy);}
for(const batch of [[two,three],[three,two]]){const copy=g.clone(a),chosen=m.respondBatch(copy,seller,batch).results.find(r=>r.status==='offered');assert.equal(chosen.request,[small.authority+':'+ 'd'.repeat(64),large.authority+':'+ 'b'.repeat(64)].sort()[0]);}
const rows=m.respondBatch(a,seller,[one,three]).results,key=rows[1].transfer;assert.equal(rows[0].status,'no-match');assert.equal(rows[1].status,'offered');const offered=g.clone(a);assert.deepEqual(m.respondBatch(a,seller,[one,three]).results.map(r=>r.status),['no-match','offered']);assert.deepEqual(a,offered);
assert.throws(()=>m.respondBatch(a,seller,[one,make(large,'b',2)]),/reused/);assert.deepEqual(a,offered);
f.apply(a,seller,{action:'cancel',transfer:key});a.turn++;const next=m.respondBatch(a,seller,[three,one]).results;assert.equal(next[0].status,'cancelled');assert.equal(next[1].status,'offered');assert.equal(mandate.offers.length,2);assert.equal(firm(a).tools,7);assert.deepEqual(g.migrate(g.clone(a)),a);assert.equal(fiscal.money(a),a.fiscal.openingMoney);
console.log('PASS: bounded atomic batch validation, largest feasible lot, order-independent ties, no loser reservation, replay, cancellation, shared budget, unchanged schema and money');
