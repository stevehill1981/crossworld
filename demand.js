'use strict';
// Advisory messages, not escrow or authorization. Federation/1 stays unchanged.
const crypto=require('node:crypto'),profile='gcp-demand/1';
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const town=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
const qty=x=>Number.isInteger(x)&&x>=1&&x<=12;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const check=(v,m)=>{if(!v)throw Error(m);};
const good=x=>['coal','tools'].includes(x);
function terms(t){
 check(exact(t,['id','buyer','seller','buyerTown','sellerTown','importGood','exportGood','minImport','maxImport','maxExport'])&&hex(t.id)&&hex(t.buyer)&&hex(t.seller)&&t.buyer!==t.seller&&town(t.buyerTown)&&(t.sellerTown==='*'||town(t.sellerTown))&&good(t.importGood)&&good(t.exportGood)&&t.importGood!==t.exportGood&&qty(t.minImport)&&qty(t.maxImport)&&t.minImport<=t.maxImport&&qty(t.maxExport),'invalid demand terms');return t;
}
function sign(who,t){terms(t);check(t.buyer===who.authority&&who.peers.has(t.seller),'invalid demand destination');const b=Buffer.from(JSON.stringify({protocol:profile,kind:'request',terms:t}));return {payload:b.toString('base64url'),signature:crypto.sign(null,b,who.key).toString('base64url')};}
function decode(x,max){check(typeof x==='string'&&x.length>0&&x.length<=max&&/^[A-Za-z0-9_-]+$/.test(x),'invalid demand encoding');const b=Buffer.from(x,'base64url');check(b.toString('base64url')===x,'noncanonical demand encoding');return b;}
function verify(who,msg){check(exact(msg,['payload','signature']),'invalid demand envelope');const b=decode(msg.payload,4096),sig=decode(msg.signature,128),d=JSON.parse(b.toString('utf8'));check(exact(d,['protocol','kind','terms'])&&d.protocol===profile&&d.kind==='request','invalid demand protocol');const t=terms(d.terms);check(t.seller===who.authority,'demand addressed to another authority');const peer=who.peers.get(t.buyer);check(peer&&crypto.verify(null,b,peer,sig),'untrusted or invalid demand signature');return t;}
module.exports={profile,sign,verify};
