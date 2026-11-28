'use strict';
// One local, voluntary piecework contract per workshop; no new currency or stock.
const labour=require('./labour'),business=require('./business');
const profile='employment/1';
const active=s=>s.employment?.profile===profile;
const offers=s=>active(s)?s.employment.offers:[];
const owned=(s,p)=>offers(s).find(o=>o.owner===p.id);
const employed=(s,p)=>offers(s).find(o=>o.worker===p.id);
const person=(s,id)=>s.citizens.find(p=>p.id===id);
function enable(s){if(!labour.active(s)||active(s))return false;s.version=7;s.employment={profile,enabledTurn:s.turn,offers:[]};return true;}
function valid(s){
 const os=s.employment?.offers;
 if(!active(s)||!Array.isArray(os))return false;
 const owners=new Set(),workers=new Set();
 for(const o of os){
  const p=person(s,o.owner),q=person(s,o.worker);
  if(!p||owners.has(o.owner)||p.workshop!==o.town||p.town!==o.town||!Number.isInteger(o.wage)||o.wage<1||o.wage>9||!Number.isSafeInteger(o.batches)||o.batches<0||!Number.isSafeInteger(o.paid)||o.paid<0)return false;
  owners.add(o.owner);
  if(o.worker!==null){if(!q||q===p||q.town!==o.town||q.workshop!==null||workers.has(o.worker))return false;workers.add(o.worker);}
 }
 return true;
}
function leave(s,o,reason,emit){if(o.worker===null)return;emit(s,'employment.ended',{owner:o.owner,citizen:o.worker,town:o.town,reason});o.worker=null;o.last=null;}
function withdraw(s,o,reason,emit){leave(s,o,reason,emit);s.employment.offers.splice(s.employment.offers.indexOf(o),1);emit(s,'employment.withdrawn',{owner:o.owner,town:o.town,reason});}
function moved(s,p,emit){const o=owned(s,p),e=employed(s,p);if(o)withdraw(s,o,'owner-relocated',emit);if(e)leave(s,e,'worker-relocated',emit);}
function closed(s,p,emit){const o=owned(s,p);if(o)withdraw(s,o,'workshop-closed',emit);}
function accept(s,o,p,mode,emit){if(!o||o.worker!==null||o.owner===p.id||o.town!==p.town||p.workshop!==null||employed(s,p))return false;o.worker=p.id;o.last=null;emit(s,'employment.accepted',{owner:o.owner,citizen:p.id,town:o.town,wage:o.wage,mode});return true;}
function command(s,c,p,emit){
 if(!active(s)||!p?.controlled)return false;
 const o=owned(s,p),e=employed(s,p);
 if(c.type==='post-job'&&!o&&business.account(s,p)?.specialty!=='shop'&&p.workshop===p.town&&Number.isInteger(c.wage)&&c.wage>=1&&c.wage<=9){offers(s).push({owner:p.id,town:p.town,wage:c.wage,worker:null,batches:0,paid:0,last:null});emit(s,'employment.posted',{owner:p.id,town:p.town,wage:c.wage});return true;}
 if(c.type==='withdraw-job'&&o){withdraw(s,o,'owner-withdrew',emit);return true;}
 if(c.type==='accept-job')return accept(s,offers(s).find(o=>o.owner===c.owner),p,'player',emit);
 if(c.type==='quit-job'&&e){leave(s,e,'worker-quit',emit);return true;}
 return false;
}
function viable(s,o,t,quote){const p=person(s,o.owner),q=quote(s,t);if(business.active(s))return business.viable(s,p,o.wage);return q.canSupply&&q.canBuy&&q.margin>=o.wage&&p.cash>=q.coalPrice+o.wage;}
function week(s,t,w,people,quote,wages,emit){
 if(!active(s))return;
 const local=offers(s).filter(o=>o.town===t.id);
 const alternative=()=>Math.max(0,...Object.keys(wages).filter(g=>t.industry[g]>0&&t.cash>=wages[g]).map(g=>wages[g]));
 // Uncontrolled residents may leave unproductive or inferior work. Controlled workers decide for themselves.
 for(const o of local){const p=person(s,o.worker);if(p&&!p.controlled&&(!viable(s,o,t,quote)||o.wage<alternative()))leave(s,o,'autonomous-better-option',emit);}
 const offset=w.week%Math.max(1,people.length);
 for(const p of [...people.slice(offset),...people.slice(0,offset)]){
  if(p.controlled||p.job!=='auto'||p.workshop!==null||employed(s,p))continue;
  const best=local.filter(o=>o.owner!==p.id&&o.worker===null&&o.wage>alternative()&&viable(s,o,t,quote)).sort((a,b)=>b.wage-a.wage||a.owner.localeCompare(b.owner))[0];
  if(best)accept(s,best,p,'autonomous',emit);
 }
 // Requote each batch; offers compete for the same real stock and cash.
 for(const o of local){
  const worker=person(s,o.worker);if(!worker)continue;
  const owner=person(s,o.owner),q=quote(s,t);
  if(!viable(s,o,t,quote)){o.last={week:w.week,worker:worker.id,produced:0,wage:0,profit:0};emit(s,'employment.idle',{owner:owner.id,citizen:worker.id,town:t.id,reason:'unfunded-or-unprofitable'});continue;}
  if(business.active(s)){business.batch(s,owner,worker,o.wage,emit);o.batches++;o.paid+=o.wage;o.last={week:w.week,worker:worker.id,produced:2,...(business.account(s,owner).specialty==='mine'?{good:'coal'}:{}),wage:o.wage,profit:null};continue;}
  const profit=q.margin-o.wage;
  owner.cash+=profit;t.cash-=q.margin;worker.cash+=o.wage;t.stock.coal--;t.stock.tools+=2;
  worker.worked++;worker.lastJob='employee';owner.businessWeeks++;owner.businessProfit+=profit;o.batches++;o.paid+=o.wage;
  o.last={week:w.week,worker:worker.id,produced:2,wage:o.wage,profit};
  emit(s,'employment.batch',{owner:owner.id,citizen:worker.id,town:t.id,coal:1,tools:2,inputCost:q.coalPrice,sales:2*q.toolPrice,wage:o.wage,profit});
 }
}
function report(s,quote){return {seq:s.seq,profile:active(s)?profile:null,eligible:labour.active(s),enabledTurn:s.employment?.enabledTurn??null,people:s.citizens.map(p=>({id:p.id,name:p.name,town:p.town,controlled:p.controlled,workshop:p.workshop,cash:p.cash,job:p.job,lastJob:p.lastJob})),towns:s.towns.map(t=>({id:t.id,name:t.name,...quote(s,t)})),offers:offers(s),...(business.active(s)?{businessProfile:business.profile,accounts:business.accounts(s)}:{})};}
module.exports={profile,active,enable,valid,owned,employed,moved,closed,command,week,report};
