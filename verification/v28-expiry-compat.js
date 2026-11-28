'use strict';
// Compatibility check against the existing v14 fixture upgraded to schema 21 by an actual mandate.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const g=require('../engine'),f=require('../federation'),m=require('../mandates'),fiscal=require('../fiscal');
const ca=f.createConfig('steam'),cb=f.createConfig('steam'),a0=f.identity(ca),b0=f.identity(cb);ca.peers[b0.authority]=b0.publicKey;cb.peers[a0.authority]=a0.publicKey;
const a=f.identity(ca),b=f.identity(cb),s=f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),a),owner='person-iron';
const person=s.citizens.find(p=>p.id===owner),firm=s.business.accounts.find(x=>x.owner===owner);person.controlled=true;firm.tools=4;firm.coal=0;
const mandate=m.create(s,a,{id:crypto.randomUUID(),owner,peer:b.authority,localTown:'iron',remoteTown:'iron',giveGood:'tools',giveQuantity:2,wantGood:'coal',wantQuantity:1,maxLots:1,keep:0,offerLifetime:2}).mandate;
s.turn++;m.tick(s,a);const key=mandate.offers[0].transfer,existing=g.clone(s.federation.transfers[key]),cash=fiscal.money(s);
assert.equal(s.version,21);assert.equal(existing.status,'offered');
assert(g.dispatch(s,{id:'budget-schema21',actor:'citizen',type:'set-household-budget',citizen:owner,enabled:true,savingsGoal:5,maxHeatPrice:3}).ok);
assert.equal(s.version,21);assert.deepEqual(s.federation.transfers[key],existing);assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(fiscal.money(s),cash);
s.turn+=2;m.tick(s,a);assert.equal(s.federation.transfers[key].status,'cancelled');assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(fiscal.money(s),cash);
console.log('PASS: independently versioned household policy on actual schema 21, unchanged outstanding signed offer, expiry and restart validation, conserved money');
