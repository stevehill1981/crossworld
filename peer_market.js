'use strict';
// Local voluntary posted-price exchange. No shared authority or currency between worlds.
const freight=require('./freight'),shipments=require('./shipments');
const profile='peer-market/1',retailProfile='crossworld-household-retail/1',shopProfile='crossworld-shopkeeper/1',shopFreightProfile='crossworld-shop-freight/1',capacity=24,maxQuantity=12,maxPrice=99;
const active=s=>s.market?.profile===profile;
const accounts=s=>s.business?.accounts||[];
const firm=(s,id)=>accounts(s).find(b=>b.owner===id);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const good=g=>['coal','tools'].includes(g);
const init=b=>Object.assign(b,{specialty:'forge',listing:null});
function enable(s){if(s.business?.profile!=='business/1'||active(s))return false;s.version=9;s.market={profile,enabledTurn:s.turn};accounts(s).forEach(init);return true;}
function retailTerms(r){return typeof r?.enabled==='boolean'&&integer(r.unitPrice,1,3)&&integer(r.maxQuantity,1,12)&&integer(r.keep,0,24);}
function shopTerms(r){return typeof r?.enabled==='boolean'&&integer(r.targetStock,1,24)&&integer(r.maxQuantity,1,12)&&integer(r.maxUnitPrice,1,3)&&integer(r.cashReserve,0,1000)&&(!Object.hasOwn(r,'allowFreight')||typeof r.allowFreight==='boolean');}
function valid(s){return active(s)&&integer(s.market.enabledTurn,0,s.turn)&&accounts(s).every(b=>['forge','mine','shop'].includes(b.specialty)&&(!Object.hasOwn(b,'procurement')||(b.specialty==='shop'&&b.procurement?.profile===shopProfile&&shopTerms(b.procurement)))&&(b.specialty!=='shop'||!s.employment.offers.some(o=>o.owner===b.owner))&&(!Object.hasOwn(b,'retail')||(['mine','shop'].includes(b.specialty)&&b.retail?.profile===retailProfile&&retailTerms(b.retail)))&&(!b.retail?.enabled||b.listing===null||b.listing?.retail===true)&&(b.listing===null||(b.listing&&typeof b.listing.id==='string'&&b.listing.id.length>0&&good(b.listing.good)&&integer(b.listing.quantity,1,maxQuantity)&&integer(b.listing.unitPrice,1,maxPrice)&&(!Object.hasOwn(b.listing,'households')||(b.listing.good==='coal'&&b.listing.households===true))&&(!Object.hasOwn(b.listing,'retail')||(b.listing.retail===true&&b.retail?.enabled===true&&b.listing.households===true&&!b.listing.remote&&b.listing.unitPrice===b.retail.unitPrice&&b.listing.quantity<=b.retail.maxQuantity)))));}
function floor(s,b){return Math.max(b.retail.keep,require('./mandates').exportFloor(s,b.owner,'coal'),require('./purchases').exportFloor(s,b.owner,'coal'));}
function available(b,s){return b.listing?Math.max(0,Math.min(b.listing.quantity,b[b.listing.good]-(b.listing.retail?floor(s,b):0))):0;}
function offers(s){return active(s)?accounts(s).filter(b=>available(b,s)>0).map(b=>({seller:b.owner,town:b.town,...b.listing,available:available(b,s)})):[];}
function configureRetail(s,b,c,emit){
 if(!['mine','shop'].includes(b.specialty)||!retailTerms(c)||b.listing&&!b.listing.retail)return false;
 b.retail={profile:retailProfile,enabled:c.enabled,unitPrice:c.unitPrice,maxQuantity:c.maxQuantity,keep:c.keep};
 if(b.listing?.retail)b.listing=null;
 emit(s,'market.retail-set',{seller:b.owner,town:b.town,...b.retail});return true;
}
// Publish only actual surplus for opted-in local households. No stock escrow or
// cash commitment; current reserves are checked again at purchase time.
function retailDemand(s,b){return s.citizens.filter(p=>p.id!==b.owner&&p.town===b.town&&p.home===b.town&&p.householdBudget?.enabled&&p.householdBudget.privateHeat===true&&p.householdBudget.maxHeatPrice>=b.retail.unitPrice).length;}
function retailList(s,b,emit){
 if(!b.retail?.enabled)return;
 const r=b.retail,demand=retailDemand(s,b);
 const quantity=Math.max(0,Math.min(r.maxQuantity,demand,b.coal-floor(s,b)));
 if(!quantity){if(b.listing?.retail){b.listing=null;emit(s,'market.retail-withdrawn',{seller:b.owner,town:b.town});}return;}
 if(b.listing?.retail&&b.listing.quantity===quantity)return;
 b.listing={id:`retail:${s.turn}:${s.seq+1}`,good:'coal',quantity,unitPrice:r.unitPrice,households:true,retail:true};
 emit(s,'market.listed',{seller:b.owner,town:b.town,...b.listing,mode:'retail'});
}
function post(s,b,id,g,quantity,unitPrice,emit,mode,remote=false,households=false){if((households&&g!=='coal')||!good(g)||!integer(quantity,1,maxQuantity)||quantity>b[g]||!integer(unitPrice,1,maxPrice))return false;b.listing={id,good:g,quantity,unitPrice,...(remote?{remote:true}:{}),...(households?{households:true}:{})};emit(s,'market.listed',{seller:b.owner,town:b.town,...b.listing,mode});return true;}
function buy(s,b,c,emit,mode){const seller=firm(s,c.seller),l=seller?.listing;
 if(!active(s)||!seller||seller===b||!l||l.retail||c.listing!==l.id||c.unitPrice!==l.unitPrice||c.good!==l.good||!integer(c.quantity,1,maxQuantity)||c.quantity>available(seller,s)||b[l.good]+shipments.inbound(s,b.owner,l.good)+c.quantity>capacity)return false;
 const remote=seller.town!==b.town, q=remote?freight.quote(s,seller.town,b.town):null;
 if(remote&&(!l.remote||!q||c.freightId!==q.id||c.freightFee!==q.fee||c.quantity>q.available))return false;
 if(!remote&&(c.freightId!==undefined||c.freightFee!==undefined))return false;
 if(remote&&shipments.active(s)?c.shipmentDelay!==shipments.delay:c.shipmentDelay!==undefined)return false;
 const amount=c.quantity*l.unitPrice, fee=remote?c.quantity*q.fee:0;if(b.cash<amount+fee)return false;
 const g=l.good,delayed=remote&&shipments.active(s);b.cash-=amount+fee;b.inputs+=amount+fee;seller[g]-=c.quantity;l.quantity-=c.quantity;if(!l.quantity)seller.listing=null;
 if(delayed){freight.reserve(s,seller.town,b.town,c.quantity);shipments.book(s,b,seller,l,q,c.quantity,emit,mode);return true;}
 b[g]+=c.quantity;seller.cash+=amount;seller.revenue+=amount;
 if(remote)freight.carry(s,seller.town,b.town,c.quantity,emit,{buyer:b.owner,seller:seller.owner,good:g});
 emit(s,'market.filled',{buyer:b.owner,seller:seller.owner,town:b.town,good:g,quantity:c.quantity,unitPrice:c.unitPrice,amount,listing:c.listing,mode,...(remote?{from:seller.town,freightFee:fee}:{})});return true;}
