'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),f=require('./fiscal'),e=require('./employment');
const ok=r=>assert(r.ok,JSON.stringify(r)),reject=r=>assert(!r.ok,JSON.stringify(r));
const town=(s,id)=>s.towns.find(t=>t.id===id),person=(s,id)=>s.citizens.find(p=>p.id===id);
const ada='person-iron',tom='person-mill';
function setup(s=g.createWorld('steam'),prefix='e'){let n=0;return {s,c:(actor,type,extra={})=>g.dispatch(s,{id:prefix+'-'+ ++n,actor,type,...extra})};}
function invariant(s){assert.equal(f.money(s),s.fiscal.openingMoney);assert(e.valid(s));for(const n of [s.rail,s.merchant,...s.towns.flatMap(t=>[t.cash,t.household.cash,...Object.values(t.stock)]),...s.citizens.map(p=>p.cash)])assert(Number.isSafeInteger(n)&&n>=0);for(const o of s.employment.offers)assert(o.paid===o.batches*o.wage);}
{
 const s=JSON.parse(fs.readFileSync('fixtures/v9-save.json')),before=g.clone(s);assert.equal(s.version,6);assert.deepEqual(g.migrate(s),before);const x=setup(s);const command={id:'activate-employment',actor:'employment',type:'enable'};ok(g.dispatch(s,command));assert.equal(s.version,7);assert.deepEqual(s.towns,before.towns);assert.deepEqual(s.citizens,before.citizens);assert.deepEqual(s.events.slice(0,before.events.length),before.events);assert.deepEqual(g.migrate(g.clone(s)),s);const after=g.clone(s);ok(g.dispatch(s,command));assert.deepEqual(s,after);reject(x.c('employment','enable'));invariant(s);
}
function scenario(){
 const x=setup(),{s,c}=x;reject(c('employment','enable'));ok(c('treasury','enable-circular'));reject(c('employment','enable'));ok(c('labour','enable'));ok(c('employment','enable'));
 ok(c('rail','build',{a:'iron',b:'mill',good:'food'}));ok(c('citizen','take-control',{citizen:ada}));ok(c('citizen','take-control',{citizen:tom}));
 // A controlled scarcity fixture: savings transferred from town treasury, not minted.
 const a=person(s,ada),t=town(s,'iron');t.cash-=25;a.cash+=25;
 ok(c('citizen','open-workshop',{citizen:ada}));ok(c('citizen','choose-job',{citizen:ada,job:'rest'}));ok(c('citizen','choose-job',{citizen:tom,job:'rest'}));
 reject(c('employment','post-job',{citizen:ada,wage:0}));reject(c('employment','post-job',{citizen:ada,wage:10}));ok(c('employment','post-job',{citizen:ada,wage:6}));reject(c('employment','post-job',{citizen:ada,wage:4}));reject(c('employment','accept-job',{citizen:ada,owner:ada}));reject(c('employment','accept-job',{citizen:tom,owner:ada}));
 ok(c('citizen','travel',{citizen:tom,b:'iron'}));t.stock.tools=0;ok(c('treasury','set-wage',{a:'iron',wage:0}));invariant(s);return x;
}
{
 const {s}=scenario();function branch(hire){const x=setup(g.clone(s),hire?'hire':'control'),{s:b,c}=x;const a=person(b,ada),p=person(b,tom),worked=p.worked;
 if(hire){const command={id:'accept-once',actor:'employment',type:'accept-job',citizen:tom,owner:ada};ok(g.dispatch(b,command));const accepted=g.clone(b);ok(g.dispatch(b,command));assert.deepEqual(b,accepted);reject(c('citizen','choose-job',{citizen:tom,job:'coal'}));reject(c('citizen','open-workshop',{citizen:tom}));reject(c('employment','accept-job',{citizen:tom,owner:ada}));}
 ok(c('clock','advance'));invariant(b);const o=e.owned(b,a),before=town(b,'iron').stock.tools;const event=b.events.find(v=>v.type==='employment.batch');const result={tools:before,workerPay:o.paid,ownerProfit:a.businessProfit,workerWeeks:p.worked-worked,housingBuilt:c('council','build-housing',{a:'iron'}).ok};
 if(hire){assert.equal(p.lastJob,'employee');assert.deepEqual(event.data,{owner:ada,citizen:tom,town:'iron',coal:1,tools:2,inputCost:1,sales:10,wage:6,profit:3});assert.equal(a.lastJob,null);assert.equal(o.last.produced,2);assert.equal(o.last.wage,6);assert.equal(o.last.profit,3);}
 invariant(b);return result;}
 const privateJob=branch(true),noJob=branch(false);assert.deepEqual(privateJob,{tools:2,workerPay:6,ownerProfit:3,workerWeeks:1,housingBuilt:true});assert.deepEqual(noJob,{tools:0,workerPay:0,ownerProfit:0,workerWeeks:0,housingBuilt:false});console.log('PASS: private employment counterfactual',JSON.stringify({privateJob,noJob}));
}
{
 const {s,c}=scenario();ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('citizen','choose-job',{citizen:ada,job:'workshop'}));ok(c('clock','advance'));assert.equal(person(s,ada).businessWeeks,1);assert.equal(person(s,ada).lastJob,null);assert.equal(person(s,tom).lastJob,'employee');invariant(s);
 // Unfunded controlled worker gets no pay and no fallback job. Owner cannot run a second batch.
 const a=person(s,ada),t=town(s,'iron'),o=e.owned(s,a);t.cash+=a.cash;a.cash=0;const weeks=person(s,tom).worked;ok(c('clock','advance'));assert.equal(o.last.wage,0);assert.equal(person(s,tom).worked,weeks);assert.equal(person(s,tom).lastJob,null);assert.equal(o.batches,1);invariant(s);
 ok(c('employment','quit-job',{citizen:tom}));assert.equal(o.worker,null);ok(c('citizen','choose-job',{citizen:tom,job:'rest'}));ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('citizen','travel',{citizen:tom,b:'mill'}));assert.equal(o.worker,null);ok(c('citizen','travel',{citizen:tom,b:'iron'}));ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('citizen','close-workshop',{citizen:ada}));assert.equal(s.employment.offers.length,0);invariant(s);
}
{
 const {s,c}=scenario();ok(c('clock','advance'));assert.equal(e.owned(s,person(s,ada)).worker,null); // controlled resident with rest preference is not recruited
 ok(c('citizen','release',{citizen:tom}));reject(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('clock','advance'));const o=e.owned(s,person(s,ada));assert.equal(o.worker,tom);assert(s.events.some(v=>v.type==='employment.accepted'&&v.data.mode==='autonomous'));assert.equal(person(s,tom).lastJob,'employee');const a=person(s,ada),t=town(s,'iron');t.cash+=a.cash;a.cash=0;ok(c('clock','advance'));assert.equal(o.worker,null);assert(s.events.some(v=>v.type==='employment.ended'&&v.data.reason==='autonomous-better-option'));invariant(s);
}
{
 const {s,c}=scenario();ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('citizen','travel',{citizen:ada,b:'mill'}));assert.equal(s.employment.offers.length,0);assert.equal(person(s,ada).workshop,'iron');invariant(s);
}
{
 const {s,c}=scenario();ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('employment','withdraw-job',{citizen:ada}));assert.equal(s.employment.offers.length,0);ok(c('employment','post-job',{citizen:ada,wage:6}));ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('citizen','release',{citizen:tom}));for(let i=0;i<251;i++){ok(c('clock','advance'));invariant(s);}assert.equal(s.worlds[0].week,251);
}
{
 const x=setup(g.create());ok(x.c('treasury','enable-circular'));ok(x.c('labour','enable'));ok(x.c('employment','enable'));for(let i=0;i<251;i++){ok(x.c('clock','advance'));invariant(x.s);}assert.equal(x.s.worlds[1].week,502);
}
console.log('PASS: v9 migration, voluntary contracts, no double production, idle pay, quitting/closure/relocation, autonomy, 251-turn money conservation');
