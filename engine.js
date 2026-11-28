'use strict';
const fiscal=require('./fiscal'),labour=require('./labour'),employment=require('./employment'),business=require('./business'),market=require('./peer_market'),freight=require('./freight'),shipments=require('./shipments');
const budget=require('./household_budget');
const goods = ['food', 'coal', 'tools'];
const clone = x => JSON.parse(JSON.stringify(x));
const town = (s, id) => s.towns.find(t => t.id === id);
const residents = (s, id) => s.citizens.filter(p => p.town === id);
const wages = {food: 3, coal: 4, tools: 5};
function create() {
  const s=migrate({version:2,turn:0,seq:0,events:[],receipts:{},worlds:[{id:'steam',year:1880,week:0,rate:1},{id:'electric',year:1980,week:0,rate:2}],towns:[['iron','Ironbridge','steam',0,3,0],['mill','Millford','steam',3,0,0],['ash','Ashwick','steam',1,1,1],['port','Port Meridian','electric',1,0,4],['vale','Green Vale','electric',4,1,0]].map(([id,name,world,food,coal,tools])=>({id,name,world,pop:12,cash:100,stock:{food:20,coal:20,tools:10},industry:{food,coal,tools}})),rail:150,merchant:100,routes:[],gate:false});
  const ambitions={mill:'home',ash:'enterprise',port:'enterprise',vale:'home'};
  for(const p of s.citizens)p.goal=ambitions[p.town]||'security';
  return s;
}
function emit(s,type,data){s.events.push({seq:++s.seq,turn:s.turn,type,data});}
function migrate(s) {
  if(!budget.valid(s))throw Error('Invalid household budget profile save');
  if(s.version<21&&(s.version===20)!==!!(s.purchases?.entries?.some(m=>m.advertiseDemand===true)||s.mandates?.entries?.some(m=>m.onDemand===true)))throw Error('Invalid demand profile save');
  if(!require('./purchases').valid(s))throw Error('Invalid purchase mandate save');
  if(!require('./mandates').valid(s))throw Error('Invalid trade mandate save');
  if([12,13,14,15,16,17,18,19,20,21].includes(s.version)&&!require('./private_border').valid(s))throw Error('Invalid private border save');
  if(([11,12,13,14,15,16,17,18,19,20,21].includes(s.version))&&!shipments.valid(s))throw Error('Invalid shipment save');
  if((s.version===10||([11,12,13,14,15,16,17,18,19,20,21].includes(s.version)))&&!freight.valid(s))throw Error('Invalid freight save');
  if((s.version===9||s.version===10||([11,12,13,14,15,16,17,18,19,20,21].includes(s.version)))&&!market.valid(s))throw Error('Invalid peer market save');
  if((s.version===8||s.version===9||s.version===10||([11,12,13,14,15,16,17,18,19,20,21].includes(s.version)))&&!business.valid(s))throw Error('Invalid business economy save');
  if(s.version===7||s.version===8||s.version===9||s.version===10||([11,12,13,14,15,16,17,18,19,20,21].includes(s.version))){if(!fiscal.active(s)||!labour.active(s)||s.towns.some(t=>!t.household||!t.labour||!goods.includes(t.labour.priority))||!employment.valid(s))throw Error('Invalid employment economy save');return s;}
  if(s.version===6){if(!fiscal.active(s)||!labour.active(s)||s.towns.some(t=>!t.household||!t.labour||!goods.includes(t.labour.priority)))throw Error('Invalid labour economy save');return s;}
  if(s.version===5){if(!fiscal.active(s)||s.towns.some(t=>!t.household))throw Error('Invalid circular economy save');return s;}
  if(s.version===4) return s;
  if(s.version===3){
    for(const t of s.towns)t.housing=1;
    for(const p of s.citizens)Object.assign(p,{home:null,housedWeeks:0,goal:'security',workshop:null,businessWeeks:0,businessProfit:0});
    s.version=4;emit(s,'livelihoods.initialized',{count:s.citizens.length});return s;
  }
  if(s.version!==2) throw Error('Unsupported save version');
  s.citizens=[];
  const names={iron:'Ada',mill:'Thomas',ash:'Ellen',port:'Sam',vale:'Jo'};
  for(const t of s.towns){
    // A citizen represents one unit of the existing population. Do not mint money.
    const cash=Math.min(8,t.cash); t.cash-=cash;
    s.citizens.push({id:'person-'+t.id,name:names[t.id]||t.name+' resident',town:t.id,cash,job:'auto',controlled:false,hunger:0,meals:0,worked:0,lastJob:null});
  }
  s.version=3;
  emit(s,'citizens.initialized',{count:s.citizens.length});
  return migrate(s);
}
function bulkNeed(s,t,g){return g==='food'?Math.ceil(Math.max(0,t.pop-residents(s,t.id).length)/2):g==='coal'?Math.ceil(t.pop/3):0;}
function need(s,t,g){return bulkNeed(s,t,g)+(g==='food'?residents(s,t.id).length:g==='coal'?budget.demand(s,t):0);}
function foodPrice(s,t){const demand=Math.max(1,need(s,t,'food'));return t.stock.food<demand?4:t.stock.food<2*demand?3:t.stock.food<4*demand?2:1;}
function trade(s,a,b,g,q,carrier){q=Math.min(q,Math.max(0,a.stock[g]-need(s,a,g)),Math.floor(b.cash/3));if(q<=0)return; a.stock[g]-=q;b.stock[g]+=q;b.cash-=3*q;a.cash+=2*q;s[carrier]+=q;emit(s,'shipment',{from:a.id,to:b.id,good:g,quantity:q,carrier});}
function destinations(s,p){return s.routes.filter(r=>r.a===p.town||r.b===p.town).map(r=>town(s,r.a===p.town?r.b:r.a)).filter(t=>t&&t.world===town(s,p.town).world&&t.pop<60);}
const goals=['security','home','enterprise'];
const rent=2, workshopCost=12;
function freeHomes(s,t){return t.housing-residents(s,t.id).filter(p=>p.home===t.id).length;}
function leaveHome(s,p,reason){if(p.home===null)return;emit(s,'citizen.home-left',{citizen:p.id,town:p.home,reason});p.home=null;}
function rentHome(s,p,t,mode){if(p.home!==null||freeHomes(s,t)<1||p.cash<rent)return false;p.home=t.id;emit(s,'citizen.home-rented',{citizen:p.id,town:t.id,mode});return true;}
function quote(s,t){
  const coalNeed=need(s,t,'coal');const toolsTarget=4+Object.values(t.industry).reduce((a,b)=>a+b,0);
  const coalPrice=t.stock.coal<=coalNeed?3:t.stock.coal<=2*coalNeed?2:1;
  const toolPrice=t.stock.tools<toolsTarget?5:t.stock.tools<2*toolsTarget?3:1;
  return {coalPrice,toolPrice,margin:2*toolPrice-coalPrice,canSupply:t.stock.coal>coalNeed,canBuy:t.stock.tools+2<=2*toolsTarget&&t.cash+coalPrice>=2*toolPrice};
}
function openWorkshop(s,p,t,mode){if(employment.employed(s,p)||p.workshop!==null||p.cash<workshopCost||t.stock.tools<1)return false;p.cash-=workshopCost;t.cash+=workshopCost;t.stock.tools--;p.workshop=t.id;business.opened(s,p);emit(s,'citizen.workshop-opened',{citizen:p.id,town:t.id,cost:workshopCost,tools:1,mode});return true;}
function runWorkshop(s,p,t){if(business.active(s))return !employment.owned(s,p)?.worker&&p.workshop===t.id&&business.batch(s,p,p,0,emit);const q=quote(s,t);if(employment.owned(s,p)?.worker||p.workshop!==t.id||!q.canSupply||!q.canBuy||p.cash<q.coalPrice||q.margin<=0)return false;
  p.cash+=q.margin;t.cash-=q.margin;t.stock.coal--;t.stock.tools+=2;p.worked++;p.lastJob='workshop';p.businessWeeks++;p.businessProfit+=q.margin;
  emit(s,'citizen.workshop-produced',{citizen:p.id,town:t.id,coal:1,tools:2,inputCost:q.coalPrice,sales:2*q.toolPrice,profit:q.margin});return true;
}
function opportunities(s){return s.towns.map(t=>({town:t.id,housingAvailable:freeHomes(s,t),rent,workshopCost,...quote(s,t)}));}
function move(s,p,d,mode){const from=town(s,p.town);if(p.cash<3||!destinations(s,p).includes(d)||from.pop<=1)return false;employment.moved(s,p,emit);p.cash-=3;s.rail+=3;leaveHome(s,p,'relocation');from.pop--;d.pop++;p.town=d.id;p.lastJob=null;if(p.job==='workshop'&&p.workshop!==d.id)p.job='auto';emit(s,'citizen.travel',{citizen:p.id,from:from.id,to:d.id,fare:3,mode});return true;}
function work(s,t,w){
  const people=residents(s,t.id); const slots={...t.industry};
  for(const p of people)p.lastJob=null;
  const autoOptions={reserve:p=>2*foodPrice(s,t)+(p.home!==null?2*rent:0),wageFor:p=>employment.owned(s,p)?.wage??0};
  business.auto(s,t,quote,emit,autoOptions);
  employment.week(s,t,w,people,quote,wages,emit);
  // Rotate allocation each local week, so a fixed ID does not always win a job.
  const offset=w.week%Math.max(1,people.length);
  for(const p of [...people.slice(offset),...people.slice(0,offset)]){
    if(employment.employed(s,p))continue;
    const available=goods.filter(g=>slots[g]>0&&t.cash>=wages[g]);
    const chosen=p.job==='auto'?available.sort((a,b)=>wages[b]-wages[a])[0]:available.find(g=>g===p.job);
    // A workshop is a real local input/output business, not an additional wage.
    if(p.job==='workshop'){runWorkshop(s,p,t);continue;}
    const q=quote(s,t),specialty=business.account(s,p)?.specialty,estimatedMargin=specialty==='shop'?0:market.active(s)&&specialty==='mine'?2*q.coalPrice:q.margin;
    if(p.job==='auto'&&p.workshop===t.id&&estimatedMargin>(chosen?wages[chosen]:0)&&runWorkshop(s,p,t))continue;
    if(!chosen)continue;
    slots[chosen]--;t.cash-=wages[chosen];p.cash+=wages[chosen];t.stock[chosen]+=2;p.worked++;p.lastJob=chosen;
    emit(s,'citizen.work',{citizen:p.id,town:t.id,good:chosen,wage:wages[chosen],produced:2});
  }
  business.auto(s,t,quote,emit,{...autoOptions,after:true});
}
function eat(s,t,w){
  const people=residents(s,t.id);const price=foodPrice(s,t);
  // The aggregate population purchases no individual meals; its food is consumed here once.
  const food=bulkNeed(s,t,'food'),coal=bulkNeed(s,t,'coal');
  let ok;
  if(fiscal.active(s))ok=fiscal.householdWeek(s,t,people.length,food,coal);
  else{ok=t.stock.food>=food&&t.stock.coal>=coal;
    t.stock.food=Math.max(0,t.stock.food-food);t.stock.coal=Math.max(0,t.stock.coal-coal);}
  const offset=w.week%Math.max(1,people.length);
  for(const p of [...people.slice(offset),...people.slice(0,offset)]){
    if(t.stock.food>0&&p.cash>=price){t.stock.food--;p.cash-=price;t.cash+=price;p.hunger=Math.max(0,p.hunger-1);p.meals++;emit(s,'citizen.meal',{citizen:p.id,town:t.id,price});}
    else{p.hunger++;ok=false;emit(s,'citizen.hungry',{citizen:p.id,town:t.id,reason:t.stock.food===0?'no food':'cannot afford food'});}
  }
  const old=t.pop;t.pop=Math.max(1,people.length,Math.min(60,t.pop+(ok?1:-1)));
  if(old!==t.pop)emit(s,ok?'growth':'shortage',{town:t.id,pop:t.pop});
}
function livelihoods(s,t,w){
  const people=residents(s,t.id),offset=w.week%Math.max(1,people.length);
  for(const p of [...people.slice(offset),...people.slice(0,offset)]){
    // Food is paid first. A missed rent ends the tenancy without debt.
    if(p.home===t.id){if(p.cash>=rent){p.cash-=rent;t.cash+=rent;p.housedWeeks++;emit(s,'citizen.rent-paid',{citizen:p.id,town:t.id,amount:rent});}else leaveHome(s,p,'unaffordable');}
    // Optional recurring spending happens after today's meal and rent, before ambitions.
    if(p.householdBudget?.enabled)budget.week(s,p,t,w,{foodPrice:foodPrice(s,t),coalPrice:quote(s,t).coalPrice,bulkCoal:bulkNeed(s,t,'coal'),rent},emit);
    if(p.controlled||p.hunger>0)continue;
    const reserve=2*foodPrice(s,t)+(p.home!==null?2*rent:0);
    if(p.goal==='enterprise'&&p.workshop===null&&p.cash>=workshopCost+reserve){const q=quote(s,t);if(q.canSupply&&q.canBuy&&q.margin>=4)openWorkshop(s,p,t,'autonomous');}
    if(p.goal==='home'&&p.home===null&&p.cash>=reserve+2*rent)rentHome(s,p,t,'autonomous');
  }
}
function advance(s){
  s.turn++;
  for(const w of s.worlds){for(let i=0;i<w.rate;i++){
    w.week++;
    shipments.settle(s,w,emit);
    require('./carriage').week(s,w,emit);
    const ts=s.towns.filter(t=>t.world===w.id);
    for(const t of ts){
      if(!labour.active(s))for(const g of goods)t.stock[g]+=t.industry[g]*6;
      if(!fiscal.active(s))t.cash+=Math.floor(t.pop/2);
      work(s,t,w);
      if(labour.active(s)){const result=labour.produce(s,t,residents(s,t.id),w);emit(s,'labour.week',{town:t.id,...result});}
    }
    for(const r of s.routes){const a=ts.find(t=>t.id===r.a),b=ts.find(t=>t.id===r.b);if(!a||!b)continue;const g=r.good;const surplus=t=>t.stock[g]-need(s,t,g);const [x,y]=surplus(a)>surplus(b)?[a,b]:[b,a];trade(s,x,y,g,Math.min(10,Math.floor((surplus(x)-surplus(y))/2)),'rail');}
    fiscal.maintenance(s,ts);
    for(const t of ts){eat(s,t,w);livelihoods(s,t,w);}
    // Autonomous residents may relocate after repeated hunger. Player-controlled residents never auto-travel.
    for(const p of s.citizens.filter(p=>ts.some(t=>t.id===p.town)&&!p.controlled&&p.hunger>=2)){
      const from=town(s,p.town);
      const candidates=destinations(s,p).filter(t=>t.stock.food>=need(s,t,'food')+1&&t.stock.food>from.stock.food&&goods.some(g=>t.industry[g]>0&&t.cash>=wages[g]));
      candidates.sort((a,b)=>b.stock.food-a.stock.food||a.id.localeCompare(b.id));
      if(candidates.length)move(s,p,candidates[0],'autonomous');
    }
  }}
}
function dispatch(s,c){
  if(!c||typeof c.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(c.id))return {ok:false,error:'invalid command id'};
  if(Object.hasOwn(s.receipts,c.id))return clone(s.receipts[c.id]);
  const a=town(s,c.a),b=town(s,c.b),p=s.citizens.find(p=>p.id===c.citizen);let ok=false;const valid=goods.includes(c.good);
  if(c.actor==='rail'&&c.type==='build'&&a&&b&&a!==b&&a.world===b.world&&valid&&s.rail>=35&&!s.routes.some(r=>[r.a,r.b].includes(a.id)&&[r.a,r.b].includes(b.id))){s.rail-=35;fiscal.construction(s,[a,b],35);s.routes.push({a:a.id,b:b.id,good:c.good});ok=true;}
  if(c.actor==='council'&&c.type==='invest'&&a&&valid&&a.cash>=25&&a.stock.tools>=2){a.cash-=25;fiscal.construction(s,[a],25);a.stock.tools-=2;a.industry[c.good]++;ok=true;}
  if(c.actor==='council'&&c.type==='build-housing'&&a&&a.cash>=20&&a.stock.tools>=2&&a.housing<60){a.cash-=20;fiscal.construction(s,[a],20);a.stock.tools-=2;a.housing++;emit(s,'council.housing-built',{town:a.id,capacity:a.housing});ok=true;}
  if(c.actor==='merchant'&&c.type==='open'&&s.worlds.length>1&&!s.gate&&s.merchant>=40){s.merchant-=40;fiscal.construction(s,s.towns,40);s.gate=true;ok=true;}
  if(c.actor==='merchant'&&c.type==='ship'&&s.gate&&a&&b&&a.world!==b.world&&valid&&Number.isInteger(c.quantity)&&c.quantity>0&&c.quantity<=12&&a.stock[c.good]-need(s,a,c.good)>=c.quantity&&b.cash>=3*c.quantity){trade(s,a,b,c.good,c.quantity,'merchant');ok=true;}
  if(c.actor==='citizen'&&p){
    if(c.type==='set-household-budget')ok=budget.configure(s,p,c,emit);
    if(c.type==='take-control'&&!p.controlled){p.controlled=true;ok=true;}
    if(c.type==='release'&&p.controlled){p.controlled=false;p.job='auto';ok=true;}
    if(c.type==='choose-job'&&p.controlled&&!employment.employed(s,p)&&[...goods,'auto','rest','workshop'].includes(c.job)&&(c.job!=='workshop'||p.workshop===p.town)){p.job=c.job;ok=true;}
    if(c.type==='travel'&&p.controlled&&b)ok=move(s,p,b,'player');
    if(c.type==='choose-goal'&&p.controlled&&goals.includes(c.goal)){p.goal=c.goal;ok=true;}
    if(c.type==='rent-home'&&p.controlled)ok=rentHome(s,p,town(s,p.town),'player');
    if(c.type==='leave-home'&&p.controlled&&p.home!==null){leaveHome(s,p,'player');ok=true;}
    if(c.type==='open-workshop'&&p.controlled)ok=openWorkshop(s,p,town(s,p.town),'player');
    if(c.type==='close-workshop'&&p.controlled&&p.workshop!==null&&business.close(s,p,emit)){require('./mandates').close(s,p.id);require('./purchases').close(s,p.id);employment.closed(s,p,emit);emit(s,'citizen.workshop-closed',{citizen:p.id,town:p.workshop});p.workshop=null;if(p.job==='workshop')p.job='auto';ok=true;}
  }
  if(c.actor==='shipments'&&c.type==='enable'&&shipments.enable(s)){emit(s,'shipments.enabled',{profile:shipments.profile});ok=true;}
  if(c.actor==='freight'&&c.type==='enable'&&freight.enable(s)){emit(s,'freight.enabled',{profile:freight.profile});ok=true;}
  if(c.actor==='freight'&&freight.command(s,c,emit))ok=true;
  if(c.actor==='market'&&c.type==='enable'&&market.enable(s)){emit(s,'market.enabled',{profile:market.profile});ok=true;}
  if(c.actor==='market'&&p&&market.command(s,c,p,emit))ok=true;
  if(c.actor==='business'&&c.type==='enable'&&business.enable(s)){emit(s,'business.enabled',{profile:business.profile});ok=true;}
  if(c.actor==='business'&&p&&business.command(s,c,p,quote,emit))ok=true;
  if(c.actor==='employment'&&c.type==='enable'&&employment.enable(s)){emit(s,'employment.enabled',{profile:employment.profile});ok=true;}
  if(c.actor==='employment'&&p&&employment.command(s,c,p,emit))ok=true;
  if(c.actor==='treasury'&&c.type==='enable-circular'&&fiscal.enable(s)){emit(s,'fiscal.enabled',{profile:fiscal.profile,openingMoney:s.fiscal.openingMoney});ok=true;}
  if(c.actor==='treasury'&&c.type==='set-wage'&&fiscal.policy(s,a,c.wage)){emit(s,'fiscal.wage-set',{town:a.id,wage:c.wage});ok=true;}
  if(c.actor==='labour'&&c.type==='enable'&&labour.enable(s)){emit(s,'labour.enabled',{profile:labour.profile});ok=true;}
  if(c.actor==='labour'&&c.type==='set-priority'&&labour.policy(s,a,c.priority)){emit(s,'labour.priority-set',{town:a.id,priority:c.priority});ok=true;}
  if(c.actor==='clock'&&c.type==='advance'){advance(s);ok=true;}
  if(ok)emit(s,'command.accepted',{command:clone(c)});
  const result={ok,seq:s.seq,...(!ok?{error:'command rejected'}:{})};
  // defineProperty also handles the valid command ID "__proto__" as ordinary data.
  Object.defineProperty(s.receipts,c.id,{value:result,enumerable:true,writable:true,configurable:true});
  return clone(result);
}
function createWorld(id){
  if(!['steam','electric'].includes(id))throw Error('unknown world');
  const s=create();s.worlds=s.worlds.filter(w=>w.id===id);s.towns=s.towns.filter(t=>t.world===id);
  s.citizens=s.citizens.filter(p=>s.towns.some(t=>t.id===p.town));
  s.events=[];s.seq=0;emit(s,'citizens.initialized',{count:s.citizens.length});
  return s;
}
module.exports={create,createWorld,dispatch,clone,goods,migrate,need,foodPrice,opportunities,quote};
