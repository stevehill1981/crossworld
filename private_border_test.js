'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),g=require('./engine'),fed=require('./federation'),border=require('./private_border'),ship=require('./shipments'),fiscal=require('./fiscal'),business=require('./business');
const cfg=fed.createConfig('steam'),peerCfg=fed.createConfig('steam'),a0=fed.identity(cfg),b0=fed.identity(peerCfg);cfg.peers[b0.authority]=b0.publicKey;peerCfg.peers[a0.authority]=a0.publicKey;const a=fed.identity(cfg),b=fed.identity(peerCfg);
const owner='person-iron',firm=s=>s.business.accounts.find(b=>b.owner===owner),person=s=>s.citizens.find(p=>p.id===owner),leg=(good,quantity)=>({town:'iron',good,quantity});
let seq=0;const cmd=(s,actor,type,fields={})=>g.dispatch(s,{id:`border-test-${++seq}`,actor,type,...fields});
function setup(who){const s=JSON.parse(fs.readFileSync('fixtures/v14-save.json'));assert.equal(s.version,11);assert.deepEqual(g.migrate(g.clone(s)),s);fed.attach(s,who);assert(person(s).controlled);return s;}
function offer(s,who,other,give,want,privateOwner=owner){return fed.apply(s,who,{action:'offer',id:crypto.randomUUID(),peer:other.authority,give,want,privateOwner});}
function invariant(s){assert(border.valid(s)&&ship.valid(s)&&business.valid(s));assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);}
{
 const s=setup(a);firm(s).coal=24;firm(s).tools=23;
 assert.throws(()=>offer(s,a,b,leg('coal',1),leg('tools',2)),/storage/);assert.equal(s.version,11);assert.equal(firm(s).coal,24);
 assert.throws(()=>offer(s,a,b,leg('coal',1),leg('coal',1)),/distinct/);
 const o=offer(s,a,b,leg('coal',2),leg('tools',1));assert.equal(s.version,12);assert.equal(firm(s).coal,22);assert.equal(border.reserved(s,owner,'coal'),2);assert.equal(border.reserved(s,owner,'tools'),1);invariant(s);
 assert(!cmd(s,'business','buy-coal',{citizen:owner,quantity:1}).ok);assert(!business.viable(s,person(s))); // forge output has no reserved space
 assert.throws(()=>offer(s,a,b,leg('coal',1),leg('tools',1)),/storage/);
 const broken=g.clone(s);firm(broken).coal=23;assert.throws(()=>g.migrate(broken));const noBinding=g.clone(s);delete noBinding.federation;assert.throws(()=>g.migrate(noBinding));
 const resumed=g.migrate(g.clone(s));fed.attach(resumed,a);const ca=fed.apply(resumed,a,{action:'cancel',transfer:o.transfer});assert.equal(firm(resumed).coal,24);assert.equal(border.reserved(resumed,owner,'tools'),0);assert.deepEqual(fed.apply(resumed,a,{action:'cancel',transfer:o.transfer}),ca);invariant(resumed);
 console.log('PASS: genuine v14 fixture, dual storage holds, production and purchase guards, cancellation and invalid save rejection');
}
{
 const s=setup(a),t=setup(b);firm(s).coal=2;firm(s).tools=0;firm(t).coal=0;firm(t).tools=2;
 const start=[g.clone(s.towns),g.clone(t.towns)];const o=offer(s,a,b,leg('coal',2),leg('tools',2));const ac=fed.apply(t,b,{action:'accept',message:o.message,privateOwner:owner});
 assert.equal(firm(s).coal,0);assert.equal(firm(t).tools,0);invariant(s);invariant(t);
 // Releasing control after explicit consent does not invalidate binding or allow double-spend.
 assert(cmd(s,'citizen','release',{citizen:owner}).ok);const co=fed.apply(s,a,{action:'commit',message:ac.message});fed.apply(t,b,{action:'finish',message:co.message});
 assert.equal(firm(s).tools,2);assert.equal(firm(t).coal,2);assert.deepEqual([s.towns,t.towns],start);invariant(s);invariant(t);
 for(let i=0;i<50;i++){assert(cmd(s,'clock','advance').ok);invariant(s);}assert.equal(t.worlds[0].week,JSON.parse(fs.readFileSync('fixtures/v14-save.json')).worlds[0].week);
 console.log('PASS: two privately bound independent authorities, release after consent, unchanged municipal inventories, independent clocks and 50-turn money invariants');
}
