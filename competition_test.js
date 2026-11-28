'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),g=require('./engine'),f=require('./federation'),buy=require('./purchases');
const configs=Array.from({length:3},()=>f.createConfig('steam')),ids=configs.map(f.identity);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)configs[i].peers[ids[j].authority]=ids[j].publicKey;
const [a,b,c]=configs.map(f.identity),owner='person-iron',firm=s=>s.business.accounts.find(x=>x.owner===owner),leg=(good,quantity)=>({town:'iron',good,quantity});
const setup=w=>f.attach(g.migrate(JSON.parse(fs.readFileSync('fixtures/v14-save.json'))),w);
function scenario(cost1,qty1,cost2,qty2){
 const x=setup(a),y=setup(b),z=setup(c);firm(x).tools=12;firm(y).coal=12;firm(y).tools=0;firm(z).tools=12;
 const base={owner,localTown:'iron',remoteTown:'iron',giveGood:'coal',wantGood:'tools',keep:0,maxLots:1};
 const make=(s,w,cost,qty)=>{const id=crypto.randomUUID();buy.create(y,b,{...base,id,peer:w.authority,giveQuantity:cost,wantQuantity:qty});return f.apply(s,w,{action:'offer',id:crypto.randomUUID(),peer:b.authority,privateOwner:owner,give:leg('tools',qty),want:leg('coal',cost)});};
 const p=make(x,a,cost1,qty1),q=make(z,c,cost2,qty2);return {y,p,q};
}
for(const [cost1,qty1,cost2,qty2,winner] of [[2,5,1,2,0],[2,4,1,2,1],[3,3,1,2,1]]){
 const {y,p,q}=scenario(cost1,qty1,cost2,qty2),before=g.clone(y),expected=[p,q][winner].transfer;
 for(const messages of [[p.message,q.message],[q.message,p.message]]){
  const s=g.clone(before),r=buy.matchBatch(s,b,messages);assert.equal(r.results.find(x=>x.status==='accepted').transfer,expected);
  assert.deepEqual(g.migrate(g.clone(s)),s);
 }
}
const {y,p,q}=scenario(1,2,1,2),key=[p.transfer,q.transfer].sort()[0];
assert.equal(buy.matchBatch(g.clone(y),b,[q.message,p.message]).results.find(x=>x.status==='accepted').transfer,key);
for(const m of y.purchases.entries)buy.revoke(y,m.id);
const before=g.clone(y);assert(buy.matchBatch(y,b,[p.message,q.message]).results.every(x=>x.status==='no-match'));assert.deepEqual(y,before);
console.log('PASS: integer ratio comparison, smaller commitment tie break, stable transfer tie break, order independence, save validation, revoked policies and no mutation');
