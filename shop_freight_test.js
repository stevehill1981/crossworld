'use strict';
const assert=require('node:assert/strict'),g=require('./engine'),business=require('./business'),market=require('./peer_market'),fiscal=require('./fiscal'),freight=require('./freight'),shipments=require('./shipments');
const mine='person-iron',shop='person-mill',buyer='person-ash';let n=0;
const c=(s,actor,type,extra={})=>g.dispatch(s,{id:'shop-freight-'+ ++n,actor,type,...extra}),ok=r=>assert(r.ok,JSON.stringify(r)),no=r=>assert(!r.ok,JSON.stringify(r));
const person=(s,id)=>s.citizens.find(p=>p.id===id),firm=(s,id)=>business.account(s,person(s,id));
function setup(delayed){const s=g.createWorld('steam');for(const [citizen,job] of [[mine,'coal'],[shop,'food'],[buyer,'tools']]){ok(c(s,'citizen','take-control',{citizen}));ok(c(s,'citizen','choose-goal',{citizen,goal:'security'}));ok(c(s,'citizen','choose-job',{citizen,job}));}
for(const t of ['iron','ash'])ok(c(s,'rail','build',{a:'mill',b:t,good:'food'}));ok(c(s,'council','invest',{a:'mill',good:'food'}));for(let i=0;i<8;i++)ok(c(s,'clock','advance'));ok(c(s,'citizen','travel',{citizen:buyer,b:'mill'}));for(const citizen of [mine,shop])ok(c(s,'citizen','open-workshop',{citizen}));ok(c(s,'treasury','enable-circular'));for(const actor of ['labour','employment','business','market','freight',...(delayed?['shipments']:[])])ok(c(s,actor,'enable'));
ok(c(s,'market','specialize',{citizen:mine,specialty:'mine'}));ok(c(s,'market','specialize',{citizen:shop,specialty:'shop'}));ok(c(s,'citizen','choose-job',{citizen:mine,job:'workshop'}));ok(c(s,'citizen','rent-home',{citizen:buyer}));ok(c(s,'citizen','choose-job',{citizen:buyer,job:'food'}));for(let i=0;i<3;i++)ok(c(s,'clock','advance'));ok(c(s,'business','fund',{citizen:shop,amount:6}));ok(c(s,'citizen','set-household-budget',{citizen:buyer,enabled:true,savingsGoal:0,maxHeatPrice:3,privateHeat:true}));return s;}
const retail={citizen:shop,enabled:true,unitPrice:3,maxQuantity:2,keep:0},policy={citizen:shop,enabled:true,targetStock:2,maxQuantity:2,maxUnitPrice:2,cashReserve:2,allowFreight:true};
function check(s){assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);}
for(const delayed of [false,true]){const s=setup(delayed),b=firm(s,shop),m=firm(s,mine),p=person(s,shop),personal=p.cash,rail=s.rail;const delay=delayed?{shipmentDelay:2}:{};
const list=remote=>ok(c(s,'market','list',{citizen:mine,good:'coal',quantity:6,unitPrice:1,remote,...(remote?delay:{})}));const route=(fee,capacity)=>ok(c(s,'freight','offer',{a:'iron',b:'mill',fee,capacity,...delay}));const stock=()=>market.stockShop(s,b,()=>{});
ok(c(s,'market','set-retail',retail));no(c(s,'market','set-procurement',{...policy,allowFreight:1}));ok(c(s,'market','set-procurement',policy));
list(false);route(1,2);stock();assert.equal(b.inputs,0); // seller not opted in
list(true);ok(c(s,'market','set-procurement',{...policy,allowFreight:false}));stock();assert.equal(b.inputs,0);
ok(c(s,'market','set-procurement',{...policy,maxUnitPrice:1}));stock();assert.equal(b.inputs,0); // price cap includes freight
ok(c(s,'market','set-procurement',{...policy,maxUnitPrice:3}));route(2,2);stock();assert.equal(b.inputs,0); // zero margin not accepted
route(1,1);ok(c(s,'market','set-procurement',{...policy,cashReserve:5}));stock();assert.equal(b.inputs,0); // cash floor includes freight
ok(c(s,'market','set-procurement',policy));stock();assert.equal(b.inputs,2);assert.equal(b.cash,4);assert.equal(m.coal,5);assert.equal(freight.quote(s,'iron','mill').available,0);assert.equal(p.cash,personal);stock();assert.equal(b.inputs,2);
if(delayed){assert.equal(b.coal,0);assert.equal(m.revenue,0);assert.equal(shipments.inbound(s,shop,'coal'),1);assert.equal(shipments.escrow(s),2);assert.equal(s.rail,rail);ok(c(s,'market','set-procurement',{...policy,targetStock:1}));ok(c(s,'clock','advance'));assert.equal(b.inputs,2);assert.equal(shipments.inbound(s,shop,'coal'),1);}
else{assert.equal(b.coal,1);assert.equal(m.revenue,1);assert.equal(s.rail,rail+1);}
const bad=g.clone(s);firm(bad,shop).procurement.allowFreight='true';assert.throws(()=>g.migrate(bad),/Invalid peer market/);check(s);
}
console.log('PASS: explicit buyer/seller freight consent, landed price and margin, working capital, carrier capacity, inbound stock target, immediate and delayed settlement, malformed save rejection and money conservation');
