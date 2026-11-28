'use strict';
const assert=require('node:assert/strict'),g=require('./engine'),fs=require('node:fs');
function scenario(){const s=g.create();let i=0;return {s,c:(actor,type,extra={})=>g.dispatch(s,{id:'l'+(++i),actor,type,...extra})};}
const person='person-iron';
const money=s=>s.rail+s.merchant+s.towns.reduce((a,t)=>a+t.cash,0)+s.citizens.reduce((a,p)=>a+p.cash,0);
const minted=s=>s.towns.reduce((a,t)=>a+Math.floor(t.pop/2),0);
function ok(result){assert(result.ok,JSON.stringify(result));}
function train(x){ok(x.c('rail','build',{a:'iron',b:'mill',good:'food'}));}
function citizen(x,type,extra={}){return x.c('citizen',type,{citizen:person,...extra});}
function tick(x,n=1){for(let i=0;i<n;i++)ok(x.c('clock','advance'));}
function farm(x,n){for(let i=0;i<n;i++)ok(x.c('council','invest',{a:'iron',good:'food'}));}
{
 const x=scenario(),{s}=x,p=s.citizens[0],q=s.citizens[1],t=s.towns[0];
 assert(!citizen(x,'rent-home').ok);ok(citizen(x,'take-control'));train(x);
 ok(citizen(x,'rent-home'));assert(!citizen(x,'rent-home').ok);
 ok(x.c('citizen','take-control',{citizen:q.id}));ok(x.c('citizen','travel',{citizen:q.id,b:'iron'}));
 assert(!x.c('citizen','rent-home',{citizen:q.id}).ok);
 const stock=t.stock.tools,cash=t.cash;ok(x.c('council','build-housing',{a:'iron'}));assert.equal(t.cash,cash-20);assert.equal(t.stock.tools,stock-2);
 ok(x.c('citizen','rent-home',{citizen:q.id}));assert.equal(g.opportunities(s)[0].housingAvailable,0);
 tick(x);assert.equal(p.housedWeeks,1);assert.equal(q.housedWeeks,1);
 ok(citizen(x,'travel',{b:'mill'}));assert.equal(p.home,null);assert.equal(g.opportunities(s)[0].housingAvailable,1);
 ok(citizen(x,'rent-home'));ok(citizen(x,'leave-home'));assert.equal(p.home,null);
 assert(!citizen(x,'leave-home').ok);
}
{
 const x=scenario(),p=x.s.citizens[0];ok(citizen(x,'take-control'));ok(citizen(x,'rent-home'));ok(citizen(x,'choose-job',{job:'rest'}));tick(x,4);
 assert.equal(p.home,null);assert(p.housedWeeks>0);assert(x.s.events.some(e=>e.type==='citizen.home-left'&&e.data.reason==='unaffordable'));
}
{
 const x=scenario(),{s}=x,p=s.citizens[0],t=s.towns[0];farm(x,3);ok(citizen(x,'take-control'));tick(x,4);
 const m=money(s),stock=t.stock.tools;ok(citizen(x,'open-workshop'));assert.equal(money(s),m);assert.equal(t.stock.tools,stock-1);assert(!citizen(x,'open-workshop').ok);
 farm(x,1);assert.equal(t.stock.tools,1);
 // Controlled twin: same setup and economic conditions, but Ada rests instead.
 const y={s:g.clone(s),c:(actor,type,extra={})=>g.dispatch(y.s,{id:'control'+(++y.i),actor,type,...extra}),i:0};
 ok(citizen(x,'choose-job',{job:'workshop'}));ok(citizen(y,'choose-job',{job:'rest'}));
 tick(x);tick(y);assert.equal(p.businessWeeks,1);assert.equal(p.businessProfit,9);assert.equal(t.stock.tools,3);assert.equal(y.s.towns[0].stock.tools,1);
 assert.equal(y.s.towns[0].stock.coal-t.stock.coal,1);assert.equal(p.cash-y.s.citizens[0].cash,9);assert.equal(t.cash-y.s.towns[0].cash,-9);assert.equal(money(s),money(y.s));
 ok(citizen(x,'choose-job',{job:'rest'}));tick(x);tick(y);
 assert(t.cash>=20&&y.s.towns[0].cash>=20);ok(x.c('council','build-housing',{a:'iron'}));assert(!y.c('council','build-housing',{a:'iron'}).ok);
 console.log('PASS: playable counterfactual: workshop produces 2 tools from 1 coal, earns 9; council can build a second home only in workshop branch');
 ok(citizen(x,'close-workshop'));assert(!citizen(x,'choose-job',{job:'workshop'}).ok);
}
{
 const x=scenario(),p=x.s.citizens[0];farm(x,3);ok(citizen(x,'take-control'));ok(citizen(x,'choose-goal',{goal:'enterprise'}));assert(!citizen(x,'choose-goal',{goal:'invalid'}).ok);tick(x,4);assert.equal(p.workshop,null);ok(citizen(x,'release'));tick(x,3);assert.equal(p.workshop,'iron');assert(p.businessWeeks>0);assert(x.s.events.some(e=>e.type==='citizen.workshop-opened'&&e.data.mode==='autonomous'));
 const y=scenario(),q=y.s.citizens[0];farm(y,3);ok(citizen(y,'take-control'));ok(citizen(y,'choose-goal',{goal:'home'}));tick(y,4);assert.equal(q.home,null);ok(citizen(y,'release'));tick(y,2);assert.equal(q.home,'iron');assert(q.housedWeeks>0);
}
{
 // Valid but deliberately constrained market fixture: the owner cannot manufacture from reserved coal or sell to an oversupplied town.
 const x=scenario(),p=x.s.citizens[0],t=x.s.towns[0];p.controlled=true;p.workshop=t.id;p.job='workshop';p.cash=20;t.industry.coal=0;t.stock.coal=g.need(x.s,t,'coal');tick(x);assert.equal(p.businessWeeks,0);
 t.stock.coal=100;t.stock.tools=100;tick(x);assert.equal(p.businessWeeks,0);
 t.stock.tools=0;t.cash=0;tick(x);assert.equal(p.businessWeeks,0);
}
{
 const old=JSON.parse(fs.readFileSync('fixtures/v3-save.json')),snapshot=g.clone(old),m=money(old);g.migrate(old);assert.equal(old.version,4);assert.equal(money(old),m);assert.deepEqual(old.events.slice(0,-1),snapshot.events);assert.deepEqual(old.receipts,snapshot.receipts);assert.deepEqual(old.routes,snapshot.routes);assert.equal(old.turn,snapshot.turn);
 const fresh=g.clone(old);g.migrate(old);assert.deepEqual(old,fresh);
}
{
 const x=scenario();farm(x,3);ok(citizen(x,'take-control'));ok(citizen(x,'choose-goal',{goal:'enterprise'}));ok(citizen(x,'release'));
 for(let i=0;i<250;i++){tick(x);for(const t of x.s.towns){assert(Number.isSafeInteger(t.cash)&&t.cash>=0);assert(g.opportunities(x.s).find(q=>q.town===t.id).housingAvailable>=0);assert(Object.values(t.stock).every(v=>Number.isSafeInteger(v)&&v>=0));}for(const p of x.s.citizens){assert(p.cash>=0);assert(p.home===null||p.home===p.town);assert(p.workshop===null||x.s.towns.some(t=>t.id===p.workshop));}}
}
console.log('PASS: housing limits, rent, vacancy, eviction, travel, autonomy, business accounting, market constraints, v3 migration, 250-turn invariants');