function command(s,c,p,emit){if(!active(s)||!p?.controlled)return false;const b=firm(s,p.id);if(!b)return false;
 if(c.type==='set-retail')return configureRetail(s,b,c,emit);
 if(c.type==='set-procurement'&&b.specialty==='shop'&&shopTerms(c)){b.procurement={profile:shopProfile,enabled:c.enabled,targetStock:c.targetStock,maxQuantity:c.maxQuantity,maxUnitPrice:c.maxUnitPrice,cashReserve:c.cashReserve,...(Object.hasOwn(c,'allowFreight')?{allowFreight:c.allowFreight}:{})};emit(s,'market.procurement-set',{seller:b.owner,town:b.town,...b.procurement});return true;}
 if(c.type==='specialize'&&['forge','mine','shop'].includes(c.specialty)&&b.specialty!==c.specialty&&b.town===p.town&&!shipments.encumbered(s,b.owner)&&!b.coal&&!b.tools&&!b.listing&&!b.retail?.enabled&&!b.procurement?.enabled&&!s.employment.offers.some(o=>o.owner===p.id)){b.specialty=c.specialty;delete b.retail;delete b.procurement;emit(s,'market.specialized',{citizen:p.id,town:b.town,specialty:b.specialty});return true;}
 if(c.type==='list'){if(b.retail?.enabled)return false;if(c.households!==undefined&&(typeof c.households!=='boolean'||(c.households&&c.good!=='coal')))return false;if(c.remote&&shipments.active(s)?c.shipmentDelay!==shipments.delay:c.shipmentDelay!==undefined)return false;if(c.remote!==undefined&&(typeof c.remote!=='boolean'||(c.remote&&!freight.active(s))))return false;return post(s,b,c.id,c.good,c.quantity,c.unitPrice,emit,'player',c.remote,c.households);}
 if(c.type==='cancel'&&b.retail?.enabled)return configureRetail(s,b,{...b.retail,enabled:false},emit);
 if(c.type==='cancel'&&b.listing){b.listing=null;emit(s,'market.cancelled',{seller:b.owner,town:b.town});return true;}
 if(c.type==='buy')return buy(s,b,c,emit,'player');return false;}
