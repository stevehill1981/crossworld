'use strict';
const $=id=>document.getElementById(id);let privateView=null,view=null,busy=false,offerId=null,offerTerms=null,firstLoad=true;
function options(el,items){const prior=el.value;el.replaceChildren(...items.map(([v,t])=>new Option(t,v)));if(items.some(([v])=>v===prior))el.value=prior;}
async function get(url){const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
async function refresh(){
 view=await get('/federation/status');privateView=await get('/private-border/report');$('exchange').hidden=!privateView.enabled;
 if(!privateView.enabled){$('status').textContent='Requires a separate federated authority with shipment contracts enabled.';return;}
 const s=await get('/state');if(firstLoad){$('remote').value='haven';firstLoad=false;}$('world').textContent=s.worlds.map(w=>`${w.id} · ${w.year}, week ${w.week}`).join('');$('authority').textContent=view.authority;
 options($('peer'),view.peers.map(id=>[id,id.slice(0,16)+'…']));options($('local'),s.towns.map(t=>[t.id,t.name+' ('+t.id+')']));
 options($('owner'),privateView.accounts.filter(b=>b.controlled).map(b=>[b.owner,b.owner+' ('+b.town+')']));selectOwner();$('stocks').textContent=privateView.accounts.map(b=>`${b.owner}: ${b.coal} coal, ${b.tools} tools; reserved space ${b.reserved.coal} coal / ${b.reserved.tools} tools`).join('\n');
 options($('transfer'),Object.entries(view.transfers).filter(([k,r])=>r.privateOwner).map(([k,r])=>[k,`${r.privateOwner} ${r.status}: ${r.terms.give.quantity} ${r.terms.give.good} ↔ ${r.terms.want.quantity} ${r.terms.want.good} (${r.terms.id.slice(0,8)})`]));
 $('journal').textContent=Object.entries(view.transfers).filter(([k,r])=>r.privateOwner).map(([k,r])=>`${r.privateOwner} · ${r.status} · ${r.terms.id}\n${r.terms.give.town}: ${r.terms.give.quantity} ${r.terms.give.good} ↔ ${r.terms.want.town}: ${r.terms.want.quantity} ${r.terms.want.good}`).join('\n\n')||'No exchanges yet.';
}
async function send(request){if(busy)return;busy=true;try{const r=await fetch('/federation/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});const x=await r.json();if(!x.ok)throw Error(x.error);$('outgoing').value=x.message?JSON.stringify(x.message):'';$('status').textContent='Exchange '+x.status+'.'+(x.message?' Relay the signed response to your partner.':'');if(request.action==='offer'){offerId=null;offerTerms=null;}await refresh();}catch(e){$('status').textContent=e.message;}finally{busy=false;}}
function selectOwner(){const b=privateView?.accounts.find(b=>b.owner===$('owner').value);if(b)$('local').value=b.town;}
$('owner').onchange=selectOwner;
$('offer').onclick=()=>{if(!$('owner').value){$('status').textContent='Take control of a business owner first.';return;}const t={privateOwner:$('owner').value,peer:$('peer').value,give:{town:$('local').value,good:$('give').value,quantity:Number($('giveQty').value)},want:{town:$('remote').value.trim(),good:$('want').value,quantity:Number($('wantQty').value)}};const key=JSON.stringify(t);if(offerTerms!==key){offerTerms=key;offerId=crypto.randomUUID();}send({action:'offer',id:offerId,...t});};
$('incoming').oninput=()=>{
 const raw=$('incoming').value.trim();if(!raw){$('preview').textContent='No incoming message.';return;}
 try{const envelope=JSON.parse(raw),b64=envelope.payload.replace(/-/g,'+').replace(/_/g,'/'),bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const data=JSON.parse(new TextDecoder().decode(bytes)),t=data.terms;
 $('preview').textContent=`UNVERIFIED PREVIEW — server checks the signature on submission\n${data.kind} · ${t.id}\nSeller ${t.seller}\nBuyer ${t.buyer}\n${t.give.town} gives ${t.give.quantity} ${t.give.good}\n${t.want.town} gives ${t.want.quantity} ${t.want.good}`;
 }catch(e){$('preview').textContent='Cannot decode this message.';}
};
for(const action of ['accept','commit','finish','unwind'])$(action).onclick=()=>{try{if(action==='accept'&&!$('owner').value)throw Error('Select a controlled owner');send({action,message:JSON.parse($('incoming').value),...(action==='accept'?{privateOwner:$('owner').value}:{})});}catch(e){$('status').textContent='Paste a valid JSON message.';}};
$('cancel').onclick=()=>send({action:'cancel',transfer:$('transfer').value});
$('recover').onclick=()=>{const r=view?.transfers[$('transfer').value];if(!r)return;const mine=r.terms.seller===view.authority;const message=mine?(r.cancel||r.commit||r.offer):r.status==='accepted'?r.accept:null;$('outgoing').value=message?JSON.stringify(message):'';};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('outgoing').value);$('status').textContent='Response copied.';}catch(e){$('outgoing').select();$('status').textContent='Select and copy the message manually.';}};
$('refresh').onclick=()=>refresh().catch(e=>$('status').textContent=e.message);
refresh().then(()=>{if(privateView.enabled)$('status').textContent='Authority ready. Only explicitly trusted partners may exchange goods.';}).catch(e=>$('status').textContent=e.message);
