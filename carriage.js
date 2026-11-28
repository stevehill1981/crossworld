'use strict';
// Optional part-time carriage work, paid from private freight receipts, not new money.
const storageProfile='private-freight-worker/1',profile='crossworld-carriage-work/1';
const scheduleStorage='private-freight-worker-schedule/1',scheduleProfile='crossworld-carriage-schedule/1';
const scheduled=s=>s.freight?.profile===scheduleStorage;
const active=s=>s.freight?.profile===storageProfile||scheduled(s);
const policies=s=>scheduled(s)?s.freight.schedules:[];
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const person=(s,id)=>s.citizens.find(p=>p.id===id);
const present=(p,r)=>!!p&&(p.town===r.a||p.town===r.b);
const route=(s,a,b)=>s.freight?.lines.find(r=>(r.a===a&&r.b===b)||(r.a===b&&r.b===a));
const world=(s,town)=>s.worlds.find(w=>w.id===s.towns.find(t=>t.id===town)?.world);
const schedule=(s,id)=>policies(s).find(x=>x.citizen===id);
const used=(s,x)=>x.week===world(s,person(s,x.citizen).town).week?x.used:0;
function configure(s,c,emit){
 const p=person(s,c.citizen);if(!p?.controlled||typeof c.enabled!=='boolean')return false;
 let x=schedule(s,p.id);
 if(c.enabled){if(!integer(c.minWage,1,99)||!integer(c.maxUnits,1,12))return false;}
 else if(!x)return false;
 if(!scheduled(s)){s.freight.profile=scheduleStorage;s.freight.schedules=[];}
 if(!x){x={citizen:p.id,week:world(s,p.town).week,used:0};s.freight.schedules.push(x);}
 if(c.enabled)Object.assign(x,{enabled:true,minWage:c.minWage,maxUnits:c.maxUnits});else{x.enabled=false;for(const r of s.freight.lines)if(r.work?.worker===p.id&&r.work.auto){r.work.worker=null;delete r.work.auto;}}
 emit(s,'carriage.schedule-set',{...x});return true;
}
// Only explicitly authorized, released residents seek work. Re-evaluate vacancies
// once per local week, without displacing manually accepted jobs.
function week(s,w,emit){
 if(!scheduled(s))return;
 const lines=s.freight.lines.filter(r=>world(s,r.a)===w);
 for(const r of lines){const p=person(s,r.work?.worker);if(r.work?.auto&&p&&!p.controlled){r.work.worker=null;delete r.work.auto;}}
 const eligible=policies(s).filter(x=>x.enabled&&world(s,person(s,x.citizen).town)===w&&!person(s,x.citizen).controlled).sort((a,b)=>a.citizen.localeCompare(b.citizen));
 const offset=w.week%Math.max(1,eligible.length);
 for(const x of [...eligible.slice(offset),...eligible.slice(0,offset)]){
  const p=person(s,x.citizen);if(s.freight.lines.some(r=>r.work?.worker===p.id)||used(s,x)>=x.maxUnits)continue;
  const r=lines.filter(r=>r.open&&r.work?.worker===null&&r.work.wage>=x.minWage&&present(p,r)&&(r.week!==w.week||r.used<r.capacity)).sort((a,b)=>b.work.wage-a.work.wage||a.work.id.localeCompare(b.work.id))[0];
  if(r){r.work.worker=p.id;r.work.auto=true;emit(s,'carriage.auto-assigned',{citizen:p.id,a:r.a,b:r.b,offer:r.work.id,wage:r.work.wage,week:w.week});}
 }
}
function command(s,c,emit){
 if(c.type==='set-work-schedule')return configure(s,c,emit);
 const r=route(s,c.a,c.b);if(!r)return false;
 const p=person(s,c.citizen);
 if(c.type==='post-work'){
  if(!r.open||r.work||!integer(c.wage,1,r.fee))return false;
  if(!scheduled(s))s.freight.profile=storageProfile;r.work={id:c.id,wage:c.wage,worker:null};
 }else if(c.type==='accept-work'){
  if(!active(s)||!r.open||!r.work||r.work.worker!==null||c.offer!==r.work.id||!p?.controlled||!present(p,r)||s.freight.lines.some(x=>x.work?.worker===p.id))return false;
  r.work.worker=p.id;
 }else if(c.type==='quit-work'){
  if(!active(s)||!p?.controlled||r.work?.worker!==p.id)return false;
  r.work.worker=null;delete r.work.auto;
 }else if(c.type==='withdraw-work'){
  if(!active(s)||!r.work)return false;delete r.work;
 }else return false;
 emit(s,'carriage.'+c.type,{a:r.a,b:r.b,work:r.work?{...r.work}:null,...(p?{citizen:p.id}:{})});return true;
}
function valid(s){
 if(scheduled(s)){if(!Array.isArray(s.freight.schedules))return false;const ids=new Set();for(const x of s.freight.schedules){const p=person(s,x?.citizen);if(!p||ids.has(p.id)||typeof x.enabled!=='boolean'||!integer(x.minWage,1,99)||!integer(x.maxUnits,1,12)||!integer(x.week,0,world(s,p.town).week)||!integer(x.used,0,12))return false;ids.add(p.id);}}else if(Object.hasOwn(s.freight,'schedules'))return false;
 const seen=new Set();
 for(const r of s.freight.lines){if(!Object.hasOwn(r,'work'))continue;const w=r.work;
  if(!active(s)||!w||typeof w.id!=='string'||!w.id||!integer(w.wage,1,r.fee)||!(w.worker===null||person(s,w.worker))||seen.has(w.worker)||(Object.hasOwn(w,'auto')&&(!scheduled(s)||w.auto!==true||!schedule(s,w.worker)?.enabled)))return false;
  if(w.worker!==null)seen.add(w.worker);
 }return true;
}
function snapshot(s,a,b,quantity){const r=route(s,a,b),w=r?.work;if(!w||!present(person(s,w.worker),r))return null;
 const x=schedule(s,w.worker);if(w.auto&&x?.enabled){const n=used(s,x);if(w.wage<x.minWage||n+quantity>x.maxUnits)return null;x.week=world(s,a).week;x.used=n+quantity;}
 return {worker:w.worker,unitWage:w.wage,workOffer:w.id};
}
function report(s,id){const x=schedule(s,id);return x?{...x,used:used(s,x),week:world(s,person(s,id).town).week}:null;}
function validSnapshot(s,c){const keys=['worker','unitWage','workOffer'];if(!keys.some(k=>Object.hasOwn(c,k)))return true;
 return active(s)&&!!person(s,c.worker)&&integer(c.unitWage,1,c.unitFee)&&typeof c.workOffer==='string'&&!!c.workOffer;
}
function pay(s,terms,quantity,fee,emit,data){
 const amount=terms?terms.unitWage*quantity:0;
 if(amount>fee||amount<0)throw Error('Invalid carriage wage');
 s.rail+=fee-amount;
 if(amount){const p=person(s,terms.worker);if(!p)throw Error('Missing carriage worker');p.cash+=amount;emit(s,'carriage.paid',{citizen:p.id,quantity,wage:amount,unitWage:terms.unitWage,offer:terms.workOffer,...data});}
}
module.exports={storageProfile,profile,scheduleProfile,active,command,valid,snapshot,validSnapshot,pay,week,report};
