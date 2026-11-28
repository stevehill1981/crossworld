'use strict';
const $=id=>document.getElementById(id);let data,busy=false,reading=null;
const active=()=>data?.profile==='employment/1';
function selected(){return data?.people.find(p=>p.id===$('person').value);}
function options(el,items){const previous=el.value;if(JSON.stringify([...el.options].map(o=>[o.value,o.text]))!==JSON.stringify(items)){el.replaceChildren(...items.map(([v,n])=>new Option(n,v)));if(items.some(([v])=>v===previous))el.value=previous;}}
function lines(el,items,empty){el.replaceChildren(...(items.length?items:[empty]).map(line=>{const p=document.createElement('p');p.textContent=line;return p;}));}
function render(){
 if(!data)return;
 $('mode').textContent=active()?'Private employment enabled at turn '+data.enabledTurn:data.eligible?'Ready to enable private employment':'Enable circular and labour economies first';
 $('enable').disabled=busy||active()||!data.eligible;
 options($('person'),data.people.map(p=>[p.id,p.name]));const p=selected();if(!p)return;
 const name=id=>data.people.find(p=>p.id===id)?.name||id,town=id=>data.towns.find(t=>t.id===id)?.name||id;
 const own=data.offers.find(o=>o.owner===p.id),job=data.offers.find(o=>o.worker===p.id);
 const local=data.offers.filter(o=>o.town===p.town&&o.worker===null&&o.owner!==p.id);
 $('person-info').textContent=`${p.name} · ${town(p.town)} · savings ${p.cash} · ${p.controlled?'player-controlled':'autonomous'}`;
 $('contract').textContent=job?`Employed by ${name(job.owner)} for ${job.wage} per completed batch. ${job.last?`Last week: ${job.last.wage} earned.`:'Awaiting next week.'}`:'No private employment contract.';
 const q=data.towns.find(t=>t.id===p.town);
 $('owner-info').textContent=p.workshop===p.town?`Local workshop. Current quote: ${q.margin} gross operating margin before pay. ${q.canSupply&&q.canBuy?'Local market has inputs and buyers.':'Market currently blocked.'} ${own?`Offer: ${own.wage}/batch; ${own.worker?name(own.worker):'vacant'}.`:''}`:'No local workshop.';
 lines($('vacancies'),local.map(o=>`${name(o.owner)} offers ${o.wage} per successful batch in ${town(o.town)}.`),'No local vacancies.');
 options($('offer'),local.map(o=>[o.owner,`${name(o.owner)} — ${o.wage}/batch`]));
 lines($('ledger'),data.offers.map(o=>`${name(o.owner)} · ${town(o.town)} · ${o.worker?name(o.worker):'vacant'} · ${o.batches} batches, ${o.paid} total pay${o.last?` · week ${o.last.week}: ${o.last.produced} ${o.last.good??'tools'}, pay ${o.last.wage}, ${o.last.profit===null?'sale pending / separate ledger':'owner profit '+o.last.profit}`:''}`),'No workshops offering work.');
 if(data.businessProfile){const firm=data.accounts.find(b=>b.owner===p.id);$('owner-info').textContent=firm?`Private stock: ${firm.coal} coal, ${firm.tools} tools; business cash ${firm.cash}. Fund wages and buy inputs in Business ledger. Sales are separate.`:'No workshop.';}
 const can=active()&&p.controlled&&!busy;
 $('control').disabled=busy||!active()||p.controlled;$('release').disabled=busy||!active()||!p.controlled;
 $('quit').disabled=!can||!job;$('post').disabled=!can||p.workshop!==p.town||!!own;$('withdraw').disabled=!can||!own;
 $('wage').disabled=$('post').disabled;$('accept').disabled=!can||!!job||p.workshop!==null||!local.length;$('offer').disabled=$('accept').disabled;$('advance').disabled=busy||!active();
}
function refresh(){if(reading)return reading;reading=(async()=>{try{const r=await fetch('/employment/report');if(!r.ok)throw Error('Could not read workshop exchange');data=await r.json();render();}catch(e){$('message').textContent=e.message;}})().finally(()=>reading=null);return reading;}
async function send(actor,type,extra={}){if(busy||!data)return;const citizen=selected()?.id;busy=true;render();try{if(reading)await reading;const r=await fetch('/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),actor,type,citizen,...extra})});const result=await r.json();$('message').textContent=result.ok?'Accepted.':result.error;await refresh();}catch(e){$('message').textContent=e.message;}finally{busy=false;render();}}
$('person').onchange=render;$('enable').onclick=()=>{if(confirm('Permanently enable private employment for this authority?'))send('employment','enable');};$('control').onclick=()=>send('citizen','take-control');$('release').onclick=()=>send('citizen','release');$('quit').onclick=()=>send('employment','quit-job');$('post').onclick=()=>send('employment','post-job',{wage:Number($('wage').value)});$('withdraw').onclick=()=>send('employment','withdraw-job');$('accept').onclick=()=>send('employment','accept-job',{owner:$('offer').value});$('advance').onclick=()=>send('clock','advance');refresh();setInterval(()=>{if(!busy)refresh();},3000);
