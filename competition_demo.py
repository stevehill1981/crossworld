"""Persistent three-world local demo. --prepare explicitly authorizes demo trades on fresh worlds."""
import argparse
import os
import subprocess
import time
import uuid
from pathlib import Path
from gcp_client import GCP, federation_status
from private_commerce_walkthrough import setup, command, post, OWNER
from demand_competition_scenario import prepare as prepare_demand_competition
from reliability_scenario import prepare as prepare_reliability
from supplier_discovery_scenario import prepare as prepare_discovery

ROOT=Path(__file__).resolve().parent
NAMES=('cheap','dear','buyer')
PORTS=(8081,8082,8084)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--prepare',action='store_true',help='Set up both supplier mandates and buyer policies in fresh demo worlds')
    p.add_argument('--needs',action='store_true',help='Prepare a forge with a one-coal replenishment target and two competing mines')
    p.add_argument('--planning',action='store_true',help='Prepare a forge that learns its coal target from actual production')
    p.add_argument('--reliability',action='store_true',help='Prepare competing suppliers after a deliberately cancelled trade')
    p.add_argument('--discovery',action='store_true',help='Prepare two suppliers and one buyer discovery policy')
    p.add_argument('--demand-competition',action='store_true',help='Prepare one supplier with two competing buyers')
    p.add_argument('--data',type=Path,default=ROOT/'competition-worlds')
    args=p.parse_args();
    if sum((args.needs,args.planning,args.reliability,args.discovery,args.demand_competition))>1:p.error('Choose only one scenario')
    if (args.needs or args.planning or args.reliability or args.discovery) and not args.prepare:p.error('Scenario flags require --prepare on fresh worlds')
    if args.data==ROOT/'competition-worlds':
        if args.demand_competition:args.data=ROOT/'demand-competition-worlds'
        elif args.discovery:args.data=ROOT/'discovery-worlds'
        elif args.reliability:args.data=ROOT/'reliability-worlds'
        elif args.planning:args.data=ROOT/'planning-worlds'
        elif args.needs:args.data=ROOT/'needs-worlds'
    needs=args.needs or args.planning
    data=args.data.resolve(); data.mkdir(parents=True,exist_ok=True)
    paths={n:data/(n+'.identity.json') for n in NAMES}
    expected=[p for path in paths.values() for p in (path,Path(str(path)+'.pub.pem'))]
    if not any(p.exists() for p in expected):
        if any(data.glob('*.save.json')):raise RuntimeError('Recover existing identities before continuing')
        for n,path in paths.items():subprocess.run(['node','federation_cli.js','init','steam',str(path)],cwd=ROOT,check=True)
        for n in NAMES[:2]:
            for a,b in ((n,'buyer'),('buyer',n)):
                subprocess.run(['node','federation_cli.js','trust',str(paths[a]),str(paths[b])+'.pub.pem'],cwd=ROOT,check=True)
    elif not all(p.exists() for p in expected):raise RuntimeError('Incomplete identities; no keys replaced')
    processes=[]
    clients=[GCP(f'http://127.0.0.1:{port}') for port in PORTS]
    try:
        for n,port in zip(NAMES,PORTS):
            env=dict(os.environ,PORT=str(port),IDENTITY=str(paths[n]),SAVE=str(data/(n+'.save.json')))
            processes.append(subprocess.Popen(['node','server.js'],cwd=ROOT,env=env))
        for _ in range(100):
            if any(p.poll() is not None for p in processes):raise RuntimeError('World failed to start')
            try:states=[federation_status(c) for c in clients];break
            except OSError:time.sleep(.05)
        else:raise RuntimeError('Worlds not ready')
        if args.prepare:
            if any(c.state()['turn']!=0 or c.state()['version']!=4 or s['transfers'] for c,s in zip(clients,states)):raise RuntimeError('--prepare requires fresh worlds; no setup changes made')
            if len({s['authority'] for s in states})!=3 or any(s['authority'] not in states[2]['peers'] or states[2]['authority'] not in s['peers'] for s in states[:2]):raise RuntimeError('Separate mutually trusted authorities required')
            a,c,b=clients
            if args.demand_competition:
                prepare_demand_competition(b,a,c)
            elif args.discovery:
                prepare_discovery(a,c,b,states[2]['authority'])
            elif args.reliability:
                key=prepare_reliability(a,c,b,states[0]['authority'],states[1]['authority'],states[2]['authority'])
                print('Deliberately cancelled and refunded demo trade: '+key,flush=True)
            else:
                setup(a,needs);setup(c,needs);setup(b,not needs)
                for client,s,cost in zip(clients[:2],states[:2],(1,2)):
                    terms=dict(action='create',owner=OWNER,localTown='iron',remoteTown='iron',maxLots=1)
                    if needs:
                        terms['maxLots']=2
                        post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=s['authority'],giveGood='tools',giveQuantity=3,wantGood='coal',wantQuantity=1,keep=0,targetStock=3 if args.planning else 1,**({'planningTurns':4} if args.planning else {})))
                        post(client,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=states[2]['authority'],giveGood='coal',giveQuantity=2 if args.planning and cost==1 else 1,wantGood='tools',wantQuantity=cost,keep=0))
                    else:
                        post(b,'/purchases/action',dict(terms,id=str(uuid.uuid4()),peer=s['authority'],giveGood='coal',giveQuantity=cost,wantGood='tools',wantQuantity=2,keep=1))
                        post(client,'/mandates/action',dict(terms,id=str(uuid.uuid4()),peer=states[2]['authority'],giveGood='tools',giveQuantity=2,wantGood='coal',wantQuantity=cost,keep=0))
                for client in clients:command(client,'citizen','release',citizen=OWNER)
                for client in clients[:2]:command(client,'clock','advance')
        if args.demand_competition:
            print('Supplier: http://127.0.0.1:8084/mandates\nSmall buyer: http://127.0.0.1:8081/purchases\nLarge buyer: http://127.0.0.1:8082/purchases\nRun: python gcp_demand_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082\nCtrl-C stops the worlds. Saves and keys remain in '+str(data),flush=True)
        else:print('Cheap supplier: http://127.0.0.1:8081/mandates\nDear supplier: http://127.0.0.1:8082/mandates\nBuyer: http://127.0.0.1:8084/purchases\nRun: python gcp_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082\nCtrl-C stops the worlds. Saves and keys remain in '+str(data),flush=True)
        while all(p.poll() is None for p in processes):time.sleep(.5)
        raise RuntimeError('A world stopped unexpectedly')
    except KeyboardInterrupt:pass
    finally:
        for p in processes:
            if p.poll() is None:p.terminate()
        for p in processes:
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:p.kill();p.wait()

if __name__=='__main__':main()
