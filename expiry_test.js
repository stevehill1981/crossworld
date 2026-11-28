'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),g=require('./engine'),f=require('./federation'),m=require('./mandates'),d=require('./demand'),fiscal=require('./fiscal');
const ca=f.createConfig('steam'),cb=f.createConfig('steam'),a0=f.identity(ca),b0=f.identity(cb);
ca.peers[b0.authority]=b0.publicKey;cb.peers[a0.authority]=a0.publicKey;
const a=f.identity(ca),b=f.identity(cb),owner='person-iron';
const fresh=who=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),who);
const terms={owner,peer:b.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',giveQuantity:2,wantGood:'coal',wantQuantity:1,maxLots:1,keep:0};
const firm=s=>s.business.accounts.find(x=>x.owner===owner),person=s=>s.citizens.find(x=>x.id===owner);
const verify=s=>{assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(fiscal.money(s),s.fiscal.openingMoney);};
function create(s,extra={}){firm(s).tools=4;firm(s).coal=0;person(s).controlled=true;return m.create(s,a,{...terms,id:crypto.randomUUID(),...extra}).mandate;}
function turn(s){s.turn++;m.tick(s,a);}
const s=fresh(a),old=g.clone(s);
for(const offerLifetime of [0,13,1.5,'2',null])assert.throws(()=>m.create(s,a,{...terms,id:crypto.randomUUID(),offerLifetime}),/invalid/);
assert.deepEqual(s,old);
const policy=create(s,{offerLifetime:2});assert.equal(s.version,21);verify(s);
assert.throws(()=>m.create(s,a,{...terms,id:policy.id,offerLifetime:3}),/reused/);
person(s).controlled=false;turn(s);const key=policy.offers[0].transfer,r=s.federation.transfers[key];assert.equal(firm(s).tools,2);assert.equal(m.report(s,a).entries[0].offers[0].deadline,s.turn+2);verify(s);
turn(s);assert.equal(r.status,'offered');verify(s);
const overdue=g.clone(s);overdue.turn++;assert.throws(()=>g.migrate(overdue),/mandate/);
turn(s);assert.equal(r.status,'cancelled');assert.equal(firm(s).tools,4);assert.deepEqual(f.verify(b,r.cancel,'cancel'),r.terms);assert.equal(m.report(s,a).entries[0].remainingLots,0);verify(s);
const saved=g.clone(s);m.tick(s,a);assert.deepEqual(s,saved);assert.equal(s.events.filter(e=>e.type==='mandate.expired').length,1);
const broken=g.clone(s);broken.version=20;assert.throws(()=>g.migrate(broken));const bad=g.clone(s);bad.mandates.entries[0].offerLifetime=0;assert.throws(()=>g.migrate(bad),/mandate/);
// Revocation does not silently disable already authorized expiry. Legacy offers stay open.
const rev=fresh(a),rp=create(rev,{offerLifetime:1});turn(rev);m.revoke(rev,rp.id);turn(rev);assert.equal(rev.federation.transfers[rp.offers[0].transfer].status,'cancelled');verify(rev);
const legacy=fresh(a),lp=create(legacy);turn(legacy);for(let i=0;i<14;i++)turn(legacy);assert.equal(legacy.federation.transfers[lp.offers[0].transfer].status,'offered');assert.equal(legacy.version,13);verify(legacy);
// The accepted message can be committed before the deadline; neither clock nor expiry can unwind it.
const committed=fresh(a),cp=create(committed,{offerLifetime:1});turn(committed);const ck=cp.offers[0].transfer,cr=committed.federation.transfers[ck],buyer=fresh(b);firm(buyer).coal=2;firm(buyer).tools=0;person(buyer).controlled=true;
const ac=f.apply(buyer,b,{action:'accept',privateOwner:owner,message:cr.offer});const co=f.apply(committed,a,{action:'commit',message:ac.message});turn(committed);assert.equal(cr.status,'committed');assert.equal(firm(committed).coal,1);f.apply(buyer,b,{action:'finish',message:co.message});assert.equal(firm(buyer).tools,2);verify(committed);verify(buyer);
// Demand-generated offers use the same deadline and preserve request replay identity.
const demand=fresh(a),dp=create(demand,{peer:'*',remoteTown:'*',batchLimit:2,importTarget:4,onDemand:true,offerLifetime:1,maxLots:2});turn(demand);
const ad=d.sign(b,{id:'a'.repeat(64),buyer:b.authority,seller:a.authority,buyerTown:'iron',sellerTown:'*',importGood:'tools',exportGood:'coal',minImport:2,maxImport:4,maxExport:2});
const issued=m.respond(demand,a,ad);assert.equal(issued.status,'offered');turn(demand);assert.equal(m.respond(demand,a,ad).status,'cancelled');assert.equal(dp.offers.length,1);assert.equal(firm(demand).tools,4);verify(demand);
console.log('PASS: opt-in schema 21, bounded lifetimes, exact deadline, signed cancellation, stock refund, finite budget, revocation, unchanged legacy behaviour, committed trade protection, demand replay, invalid saves and money conservation');
