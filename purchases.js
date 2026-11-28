'use strict';
// Local purchase policy. Signed GCP envelopes remain unmodified.
const border=require('./private_border');
const profile='gcp-purchase-mandates/1', shopStorageProfile='crossworld-purchase-mandates-shop/1', replenishStorageProfile='crossworld-purchase-mandates-replenish/1';
const list=s=>s.purchases?.entries||[];
const enabled=s=>!!s.federation&&s.shipments?.profile==='shipment-contracts/1';
const person=(s,id)=>s.citizens.find(p=>p.id===id);
const account=(s,id)=>s.business?.accounts.find(b=>b.owner===id);
const range=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const peer=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const good=x=>['coal','tools'].includes(x);
const assert=(x,msg)=>{if(!x)throw Error(msg);};
const targeted=m=>Object.hasOwn(m,'targetStock');
const shopRetail=m=>m.shopRetail===true;
const replenishes=m=>Object.hasOwn(m,'replenishMaxPrice');
const storageProfile=entries=>entries.some(replenishes)?replenishStorageProfile:entries.some(shopRetail)?shopStorageProfile:profile;
const adaptive=m=>Object.hasOwn(m,'planningTurns');
const reliability=m=>Object.hasOwn(m,'reliabilityPremium');
const discovery=m=>m.peer==='*'&&m.remoteTown==='*';
const overlaps=(a,b)=>a.owner===b.owner&&(discovery(a)||discovery(b)||a.peer===b.peer);
const planningWindow=4;
// Only terminal outcomes of this citizen's delegated purchases from this
// authority count. No third-party ratings, clock comparisons or timeout guesses.
function history(s,m,supplier=m.peer){
 let finished=0,unwound=0;
 for(const old of list(s))if(old.owner===m.owner){
  for(const key of old.transfers){const r=s.federation.transfers[key];
   if(r.terms.seller!==supplier)continue;
   if(r.status==='finished')finished++;else if(r.status==='unwound')unwound++;
  }
 }
 return {finished,unwound};
}
// Exact rational expected inconvenience premium, not an actual payment.
// Two zero-cancellation pseudo-observations soften the effect of one cancellation.
function score(s,m,t){
 const cost=BigInt(t.want.quantity),qty=BigInt(t.give.quantity);
 if(!reliability(m))return [cost,qty];
 const {finished,unwound}=history(s,m,t.seller),n=BigInt(finished)+BigInt(unwound)+2n;
 return [cost*n+qty*BigInt(m.reliabilityPremium)*BigInt(unwound),qty*n];
}
function compare(s,a,b){
 const [an,ad]=score(s,a.m,a.t),[bn,bd]=score(s,b.m,b.t),diff=an*bd-bn*ad;
 return diff<0n?-1:diff>0n?1:a.t.want.quantity-b.t.want.quantity||(a.key<b.key?-1:a.key>b.key?1:0);
}
// Learn from actual forge input consumption, not offers or inventory movements.
// A fresh or re-specialized business never inherits an older business's history.
function plan(s,m,b){
 if(shopRetail(m))return {effectiveTargetStock:b?.specialty==='shop'&&b.procurement?.enabled&&b.retail?.enabled?Math.min(m.targetStock,b.procurement.targetStock):null};
 if(!adaptive(m))return {effectiveTargetStock:m.targetStock};
 if(!b||b.specialty!=='forge')return {effectiveTargetStock:null,observedCoal:0,windowTurns:planningWindow};
 let consumed=0;
 for(let i=s.events.length-1;i>=0;i--){const e=s.events[i],d=e.data;
  if(e.turn<=s.turn-planningWindow)break;
  if((e.type==='citizen.workshop-opened'||e.type==='market.specialized'||e.type==='business.closed')&&d.citizen===m.owner)break;
  if(e.type==='business.batch'&&d.owner===m.owner&&d.town===m.localTown&&d.coal===1)consumed++;
 }
 return {effectiveTargetStock:Math.min(m.targetStock,Math.max(m.wantQuantity,Math.ceil(consumed*m.planningTurns/planningWindow))),observedCoal:consumed,windowTurns:planningWindow};
}
const advertises=m=>m.advertiseDemand===true;
const fields=m=>({...Object.fromEntries(['id','owner','peer','localTown','remoteTown','giveGood','wantGood','giveQuantity','wantQuantity','keep','maxLots'].map(k=>[k,m[k]])),...(targeted(m)?{targetStock:m.targetStock}:{}),...(Object.hasOwn(m,'shopRetail')?{shopRetail:m.shopRetail}:{}),...(replenishes(m)?{replenishMaxPrice:m.replenishMaxPrice}:{}),...(adaptive(m)?{planningTurns:m.planningTurns}:{}),...(reliability(m)?{reliabilityPremium:m.reliabilityPremium}:{}),...(Object.hasOwn(m,'advertiseDemand')?{advertiseDemand:m.advertiseDemand}:{})});
const terms=m=>uuid(m.id)&&id(m.owner)&&(discovery(m)?targeted(m):peer(m.peer)&&id(m.remoteTown))&&id(m.localTown)&&good(m.giveGood)&&good(m.wantGood)&&m.giveGood!==m.wantGood&&range(m.giveQuantity,1,12)&&range(m.wantQuantity,1,12)&&range(m.keep,0,24)&&m.keep+m.giveQuantity<=24&&range(m.maxLots,1,12)&&(!targeted(m)||range(m.targetStock,m.wantQuantity,24))&&(!Object.hasOwn(m,'shopRetail')||(shopRetail(m)&&targeted(m)&&!adaptive(m)&&m.giveGood==='tools'&&m.wantGood==='coal'))&&(!replenishes(m)||(shopRetail(m)&&range(m.replenishMaxPrice,1,3)))&&(!adaptive(m)||(targeted(m)&&m.wantGood==='coal'&&range(m.planningTurns,1,4)))&&(!reliability(m)||range(m.reliabilityPremium,1,12))&&(!Object.hasOwn(m,'advertiseDemand')||(advertises(m)&&targeted(m)));
const active=m=>!m.revoked&&m.transfers.length<m.maxLots;
const pending=(s,owner)=>border.encumbered(s,owner);
const matches=(m,t)=>(discovery(m)||(t.seller===m.peer&&t.give.town===m.remoteTown))&&t.give.good===m.wantGood&&t.want.town===m.localTown&&t.want.good===m.giveGood&&(targeted(m)?range(t.give.quantity,m.wantQuantity,Math.min(12,m.targetStock))&&range(t.want.quantity,1,m.giveQuantity):t.give.quantity===m.wantQuantity&&t.want.quantity===m.giveQuantity);
function emit(s,type,data){s.events.push({seq:++s.seq,turn:s.turn,type:'purchase.'+type,data});}
function create(s,who,c){
 assert(enabled(s)&&who.authority===s.federation.authority,'requires federated shipment economy');
 const m=fields(c);assert(terms(m),'invalid purchase terms');
 const old=list(s).find(x=>x.id===m.id);
 if(old){assert(JSON.stringify(fields(old))===JSON.stringify(m),'purchase ID reused');return {ok:true,mandate:old};}
 assert(person(s,m.owner)?.controlled&&account(s,m.owner)?.town===m.localTown,'controlled business required');
 assert(discovery(m)?who.peers.size>0:who.peers.has(m.peer),'untrusted authority');
 if(shopRetail(m))assert(account(s,m.owner).specialty==='shop'&&account(s,m.owner).procurement?.enabled&&account(s,m.owner).retail?.enabled,'requires an enabled shop procurement and retail policy');
 if(adaptive(m))assert(account(s,m.owner).specialty==='forge','adaptive purchasing requires a forge');
 assert(!list(s).some(x=>active(x)&&overlaps(x,m)),'one active purchase mandate per business and peer (discovery is exclusive)');
 s.purchases??={profile,entries:[]};s.purchases.profile=storageProfile([...list(s),m]);s.version=Math.max(s.version,advertises(m)?20:discovery(m)?18:reliability(m)?17:adaptive(m)?16:targeted(m)?15:14);
 const entry={...m,revoked:false,transfers:[]};list(s).push(entry);emit(s,'created',{id:m.id,owner:m.owner});return {ok:true,mandate:entry};
}
function revoke(s,id,reason='owner'){
 const m=list(s).find(x=>x.id===id);assert(m,'unknown purchase mandate');
 if(reason==='owner')assert(person(s,m.owner)?.controlled,'take control of owner to revoke');
 if(!m.revoked){m.revoked=true;emit(s,'revoked',{id,reason});}return {ok:true,mandate:m};
}
function close(s,owner){for(const m of list(s))if(m.owner===owner&&!m.revoked)revoke(s,m.id,'business-closed');}
function projected(s,m,b){return b[m.wantGood]+require('./shipments').inbound(s,m.owner,m.wantGood);}
function readiness(s,who,m,t=null){
 if(!active(m))return m.revoked?'revoked':'budget exhausted';
 if(discovery(m)?(t?!who.peers.has(t.seller):!who.peers.size):!who.peers.has(m.peer))return 'peer not trusted';
 const b=account(s,m.owner);if(!b||b.town!==m.localTown)return 'business unavailable';
 if(pending(s,m.owner))return 'awaiting settlement';
 if(shopRetail(m)){
  if(b.specialty!=='shop'||!b.procurement?.enabled||!b.retail?.enabled||person(s,m.owner)?.town!==b.town)return 'shop procurement or retail unavailable';
  if(!require('./peer_market').retailDemand(s,b))return 'no eligible household demand';
  if((t?t.give.quantity:m.wantQuantity)>b.procurement.maxQuantity)return 'shop consignment limit exceeded';
 }
 const out=t?t.want.quantity:targeted(m)?1:m.giveQuantity, inc=t?t.give.quantity:m.wantQuantity;
 const target=plan(s,m,b).effectiveTargetStock;
 if(adaptive(m)&&target===null)return 'adaptive purchasing requires a forge';
 if(targeted(m)&&projected(s,m,b)+inc>target)return 'import target reached or lot too large';
 if(b[m.giveGood]<m.keep+out)return 'insufficient export stock above reserve';
 if(projected(s,m,b)+inc>24)return 'insufficient import storage';
 return 'ready';
}
function match(s,who,message){
 assert(enabled(s),'requires federated shipment economy');
 const f=require('./federation'),t=f.verify(who,message,'offer'),key=t.seller+':'+t.id;
 const old=s.federation.transfers[key];
 if(old){assert(JSON.stringify(old.terms)===JSON.stringify(t),'message terms conflict');return {ok:true,status:old.purchaseMandate&&old.status==='accepted'?'accepted':'no-match',transfer:key,...(old.purchaseMandate&&old.status==='accepted'?{message:old.accept}:{})};}
 const m=list(s).find(m=>matches(m,t)&&readiness(s,who,m,t)==='ready');
 if(!m)return {ok:true,status:'no-match',transfer:key};
 const result=f.apply(s,who,{action:'accept',message,privateOwner:m.owner},m.owner);
 s.federation.transfers[key].purchaseMandate=m.id;m.transfers.push(key);emit(s,'accepted',{id:m.id,transfer:key});return result;
}
// Compare only signed, locally authorized offers. The relay cannot select a
// local owner, change prices, or supply policy. One new commitment per owner.
const competitionProfile='gcp-purchase-competition/1', maxOffers=4;
function matchBatch(s,who,messages){
 assert(enabled(s),'requires federated shipment economy');
 assert(Array.isArray(messages)&&messages.length>=1&&messages.length<=maxOffers,'invalid offer batch size');
 const f=require('./federation'), seen=new Set(), candidates=[], results=[];
 // Validate every envelope before changing anything (including losing offers).
 for(const message of messages){
  const t=f.verify(who,message,'offer'),key=t.seller+':'+t.id;
  assert(!seen.has(key),'duplicate batch transfer');seen.add(key);
  const old=s.federation.transfers[key];
  if(old)assert(JSON.stringify(old.terms)===JSON.stringify(t),'message terms conflict');
  const row={ok:true,status:'no-match',transfer:key};results.push(row);
  if(old){if(old.purchaseMandate&&old.status==='accepted')Object.assign(row,{status:'accepted',message:old.accept});continue;}
  const m=list(s).find(m=>matches(m,t)&&readiness(s,who,m,t)==='ready');
  if(m)candidates.push({m,t,message,key,row});
 }
 const owners=[...new Set(candidates.map(c=>c.m.owner))].sort();
 for(const owner of owners){
  const eligible=candidates.filter(c=>c.m.owner===owner);
  // The first locally authorized direction takes priority; coal and tools
  // are not interchangeable units of account. Compare exact ratios only
  // within the same direction, then prefer the smaller export commitment.
  const first=eligible.reduce((a,b)=>list(s).indexOf(a.m)<=list(s).indexOf(b.m)?a:b);
  const comparable=eligible.filter(c=>c.m.giveGood===first.m.giveGood&&c.m.wantGood===first.m.wantGood);
  comparable.sort((a,b)=>compare(s,a,b));
  const best=comparable[0];
  if(readiness(s,who,best.m,best.t)==='ready')Object.assign(best.row,match(s,who,best.message));
 }
 return {ok:true,results};
}
function valid(s){
 if(![14,15,16,17,18,19,20,21].includes(s.version)||(s.version>=19&&s.purchases===undefined))return s.purchases===undefined&&Object.values(s.federation?.transfers||{}).every(r=>!Object.hasOwn(r,'purchaseMandate'));
 if(!enabled(s)||!Array.isArray(s.purchases?.entries)||!list(s).length||s.purchases.profile!==storageProfile(list(s)))return false;
 if(s.version<17&&((s.version>=15)!==list(s).some(targeted)||(s.version===16)!==list(s).some(adaptive)))return false;
 if(s.version<18&&(s.version===17)!==list(s).some(reliability))return false;
 if(s.version<19&&(s.version===18)!==list(s).some(discovery))return false;
 const ids=new Set(),used=new Set(),open=[];
 for(const m of list(s)){
  if(!terms(m)||ids.has(m.id)||m.peer===s.federation.authority||!person(s,m.owner)||!s.towns.some(t=>t.id===m.localTown)||typeof m.revoked!=='boolean'||!Array.isArray(m.transfers)||m.transfers.length>m.maxLots)return false;
  ids.add(m.id);if(!m.revoked&&account(s,m.owner)?.town!==m.localTown)return false;
  if(active(m)){if(open.some(x=>overlaps(x,m)))return false;open.push(m);}
  for(const key of m.transfers){const r=s.federation.transfers[key];if(used.has(key)||r?.purchaseMandate!==m.id||r.privateOwner!==m.owner||r.terms.buyer!==s.federation.authority||!matches(m,r.terms))return false;used.add(key);}
 }
 return Object.entries(s.federation.transfers).every(([k,r])=>!Object.hasOwn(r,'purchaseMandate')||used.has(k));
}
// Keep one next affordable lot out of autonomous municipal sales while
// replenishment is needed. Manual sales remain under player control.
function exportFloor(s,owner,good){
 return list(s).filter(m=>targeted(m)&&active(m)&&m.owner===owner&&m.giveGood===good&&account(s,owner)&&projected(s,m,account(s,owner))+m.wantQuantity<=plan(s,m,account(s,owner)).effectiveTargetStock).reduce((n,m)=>Math.max(n,m.keep+m.giveQuantity),0);
}
// Local cash spending is separately opted in on the finite shop mandate.
// Reserve enough for one worst-case lot, not the whole remaining trade budget.
// Never infer cash permission from barter permission or an existing coal policy.
function replenishment(s,who,m){
 const b=account(s,m.owner),target=m.keep+m.giveQuantity;
 const projectedTools=b?b.tools+require('./shipments').inbound(s,m.owner,'tools'):null;
 const result=status=>({status,target,projected:projectedTools});
 if(!active(m))return result(m.revoked?'revoked':'budget exhausted');
 if(!who||(discovery(m)?!who.peers.size:!who.peers.has(m.peer)))return result('peer not trusted');
 if(!b||b.town!==m.localTown||b.specialty!=='shop'||!b.procurement?.enabled||!b.retail?.enabled||person(s,m.owner)?.town!==b.town)return result('shop unavailable');
 if(pending(s,m.owner))return result('awaiting settlement');
 if(!require('./peer_market').retailDemand(s,b))return result('no eligible household demand');
 if(m.wantQuantity>b.procurement.maxQuantity||projected(s,m,b)+m.wantQuantity>plan(s,m,b).effectiveTargetStock)return result('import target reached or lot too large');
 if(projectedTools>=target)return result('tool target covered');
 // Conservative prospective margin at the worst authorized barter ratio;
 // not a historical cost basis or a guarantee that the coal will sell.
 const maxPrice=Math.min(m.replenishMaxPrice,Math.floor((b.retail.unitPrice*m.wantQuantity-1)/m.giveQuantity));
 if(maxPrice<1)return result('no positive prospective margin');
 if(b.cash-b.procurement.cashReserve<1)return result('cash reserve protected');
 return {...result('seeking tools'),maxPrice,quantity:Math.min(m.giveQuantity,target-projectedTools)};
}
function tickReplenishment(s,who){
 if(!enabled(s))return;
 const seen=new Set();
 for(const m of list(s)){
  if(!replenishes(m)||seen.has(m.owner))continue;
  const r=replenishment(s,who,m);if(r.status!=='seeking tools')continue;
  // At most one replenishing mandate per owner per authority turn (journal order).
  seen.add(m.owner);
  require('./peer_market').stockBarterTools(s,account(s,m.owner),r.quantity,r.maxPrice,(s,type,data)=>s.events.push({seq:++s.seq,turn:s.turn,type,data}));
 }
}
function report(s,who){return {profile,enabled:enabled(s),entries:list(s).map(m=>{const b=account(s,m.owner),stock=b?projected(s,m,b):null,p=plan(s,m,b);return {...m,remainingLots:m.maxLots-m.transfers.length,...(replenishes(m)?{replenishment:replenishment(s,who,m)}:{}),readiness:readiness(s,who,m),...(discovery(m)?{discoveredSuppliers:[...new Set(list(s).filter(x=>x.owner===m.owner).flatMap(x=>x.transfers.map(k=>s.federation.transfers[k].terms.seller)))].sort().map(peer=>({peer,...history(s,m,peer)}))}:reliability(m)?{supplierHistory:history(s,m)}:{}),...(targeted(m)?{projectedImportStock:stock,importDeficit:stock===null?null:p.effectiveTargetStock===null?null:Math.max(0,p.effectiveTargetStock-stock),...(adaptive(m)||shopRetail(m)?p:{})}:{})};})};}
function demand(s,who,seller){
 assert(enabled(s)&&who.authority===s.federation.authority&&who.peers.has(seller),'trusted seller required');
 const result=[];
 for(const m of list(s)){
  if(!advertises(m)||(!discovery(m)&&m.peer!==seller)||readiness(s,who,m)!=='ready')continue;
  const b=account(s,m.owner),maxImport=Math.min(12,shopRetail(m)?b.procurement.maxQuantity:12,plan(s,m,b).effectiveTargetStock-projected(s,m,b)),maxExport=Math.min(m.giveQuantity,b[m.giveGood]-m.keep);
  if(maxImport<m.wantQuantity||maxExport<1)continue;
  const id=require('node:crypto').createHash('sha256').update(JSON.stringify([m.id,s.seq,seller])).digest('hex');
  result.push(require('./demand').sign(who,{id,buyer:who.authority,seller,buyerTown:m.localTown,sellerTown:m.remoteTown,importGood:m.wantGood,exportGood:m.giveGood,minImport:m.wantQuantity,maxImport,maxExport}));
 }
 return {ok:true,requests:result};
}
module.exports={demand,profile,tickReplenishment,replenishProfile:'crossworld-shop-barter-replenishment/1',shopRetailProfile:'crossworld-shop-federation/1',needsProfile:'crossworld-purchase-needs/1',planningProfile:'crossworld-purchase-planning/1',reliabilityProfile:'crossworld-purchase-reliability/1',competitionProfile,discoveryProfile:'crossworld-purchase-discovery/1',maxOffers,create,revoke,close,match,matchBatch,valid,report,exportFloor};