// A household is a consumer, not a business inventory account. A local posted
// listing authorizes the sale; no freight, cross-border or self-trade is inferred.
function householdCoal(s,p){return offers(s).filter(o=>o.town===p.town&&o.seller!==p.id&&o.good==='coal'&&o.households===true).sort((a,b)=>a.unitPrice-b.unitPrice||a.seller.localeCompare(b.seller))[0];}
function consumeCoal(s,p,o,protectedCash,emit){
 const seller=firm(s,o?.seller),l=seller?.listing;
 if(!active(s)||!p.householdBudget?.enabled||p.householdBudget.privateHeat!==true||p.home!==p.town||p.hunger>0||!seller||seller.owner===p.id||seller.town!==p.town||!l||l.id!==o.id||l.good!=='coal'||l.households!==true||l.unitPrice!==o.unitPrice||available(seller,s)<1||l.unitPrice>p.householdBudget.maxHeatPrice||p.cash-l.unitPrice<protectedCash)return false;
 p.cash-=l.unitPrice;seller.cash+=l.unitPrice;seller.revenue+=l.unitPrice;seller.coal--;l.quantity--;
 if(!l.quantity)seller.listing=null;
 emit(s,'market.household-filled',{citizen:p.id,owner:seller.owner,town:p.town,good:'coal',quantity:1,unitPrice:o.unitPrice,amount:o.unitPrice,listing:o.id});return true;
}
function bestCoal(s,b){return offers(s).filter(o=>o.seller!==b.owner&&o.good==='coal'&&!o.retail).map(o=>{const q=o.town===b.town?null:o.remote?freight.quote(s,o.town,b.town):null;return {...o,delivery:q,landedPrice:o.unitPrice+(q?.fee||0)};}).filter(o=>o.town===b.town||o.delivery?.available>0).sort((a,z)=>a.landedPrice-z.landedPrice||a.seller.localeCompare(z.seller))[0];}
function buyCoal(s,b,o,emit){return buy(s,b,{seller:o.seller,listing:o.id,unitPrice:o.unitPrice,good:o.good,quantity:1,...(o.delivery?{freightId:o.delivery.id,freightFee:o.delivery.fee,...(shipments.active(s)?{shipmentDelay:shipments.delay}:{})}:{})},emit,'autonomous');}
function autoList(s,b,price,emit){if(!b.coal)return;if(b.listing?.remote&&available(b,s)>0)return;if(b.listing&&b.listing.good==='coal'&&b.listing.unitPrice===price&&available(b,s)===Math.min(b.coal,maxQuantity))return;post(s,b,`auto:${s.turn}:${s.seq+1}`,'coal',Math.min(b.coal,maxQuantity),price,emit,'autonomous');}
// A shop resells real coal; no production, municipal procurement, credit or personal funding.
// Run once per local week after producer listings, before household consumption.
function stockShop(s,b,emit){
 const r=b.procurement,p=s.citizens.find(p=>p.id===b.owner);
 if(b.specialty!=='shop'||!r?.enabled||!b.retail?.enabled||p?.town!==b.town||!retailDemand(s,b))return;
 let remaining=Math.min(r.maxQuantity,Math.max(0,r.targetStock-b.coal-shipments.inbound(s,b.owner,'coal')));
 // Freight is separately opted in. Use existing carriage contracts, never
 // infer access from the existence of a rail line or an old local-only policy.
 const candidates=offers(s).filter(o=>o.seller!==b.owner&&o.good==='coal'&&!o.retail).map(o=>{
  const delivery=o.town!==b.town&&r.allowFreight===true&&o.remote?freight.quote(s,o.town,b.town):null;
  return {...o,delivery,landedPrice:o.unitPrice+(delivery?.fee||0)};
 }).filter(o=>(o.town===b.town||o.delivery?.available>0)&&o.landedPrice<=r.maxUnitPrice&&o.landedPrice<b.retail.unitPrice).sort((a,z)=>a.landedPrice-z.landedPrice||Number(!!a.delivery)-Number(!!z.delivery)||a.seller.localeCompare(z.seller));
 for(const o of candidates){
  if(!remaining)break;
  const seller=firm(s,o.seller),reserved=Math.max(require('./mandates').exportFloor(s,seller.owner,'coal'),require('./purchases').exportFloor(s,seller.owner,'coal'));
  // Several sellers may share a route; capacity is live, not the original snapshot.
  const delivery=o.delivery?freight.quote(s,o.town,b.town):null;
  if(o.delivery&&(!delivery||delivery.id!==o.delivery.id||delivery.fee!==o.delivery.fee))continue;
  const quantity=Math.min(remaining,available(seller,s),Math.max(0,seller.coal-reserved),delivery?delivery.available:remaining,Math.max(0,Math.floor((b.cash-r.cashReserve)/o.landedPrice)));
  if(quantity>0&&buy(s,b,{seller:o.seller,listing:o.id,unitPrice:o.unitPrice,good:'coal',quantity,...(delivery?{freightId:delivery.id,freightFee:delivery.fee,...(shipments.active(s)?{shipmentDelay:shipments.delay}:{})}:{})},emit,'shop-procurement'))remaining-=quantity;
 }
}
// Reuse real private listings, cash ledger and freight settlement for barter inputs.
function stockBarterTools(s,b,remaining,maxPrice,emit){
 const candidates=offers(s).filter(o=>o.seller!==b.owner&&o.good==='tools'&&!o.retail).map(o=>{
  const delivery=o.town!==b.town&&b.procurement.allowFreight===true&&o.remote?freight.quote(s,o.town,b.town):null;
  return {...o,delivery,landedPrice:o.unitPrice+(delivery?.fee||0)};
 }).filter(o=>(o.town===b.town||o.delivery?.available>0)&&o.landedPrice<=maxPrice).sort((a,z)=>a.landedPrice-z.landedPrice||Number(!!a.delivery)-Number(!!z.delivery)||a.seller.localeCompare(z.seller));
 for(const o of candidates){
  if(!remaining)break;
  const seller=firm(s,o.seller),reserved=Math.max(require('./mandates').exportFloor(s,seller.owner,'tools'),require('./purchases').exportFloor(s,seller.owner,'tools'));
  const delivery=o.delivery?freight.quote(s,o.town,b.town):null;
  if(o.delivery&&(!delivery||delivery.id!==o.delivery.id||delivery.fee!==o.delivery.fee))continue;
  const quantity=Math.min(remaining,available(seller,s),Math.max(0,seller.tools-reserved),delivery?delivery.available:remaining,Math.max(0,Math.floor((b.cash-b.procurement.cashReserve)/o.landedPrice)));
  if(quantity>0&&buy(s,b,{seller:o.seller,listing:o.id,unitPrice:o.unitPrice,good:'tools',quantity,...(delivery?{freightId:delivery.id,freightFee:delivery.fee,shipmentDelay:shipments.delay}:{})},emit,'shop-barter-replenishment'))remaining-=quantity;
 }
}
function report(s){return {seq:s.seq,profile:active(s)?profile:null,eligible:s.business?.profile==='business/1',enabledTurn:s.market?.enabledTurn??null,people:s.citizens.map(p=>({id:p.id,name:p.name,town:p.town,controlled:p.controlled,cash:p.cash})),accounts:active(s)?accounts(s).map(b=>({...b,employmentPosted:s.employment.offers.some(o=>o.owner===b.owner)})):[],offers:offers(s),...(freight.active(s)?{freight:freight.report(s)}:{}),...(shipments.active(s)?{shipments:shipments.report(s)}:{}),towns:s.towns.map(t=>({id:t.id,name:t.name}))};}
module.exports={profile,retailProfile,shopProfile,shopFreightProfile,retailDemand,stockShop,stockBarterTools,retailList,active,init,enable,valid,command,bestCoal,buyCoal,autoList,report,householdCoal,consumeCoal};
