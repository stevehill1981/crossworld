'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),b=require('./business'),f=require('./fiscal'),m=require('./peer_market'),freight=require('./freight'),ship=require('./shipments');
const mine='person-iron',forge='person-ash',person=(s,id)=>s.citizens.find(p=>p.id===id),firm=(s,id)=>b.account(s,person(s,id));
const fixture=()=>JSON.parse(fs.readFileSync('fixtures/v13-save.json'));
let n=0;const cmd=(s,actor,type,extra={},id)=>g.dispatch(s,{id:id||`freight-${++n}`,actor,type,...extra});const ok=r=>assert(r.ok,JSON.stringify(r)),no=r=>assert(!r.ok,JSON.stringify(r));
function invariant(s){assert(ship.valid(s)&&freight.valid(s)&&m.valid(s)&&b.valid(s));assert.equal(f.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);}
function setup(){const s=fixture(),old=g.clone(s);assert.equal(s.version,10);assert.deepEqual(g.migrate(s),old);ok(cmd(s,'shipments','enable'));assert.equal(s.version,11);assert.deepEqual(s.business,old.business);assert.deepEqual(s.towns,old.towns);assert.deepEqual(s.events.slice(0,old.events.length),old.events);no(cmd(s,'shipments','enable'));ok(cmd(s,'employment','withdraw-job',{citizen:mine}));ok(cmd(s,'market','specialize',{citizen:mine,specialty:'mine'}));ok(cmd(s,'citizen','choose-job',{citizen:mine,job:'workshop'}));ok(cmd(s,'rail','build',{a:'ash',b:'iron',good:'food'}));ok(cmd(s,'citizen','take-control',{citizen:forge}));ok(cmd(s,'citizen','open-workshop',{citizen:forge}));ok(cmd(s,'citizen','choose-job',{citizen:forge,job:'workshop'}));ok(cmd(s,'business','fund',{citizen:forge,amount:6}));ok(cmd(s,'clock','advance'));assert.equal(firm(s,mine).coal,2);assert.equal(firm(s,forge).tools,0);return s;}
const sell=(s,remote=true)=>ok(cmd(s,'market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:2,remote,...(remote&&ship.active(s)?{shipmentDelay:2}:{})}));
const route=(s,fee=1,capacity=1)=>ok(cmd(s,'freight','offer',{a:'iron',b:'ash',fee,capacity,...(ship.active(s)?{shipmentDelay:2}:{})}));
function terms(s){const o=firm(s,mine).listing,q=freight.quote(s,'iron','ash');return {citizen:forge,seller:mine,listing:o.id,good:o.good,unitPrice:o.unitPrice,quantity:1,freightId:q?.id,freightFee:q?.fee,shipmentDelay:2};}
{
 const s=setup();no(cmd(s,'market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:2,remote:true}));no(cmd(s,'freight','offer',{a:'iron',b:'ash',fee:1,capacity:1}));sell(s);route(s);const t=terms(s),before=g.clone(s);no(cmd(s,'market','buy',{...t,shipmentDelay:undefined}));no(cmd(s,'market','buy',{...t,shipmentDelay:1}));no(cmd(s,'market','buy',{...t,freightId:'stale'}));assert.deepEqual(s.business,before.business);
 const control=g.clone(s);ok(cmd(s,'market','buy',t,'shipment-purchase'));const contract=ship.pending(s)[0];assert.equal(contract.dueWeek,contract.bookedWeek+2);assert.equal(ship.escrow(s),3);assert.equal(firm(s,mine).coal,1);assert.equal(firm(s,mine).cash,0);assert.equal(firm(s,forge).cash,3);assert.equal(firm(s,forge).coal,0);assert.equal(s.rail,before.rail);assert.deepEqual(s.towns,before.towns);invariant(s);
 const saved=g.clone(s);ok(cmd(s,'market','buy',t,'shipment-purchase'));assert.deepEqual(s,saved);no(cmd(s,'market','buy',t));no(cmd(s,'citizen','close-workshop',{citizen:forge}));no(cmd(s,'market','specialize',{citizen:forge,specialty:'mine'}));ok(cmd(s,'freight','close',{a:'iron',b:'ash'}));ok(cmd(s,'market','cancel',{citizen:mine})); // outstanding terms survive withdrawal
 ok(cmd(s,'clock','advance'));ok(cmd(control,'clock','advance'));assert.equal(firm(s,forge).tools,0);assert.equal(ship.escrow(s),3);invariant(s);
 const restart=g.migrate(g.clone(s));ok(cmd(restart,'clock','advance'));ok(cmd(control,'clock','advance'));assert.equal(ship.escrow(restart),0);assert.equal(restart.shipments.contracts[0].status,'delivered');assert.equal(firm(restart,mine).cash,2);assert.equal(firm(restart,forge).tools,2);assert.equal(firm(control,forge).tools,0);assert.equal(restart.events.filter(e=>e.type==='shipment.delivered').length,1);invariant(restart);invariant(control);
 ok(cmd(restart,'clock','advance'));assert.equal(restart.events.filter(e=>e.type==='shipment.delivered').length,1);invariant(restart);
 let bad=g.clone(saved);bad.shipments.contracts[0].amount++;assert.throws(()=>g.migrate(bad));bad=g.clone(saved);bad.shipments.contracts.push(g.clone(bad.shipments.contracts[0]));assert.throws(()=>g.migrate(bad));bad=g.clone(saved);firm(bad,forge).coal=24;assert.throws(()=>g.migrate(bad));
 console.log('PASS: two-week delivery counterfactual',JSON.stringify({escrowAtBooking:3,forgeToolsAfterOneWeek:0,forgeToolsAfterTwoWeeks:2,withoutDelivery:0,money:f.money(restart)}));
}
{
 const s=setup();sell(s);route(s,1,2);firm(s,forge).coal=23;ok(cmd(s,'market','buy',terms(s)));no(cmd(s,'market','buy',terms(s)));no(cmd(s,'business','buy-coal',{citizen:forge,quantity:1}));invariant(s);ok(cmd(s,'clock','advance'));ok(cmd(s,'clock','advance'));invariant(s);
}
{
 const s=setup();sell(s);route(s,1,2);s.towns.find(t=>t.id==='ash').stock.coal=0;s.towns.find(t=>t.id==='ash').stock.tools=0;ok(cmd(s,'business','set-automatic',{citizen:forge,enabled:true}));ok(cmd(s,'clock','advance'));assert.equal(ship.pending(s).length,1);assert(s.events.some(e=>e.type==='shipment.booked'&&e.data.mode==='autonomous'));ok(cmd(s,'clock','advance'));assert.equal(ship.pending(s).length,1);assert.equal(s.shipments.contracts.length,1);for(let i=0;i<251;i++){ok(cmd(s,'clock','advance'));invariant(s);}console.log('PASS: autonomous sourcing respects inbound reservations and 251-turn invariants');
}
{
 // Verify activation does not silently convert immediate consents to deferred ones.
 const s=setup();sell(s);route(s,1,2);delete s.shipments;s.version=10;const before=g.clone(s);assert.equal(freight.quote(s,'iron','ash').available,2);ok(cmd(s,'shipments','enable'));assert.equal(freight.quote(s,'iron','ash'),null);assert(!firm(s,mine).listing.remote);assert.equal(firm(s,mine).listing.id,firm(before,mine).listing.id);assert.equal(f.money(s),f.money(before));invariant(s);
}
console.log('PASS: activation, explicit delay consent, reserve capacity, replay, closure guards, save validation, and settlement');
