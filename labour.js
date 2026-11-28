'use strict';
// Optional extension to circular/1. Jobs consume actual labour and municipal cash.
const fiscal=require('./fiscal');
const goods=['food','coal','tools'];
const profile='labour/1';
const active=s=>s.labour?.profile===profile;
function enable(s){
  if(!fiscal.active(s)||active(s))return false;
  s.version=6;s.labour={profile,enabledTurn:s.turn};
  for(const t of s.towns)t.labour={priority:'food',last:null};
  return true;
}
function policy(s,t,priority){
  if(!active(s)||!t||!goods.includes(priority))return false;
  t.labour.priority=priority;return true;
}
function produce(s,t,people,w){
  const h=t.household;
  const available=Math.max(0,t.pop-people.length);
  const named=Object.fromEntries(goods.map(g=>[g,people.filter(p=>p.lastJob===g).length]));
  const capacity=Object.fromEntries(goods.map(g=>[g,Math.max(0,t.industry[g]*4-named[g])]));
  const order=[t.labour.priority,...goods.filter(g=>g!==t.labour.priority)];
  const hired=Object.fromEntries(goods.map(g=>[g,0]));
  const output={...hired};let remaining=available,payroll=0;
  for(const g of order){
    // No unpaid production; a worker receives the full posted weekly wage.
    const n=h.wage===0?0:Math.min(remaining,capacity[g],Math.floor(t.cash/h.wage));
    const pay=n*h.wage;
    remaining-=n;payroll+=pay;t.cash-=pay;h.cash+=pay;h.payroll+=pay;
    hired[g]=n;output[g]=n*2;t.stock[g]+=output[g];
  }
  t.labour.last={week:w.week,available,named,capacity,hired,output,unemployed:remaining,payroll};
  return t.labour.last;
}
function report(s){return {seq:s.seq,profile:active(s)?profile:null,eligible:fiscal.active(s),enabledTurn:s.labour?.enabledTurn??null,towns:s.towns.map(t=>({id:t.id,name:t.name,world:t.world,pop:t.pop,industry:t.industry,stock:t.stock,wage:t.household?.wage??null,labour:t.labour??null}))};}
module.exports={active,enable,policy,produce,report,profile};
