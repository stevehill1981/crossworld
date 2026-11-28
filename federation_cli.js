'use strict';
const fs=require('node:fs'), f=require('./federation');
const [action,...args]=process.argv.slice(2);
try {
  if(action==='init'&&args.length===2){
    const [world,file]=args,config=f.createConfig(world),who=f.identity(config);
    fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n',{mode:0o600,flag:'wx'});
    fs.writeFileSync(file+'.pub.pem',who.publicKey,{flag:'wx'});
    console.log(who.authority);
  }else if(action==='trust'&&args.length===2){
    const [file,peer]=args,config=JSON.parse(fs.readFileSync(file)),pem=fs.readFileSync(peer,'utf8'),id=f.fp(pem);
    config.peers[id]=pem;f.identity(config);
    fs.writeFileSync(file+'.tmp',JSON.stringify(config,null,2)+'\n',{mode:0o600,flag:'wx'});fs.renameSync(file+'.tmp',file);console.log(id);
  }else throw Error('Usage: node federation_cli.js init steam|electric identity.json | trust identity.json peer.pub.pem');
}catch(e){console.error(e.message);process.exitCode=1;}
