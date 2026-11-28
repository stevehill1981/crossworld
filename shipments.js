'use strict';
// Local, irrevocable carriage contracts. No network or federation assumptions.
const border=require('./private_border'),carriage=require('./carriage');
const profile='shipment-contracts/1',delay=2,limit=24;
const active=s=>s.shipments?.profile===profile;
const pending=s=>active(s)?s.shipments.contracts.filter(c=>c.status==='in-transit'):[];
const account=(s,id)=>s.business?.accounts.find(b=>b.owner===id);
const world=(s,town)=>s.worlds.find(w=>w.id===s.towns.find(t=>t.id===town)?.world);
const inbound=(s,id,good)=>border.reserved(s,id,good)+pending(s).filter(c=>c.buyer===id&&c.good===good).reduce((n,c)=>n+c.quantity,0);
const encumbered=(s,id)=>border.encumbered(s,id)||pending(s).some(c=>c.buyer===id||c.seller===id);
const escrow=s=>pending(s).reduce((n,c)=>n+c.amount+c.fee,0);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function enable(s){if(active(s)||!(s.freight?.profile==='private-freight/1'||carriage.active(s)))return false;s.version=11;s.shipments={profile,enabledTurn:s.turn,contracts:[]};
 // Existing standing terms were offered for immediate settlement, not delayed payment.
 for(const b of s.business.accounts)if(b.listing?.remote)delete b.listing.remote;
 for(const p of s.freight.lines)p.open=false;
 return true;}
function valid(s){if(!active(s)||!integer(s.shipments.enabledTurn,0,s.turn)||!Array.isArray(s.shipments.contracts))return false;
 const ids=new Set();for(const c of s.shipments.contracts){const w=world(s,c.from),buyer=account(s,c.buyer),seller=account(s,c.seller);
 if(!w||world(s,c.to)!==w||c.world!==w.id||c.from===c.to||c.buyer===c.seller||typeof c.buyer!=='string'||typeof c.seller!=='string'||!s.citizens.some(p=>p.id===c.buyer)||!s.citizens.some(p=>p.id===c.seller)||!s.routes.some(r=>(r.a===c.from&&r.b===c.to)||(r.b===c.from&&r.a===c.to))||typeof c.id!=='string'||!c.id||ids.has(c.id)||!['coal','tools'].includes(c.good)||!integer(c.quantity,1,12)||!integer(c.unitPrice,1,99)||!integer(c.unitFee,1,99)||c.amount!==c.quantity*c.unitPrice||c.fee!==c.quantity*c.unitFee||typeof c.quote!=='string'||!c.quote||typeof c.listing!=='string'||!c.listing||!integer(c.bookedWeek,0,w.week)||c.dueWeek!==c.bookedWeek+delay)return false;
 if(!carriage.validSnapshot(s,c))return false;
 if(c.status==='in-transit'){if(c.dueWeek<=w.week||c.deliveredWeek!==null||buyer?.town!==c.to||seller?.town!==c.from)return false;}else if(c.status==='delivered'){if(c.deliveredWeek!==c.dueWeek||c.deliveredWeek>w.week)return false;}else return false;ids.add(c.id);
 }return s.business.accounts.every(b=>['coal','tools'].every(g=>b[g]+inbound(s,b.owner,g)<=limit));}
// Caller has validated all terms, debited buyer, removed seller stock and reserved carrier capacity.
function book(s,b,seller,l,q,quantity,emit,mode){const w=world(s,seller.town);const c={id:`shipment:${s.seq+1}`,world:w.id,from:seller.town,to:b.town,buyer:b.owner,seller:seller.owner,good:l.good,quantity,unitPrice:l.unitPrice,unitFee:q.fee,amount:quantity*l.unitPrice,fee:quantity*q.fee,listing:l.id,quote:q.id,bookedWeek:w.week,dueWeek:w.week+delay,status:'in-transit',deliveredWeek:null,...(carriage.snapshot(s,seller.town,b.town,quantity)||{})};s.shipments.contracts.push(c);emit(s,'shipment.booked',{...c,mode});}
function settle(s,w,emit){for(const c of pending(s).filter(c=>c.world===w.id&&c.dueWeek===w.week)){const b=account(s,c.buyer),seller=account(s,c.seller);if(!b||!seller||b[c.good]+c.quantity>limit)throw Error('Invalid shipment reservation');b[c.good]+=c.quantity;seller.cash+=c.amount;seller.revenue+=c.amount;carriage.pay(s,c.worker?c:null,c.quantity,c.fee,emit,{from:c.from,to:c.to,shipment:c.id,quote:c.quote});c.status='delivered';c.deliveredWeek=w.week;emit(s,'shipment.delivered',{...c});}}
function report(s){return {seq:s.seq,profile:active(s)?profile:null,eligible:s.freight?.profile==='private-freight/1'||carriage.active(s),delayWeeks:delay,escrow:escrow(s),contracts:active(s)?s.shipments.contracts:[],worlds:s.worlds.map(w=>({id:w.id,week:w.week})),towns:s.towns.map(t=>({id:t.id,name:t.name})),people:s.citizens.map(p=>({id:p.id,name:p.name}))};}
module.exports={profile,delay,active,pending,enable,valid,inbound,encumbered,escrow,book,settle,report};
