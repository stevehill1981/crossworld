'use strict';
const assert=require('node:assert/strict'),g=require('./engine'),budget=require('./household_budget'),market=require('./peer_market'),business=require('./business'),fiscal=require('./fiscal');
let n=0;const c=(s,actor,type,extra={})=>g.dispatch(s,{id:'privateheat-'+ ++n,actor,type,...extra}),ok=r=>assert(r.ok,JSON.stringify(r));
const seller='person-ash',buyer='person-iron',find=(s,id)=>s.citizens.find(p=>p.id===id),firm=(s,id)=>business.account(s,find(s,id)),town=s=>s.towns.find(t=>t.id==='ash');
const params={citizen:buyer,enabled:true,savingsGoal:0,maxHeatPrice:3,privateHeat:true};
const fresh=()=>{
 const s=g.createWorld('steam');for(const id of [seller,buyer]){ok(c(s,'citizen','take-control',{citizen:id}));ok(c(s,'citizen','choose-goal',{citizen:id,goal:'security'}));}
 ok(c(s,'citizen','choose-job',{citizen:seller,job:'tools'}));ok(c(s,'citizen','choose-job',{citizen:buyer,job:'coal'}));ok(c(s,'rail','build',{a:'iron',b:'ash',good:'coal'}));ok(c(s,'rail','build',{a:'mill',b:'ash',good:'food'}));ok(c(s,'council','invest',{a:'ash',good:'food'}));for(let i=0;i<4;i++)ok(c(s,'clock','advance'));
 ok(c(s,'citizen','travel',{citizen:buyer,b:'ash'}));ok(c(s,'citizen','open-workshop',{citizen:seller}));ok(c(s,'treasury','enable-circular'));for(const actor of ['labour','employment','business','market'])ok(c(s,actor,'enable'));ok(c(s,'market','specialize',{citizen:seller,specialty:'mine'}));ok(c(s,'citizen','choose-job',{citizen:seller,job:'workshop'}));ok(c(s,'citizen','rent-home',{citizen:buyer}));ok(c(s,'citizen','choose-job',{citizen:buyer,job:'tools'}));ok(c(s,'clock','advance'));ok(c(s,'citizen','set-household-budget',params));return s;
};
const offer=(s,extra={})=>c(s,'market','list',{citizen:seller,good:'coal',quantity:2,unitPrice:1,households:true,...extra});
const integrated=fresh(),base=g.clone(integrated);find(base,buyer).hunger=0;const run=(s,options={})=>{const p=find(s,buyer),t=town(s),w=s.worlds[0];w.week++;s.turn++;budget.week(s,p,t,w,{foodPrice:2,coalPrice:2,bulkCoal:4,rent:2,...options},()=>{});assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);return p.householdBudget.last;};
{
 const s=g.clone(base),p=find(s,buyer),b=firm(s,seller),t=town(s);assert(!offer(s,{households:'yes'}).ok);ok(offer(s));const cash=p.cash,revenue=b.revenue,treasury=t.cash,stock=t.stock.coal,coal=b.coal;
 let result=run(s);assert.equal(result.seller,seller);assert.equal(result.price,1);assert.equal(p.cash,cash-1);assert.equal(b.cash,1);assert.equal(b.revenue,revenue+1);assert.equal(b.coal,coal-1);assert.equal(b.listing.quantity,1);assert.equal(t.cash,treasury);assert.equal(t.stock.coal,stock);result=run(s);assert.equal(result.seller,seller);assert.equal(b.listing,null);assert.equal(b.revenue,revenue+2);assert.equal(p.householdBudget.heatedWeeks,2);
 for(const mutate of [x=>x.last.seller=buyer,x=>delete x.last.listing,x=>x.privateHeat='true']){const bad=g.clone(s);mutate(find(bad,buyer).householdBudget);assert.throws(()=>g.migrate(bad),/Invalid household budget/);}
 const corrupt=g.clone(base);ok(offer(corrupt));firm(corrupt,seller).listing.households='yes';assert.throws(()=>g.migrate(corrupt),/Invalid peer market/);
 console.log('PASS: private payment, actual consumption, municipal balance unchanged, shared listing depletion, exact ledger and malformed saves rejected');
}
{
 for(const mode of ['buyer-no','seller-no','cancel','more-expensive','remote','self']){
  const s=g.clone(base),p=find(s,buyer),b=firm(s,seller);ok(offer(s,mode==='seller-no'?{households:false}:mode==='more-expensive'?{unitPrice:3}:{}));
  if(mode==='buyer-no')ok(c(s,'citizen','set-household-budget',{...params,privateHeat:false}));
  if(mode==='cancel')ok(c(s,'market','cancel',{citizen:seller}));
  // These two candidate filters are tested independently; no fabricated save is persisted.
  if(mode==='remote'){p.town='iron';assert.equal(market.householdCoal(s,p),undefined);continue;}
  if(mode==='self'){assert.equal(market.householdCoal(s,find(s,seller)),undefined);continue;}
  const t=town(s),cash=t.cash,stock=t.stock.coal;assert(stock>4);const last=run(s);assert.equal(last.outcome,'heated');assert.equal(last.seller,undefined);assert.equal(b.revenue,0);assert.equal(t.cash,cash+2);assert.equal(t.stock.coal,stock-1);
 }
 const s=g.clone(base);ok(offer(s));const t=town(s);t.stock.coal=4;assert.equal(run(s).seller,seller);assert.equal(t.stock.coal,4);
 const costly=g.clone(base);ok(offer(costly,{unitPrice:99}));town(costly).stock.coal=4;assert.equal(run(costly).outcome,'price-limit');assert.equal(find(costly,buyer).householdBudget.last.price,99);
 const poor=g.clone(base);ok(offer(poor));ok(c(poor,'citizen','set-household-budget',{...params,savingsGoal:1000}));assert.equal(run(poor).outcome,'savings-reserve');assert.equal(firm(poor,seller).revenue,0);
 const hungry=g.clone(base);ok(offer(hungry));find(hungry,buyer).hunger=1;assert.equal(run(hungry).outcome,'hungry');assert.equal(firm(hungry,seller).revenue,0);
 const unlisted=g.clone(base);assert.equal(market.householdCoal(unlisted,find(unlisted,buyer)),undefined);
 console.log('PASS: both parties consent, cheaper town fallback, cancelled/unlisted/remote/self exclusion, municipal shortage, price cap and savings/food priority');
}
{
 const s=g.clone(integrated);ok(offer(s));ok(c(s,'citizen','release',{citizen:buyer}));const request={id:'privateheat-replay',actor:'clock',type:'advance'};ok(g.dispatch(s,request));const saved=g.clone(s);ok(g.dispatch(s,request));assert.deepEqual(s,saved);assert.deepEqual(g.migrate(g.clone(s)),s);assert.equal(firm(s,seller).revenue,1);
 ok(c(s,'citizen','take-control',{citizen:buyer}));ok(c(s,'citizen','set-household-budget',{...params,enabled:false}));const last=g.clone(find(s,buyer).householdBudget.last);ok(c(s,'clock','advance'));assert.deepEqual(find(s,buyer).householdBudget.last,last);assert.equal(firm(s,seller).revenue,1);
 console.log('PASS: autonomous clock settlement, exact retry, restart and pause');
}
