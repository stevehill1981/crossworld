"""Start a local, persistent two-authority demo. No network publication or dependencies."""
import os
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'demo-worlds'


def main():
    DATA.mkdir(exist_ok=True)
    paths = {world: DATA / (world + '.identity.json') for world in ('steam', 'electric')}
    expected = [p for path in paths.values() for p in (path, Path(str(path)+'.pub.pem'))]
    if not any(p.exists() for p in expected):
        if any(DATA.glob('*.save.json')):
            raise RuntimeError('Existing saves need their original identities; refusing to create new keys.')
        for world, path in paths.items():
            subprocess.run(['node', 'federation_cli.js', 'init', world, str(path)], cwd=ROOT, check=True)
        for world, peer in (('steam', 'electric'), ('electric', 'steam')):
            subprocess.run(['node', 'federation_cli.js', 'trust', str(paths[world]), str(paths[peer])+'.pub.pem'], cwd=ROOT, check=True)
    elif not all(p.exists() for p in expected):
        raise RuntimeError('Incomplete identity setup. Recover the original identity files; no keys were replaced.')
    processes=[]
    try:
        for world, port in (('steam',8081),('electric',8082)):
            env=dict(os.environ, PORT=str(port), IDENTITY=str(paths[world]), SAVE=str(DATA/(world+'.save.json')))
            processes.append(subprocess.Popen(['node','server.js'],cwd=ROOT,env=env))
        time.sleep(.4)
        if any(p.poll() is not None for p in processes):raise RuntimeError('A world failed to start; inspect its error output.')
        print('Steam:    http://127.0.0.1:8081/federation\nElectric: http://127.0.0.1:8082/federation\nCtrl-C stops both. Saves and private identity keys stay in demo-worlds.',flush=True)
        while all(p.poll() is None for p in processes):time.sleep(.5)
        raise RuntimeError('A world stopped unexpectedly.')
    except KeyboardInterrupt:
        pass
    finally:
        for p in processes:
            if p.poll() is None:p.terminate()
        for p in processes:
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:p.kill();p.wait()


if __name__=='__main__':main()
