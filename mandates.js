'use strict';
// Local delegation only. No mandate or business identity is sent on the federation wire.
const crypto=require('node:crypto'),border=require('./private_border');
const profile='crossworld-trade-mandates/1',surplusProfile='crossworld-surplus-mandates/1';
const expiryProfile='crossworld-offer-expiry/1';
const expiring=m=>Object.hasOwn(m,'offerLifetime');
const surplus=m=>Object.hasOwn(m,'batchLimit')||Object.hasOwn(m,'importTarget');
const onDemand=m=>m.onDemand===true;
const wildcard=m=>onDemand(m)&&m.peer==='*'&&m.remoteTown==='*';
const batchLimit=m=>surplus(m)?m.batchLimit:1;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const peerId=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const townId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
const range=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const good=x=>['coal','tools'].includes(x);
const list=s=>s.mandates?.entries||[];
const account=(s,id)=>s.business?.accounts.find(b=>b.owner===id);
const person=(s,id)=>s.citizens.find(p=>p.id===id);
const enabled=s=>!!s.federation&&s.shipments?.profile==='shipment-contracts/1';
const pending=(s,id)=>Object.values(s.federation?.transfers||{}).some(r=>r.privateOwner===id&&['offered','accepted'].includes(r.status));
const assert=(x,msg)=>{if(!x)throw Error(msg);};
function terms(m){return uuid(m.id)&&townId(m.owner)&&(wildcard(m)||(peerId(m.peer)&&townId(m.remoteTown)))&&townId(m.localTown)&&good(m.giveGood)&&good(m.wantGood)&&m.giveGood!==m.wantGood&&range(m.giveQuantity,1,12)&&range(m.wantQuantity,1,12)&&range(m.maxLots,1,12)&&range(m.keep,0,24)&&m.keep+m.giveQuantity<=24&&(!expiring(m)||range(m.offerLifetime,1,12))&&(!Object.hasOwn(m,'onDemand')||(onDemand(m)&&surplus(m)))&&(!surplus(m)||(range(m.batchLimit,1,12)&&range(m.importTarget,m.wantQuantity,24)&&m.batchLimit*m.giveQuantity<=12&&m.batchLimit*m.wantQuantity<=12&&m.keep+m.batchLimit*m.giveQuantity<=24));}
function fields(c){return {id:c.id,owner:c.owner,peer:c.peer,localTown:c.localTown,remoteTown:c.remoteTown,giveGood:c.giveGood,wantGood:c.wantGood,giveQuantity:c.giveQuantity,wantQuantity:c.wantQuantity,maxLots:c.maxLots,keep:c.keep,...(expiring(c)?{offerLifetime:c.offerLifetime}:{}),...(surplus(c)?{batchLimit:c.batchLimit,importTarget:c.importTarget}:{}),...(Object.hasOwn(c,'onDemand')?{onDemand:c.onDemand}:{})};}
function emit(s,type,data){s.events.push({seq:++s.seq,turn:s.turn,type:'mandate.'+type,data});}
function create(s,who,c){
 assert(enabled(s)&&s.federation.authority===who.authority,'requires federated shipment economy');
 const m=fields(c);assert(terms(m),'invalid mandate terms');
 const old=list(s).find(x=>x.id===m.id);
 if(old){assert(JSON.stringify(fields(old))===JSON.stringify(m),'mandate ID reused');return {ok:true,mandate:old};}
 assert(person(s,m.owner)?.controlled&&account(s,m.owner)?.town===m.localTown,'controlled business required');
 assert(wildcard(m)?who.peers.size>0:who.peers.has(m.peer),'untrusted authority');
 assert(!list(s).some(x=>x.owner===m.owner&&!x.revoked&&x.offers.length<x.maxLots),'one active mandate per business');
 s.mandates??={profile,entries:[]};s.version=Math.max(s.version,expiring(m)?21:onDemand(m)?20:surplus(m)?19:13);
 const entry={...m,createdTurn:s.turn,revoked:false,offers:[]};s.mandates.entries.push(entry);emit(s,'created',{id:m.id,owner:m.owner});return {ok:true,mandate:entry};
}
function revoke(s,id,reason='owner'){
 const m=list(s).find(x=>x.id===id);assert(m,'unknown mandate');
 if(reason==='owner')assert(person(s,m.owner)?.controlled,'take control of the owner to revoke');
 if(!m.revoked){m.revoked=true;emit(s,'revoked',{id,reason});}return {ok:true,mandate:m};
}
function close(s,owner){for(const m of list(s))if(m.owner===owner&&!m.revoked)revoke(s,m.id,'business-closed');}
// Incoming stock and refund reservations are local facts, not claims by a peer.
function importRoom(s,m,b){
 const inbound=(s.shipments?.contracts||[]).filter(c=>c.status==='in-transit'&&c.buyer===m.owner&&c.good===m.wantGood).reduce((n,c)=>n+c.quantity,0);
 return Math.max(0,(surplus(m)?m.importTarget:24)-b[m.wantGood]-border.reserved(s,m.owner,m.wantGood)-inbound);
}
function plan(s,who,m){
 const no=reason=>({readiness:reason,batches:0});
 if(m.revoked)return no('revoked');if(m.offers.length>=m.maxLots)return no('budget exhausted');
 if(!(wildcard(m)?who?.peers.size>0:who?.peers.has(m.peer)))return no('peer not trusted');
 const b=account(s,m.owner);if(!b||b.town!==m.localTown)return no('business unavailable');
 if(pending(s,m.owner))return no('awaiting settlement');
 if(s.turn<=m.createdTurn||m.offers.some(o=>o.turn===s.turn))return no('next local turn');
 const available=Math.floor((b[m.giveGood]-m.keep)/m.giveQuantity);
 if(available<1)return no('insufficient export stock above reserve');
 const room=Math.floor(importRoom(s,m,b)/m.wantQuantity);
 if(room<1)return no(surplus(m)?'import target reached or lot too large':'insufficient import storage');
 return {readiness:'ready',batches:Math.min(batchLimit(m),available,room)};
}
function issue(s,who,m,batches,peer=m.peer,remoteTown=m.remoteTown,request,requestHash){
 const result=require('./federation').apply(s,who,{action:'offer',id:crypto.randomUUID(),peer,privateOwner:m.owner,give:{town:m.localTown,good:m.giveGood,quantity:m.giveQuantity*batches},want:{town:remoteTown,good:m.wantGood,quantity:m.wantQuantity*batches}},m.owner);
 m.offers.push({transfer:result.transfer,turn:s.turn,...(request?{request,requestHash}: {})});emit(s,'offered',{id:m.id,transfer:result.transfer});return result;
}
// Compare demand at the seller, not at the relay. A lot has fixed terms under
// each owner's mandate, so maximizing feasible lots maximizes authorized imports.
const maxRequests=4;
function inspect(s,who,message){
 const d=require('./demand').verify(who,message),key=d.buyer+':'+d.id,hash=crypto.createHash('sha256').update(message.payload).digest('hex');
 for(const m of list(s))for(const o of m.offers)if(o.request===key){assert(o.requestHash===hash,'demand ID reused with different terms');const r=s.federation.transfers[o.transfer];return {d,key,hash,result:{ok:true,status:r.status,transfer:o.transfer}};}
 return {d,key,hash};
}
function feasible(s,who,m,d){
 if(!onDemand(m)||(!wildcard(m)&&(m.peer!==d.buyer||m.remoteTown!==d.buyerTown))||(d.sellerTown!=='*'&&m.localTown!==d.sellerTown)||m.giveGood!==d.importGood||m.wantGood!==d.exportGood)return 0;
 const p=plan(s,who,m);if(p.readiness!=='ready')return 0;
 const n=Math.min(p.batches,Math.floor(d.maxImport/m.giveQuantity),Math.floor(d.maxExport/m.wantQuantity));
 return n*m.giveQuantity>=d.minImport?n:0;
}
function respondBatch(s,who,messages){
 assert(enabled(s)&&s.federation.authority===who.authority,'requires federated shipment economy');
 assert(Array.isArray(messages)&&messages.length>=1&&messages.length<=maxRequests,'invalid demand batch size');
 // Validate the entire batch before reserving any stock. Even duplicate IDs
 // with identical contents are rejected, so one result maps to one request.
 const rows=messages.map(message=>inspect(s,who,message));
 assert(new Set(rows.map(r=>r.key)).size===rows.length,'duplicate demand ID in batch');
 for(const m of list(s)){
  const candidates=rows.filter(r=>!r.result).map(r=>({r,n:feasible(s,who,m,r.d)})).filter(c=>c.n>0);
  candidates.sort((a,b)=>b.n-a.n||(a.r.key<b.r.key?-1:a.r.key>b.r.key?1:0));
  if(!candidates.length)continue;
  const {r,n}=candidates[0];r.result=issue(s,who,m,n,r.d.buyer,r.d.buyerTown,r.key,r.hash);
 }
 return {ok:true,results:rows.map(r=>({request:r.key,...(r.result||{ok:true,status:'no-match'})}))};
}
function respond(s,who,message){
 const {request,...result}=respondBatch(s,who,[message]).results[0];return result;
}
function tick(s,who){
 if(!enabled(s))return;
 // A local deadline is a delegation to issue the ordinary signed seller
 // cancellation. Never time out a buyer reservation or an already committed sale.
 for(const m of list(s))if(expiring(m))for(const o of m.offers){
  const r=s.federation.transfers[o.transfer];
  if(r.status==='offered'&&s.turn-o.turn>=m.offerLifetime){
   require('./federation').apply(s,who,{action:'cancel',transfer:o.transfer});
   emit(s,'expired',{id:m.id,transfer:o.transfer,deadline:o.turn+m.offerLifetime});
  }
 }
 for(const m of list(s)){
  if(onDemand(m))continue;
  const {readiness,batches}=plan(s,who,m);if(readiness!=='ready')continue;
  issue(s,who,m,batches);
 }
}
// Reserve enough stock from automatic municipal forge sales for the next useful
// offer. This does not lock stock against voluntary manual sales or local market fills.
function exportFloor(s,owner,good){const m=list(s).find(x=>x.owner===owner&&!x.revoked&&x.offers.length<x.maxLots&&x.giveGood===good);if(!m)return 0;const b=account(s,owner);const n=surplus(m)&&b?Math.min(batchLimit(m),Math.floor(importRoom(s,m,b)/m.wantQuantity)):1;return n?m.keep+n*m.giveQuantity:0;}
function valid(s){
 if((s.version===21)!==list(s).some(expiring))return false;
 if(s.version===19&&s.mandates===undefined)return false;
 if(s.version!==13&&(![14,15,16,17,18,19,20,21].includes(s.version)||s.mandates===undefined))return s.mandates===undefined;
 if(!enabled(s)||s.mandates?.profile!==profile||!Array.isArray(s.mandates.entries)||!s.mandates.entries.length)return false;
 if(s.version<20&&(s.version===19)!==list(s).some(surplus))return false;
 const ids=new Set(),active=new Set(),used=new Set(),requests=new Set();
 for(const m of list(s)){
  if(!terms(m)||ids.has(m.id)||m.peer===s.federation.authority||!person(s,m.owner)||!s.towns.some(t=>t.id===m.localTown)||typeof m.revoked!=='boolean'||!range(m.createdTurn,0,s.turn)||!Array.isArray(m.offers)||m.offers.length>m.maxLots)return false;
  ids.add(m.id);
  if(!m.revoked){if(account(s,m.owner)?.town!==m.localTown)return false;if(m.offers.length<m.maxLots){if(active.has(m.owner))return false;active.add(m.owner);}}
  let turn=m.createdTurn;
  for(const o of m.offers){const r=s.federation.transfers[o.transfer],t=r?.terms;
   if(!range(o.turn,turn+1,s.turn)||used.has(o.transfer)||r?.privateOwner!==m.owner||t?.seller!==s.federation.authority||(!wildcard(m)&&t.buyer!==m.peer)||t.give.town!==m.localTown||t.give.good!==m.giveGood||(!range(t.give.quantity/m.giveQuantity,1,batchLimit(m)))||(!wildcard(m)&&t.want.town!==m.remoteTown)||t.want.good!==m.wantGood||t.want.quantity*m.giveQuantity!==t.give.quantity*m.wantQuantity)return false;
   if(expiring(m)&&r.status==='offered'&&s.turn-o.turn>=m.offerLifetime)return false;
   if(onDemand(m)){if(typeof o.request!=='string'||!o.request.startsWith(t.buyer+':')||!peerId(o.request.split(':')[1])||o.request.split(':').length!==2||!peerId(o.requestHash)||requests.has(o.request))return false;requests.add(o.request);}else if(Object.hasOwn(o,'request')||Object.hasOwn(o,'requestHash'))return false;
   turn=o.turn;used.add(o.transfer);
  }
 }
 return true;
}
function report(s,who){return {profile,enabled:enabled(s),entries:list(s).map(m=>({...m,...(expiring(m)?{offers:m.offers.map(o=>({...o,deadline:o.turn+m.offerLifetime,status:s.federation.transfers[o.transfer].status}))}:{}),remainingLots:m.maxLots-m.offers.length,readiness:onDemand(m)&&plan(s,who,m).readiness==='ready'?'waiting for signed demand':plan(s,who,m).readiness,...(surplus(m)?{plannedBatches:plan(s,who,m).batches}:{} )}))};}
module.exports={expiryProfile,respond,respondBatch,maxRequests,profile,surplusProfile,create,revoke,close,tick,exportFloor,valid,report};
