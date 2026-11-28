'use strict';
// Optional local private freight: a carrier posts revocable terms on an existing line.
const shipments=require('./shipments'),carriage=require('./carriage');
const profile='private-freight/1';
const active=s=>s.freight?.profile===profile||carriage.active(s);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const towns=(s,a,b)=>[s.towns.find(t=>t.id===a),s.towns.find(t=>t.id===b)];
const line=(s,a,b)=>s.routes.find(r=>(r.a===a&&r.b===b)||(r.a===b&&r.b===a));
const week=(s,a)=>s.worlds.find(w=>w.id===s.towns.find(t=>t.id===a)?.world)?.week;
const policy=(s,a,b)=>active(s)?s.freight.lines.find(r=>(r.a===a&&r.b===b)||(r.a===b&&r.b===a)):undefined;
function enable(s){if(active(s)||s.market?.profile!=='peer-market/1')return false;s.version=10;s.freight={profile,enabledTurn:s.turn,lines:[]};return true;}
function valid(s){if(!active(s)||!integer(s.freight.enabledTurn,0,s.turn)||!Array.isArray(s.freight.lines))return false;const seen=new Set();for(const p of s.freight.lines){const r=line(s,p.a,p.b),[a,b]=towns(s,p.a,p.b);if(!r||!a||!b||a.world!==b.world||a===b||seen.has(r)||typeof p.id!=='string'||!p.id||typeof p.open!=='boolean'||!integer(p.fee,1,99)||!integer(p.capacity,1,12)||!integer(p.week,0,week(s,p.a))||!integer(p.used,0,12))return false;seen.add(r);}return carriage.valid(s)&&s.business.accounts.every(b=>!b.listing||b.listing.remote===undefined||typeof b.listing.remote==='boolean');}
const used=(s,p)=>p.week===week(s,p.a)?p.used:0;
function quote(s,a,b){const p=policy(s,a,b);if(!p||!p.open)return null;return {id:p.id,fee:p.fee,available:Math.max(0,p.capacity-used(s,p))};}
function command(s,c,emit){if(!active(s))return false;if(c.type==='set-work-schedule')return carriage.command(s,c,emit);const r=line(s,c.a,c.b);const [a,b]=towns(s,c.a,c.b);if(!r||!a||!b||a.world!==b.world)return false;let p=policy(s,c.a,c.b);
 if(['post-work','accept-work','quit-work','withdraw-work'].includes(c.type))return carriage.command(s,c,emit);
 if(c.type==='offer'&&(shipments.active(s)?c.shipmentDelay===shipments.delay:c.shipmentDelay===undefined)&&integer(c.fee,Math.max(1,p?.work?.wage??1),99)&&integer(c.capacity,1,12)){const u=p?used(s,p):0;if(!p){p={a:r.a,b:r.b};s.freight.lines.push(p);}Object.assign(p,{id:c.id,open:true,fee:c.fee,capacity:c.capacity,week:week(s,p.a),used:u});emit(s,'freight.offered',{...p});return true;}
 if(c.type==='close'&&p?.open){p.open=false;emit(s,'freight.closed',{a:p.a,b:p.b,id:p.id});return true;}return false;}
// Call only after the complete buyer/seller transaction has been validated.
function reserve(s,a,b,q){const p=policy(s,a,b),w=week(s,a);p.used=used(s,p)+q;p.week=w;}
function carry(s,a,b,q,emit,data){const p=policy(s,a,b);reserve(s,a,b,q);carriage.pay(s,carriage.snapshot(s,a,b,q),q,p.fee*q,emit,{from:a,to:b,quote:p.id});emit(s,'freight.delivered',{from:a,to:b,quantity:q,fee:p.fee*q,quote:p.id,...data});}
function report(s){return {seq:s.seq,profile:active(s)?profile:null,eligible:s.market?.profile==='peer-market/1',rail:s.rail,carriage:{profile:carriage.profile,active:carriage.active(s),scheduleProfile:carriage.scheduleProfile,people:s.citizens.map(p=>({id:p.id,name:p.name,town:p.town,controlled:p.controlled,schedule:carriage.report(s,p.id),earned:s.events.filter(e=>e.type==='carriage.paid'&&e.data.citizen===p.id).reduce((n,e)=>n+e.data.wage,0)}))},...(shipments.active(s)?{shipmentDelay:shipments.delay}:{}),lines:s.routes.map(r=>({a:r.a,b:r.b,publicGood:r.good,policy:policy(s,r.a,r.b)?{...policy(s,r.a,r.b),used:used(s,policy(s,r.a,r.b)),available:quote(s,r.a,r.b)?.available??0}:null})),towns:s.towns.map(t=>({id:t.id,name:t.name}))};}
module.exports={profile,active,enable,valid,quote,command,reserve,carry,report};
