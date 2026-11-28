'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),g=require('./engine'),f=require('./federation'),buy=require('./purchases'),sell=require('./mandates'),fiscal=require('./fiscal');
const configs=Array.from({length:3},()=>f.createConfig('steam')),ids=configs.map(f.identity);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)configs[i].peers[ids[j].authority]=ids[j].publicKey;
const [a,b,c]=configs.map(f.identity),owner='person-iron',firm=s=>s.business.accounts.find(b=>b.owner===owner),person=s=>s.citizens.find(p=>p.id===owner),leg=(good,quantity)=>({town:'iron',good,quantity});
const setup=w=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),w);
const verify=s=>{assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(fiscal.money(s),s.fiscal.openingMoney);};
const s=setup(a),t=setup(b),u=setup(c);firm(s).tools=4;firm(s).coal=0;firm(t).coal=4;firm(t).tools=0;firm(u).tools=2;firm(u).coal=0;
const sellerTerms={id:crypto.randomUUID(),owner,peer:b.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',giveQuantity:2,wantGood:'coal',wantQuantity:1,maxLots:2,keep:0};
const buyerTerms={...sellerTerms,id:crypto.randomUUID(),peer:a.authority,giveGood:'coal',wantGood:'tools',giveQuantity:1,wantQuantity:2,keep:1};
const altTerms={...buyerTerms,id:crypto.randomUUID(),peer:c.authority,maxLots:1};
const sm=sell.create(s,a,sellerTerms).mandate;assert.equal(s.version,13);
// Genuine parent save structure with active seller delegation stays intact on buyer activation.
const outbound=sell.create(t,b,{...sellerTerms,id:crypto.randomUUID(),peer:c.authority}).mandate;
assert.equal(t.version,13);verify(t);
assert.throws(()=>buy.create(t,b,{...buyerTerms,peer:'0'.repeat(64)}),/untrusted/);
const bm=buy.create(t,b,buyerTerms).mandate,cm=buy.create(t,b,altTerms).mandate;assert.equal(t.version,14);assert.equal(t.mandates.entries[0],outbound);verify(t);
assert.throws(()=>buy.create(t,b,{...buyerTerms,id:crypto.randomUUID()}),/one active/);
// Coexisting seller mandates must not downgrade schema 14.
sell.revoke(t,outbound.id);sell.create(t,b,{...sellerTerms,id:crypto.randomUUID(),peer:c.authority});assert.equal(t.version,14);verify(t);
person(s).controlled=false;person(t).controlled=false;s.turn++;sell.tick(s,a);const first=sm.offers[0].transfer,msg=s.federation.transfers[first].offer;
firm(t).tools=23;assert.equal(buy.match(t,b,msg).status,'no-match');firm(t).tools=0;
const ac=buy.match(t,b,msg);assert.equal(ac.status,'accepted');assert.equal(firm(t).coal,3);assert.equal(bm.transfers.length,1);assert.deepEqual(buy.match(t,b,msg),ac);verify(t);
const other=f.apply(u,c,{action:'offer',id:crypto.randomUUID(),peer:b.authority,privateOwner:owner,give:leg('tools',2),want:leg('coal',1)});
assert.equal(buy.match(t,b,other.message).status,'no-match');assert.equal(cm.transfers.length,0); // one pending commitment per business
const co=f.apply(s,a,{action:'commit',message:ac.message});f.apply(t,b,{action:'finish',message:co.message});assert.equal(firm(t).tools,2);assert.equal(buy.match(t,b,msg).status,'no-match');verify(s);verify(t);
const second=buy.match(t,b,other.message);assert.equal(second.status,'accepted');person(t).controlled=true;buy.revoke(t,cm.id);assert.equal(firm(t).coal,2);
const cancellation=f.apply(u,c,{action:'cancel',transfer:other.transfer});f.apply(t,b,{action:'unwind',message:cancellation.message});assert.equal(firm(t).coal,3);assert.equal(cm.transfers.length,1);assert.equal(buy.match(t,b,other.message).status,'no-match');verify(t);
const broken=g.clone(t);broken.purchases.entries[0].transfers=[];assert.throws(()=>g.migrate(broken),/purchase mandate/);
// No obligation survives closure except terminal history; all standing mandates revoked.
firm(t).tools=0;firm(t).coal=0;assert(g.dispatch(t,{id:'close-buy',actor:'citizen',type:'close-workshop',citizen:owner}).ok);assert(bm.revoked&&cm.revoked);verify(t);
console.log('PASS: autonomous seller and buyer, schema 13 to 14 with concurrent seller mandates, multiple independent suppliers, storage, one pending commitment, signed cancellation, retained budget use, invalid-save rejection and closure');
