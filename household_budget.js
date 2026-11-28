'use strict';
// Local, voluntary household budgeting. No money is set aside in a new account.
const profile='crossworld-household-budget/1',privateProfile='crossworld-household-private-heat/1';
const market=require('./peer_market');
const int=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const outcomes=['heated','not-housed','hungry','no-surplus','price-limit','savings-reserve'];
function terms(b){return typeof b?.enabled==='boolean'&&int(b.savingsGoal,0,1000)&&int(b.maxHeatPrice,1,3)&&(!Object.hasOwn(b,'privateHeat')||typeof b.privateHeat==='boolean');}
function valid(s){
 return (s.citizens||[]).every(p=>{
  if(!Object.hasOwn(p,'householdBudget'))return true;
  const b=p.householdBudget;if(s.version<4||b?.profile!==profile||!terms(b)||!int(b.heatedWeeks,0)||!int(b.spent,b.heatedWeeks)||b.spent>3*b.heatedWeeks)return false;
  if(b.last===null)return b.heatedWeeks===0&&b.spent===0;
  const l=b.last,t=s.towns.find(t=>t.id===l?.town),w=s.worlds.find(w=>w.id===t?.world);
  const sourceValid=!Object.hasOwn(l??{},'seller')&&!Object.hasOwn(l??{},'listing')||(l?.outcome==='heated'&&l.seller!==p.id&&s.citizens.some(x=>x.id===l.seller)&&typeof l.listing==='string'&&l.listing.length>0);
  return sourceValid&&!!w&&l.world===w.id&&int(l.week,1,w.week)&&int(l.turn,1,s.turn)&&int(l.price,1,l.outcome==='price-limit'&&typeof l.quoteSeller==='string'&&l.quoteSeller!==p.id&&s.citizens.some(x=>x.id===l.quoteSeller)?99:3)&&int(l.protectedCash,0,1006)&&int(l.cashAfter,0)&&outcomes.includes(l.outcome)&&(l.outcome!=='heated'||(b.heatedWeeks>0&&b.spent>=l.price&&l.cashAfter>=l.protectedCash));
 });
}
function configure(s,p,c,emit){
 if(!p.controlled||!terms(c))return false;
 const b=p.householdBudget??{profile,heatedWeeks:0,spent:0,last:null};
 Object.assign(b,{enabled:c.enabled,savingsGoal:c.savingsGoal,maxHeatPrice:c.maxHeatPrice});p.householdBudget=b;
 if(Object.hasOwn(c,'privateHeat'))b.privateHeat=c.privateHeat;else delete b.privateHeat;
 emit(s,'citizen.budget-set',{citizen:p.id,enabled:b.enabled,savingsGoal:b.savingsGoal,maxHeatPrice:b.maxHeatPrice,...(Object.hasOwn(b,'privateHeat')?{privateHeat:b.privateHeat}:{})});return true;
}
// Potential demand, not an inventory reservation or an obligation to buy.
function demand(s,t){return s.citizens.filter(p=>p.town===t.id&&p.home===t.id&&p.householdBudget?.enabled).length;}
function week(s,p,t,w,{foodPrice,coalPrice,bulkCoal,rent},emit){
 const b=p.householdBudget;if(!b?.enabled)return;
 const housed=p.home===t.id,protectedCash=b.savingsGoal+foodPrice+(housed?rent:0);
 // Only a separately authorized household may consider a private listing.
 // On equal prices, prefer private local production; municipal demand stays conservative.
 const municipal=t.stock.coal>bulkCoal,offer=b.privateHeat===true?market.householdCoal(s,p):null;
 const peer=housed&&p.hunger===0&&offer&&(!municipal||offer.unitPrice<=coalPrice)?offer:null;
 const price=peer?peer.unitPrice:coalPrice;
 let outcome,source={};
 if(!housed)outcome='not-housed';
 else if(p.hunger>0)outcome='hungry';
 else if(!municipal&&!peer)outcome='no-surplus';
 else if(price>b.maxHeatPrice){outcome='price-limit';if(peer)source={quoteSeller:peer.seller};}
 else if(p.cash-price<protectedCash)outcome='savings-reserve';
 else{
  if(peer){if(!market.consumeCoal(s,p,peer,protectedCash,emit))throw Error('Household listing changed during local settlement');source={seller:peer.seller,listing:peer.id};}
  else{t.stock.coal--;p.cash-=price;t.cash+=price;}
  outcome='heated';b.heatedWeeks++;b.spent+=price;
 }
 b.last={town:t.id,world:w.id,week:w.week,turn:s.turn,price,protectedCash,cashAfter:p.cash,outcome,...source};
 emit(s,'citizen.household-budget',{citizen:p.id,...b.last,spent:outcome==='heated'?price:0,coal:outcome==='heated'?1:0});
}
function report(s){return {profile,seq:s.seq,citizens:s.citizens.map(p=>({citizen:p.id,town:p.town,cash:p.cash,housed:p.home===p.town,budget:p.householdBudget??null})),towns:s.towns.map(t=>({town:t.id,plannedHeatingCoal:demand(s,t)}))};}
module.exports={profile,privateProfile,valid,configure,demand,week,report};
