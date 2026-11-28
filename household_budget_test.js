'use strict';
const assert=require('node:assert/strict'),g=require('./engine'),budget=require('./household_budget'),fiscal=require('./fiscal');
let n=0;
const cmd=(s,actor,type,fields={})=>g.dispatch(s,{id:'budget-'+(++n),actor,type,...fields});
const ok=r=>assert(r.ok,JSON.stringify(r));
const get=(s,id='ash')=>s.citizens.find(p=>p.id==='person-'+id);
const terms={enabled:true,savingsGoal:5,maxHeatPrice:3};
function setup(world='steam',id='ash'){
 const s=g.createWorld(world),p=get(s,id),citizen=p.id;
 ok(cmd(s,'treasury','enable-circular'));ok(cmd(s,'citizen','take-control',{citizen}));ok(cmd(s,'citizen','rent-home',{citizen}));ok(cmd(s,'citizen','choose-goal',{citizen,goal:'security'}));return {s,p,citizen};
}
{
 const {s,p,citizen}=setup(),before=g.clone(s),t=s.towns.find(t=>t.id===p.town),need=g.need(s,t,'coal');
 for(const bad of [{savingsGoal:-1},{savingsGoal:1001},{savingsGoal:1.5},{maxHeatPrice:0},{maxHeatPrice:4},{enabled:'true'}])assert(!cmd(s,'citizen','set-household-budget',{citizen,...terms,...bad}).ok);
 assert.equal(p.householdBudget,undefined);
 const request={id:'same-budget',actor:'citizen',type:'set-household-budget',citizen,...terms};ok(g.dispatch(s,request));
 assert.equal(s.version,before.version);assert.equal(p.householdBudget.last,null);assert.equal(fiscal.money(s),fiscal.money(before));assert.equal(g.need(s,t,'coal'),need+1);
 const saved=g.clone(s);ok(g.dispatch(s,request));assert.deepEqual(s,saved);assert.deepEqual(g.migrate(g.clone(s)),s);
 ok(cmd(s,'citizen','release',{citizen}));assert(!cmd(s,'citizen','set-household-budget',{citizen,...terms,enabled:false}).ok);
 const outcomes=[];for(let i=0;i<5;i++){ok(cmd(s,'clock','advance'));outcomes.push(p.householdBudget.last.outcome);assert.equal(fiscal.money(s),s.fiscal.openingMoney);}
 assert.deepEqual(outcomes,['savings-reserve','heated','heated','savings-reserve','heated']);assert.equal(p.householdBudget.heatedWeeks,3);assert.equal(p.householdBudget.spent,3);assert.equal(p.workshop,null);assert.equal(p.worked,5);assert(!p.controlled);
 const baseline=before;ok(cmd(baseline,'citizen','release',{citizen}));for(let i=0;i<5;i++)ok(cmd(baseline,'clock','advance'));
 assert.equal(get(baseline).cash-p.cash,3);assert.equal(baseline.towns.find(t=>t.id==='ash').stock.coal-t.stock.coal,3);assert.equal(baseline.citizens.find(x=>x.id===citizen).meals,p.meals);
 const last=g.clone(p.householdBudget.last);ok(cmd(s,'citizen','take-control',{citizen}));ok(cmd(s,'citizen','set-household-budget',{citizen,...terms,enabled:false}));assert.equal(budget.demand(s,t),0);ok(cmd(s,'clock','advance'));assert.deepEqual(p.householdBudget.last,last);assert.equal(p.householdBudget.spent,3);
 for(const mutate of [b=>b.profile='bad',b=>b.spent=-1,b=>b.last.week=999,b=>b.last.outcome='invented',b=>b.enabled=1,b=>b.last=null]){const corrupted=g.clone(s);mutate(get(corrupted).householdBudget);assert.throws(()=>g.migrate(corrupted),/Invalid household budget/);}
 for(let i=0;i<250;i++){ok(cmd(s,'clock','advance'));assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert(budget.valid(s));}
 console.log('PASS: budget opt-in, command retry, control and pause, five-week autonomous worker counterfactual, real coal demand and money conservation; malformed profiles rejected');
}
{
 const {s,p,citizen}=setup(),t=s.towns.find(t=>t.id===p.town),w=s.worlds[0];ok(cmd(s,'citizen','set-household-budget',{citizen,...terms,maxHeatPrice:1}));
 const run=(overrides={})=>{w.week++;s.turn++;budget.week(s,p,t,w,{foodPrice:2,coalPrice:1,bulkCoal:4,rent:2,...overrides},()=>{});return p.householdBudget.last.outcome;};
 p.cash=30;p.home=null;assert.equal(run(),'not-housed');p.home=t.id;p.hunger=1;assert.equal(run(),'hungry');p.hunger=0;t.stock.coal=4;assert.equal(run(),'no-surplus');t.stock.coal=8;assert.equal(run({coalPrice:2}),'price-limit');p.cash=9;assert.equal(run(),'savings-reserve');p.cash=10;const treasury=t.cash;assert.equal(run(),'heated');assert.equal(p.cash,9);assert.equal(t.cash,treasury+1);assert.equal(t.stock.coal,7);assert.equal(p.householdBudget.heatedWeeks,1);assert(budget.valid(s));
 console.log('PASS: shelter, hunger, essential public stock, price cap, exact protected-cash boundary and actual municipal payment');
}
{
 const {s,p,citizen}=setup('electric','port');ok(cmd(s,'citizen','set-household-budget',{citizen,...terms,savingsGoal:0}));ok(cmd(s,'clock','advance'));const logs=s.events.filter(e=>e.type==='citizen.household-budget'&&e.data.citizen===citizen);assert.deepEqual(logs.map(e=>e.data.week),[1,2]);assert(logs.every(e=>e.turn===1));assert(budget.valid(s));
 console.log('PASS: weekly scheduling follows the world rate, including controlled residents who explicitly delegated spending');
}
