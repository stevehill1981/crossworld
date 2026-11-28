'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),g=require('./engine'),business=require('./business'),fiscal=require('./fiscal'),freight=require('./freight'),shipments=require('./shipments');
const mine='person-iron',buyer='person-ash',worker='person-mill';
const person=(s,id)=>s.citizens.find(p=>p.id===id),firm=(s,id)=>business.account(s,person(s,id));
let n=0;const cmd=(s,actor,type,extra={},id)=>g.dispatch(s,{id:id||`schedule-${++n}`,actor,type,...extra});const ok=r=>assert(r.ok,JSON.stringify(r)),no=r=>assert(!r.ok,JSON.stringify(r));
const ends={a:'iron',b:'ash'},work=(s,type,extra={},id)=>cmd(s,'freight',type,{...ends,...extra},id);
function setup(delayed){const s=JSON.parse(fs.readFileSync('fixtures/v12-save.json'));ok(cmd(s,'freight','enable'));if(delayed)ok(cmd(s,'shipments','enable'));ok(cmd(s,'employment','withdraw-job',{citizen:mine}));ok(cmd(s,'market','specialize',{citizen:mine,specialty:'mine'}));ok(cmd(s,'citizen','choose-job',{citizen:mine,job:'workshop'}));ok(cmd(s,'rail','build',{a:'ash',b:'iron',good:'food'}));ok(cmd(s,'citizen','take-control',{citizen:buyer}));ok(cmd(s,'citizen','open-workshop',{citizen:buyer}));ok(cmd(s,'citizen','choose-job',{citizen:buyer,job:'workshop'}));ok(cmd(s,'business','fund',{citizen:buyer,amount:6}));ok(cmd(s,'clock','advance'));
 const delay=delayed?{shipmentDelay:2}:{};ok(cmd(s,'market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:1,remote:true,...delay}));ok(work(s,'offer',{fee:2,capacity:2,...delay}));
 // Thomas is an ordinary resident. Use a real travel command to reach the endpoint.
 if(!person(s,worker).controlled)ok(cmd(s,'citizen','take-control',{citizen:worker}));if(!s.routes.some(r=>[r.a,r.b].includes('mill')&&[r.a,r.b].includes('iron')))ok(cmd(s,'rail','build',{a:'mill',b:'iron',good:'food'}));
 return s;}
function check(s){assert.equal(fiscal.money(s),s.fiscal.openingMoney);assert.deepEqual(g.migrate(g.clone(s)),s);}
for(const delayed of [false,true]){
 let s=setup(delayed);const delay=delayed?{shipmentDelay:2}:{};
 const policy=(extra={})=>cmd(s,'freight','set-work-schedule',{citizen:worker,enabled:true,minWage:1,maxUnits:1,...extra});
 no(policy({maxUnits:0}));ok(policy());ok(work(s,'post-work',{wage:2},'higher-pay'));
 ok(cmd(s,'citizen','travel',{citizen:worker,b:'iron'}));
 ok(cmd(s,'freight','offer',{a:'mill',b:'iron',fee:1,capacity:2,...delay}));
 ok(cmd(s,'freight','post-work',{a:'mill',b:'iron',wage:1}));
 ok(cmd(s,'clock','advance'));assert(!s.freight.lines.some(r=>r.work?.worker===worker));
 ok(cmd(s,'citizen','release',{citizen:worker}));no(policy());ok(cmd(s,'clock','advance'));
 const main=()=>s.freight.lines.find(r=>r.work?.id==='higher-pay');assert.equal(main().work.worker,worker);assert.equal(main().work.auto,true);
 // New listing after elapsed weeks; two same-week orders on this route.
 if(firm(s,mine).listing)ok(cmd(s,'market','cancel',{citizen:mine,listing:firm(s,mine).listing.id}));
 ok(cmd(s,'market','list',{citizen:mine,good:'coal',quantity:2,unitPrice:1,remote:true,...delay}));
 if(firm(s,buyer).cash<6)ok(cmd(s,'business','fund',{citizen:buyer,amount:6-firm(s,buyer).cash}));
 const listing=firm(s,mine).listing,quote=freight.quote(s,'iron','ash'),terms={citizen:buyer,seller:mine,listing:listing.id,good:'coal',unitPrice:1,quantity:1,freightId:quote.id,freightFee:quote.fee,...delay};
 ok(cmd(s,'market','buy',terms,'schedule-book-1'));const booked=g.clone(s);ok(cmd(s,'market','buy',terms,'schedule-book-1'));assert.deepEqual(s,booked);
 ok(cmd(s,'market','buy',terms,'schedule-book-2'));assert.equal(s.freight.schedules[0].used,1);check(s);
 if(delayed){assert.equal(shipments.pending(s)[0].worker,worker);assert(!shipments.pending(s)[1].worker);}else assert.equal(s.events.filter(e=>e.type==='carriage.paid').length,1);
 const bad=g.clone(s);bad.freight.schedules[0].used=13;assert.throws(()=>g.migrate(bad));const down=g.clone(s);down.freight.profile='private-freight-worker/1';assert.throws(()=>g.migrate(down));
 ok(work(s,'close'));ok(cmd(s,'clock','advance'));assert.equal(main().work.worker,null);assert.equal(s.freight.lines.find(r=>r.work?.worker===worker).work.wage,1);assert.equal(freight.report(s).carriage.people.find(p=>p.id===worker).schedule.used,0);
 ok(cmd(s,'citizen','take-control',{citizen:worker}));ok(policy({enabled:false}));assert(!s.freight.lines.some(r=>r.work?.worker===worker));
 s=g.migrate(g.clone(s));ok(cmd(s,'clock','advance'));assert.equal(s.events.filter(e=>e.type==='carriage.paid').length,1);check(s);
}
console.log('PASS: consent, controlled pause, competing wages, weekly unit cap, idempotent booking, delayed commitment, switching, local clock, downgrade protection and conservation');
