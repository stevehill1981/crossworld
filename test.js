const assert=require('node:assert/strict'),g=require('./engine');let s=g.create(),n=0;const cmd=(actor,type,extra={})=>g.dispatch(s,{id:'c'+(++n),actor,type,...extra});assert(cmd('rail','build',{a:'iron',b:'mill',good:'food'}).ok);assert(!cmd('rail','build',{a:'iron',b:'port',good:'food'}).ok);assert(!cmd('rail','invest',{a:'iron',good:'food'}).ok);assert(cmd('merchant','open').ok);const a=s.towns.find(t=>t.id==='port'),b=s.towns.find(t=>t.id==='iron');let total=a.stock.tools+b.stock.tools, money=a.cash+b.cash+s.merchant;assert(cmd('merchant','ship',{a:'port',b:'iron',good:'tools',quantity:6}).ok);assert.equal(a.stock.tools+b.stock.tools,total);assert.equal(a.cash+b.cash+s.merchant,money);const c={id:'repeat',actor:'council',type:'invest',a:'iron',good:'food'};assert(g.dispatch(s,c).ok);let snapshot=g.clone(s);assert(g.dispatch(s,c).ok);assert.deepEqual(s,snapshot);let tick={id:'tick',actor:'clock',type:'advance'};g.dispatch(s,tick);g.dispatch(snapshot,tick);assert.deepEqual(s,snapshot);assert.deepEqual(s.worlds.map(w=>w.week),[1,2]);for(let i=0;i<100;i++)cmd('clock','advance');for(const t of s.towns)assert(Object.values(t.stock).every(x=>x>=0)&&t.cash>=0&&t.pop>=1);console.log('PASS: role validation, world boundaries, trade conservation, idempotency, deterministic clocks, 100-turn invariants');
// Citizen-specific regression tests. Each scenario starts from the same baseline.
function scenario(){let state=g.create(),i=0;return {state,send:(actor,type,extra={})=>g.dispatch(state,{id:'x'+(++i),actor,type,...extra})};}
{
 const {state,send}=scenario();const p=state.citizens[0],a=state.towns[0],b=state.towns[1];
 assert(!send('citizen','travel',{citizen:p.id,b:b.id}).ok);
 assert(send('citizen','take-control',{citizen:p.id}).ok);
 assert(!send('citizen','travel',{citizen:p.id,b:b.id}).ok);
 assert(!send('citizen','travel',{citizen:p.id,b:'port'}).ok);
 assert(send('rail','build',{a:a.id,b:b.id,good:'food'}).ok);
 const population=a.pop+b.pop, money=p.cash+state.rail;
 assert(send('citizen','travel',{citizen:p.id,b:b.id}).ok);
 assert.equal(p.town,b.id);assert.equal(a.pop+b.pop,population);assert.equal(p.cash+state.rail,money);
 assert(send('citizen','choose-job',{citizen:p.id,job:'rest'}).ok);
 send('clock','advance');assert.equal(p.worked,0);assert.equal(p.meals,1);
 assert(send('citizen','release',{citizen:p.id}).ok);send('clock','advance');assert.equal(p.lastJob,'food');
 assert(!send('citizen','choose-job',{citizen:p.id,job:'coal'}).ok);
}
{
 const left=scenario(),right=scenario();
 // A freight railway improves the food supply, without direct commands to the citizen client.
 left.send('rail','build',{a:'iron',b:'mill',good:'food'});
 for(let i=0;i<4;i++){left.send('clock','advance');right.send('clock','advance');}
 const a=left.state.citizens[0],b=right.state.citizens[0];assert(a.meals>b.meals);assert(a.hunger<b.hunger);
 console.log('Freight scenario after four turns:',{withRail:{meals:a.meals,hunger:a.hunger},withoutRail:{meals:b.meals,hunger:b.hunger}});
}
{
 const {state,send}=scenario();const p=state.citizens[0];
 send('citizen','take-control',{citizen:p.id});send('citizen','choose-job',{citizen:p.id,job:'food'});
 send('clock','advance');assert.equal(p.worked,0);
 assert(send('council','invest',{a:'iron',good:'food'}).ok);send('clock','advance');assert.equal(p.worked,1);assert.equal(p.lastJob,'food');
}
{
 const auto=scenario(),manual=scenario();
 for(const x of [auto,manual])x.send('rail','build',{a:'iron',b:'mill',good:'coal'});
 manual.send('citizen','take-control',{citizen:'person-iron'});
 for(let i=0;i<10;i++)for(const x of [auto,manual])x.send('clock','advance');
 assert.equal(auto.state.citizens[0].town,'mill');assert.equal(manual.state.citizens[0].town,'iron');
 assert(auto.state.events.some(e=>e.type==='citizen.travel'&&e.data.mode==='autonomous'));
}
{
 const old=g.create();for(const p of old.citizens)old.towns.find(t=>t.id===p.town).cash+=p.cash;
 delete old.citizens;for(const t of old.towns)delete t.housing;old.version=2;const money=old.towns.reduce((a,t)=>a+t.cash,0),before=g.clone(old.towns);
 g.migrate(old);assert.equal(old.version,4);assert.equal(old.towns.reduce((a,t)=>a+t.cash,0)+old.citizens.reduce((a,p)=>a+p.cash,0),money);
 assert.deepEqual(old.towns.map(t=>t.pop),before.map(t=>t.pop));const snapshot=g.clone(old);g.migrate(old);assert.deepEqual(old,snapshot);
 const c={id:'__proto__',actor:'clock',type:'advance'};g.dispatch(old,c);const after=g.clone(old);g.dispatch(old,c);assert.deepEqual(old,after);
}
{
 const {state,send}=scenario();for(let i=0;i<200;i++)send('clock','advance');
 for(const t of state.towns){assert(t.pop>=state.citizens.filter(p=>p.town===t.id).length);assert(t.cash>=0);assert(Object.values(t.stock).every(v=>Number.isSafeInteger(v)&&v>=0));}
 for(const p of state.citizens){assert(p.cash>=0);assert(p.hunger>=0);assert(p.meals<=state.worlds.find(w=>w.id===state.towns.find(t=>t.id===p.town).world).week);}
}
console.log('PASS: citizen control, job availability, council and freight consequences, migration, opt-out, save upgrade, hostile receipt ID, 200-turn invariants');
