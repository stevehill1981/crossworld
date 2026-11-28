"""Launch a persistent Node Steam world and an independent Python Harbor authority."""
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT=Path(__file__).resolve().parent
DATA=ROOT/'harbor-demo-worlds'


def main():
    DATA.mkdir(exist_ok=True)
    steam=DATA/'steam.identity.json'; harbor=DATA/'harbor.identity.json'
    expected=[p for path in (steam,harbor) for p in (path,Path(str(path)+'.pub.pem'))]
    def run(*args): subprocess.run(args,cwd=ROOT,check=True)
    if not any(p.exists() for p in expected):
        if any(DATA.glob('*.save.json')): raise RuntimeError('Recover original identities before using existing saves.')
        run('node','federation_cli.js','init','steam',str(steam))
        run(sys.executable,'harbor.py','init',str(harbor))
        run('node','federation_cli.js','trust',str(steam),str(harbor)+'.pub.pem')
        run(sys.executable,'harbor.py','trust',str(harbor),str(steam)+'.pub.pem')
    elif not all(p.exists() for p in expected): raise RuntimeError('Incomplete identity setup; no keys replaced.')
    processes=[]
    try:
        processes.append(subprocess.Popen(['node','server.js'],cwd=ROOT,env=dict(os.environ,PORT='8081',IDENTITY=str(steam),SAVE=str(DATA/'steam.save.json'))))
        processes.append(subprocess.Popen([sys.executable,'harbor.py','serve',str(harbor),str(DATA/'harbor.save.json'),'--port','8083'],cwd=ROOT))
        time.sleep(.5)
        if any(p.poll() is not None for p in processes): raise RuntimeError('A world failed to start.')
        print('Steam: http://127.0.0.1:8081/federation\nHaven: http://127.0.0.1:8083/\nCtrl-C stops both. Persistent saves and identities in harbor-demo-worlds.',flush=True)
        while all(p.poll() is None for p in processes): time.sleep(.5)
        raise RuntimeError('A world stopped unexpectedly.')
    except KeyboardInterrupt: pass
    finally:
        for p in processes:
            if p.poll() is None:p.terminate()
        for p in processes:
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:p.kill();p.wait()

if __name__=='__main__':main()
