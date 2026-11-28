'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),f=require('./fiscal'),l=require('./labour');
function setup(s=g.createWorld('steam')){let n=0;return {s,c:(actor,type,extra={})=>g.dispatch(s,{id:'labour-'+ ++n,actor,type,...extra})};}
const ok=r=>assert(r.ok,JSON.stringify(r));const town=(s,id)=>s.towns.find(t=>t.id===id);
function invariant(s){assert.equal(f.money(s),s.fiscal.openingMoney);for(const n of [s.rail,s.merchant,...s.towns.flatMap(t=>[t.cash,t.household.cash,...Object.values(t.stock)]),...s.citizens.map(p=>p.cash)])assert(Number.isSafeInteger(n)&&n>=0);for(const t of s.towns){const a=t.labour.last;if(!a)continue;assert.equal(Object.values(a.hired).reduce((x,y)=>x+y,0)+a.unemployed,a.available);for(const k of g.goods){assert(a.hired[k]<=a.capacity[k]);assert.equal(a.output[k],2*a.hired[k]);assert(a.hired[k]+a.named[k]<=t.industry[k]*4);}assert.equal(t.household.last.payroll,a.payroll);}}
{
 const s=JSON.parse(fs.readFileSync('fixtures/v8-save.json')),before=g.clone(s);assert.equal(s.version,5);assert.deepEqual(g.migrate(s),before);const x=setup(s);const opening=f.money(s);const command={id:'labour-activation',actor:'labour',type:'enable'};ok(g.dispatch(s,command));assert.equal(s.version,6);assert.equal(f.money(s),opening);assert.deepEqual(s.events.slice(0,before.events.length),before.events);assert.deepEqual(s.citizens,before.citizens);assert.deepEqual(s.towns.map(({labour,...t})=>t),before.towns);const activated=g.clone(s);ok(g.dispatch(s,command));assert.deepEqual(s,activated);assert(!x.c('labour','enable').ok);assert.deepEqual(g.migrate(g.clone(s)),s);assert(!x.c('labour','set-priority',{a:'ash',priority:'gold'}).ok);
}
{
 const x=setup();assert(!x.c('labour','enable').ok);ok(x.c('treasury','enable-circular'));ok(x.c('labour','enable'));ok(x.c('treasury','set-wage',{a:'ash',wage:0}));ok(x.c('citizen','take-control',{citizen:'person-ash'}));ok(x.c('citizen','choose-job',{citizen:'person-ash',job:'rest'}));ok(x.c('clock','advance'));assert.deepEqual(town(x.s,'ash').labour.last.output,{food:0,coal:0,tools:0});assert.equal(town(x.s,'ash').labour.last.unemployed,11);invariant(x.s);
}
{
 const base=setup();ok(base.c('treasury','enable-circular'));ok(base.c('labour','enable'));ok(base.c('citizen','take-control',{citizen:'person-ash'}));ok(base.c('citizen','choose-job',{citizen:'person-ash',job:'rest'}));const t=town(base.s,'ash');t.pop=4;t.stock={food:0,coal:4,tools:0};
 function branch(priority){const s=g.clone(base.s);ok(g.dispatch(s,{id:'priority',actor:'labour',type:'set-priority',a:'ash',priority}));ok(g.dispatch(s,{id:'advance',actor:'clock',type:'advance'}));invariant(s);const t=town(s,'ash');return {output:t.labour.last.output,population:t.pop,meals:s.citizens.find(p=>p.id==='person-ash').meals,householdFood:t.household.last.food,payroll:t.labour.last.payroll};}
 const food=branch('food'),tools=branch('tools');assert.deepEqual(food.output,{food:6,coal:0,tools:0});assert.deepEqual(tools.output,{food:0,coal:0,tools:6});assert.equal(food.population,5);assert.equal(tools.population,3);assert.equal(food.meals,1);assert.equal(tools.meals,0);assert.equal(food.householdFood,2);assert.equal(tools.householdFood,0);assert.equal(food.payroll,tools.payroll);console.log('PASS: scarce-labour counterfactual',JSON.stringify({food,tools}));
}
{
 const x=setup(g.create());ok(x.c('treasury','enable-circular'));ok(x.c('labour','enable'));ok(x.c('rail','build',{a:'iron',b:'mill',good:'food'}));ok(x.c('rail','build',{a:'mill',b:'ash',good:'coal'}));ok(x.c('citizen','take-control',{citizen:'person-ash'}));ok(x.c('citizen','choose-job',{citizen:'person-ash',job:'tools'}));ok(x.c('clock','advance'));assert.equal(town(x.s,'ash').labour.last.named.tools,1);assert.equal(town(x.s,'ash').labour.last.capacity.tools,3);invariant(x.s);for(let i=0;i<250;i++){ok(x.c('clock','advance'));invariant(x.s);}assert.equal(x.s.worlds[1].week,502);
}
{
 const x=setup();ok(x.c('treasury','enable-circular'));ok(x.c('labour','enable'));ok(x.c('citizen','take-control',{citizen:'person-ash'}));ok(x.c('citizen','choose-job',{citizen:'person-ash',job:'rest'}));ok(x.c('treasury','set-wage',{a:'ash',wage:3}));const t=town(x.s,'ash');t.household.cash+=t.cash-5;t.cash=5;ok(x.c('clock','advance'));assert.equal(t.labour.last.payroll,3);assert.equal(t.labour.last.hired.food,1);assert.equal(t.labour.last.unemployed,10);assert.equal(t.household.last.payroll,3);invariant(x.s);
}
console.log('PASS: genuine v8 migration, paid production, worker bounds, priority, named worker capacity, 251-turn fixed money');
