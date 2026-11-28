'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),f=require('./fiscal');
function scenario(s=g.create()){let n=0;return {s,c:(actor,type,extra={})=>g.dispatch(s,{id:'fiscal-'+ ++n,actor,type,...extra})};}
const ok=r=>assert(r.ok,JSON.stringify(r));
const town=(s,id)=>s.towns.find(t=>t.id===id);
function invariant(s){assert.equal(f.money(s),s.fiscal.openingMoney);for(const n of [s.rail,s.merchant,...s.towns.flatMap(t=>[t.cash,t.household.cash,...Object.values(t.stock)]),...s.citizens.map(p=>p.cash)])assert(Number.isSafeInteger(n)&&n>=0);}
{
 const old=JSON.parse(fs.readFileSync('fixtures/v7-save.json')),before=g.clone(old),x=scenario(old),total=f.money(old);assert.deepEqual(g.migrate(old),before);
 assert(!x.c('treasury','set-wage',{a:'iron',wage:1}).ok);const command={id:'enable-once',actor:'treasury',type:'enable-circular'};
 ok(g.dispatch(old,command));assert.equal(old.version,5);assert.equal(f.money(old),total);assert.deepEqual(old.events.slice(0,before.events.length),before.events);assert.deepEqual(old.routes,before.routes);assert.equal(old.turn,before.turn);
 for(const t of old.towns){const prior=town(before,t.id);assert.equal(t.household.cash,Math.floor(prior.cash/4));assert.equal(t.cash+t.household.cash,prior.cash);assert.equal(t.household.last,null);}
 for(const [key,val] of Object.entries(before.receipts))assert.deepEqual(old.receipts[key],val);
 const enabled=g.clone(old);ok(g.dispatch(old,command));assert.deepEqual(old,enabled);assert(!x.c('treasury','enable-circular').ok);assert(!x.c('treasury','set-wage',{a:'iron',wage:4}).ok);assert(!x.c('treasury','set-wage',{a:'missing',wage:1}).ok);assert(!x.c('treasury','set-wage',{a:'iron',wage:1.5}).ok);invariant(old);
 assert.deepEqual(g.migrate(g.clone(old)),old);assert.throws(()=>g.migrate({...old,fiscal:null}));
 console.log('PASS: genuine v7 save, opt-in migration, no historical rewriting, no minting, policy validation and idempotency');
}
{
 const x=scenario(),{s}=x;ok(x.c('treasury','enable-circular'));const a=town(s,'iron'),b=town(s,'mill');
 ok(x.c('rail','build',{a:a.id,b:b.id,good:'food'}));assert.equal(a.household.contracts,18);assert.equal(b.household.contracts,17);invariant(s);
 ok(x.c('council','invest',{a:a.id,good:'food'}));assert.equal(a.household.contracts,43);invariant(s);
 ok(x.c('council','build-housing',{a:a.id}));assert.equal(a.household.contracts,63);invariant(s);
 ok(x.c('merchant','open'));assert.equal(s.towns.reduce((n,t)=>n+t.household.contracts,0),120);invariant(s);
 ok(x.c('merchant','ship',{a:'port',b:'iron',good:'tools',quantity:3}));invariant(s);
 const p=s.citizens[0];ok(x.c('citizen','take-control',{citizen:p.id}));ok(x.c('citizen','rent-home',{citizen:p.id}));ok(x.c('citizen','travel',{citizen:p.id,b:'mill'}));invariant(s);
 ok(x.c('clock','advance'));assert.equal(a.household.maintenance,2);assert.equal(b.household.maintenance,1);assert.equal(town(s,'port').household.maintenance,2);invariant(s);
 for(let i=0;i<250;i++){if(i%7===0)x.c('council','invest',{a:'iron',good:'food'});if(i%11===0)x.c('merchant','ship',{a:'port',b:'iron',good:'tools',quantity:1});if(i%13===0)x.c('treasury','set-wage',{a:'ash',wage:(i/13)%4});ok(x.c('clock','advance'));invariant(s);for(const t of s.towns){const h=t.household,l=h.last;assert(l.food<=l.foodNeeded&&l.coal<=l.coalNeeded);assert(h.cash>=0);}}
 console.log('PASS: construction, payroll, maintenance, travel, trade and 251 turns preserve all money across two clock rates');
}
{
 const a=scenario(g.createWorld('steam')),b=scenario(g.createWorld('steam'));
 for(const x of [a,b])ok(x.c('treasury','enable-circular'));
 ok(b.c('treasury','set-wage',{a:'ash',wage:0}));
 for(let i=0;i<20;i++)for(const x of [a,b]){ok(x.c('clock','advance'));invariant(x.s);}
 const x=town(a.s,'ash'),y=town(b.s,'ash');assert.equal(x.pop,12);assert.equal(y.pop,1);assert.equal(x.household.purchases,237);assert.equal(y.household.purchases,23);assert.equal(f.money(a.s),550);assert.equal(f.money(b.s),550);
 console.log('PASS: 20-week payroll counterfactual:',{basic:{population:x.pop,purchases:x.household.purchases},suspended:{population:y.pop,purchases:y.household.purchases},moneyEach:550});
}
{
 const x=scenario(g.createWorld('steam')),p=x.s.citizens[0],person={citizen:p.id};
 ok(x.c('treasury','enable-circular'));ok(x.c('council','invest',{a:'iron',good:'food'}));ok(x.c('citizen','take-control',person));
 for(let i=0;i<3;i++)ok(x.c('clock','advance'));invariant(x.s);
 ok(x.c('citizen','open-workshop',person));invariant(x.s);ok(x.c('citizen','choose-job',{...person,job:'workshop'}));ok(x.c('clock','advance'));invariant(x.s);assert.equal(p.businessWeeks,1);assert.equal(p.businessProfit,9);
 console.log('PASS: independently directed citizen workshop produces tools and earns profit in fixed-money economy');
}
