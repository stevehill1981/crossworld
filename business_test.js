'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),b=require('./business'),e=require('./employment'),f=require('./fiscal');
const ada='person-iron',tom='person-mill',person=(s,id)=>s.citizens.find(p=>p.id===id),town=(s,id)=>s.towns.find(t=>t.id===id);
const ok=r=>assert(r.ok,JSON.stringify(r)),reject=r=>assert(!r.ok,JSON.stringify(r));
function setup(s,prefix='b'){let n=0;return {s,c:(actor,type,extra={})=>g.dispatch(s,{id:prefix+'-'+ ++n,actor,type,...extra})};}
function invariant(s){assert(b.valid(s));assert(e.valid(s));assert.equal(f.money(s),s.fiscal.openingMoney);for(const n of [s.rail,s.merchant,...s.towns.flatMap(t=>[t.cash,t.household.cash,...Object.values(t.stock)]),...s.citizens.map(p=>p.cash)])assert(Number.isSafeInteger(n)&&n>=0);}
const fixture=()=>JSON.parse(fs.readFileSync('fixtures/v10-save.json'));
{
 const s=fixture(),old=g.clone(s),{c}=setup(s);assert.equal(s.version,7);assert.deepEqual(g.migrate(s),old);ok(c('business','enable'));assert.equal(s.version,8);assert.deepEqual(s.towns,old.towns);assert.deepEqual(s.citizens,old.citizens);assert.deepEqual(s.employment,old.employment);assert.deepEqual(s.events.slice(0,old.events.length),old.events);assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(b.accounts(s)[0].cash,0);reject(c('business','enable'));const broken=g.clone(s);broken.business.accounts[0].cash++;assert.throws(()=>g.migrate(broken));invariant(s);
}
function scenario(){const x=setup(fixture()),{s,c}=x;ok(c('citizen','choose-job',{citizen:ada,job:'rest'}));ok(c('citizen','take-control',{citizen:tom}));ok(c('citizen','travel',{citizen:tom,b:'iron'}));ok(c('citizen','choose-job',{citizen:tom,job:'rest'}));ok(c('employment','accept-job',{citizen:tom,owner:ada}));ok(c('business','enable'));const t=town(s,'iron');t.stock.tools=0;s.merchant-=48;t.cash+=40;person(s,ada).cash+=8;ok(c('treasury','set-wage',{a:'iron',wage:0}));return x;}
{
 const {s,c}=scenario(),p=person(s,ada),t=town(s,'iron'),a=b.account(s,p);const money=f.money(s),coal=t.stock.coal;reject(c('business','fund',{citizen:ada,amount:-1}));reject(c('business','fund',{citizen:ada,amount:p.cash+1}));reject(c('business','buy-coal',{citizen:ada,quantity:1}));assert.equal(t.stock.coal,coal);
 const command={id:'once-fund',actor:'business',type:'fund',citizen:ada,amount:6};ok(g.dispatch(s,command));const saved=g.clone(s);ok(g.dispatch(s,command));assert.deepEqual(s,saved);
 const cost=g.quote(s,t).coalPrice;ok(c('business','buy-coal',{citizen:ada,quantity:1}));assert.equal(a.coal,1);assert.equal(t.stock.coal,coal-1);assert.equal(a.cash,6-cost);const before=g.clone(a);reject(c('business','buy-coal',{citizen:ada,quantity:12}));assert.deepEqual(a,before);reject(c('citizen','close-workshop',{citizen:ada}));
 ok(c('clock','advance'));assert.equal(a.tools,2);assert.equal(a.coal,0);assert.equal(a.payroll,3);assert.equal(a.cash,6-cost-3);assert.equal(person(s,tom).lastJob,'employee');assert.equal(e.owned(s,p).last.profit,null);assert.equal(t.stock.tools,0);reject(c('council','build-housing',{a:'iron'}));
 s.merchant-=30;t.cash+=30;const sale=setup(g.clone(s),'sale'),hold=setup(g.clone(s),'hold');const salesPrice=g.quote(s,t).toolPrice;ok(sale.c('business','sell-tools',{citizen:ada,quantity:2}));const sold=b.account(sale.s,person(sale.s,ada));assert.equal(sold.revenue,2*salesPrice);assert.equal(sold.tools,0);ok(sale.c('council','build-housing',{a:'iron'}));reject(hold.c('council','build-housing',{a:'iron'}));invariant(sale.s);invariant(hold.s);
 console.log('PASS: private stock counterfactual',JSON.stringify({inputCost:cost,payroll:a.payroll,privateTools:a.tools,saleRevenue:sold.revenue,netOperatingCashFlow:sold.revenue-sold.inputs-sold.payroll,holdingHousing:false,sellingHousing:true,money}));
 // Inventory stays local during relocation; liquidation and closure return actual stock and cash.
 ok(c('citizen','travel',{citizen:ada,b:'mill'}));assert.equal(a.town,'iron');assert.equal(a.tools,2);assert.equal(e.owned(s,p),undefined);reject(c('citizen','close-workshop',{citizen:ada}));ok(c('business','donate-stock',{citizen:ada,good:'tools',quantity:2}));assert.equal(t.stock.tools,2);const personal=p.cash,refund=a.cash;ok(c('citizen','close-workshop',{citizen:ada}));assert.equal(p.cash,personal+refund);assert.equal(b.accounts(s).length,0);invariant(s);
}
{
 // Prepaid inventory supports work even in a saturated municipal market; a rejected sale is atomic.
 const {s,c}=scenario(),p=person(s,ada),t=town(s,'iron'),a=b.account(s,p);
 ok(c('employment','withdraw-job',{citizen:ada}));ok(c('citizen','choose-job',{citizen:ada,job:'workshop'}));ok(c('business','fund',{citizen:ada,amount:6}));ok(c('business','buy-coal',{citizen:ada,quantity:2}));
 t.stock.tools=2*(4+Object.values(t.industry).reduce((x,y)=>x+y,0))-1;
 ok(c('clock','advance'));assert.equal(a.batches,1);assert.equal(a.tools,2);assert.equal(a.coal,1);assert.equal(p.lastJob,'workshop');const snapshot=g.clone(a),stock=t.stock.tools,cash=t.cash;
 reject(c('business','sell-tools',{citizen:ada,quantity:2}));assert.deepEqual(a,snapshot);assert.equal(t.stock.tools,stock);assert.equal(t.cash,cash);
 ok(c('clock','advance'));assert.equal(a.tools,4);assert.equal(a.coal,0);assert.equal(a.payroll,0);assert.equal(a.revenue,0);invariant(s);
}
{
 const {s,c}=scenario(),p=person(s,ada),a=b.account(s,p),t=town(s,'iron');ok(c('business','set-automatic',{citizen:ada,enabled:true}));ok(c('clock','advance'));assert.equal(a.batches,1);assert.equal(a.payroll,3);assert(a.inputs>=1);assert(a.revenue>0);assert.equal(a.tools,0);invariant(s);
 // Controlled owner can opt out; nobody buys or sells on their behalf.
 ok(c('business','set-automatic',{citizen:ada,enabled:false}));const old=g.clone(a);ok(c('clock','advance'));assert.deepEqual(a,old);invariant(s);
}
{
 const {s,c}=scenario(),p=person(s,ada),a=b.account(s,p);ok(c('citizen','release',{citizen:ada}));reject(c('business','fund',{citizen:ada,amount:1}));ok(c('clock','advance'));assert.equal(a.batches,1);assert(a.revenue>0);for(let i=0;i<250;i++){ok(c('clock','advance'));invariant(s);}assert.equal(s.worlds[0].week,255);
}
{
 const {s,c}=setup(g.create());reject(c('business','enable'));ok(c('treasury','enable-circular'));ok(c('labour','enable'));ok(c('employment','enable'));ok(c('business','enable'));for(let i=0;i<251;i++){ok(c('clock','advance'));invariant(s);}assert.equal(s.worlds[1].week,502);
}
console.log('PASS: v10 migration, atomic market orders, actual paid batches, private stock, closure/relocation, autonomy and 251-turn fixed money');
