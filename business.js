'use strict';
// Separate working capital and physical stock. This is a local optional profile.
const market=require('./peer_market'),shipments=require('./shipments');
const profile='business/1', limit=24;
const active=s=>s.business?.profile===profile;
const accounts=s=>active(s)?s.business.accounts:[];
const account=(s,p)=>accounts(s).find(b=>b.owner===p.id);
const balance=s=>accounts(s).reduce((n,b)=>n+b.cash,0);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function opened(s,p){if(active(s)){const b={owner:p.id,town:p.workshop,cash:0,coal:0,tools:0,contributed:0,withdrawn:0,inputs:0,revenue:0,payroll:0,batches:0,automatic:false};if(market.active(s))market.init(b);accounts(s).push(b);}}
function enable(s){if(s.employment?.profile!=='employment/1'||active(s))return false;s.version=8;s.business={profile,enabledTurn:s.turn,accounts:[]};for(const p of s.citizens)if(p.workshop!==null)opened(s,p);return true;}
function valid(s){if(!active(s)||!Array.isArray(s.business.accounts))return false;const seen=new Set();for(const b of accounts(s)){const p=s.citizens.find(p=>p.id===b.owner);if(!p||seen.has(b.owner)||p.workshop!==b.town||!s.towns.some(t=>t.id===b.town)||typeof b.automatic!=='boolean'||!['cash','coal','tools','contributed','withdrawn','inputs','revenue','payroll','batches'].every(k=>nat(b[k]))||b.coal>limit||b.tools>limit||b.cash!==b.contributed-b.withdrawn-b.inputs+b.revenue-b.payroll)return false;seen.add(b.owner);}return s.citizens.every(p=>(p.workshop!==null)===seen.has(p.id));}
const cashFlow=b=>b.revenue-b.inputs-b.payroll;
function transfer(s,p,b,n,deposit,emit){if(!Number.isSafeInteger(n)||n<1||n>(deposit?p.cash:b.cash))return false;const sign=deposit?1:-1;p.cash-=sign*n;b.cash+=sign*n;b[deposit?'contributed':'withdrawn']+=n;emit(s,'business.'+(deposit?'funded':'withdrawn'),{citizen:p.id,town:b.town,amount:n});return true;}
function target(t){return 4+Object.values(t.industry).reduce((a,b)=>a+b,0);}
// All-or-nothing order; reprice each unit against a shadow of the real market.
function trade(s,p,b,t,n,buy,quote,emit){if(!Number.isInteger(n)||n<1||n>12)return false;const shadow={...t,stock:{...t.stock}};let total=0;
 if(buy?n+b.coal+shipments.inbound(s,b.owner,'coal')>limit:n>b.tools)return false;
 for(let i=0;i<n;i++){const q=quote(s,shadow);if(buy){if(!q.canSupply)return false;total+=q.coalPrice;shadow.stock.coal--;shadow.cash+=q.coalPrice;}else{if(shadow.stock.tools>=2*target(shadow)||shadow.cash<q.toolPrice)return false;total+=q.toolPrice;shadow.stock.tools++;shadow.cash-=q.toolPrice;}}
 if(buy&&b.cash<total)return false;
 t.stock=shadow.stock;t.cash=shadow.cash;b.cash+=buy?-total:total;b[buy?'coal':'tools']+=buy?n:-n;b[buy?'inputs':'revenue']+=total;
 emit(s,buy?'business.coal-bought':'business.tools-sold',{citizen:p.id,town:b.town,quantity:n,amount:total});return true;
}
function command(s,c,p,quote,emit){if(!active(s)||!p?.controlled)return false;const b=account(s,p);if(!b)return false;const t=s.towns.find(t=>t.id===b.town);
 if(c.type==='fund'||c.type==='withdraw')return transfer(s,p,b,c.amount,c.type==='fund',emit);
 if(c.type==='buy-coal'||c.type==='sell-tools')return trade(s,p,b,t,c.quantity,c.type==='buy-coal',quote,emit);
 if(c.type==='set-automatic'&&typeof c.enabled==='boolean'){b.automatic=c.enabled;emit(s,'business.automatic-set',{citizen:p.id,town:b.town,enabled:c.enabled});return true;}
 if(c.type==='donate-stock'&&['coal','tools'].includes(c.good)&&Number.isInteger(c.quantity)&&c.quantity>0&&c.quantity<=b[c.good]){b[c.good]-=c.quantity;t.stock[c.good]+=c.quantity;emit(s,'business.stock-donated',{citizen:p.id,town:b.town,good:c.good,quantity:c.quantity});return true;}
 return false;
}
function close(s,p,emit){if(!active(s))return true;const b=account(s,p);if(!b||b.coal||b.tools||shipments.encumbered(s,b.owner))return false;if(b.cash)transfer(s,p,b,b.cash,false,emit);accounts(s).splice(accounts(s).indexOf(b),1);emit(s,'business.closed',{citizen:p.id,town:b.town,ledger:b});return true;}
function viable(s,p,wage=0){const b=account(s,p);return !!b&&b.specialty!=='shop'&&b.cash>=wage&&(market.active(s)&&b.specialty==='mine'?b.coal+shipments.inbound(s,b.owner,'coal')<=limit-2:b.coal>=1&&b.tools+shipments.inbound(s,b.owner,'tools')<=limit-2);}
function batch(s,p,worker,wage,emit){if(!viable(s,p,wage))return false;const b=account(s,p);const mine=market.active(s)&&b.specialty==='mine';if(mine)b.coal+=2;else{b.coal--;b.tools+=2;}b.cash-=wage;b.payroll+=wage;b.batches++;p.businessWeeks++;worker.cash+=wage;worker.worked++;worker.lastJob=worker===p?'workshop':'employee';emit(s,'business.batch',{citizen:worker.id,owner:p.id,town:b.town,coal:mine?0:1,tools:mine?0:2,...(mine?{good:'coal',produced:2}:{ }),wage});return true;}
function auto(s,t,quote,emit,{after=false,reserve,wageFor}){
 if(!active(s))return;
 for(const b of accounts(s).filter(b=>b.town===t.id)){
  const p=s.citizens.find(p=>p.id===b.owner);
  if(b.specialty==='shop')continue;
  if(b.retail?.enabled&&after)market.retailList(s,b,emit);
  if(p.controlled&&!b.automatic)continue;
  if(market.active(s)&&b.specialty==='mine'){
    if(!after&&p.town===t.id){const needed=Math.max(0,wageFor(p)-b.cash);if(needed&&p.cash-reserve(p)>=needed)transfer(s,p,b,needed,true,emit);}
    if(!b.retail?.enabled)market.autoList(s,b,quote(s,t).coalPrice,emit);
    if(after&&b.cash>Math.max(6,wageFor(p)+3))transfer(s,p,b,b.cash-Math.max(6,wageFor(p)+3),false,emit);
    continue;
  }
  // Sales may continue remotely; production and replenishment require the owner locally.
  for(let i=0;i<limit&&b.tools>Math.max(require('./mandates').exportFloor(s,b.owner,'tools'),require('./purchases').exportFloor(s,b.owner,'tools'));i++)if(!trade(s,p,b,t,1,false,quote,emit))break;
  if(!after&&p.town===t.id){const q=quote(s,t),pay=wageFor(p);const peer=market.active(s)?market.bestCoal(s,b):null;const usePeer=peer&&(!q.canSupply||peer.landedPrice<=q.coalPrice);const price=usePeer?peer.landedPrice:q.coalPrice;const refill=b.coal+shipments.inbound(s,b.owner,'coal')<1&&b.tools<4&&(usePeer||q.canSupply)&&2*q.toolPrice-price>pay&&t.stock.tools<2*target(t);
    if(refill||b.coal>0){const required=pay+(refill?price:0);const needed=Math.max(0,required-b.cash),available=Math.max(0,p.cash-reserve(p));if(needed&&available>=needed)transfer(s,p,b,needed,true,emit);
      if(refill&&b.cash>=required){if(usePeer)market.buyCoal(s,b,peer,emit);else trade(s,p,b,t,1,true,quote,emit);}}
  }
  if(after&&b.cash>Math.max(6,wageFor(p)+3))transfer(s,p,b,b.cash-Math.max(6,wageFor(p)+3),false,emit);
 }
 if(after&&market.active(s))for(const b of accounts(s).filter(b=>b.town===t.id&&b.specialty==='shop')){market.stockShop(s,b,emit);market.retailList(s,b,emit);}
}
function report(s,quote){return {seq:s.seq,profile:active(s)?profile:null,eligible:s.employment?.profile==='employment/1',enabledTurn:s.business?.enabledTurn??null,capacity:limit,people:s.citizens.map(p=>({id:p.id,name:p.name,town:p.town,controlled:p.controlled,cash:p.cash,workshop:p.workshop})),towns:s.towns.map(t=>({id:t.id,name:t.name,stock:t.stock,cash:t.cash,...quote(s,t)})),accounts:accounts(s).map(b=>({...b,operatingCashFlow:cashFlow(b)}))};}
module.exports={profile,active,accounts,account,balance,enable,valid,opened,command,close,viable,batch,auto,report};
