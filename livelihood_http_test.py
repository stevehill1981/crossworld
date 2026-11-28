"""Independent HTTP client tests against a genuine v3 save, with restart."""
import json, os, shutil, socket, subprocess, tempfile, time
from pathlib import Path
from gcp_client import GCP
ROOT = Path(__file__).resolve().parent
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
client = GCP(f'http://127.0.0.1:{port}')
with tempfile.TemporaryDirectory() as tmp:
    save = Path(tmp)/'world.json'
    shutil.copy(ROOT/'fixtures/v3-save.json', save)
    old = json.loads(save.read_text())
    def start():
        p = subprocess.Popen(['node','server.js'], cwd=ROOT, env=dict(os.environ, PORT=str(port), SAVE=str(save)))
        for _ in range(100):
            if p.poll() is not None:
                raise RuntimeError('server exited')
            try:
                client.state()
                return p
            except OSError:
                time.sleep(.05)
        p.terminate(); p.wait(timeout=5)
        raise RuntimeError('server not ready')
    def stop(p):
        p.terminate(); p.wait(timeout=5)
    def cmd(actor, kind, **fields):
        result = client.command(actor, kind, **fields)
        assert result['ok'], result
        return result
    def ada():
        return next(p for p in client.state()['citizens'] if p['id']=='person-iron')
    p = start()
    try:
        new = client.state()
        assert new['version']==4 and new['turn']==old['turn'] and new['receipts']==old['receipts']
        assert new['events'][:-1]==old['events']
        assert new['routes']==old['routes']
        person='person-iron'
        cmd('citizen','take-control',citizen=person)
        cmd('clock','advance')
        assert ada()['cash']>=12
        cmd('citizen','open-workshop',citizen=person,command_id='workshop-once')
        saved=client.state()
        cmd('citizen','open-workshop',citizen=person,command_id='workshop-once')
        assert client.state()==saved
        cmd('citizen','choose-job',citizen=person,job='workshop')
        q=client.economy();assert q['seq']==client.state()['seq']
        cmd('clock','advance')
        assert ada()['businessWeeks']==1 and ada()['businessProfit']==5
        cmd('citizen','rent-home',citizen=person)
        cmd('citizen','choose-goal',citizen=person,goal='home')
        cmd('citizen','release',citizen=person)
        saved=client.state()
        stop(p);p=start()
        assert client.state()==saved
        print('PASS: v3 fixture upgraded via HTTP, independent market quotes, workshop retry and operation, housing and ambition, restart persistence')
    finally:
        if p.poll() is None: stop(p)
