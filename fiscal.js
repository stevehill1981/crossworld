'use strict';
// Optional fixed-money economy. All transfers stay within the local authority.
const business=require('./business'),shipments=require('./shipments');
const profile='circular/1';
const active=s=>s.fiscal?.profile===profile;
const money=s=>shipments.escrow(s)+business.balance(s)+s.rail+s.merchant+s.towns.reduce((n,t)=>n+t.cash+(t.household?.cash||0),0)+s.citizens.reduce((n,p)=>n+p.cash,0);
function enable(s){
  if(active(s))return false;
  const openingMoney=money(s);
  s.version=5;
  s.fiscal={profile,openingMoney,enabledTurn:s.turn};
  for(const t of s.towns){
    const cash=Math.floor(t.cash/4);t.cash-=cash;
    t.household={cash,wage:1,payroll:0,purchases:0,contracts:0,maintenance:0,last:null};
  }
  return true;
}
function policy(s,t,wage){if(!active(s)||!t||!Number.isInteger(wage)||wage<0||wage>3)return false;t.household.wage=wage;return true;}
// Payer has already been debited. Legacy mode intentionally retains its sinks.
function construction(s,towns,amount){
  if(!active(s))return;
  const share=Math.floor(amount/towns.length),extra=amount%towns.length;
  towns.forEach((t,i)=>{const n=share+(i<extra?1:0);t.household.cash+=n;t.household.contracts+=n;});
}
function maintenance(s,ts){
  if(!active(s))return;
  const pay=(carrier,t)=>{if(s[carrier]>0){s[carrier]--;t.household.cash++;t.household.maintenance++;}};
  for(const r of s.routes){const a=ts.find(t=>t.id===r.a),b=ts.find(t=>t.id===r.b);if(a&&b){pay('rail',a);pay('rail',b);}}
  if(s.gate&&ts.length)pay('merchant',ts[0]);
}
function householdWeek(s,t,people,food,coal){
  const h=t.household;
  const actual=s.labour?.profile==='labour/1'?t.labour.last:null;
  const workers=actual?Object.values(actual.hired).reduce((a,b)=>a+b,0):Math.min(Math.max(0,t.pop-people),4*Object.values(t.industry).reduce((a,b)=>a+b,0));
  const payroll=actual?actual.payroll:Math.min(t.cash,workers*h.wage);
  if(!actual){t.cash-=payroll;h.cash+=payroll;h.payroll+=payroll;}
  // Anonymous residents pay one unit per commodity. Food takes precedence over fuel.
  const bought={};
  for(const [g,needed] of [['food',food],['coal',coal]]){
    const q=Math.min(needed,t.stock[g],h.cash);t.stock[g]-=q;h.cash-=q;t.cash+=q;h.purchases+=q;bought[g]=q;
  }
  h.last={workers,payroll,food:bought.food,foodNeeded:food,coal:bought.coal,coalNeeded:coal};
  return bought.food===food&&bought.coal===coal;
}
function report(s){
  return {seq:s.seq,profile:active(s)?profile:'legacy/1',money:money(s),openingMoney:active(s)?s.fiscal.openingMoney:null,
    enabledTurn:active(s)?s.fiscal.enabledTurn:null,...(business.active(s)?{businessCash:business.balance(s)}:{}),rail:s.rail,merchant:s.merchant,...(shipments.active(s)?{shipmentEscrow:shipments.escrow(s)}:{}),
    towns:s.towns.map(t=>({id:t.id,name:t.name,world:t.world,treasury:t.cash,citizens:s.citizens.filter(p=>p.town===t.id).reduce((n,p)=>n+p.cash,0),household:t.household||null}))};
}
module.exports={active,enable,policy,construction,maintenance,householdWeek,report,money,profile};
