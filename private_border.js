'use strict';
// Local inventory binding for federation/1. Never included in signed wire terms.
const limit=24, goods=['coal','tools'];
const account=(s,id)=>s.business?.accounts.find(b=>b.owner===id);
const records=s=>Object.values(s.federation?.transfers||{}).filter(r=>Object.hasOwn(r,'privateOwner'));
const pending=s=>records(s).filter(r=>['offered','accepted'].includes(r.status));
function legs(s,t){return t.seller===s.federation.authority?[t.give,t.want]:[t.want,t.give];}
function reserved(s,id,good){return pending(s).filter(r=>r.privateOwner===id).reduce((n,r)=>n+legs(s,r.terms).filter(l=>l.good===good).reduce((a,l)=>a+l.quantity,0),0);}
const encumbered=(s,id)=>pending(s).some(r=>r.privateOwner===id);
const localInbound=(s,id,g)=>(s.shipments?.contracts||[]).filter(c=>c.status==='in-transit'&&c.buyer===id&&c.good===g).reduce((n,c)=>n+c.quantity,0);
function assert(ok,message){if(!ok)throw Error(message);}
function reserve(s,t,id,delegated=false){
 const b=account(s,id),p=s.citizens.find(p=>p.id===id),[out,inc]=legs(s,t);
 assert(s.shipments?.profile==='shipment-contracts/1'&&b&&p&&(p.controlled||delegated)&&b.town===out.town,'controlled business at local settlement required');
 assert(goods.includes(out.good)&&goods.includes(inc.good)&&out.good!==inc.good,'private barter requires distinct coal and tools');
 assert(b[out.good]>=out.quantity,'insufficient private stock');
 assert(b[inc.good]+reserved(s,id,inc.good)+localInbound(s,id,inc.good)+inc.quantity<=limit,'insufficient private storage');
 b[out.good]-=out.quantity;s.version=Math.max(s.version,12);
}
function credit(s,r,l){const b=account(s,r.privateOwner);assert(b&&goods.includes(l.good)&&b[l.good]+l.quantity<=limit,'invalid private settlement');b[l.good]+=l.quantity;}
function valid(s){
 if(s.version===12&&(!s.federation||!records(s).length))return false;
 for(const r of records(s)){
  const t=r.terms, id=r.privateOwner,p=s.citizens.find(p=>p.id===id),b=account(s,id);
  if(typeof id!=='string'||!p||!t||![12,13,14,15,16,17,18,19,20,21].includes(s.version)||s.shipments?.profile!=='shipment-contracts/1'||!([t.seller,t.buyer].includes(s.federation.authority))||t.seller===t.buyer)return false;
  const [out,inc]=legs(s,t),seller=t.seller===s.federation.authority;
  if(!out||!inc||!goods.includes(out.good)||!goods.includes(inc.good)||out.good===inc.good||![out,inc].every(l=>Number.isInteger(l.quantity)&&l.quantity>=1&&l.quantity<=12)||!s.towns.some(t=>t.id===out.town)||!(seller?['offered','committed','cancelled']:['accepted','finished','unwound']).includes(r.status))return false;
  if(['offered','accepted'].includes(r.status)&&(!b||b.town!==out.town))return false;
 }
 return (s.business?.accounts||[]).every(b=>goods.every(g=>b[g]+reserved(s,b.owner,g)+localInbound(s,b.owner,g)<=limit));
}
function report(s){return {profile:'crossworld-private-border/1',enabled:!!s.federation&&s.shipments?.profile==='shipment-contracts/1',accounts:(s.business?.accounts||[]).map(b=>({owner:b.owner,town:b.town,controlled:s.citizens.find(p=>p.id===b.owner)?.controlled,coal:b.coal,tools:b.tools,reserved:{coal:reserved(s,b.owner,'coal'),tools:reserved(s,b.owner,'tools')}})),transfers:records(s)};}
module.exports={reserve,credit,reserved,encumbered,valid,report};
