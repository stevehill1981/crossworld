'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),b=require('./business'),m=require('./peer_market'),f=require('./fiscal'),e=require('./employment');
const mine='person-iron',forge='person-ash',worker='person-mill';
const person=(s,id)=>s.citizens.find(p=>p.id===id),town=(s,id)=>s.towns.find(t=>t.id===id),firm=(s,id)=>b.account(s,person(s,id));
const ok=r=>assert(r.ok,JSON.stringify(r)),reject=r=>assert(!r.ok,JSON.stringify(r));
const fixture=()=>JSON.parse(fs.readFileSync('fixtures/v11-save.json'));
function setup(s,prefix='market'){let n=0;return {s,c:(actor,type,extra={})=>g.dispatch(s,{id:prefix+'-'+ ++n,actor,type,...extra})};}
function invariant(s){assert(m.valid(s));assert(b.valid(s));assert(e.valid(s));assert.equal(f.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);for(const n of [s.rail,s.merchant,...s.towns.flatMap(t=>[t.cash,t.household.cash,...Object.values(t.stock)]),...s.citizens.map(p=>p.cash)])assert(Number.isSafeInteger(n)&&n>=0);}
{
 const s=fixture(),old=g.clone(s),{c}=setup(s);assert.equal(s.version,8);assert.deepEqual(g.migrate(s),old);ok(c('market','enable'));assert.equal(s.version,9);reject(c('market','specialize',{citizen:mine,specialty:'mine'}));assert.deepEqual(s.towns,old.towns);assert.deepEqual(s.citizens,old.citizens);assert.deepEqual(s.employment,old.employment);assert.deepEqual(s.business.accounts.map(({specialty,listing,...rest})=>rest),old.business.accounts);assert.deepEqual(s.events.slice(0,old.events.length),old.events);reject(c('market','enable'));const broken=g.clone(s);broken.business.accounts[0].specialty='magic';assert.throws(()=>g.migrate(broken));invariant(s);
}
function scenario(){const x=setup(fixture()),{s,c}=x;ok(c('market','enable'));ok(c('employment','withdraw-job',{citizen:mine}));ok(c('market','specialize',{citizen:mine,specialty:'mine'}));ok(c('citizen','choose-job',{citizen:mine,job:'workshop'}));ok(c('rail','build',{a:'ash',b:'iron',good:'food'}));ok(c('citizen','take-control',{citizen:forge}));ok(c('citizen','travel',{citizen:forge,b:'iron'}));ok(c('citizen','open-workshop',{citizen:forge}));ok(c('citizen','choose-job',{citizen:forge,job:'workshop'}));ok(c('business','fund',{citizen:forge,amount:4}));ok(c('clock','advance'));assert.equal(firm(s,mine).coal,2);assert.equal(firm(s,forge).tools,0);ok(c('market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:2}));return x;}
const terms=(s,quantity=1)=>{const o=m.report(s).offers[0];return {citizen:forge,seller:o.seller,listing:o.id,good:o.good,unitPrice:o.unitPrice,quantity};};
{
 const {s,c}=scenario();const t=town(s,'iron'),publicBefore=t.stock.coal,municipalCash=t.cash;const a=firm(s,mine),b1=firm(s,forge),before=g.clone(s.business.accounts);reject(c('market','buy',{...terms(s),unitPrice:3}));reject(c('market','buy',{...terms(s),good:'tools'}));reject(c('market','buy',{...terms(s),quantity:3}));reject(c('market','buy',{...terms(s),citizen:mine}));reject(c('market','buy',{...terms(s),listing:'old'}));assert.deepEqual(s.business.accounts,before);
 const sale=setup(g.clone(s),'sale'),hold=setup(g.clone(s),'hold');const order={id:'once-purchase',actor:'market',type:'buy',...terms(s)};ok(g.dispatch(sale.s,order));const snapshot=g.clone(sale.s);ok(g.dispatch(sale.s,order));assert.deepEqual(sale.s,snapshot);assert.equal(town(sale.s,'iron').cash,municipalCash);assert.equal(town(sale.s,'iron').stock.coal,publicBefore);assert.equal(firm(sale.s,mine).cash,2);assert.equal(firm(sale.s,forge).cash,2);assert.equal(firm(sale.s,mine).coal,1);assert.equal(firm(sale.s,forge).coal,1);assert.equal(m.report(sale.s).offers[0].available,1);
 ok(sale.c('clock','advance'));ok(hold.c('clock','advance'));assert.equal(firm(sale.s,forge).tools,2);assert.equal(firm(hold.s,forge).tools,0);assert.equal(firm(sale.s,mine).revenue,2);assert.equal(firm(hold.s,mine).revenue,0);invariant(sale.s);invariant(hold.s);console.log('PASS: peer production chain counterfactual '+JSON.stringify({trade:{mineRevenue:2,forgeTools:2},noTrade:{mineRevenue:0,forgeTools:0},money:f.money(s),publicCoalUnchangedAtTrade:true,municipalCashUnchangedAtTrade:true}));
 // Offer revisions, partial fills, stale stock, cancel, no purchase without control.
 const old=terms(s);ok(c('market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:2}));reject(c('market','buy',old));ok(c('market','buy',terms(s)));ok(c('business','donate-stock',{citizen:mine,good:'coal',quantity:1}));assert.equal(m.report(s).offers.length,0);reject(c('market','buy',{...old,listing:a.listing.id}));ok(c('market','cancel',{citizen:mine}));ok(c('citizen','release',{citizen:forge}));reject(c('market','list',{citizen:forge,good:'coal',quantity:1,unitPrice:2}));invariant(s);
}
{
 // Tools can circulate between businesses too, and a new listing cannot override stock/cash limits.
 const {s,c}=scenario();ok(c('market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:3}));const prior=g.clone(s.business.accounts);reject(c('market','buy',terms(s,2)));assert.deepEqual(s.business.accounts,prior);
 ok(c('market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:2}));ok(c('market','buy',terms(s)));ok(c('clock','advance'));ok(c('market','list',{citizen:forge,good:'tools',quantity:2,unitPrice:2}));const listing=m.report(s).offers.find(o=>o.seller===forge);ok(c('market','buy',{citizen:mine,seller:forge,listing:listing.id,good:'tools',unitPrice:2,quantity:1}));assert.equal(firm(s,mine).tools,1);assert.equal(firm(s,forge).tools,1);invariant(s);
 // A separate local firm in Millford cannot purchase stock in Ironbridge without transport.
 ok(c('citizen','take-control',{citizen:worker}));const p=person(s,worker);s.merchant-=20;p.cash+=20;ok(c('citizen','open-workshop',{citizen:worker}));ok(c('business','fund',{citizen:worker,amount:4}));const snap=g.clone(s.business.accounts);reject(c('market','buy',{citizen:worker,seller:forge,listing:listing.id,good:'tools',unitPrice:2,quantity:1}));assert.deepEqual(s.business.accounts,snap);invariant(s);
}
{
 // Mine owners explicitly opting into automation may offer their output, including output made before opt-in.
 const {s,c}=scenario();ok(c('market','cancel',{citizen:mine}));ok(c('business','set-automatic',{citizen:mine,enabled:true}));ok(c('clock','advance'));const offer=m.report(s).offers.find(o=>o.seller===mine);assert(offer&&offer.available>0);assert(offer.id.startsWith('auto:'));ok(c('business','set-automatic',{citizen:mine,enabled:false}));ok(c('market','cancel',{citizen:mine}));ok(c('clock','advance'));assert(!m.report(s).offers.some(o=>o.seller===mine));invariant(s);
}
{
 // Autonomy can be explicitly opted into, and a listing is a voluntary sale authorization.
 const {s,c}=scenario();const t=town(s,'iron');t.stock.coal=0;t.stock.tools=0;ok(c('business','set-automatic',{citizen:forge,enabled:true}));ok(c('clock','advance'));assert.equal(firm(s,forge).batches,1);assert.equal(firm(s,mine).revenue,2);assert(s.events.some(x=>x.type==='market.filled'&&x.data.mode==='autonomous'));invariant(s);
}
{
 const {s,c}=scenario();ok(c('citizen','take-control',{citizen:worker}));ok(c('citizen','travel',{citizen:worker,b:'iron'}));ok(c('employment','post-job',{citizen:mine,wage:2}));ok(c('employment','accept-job',{citizen:worker,owner:mine}));ok(c('market','buy',terms(s)));ok(c('clock','advance'));const job=e.owned(s,person(s,mine));assert.equal(job.last.good,'coal');assert.equal(job.last.produced,2);assert.equal(job.last.wage,2);assert.equal(firm(s,mine).payroll,2);assert.equal(firm(s,mine).batches,2);invariant(s);
 for(let i=0;i<251;i++){ok(c('clock','advance'));assert.equal(f.money(s),s.fiscal.openingMoney);assert(b.valid(s)&&m.valid(s)&&e.valid(s));}invariant(s);
}
console.log('PASS: genuine v11 activation, voluntary offers, stale quote and stock rejection, partial fills, replay, autonomous sourcing, paid extraction, and 251-turn fixed money');
