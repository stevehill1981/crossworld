"""Real HTTP integration test using only Python's standard library."""
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path
from gcp_client import GCP
from gcp_discover import discover

ROOT = Path(__file__).resolve().parent
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
base = f'http://127.0.0.1:{port}'
client = GCP(base)
with tempfile.TemporaryDirectory() as tmp:
    save = Path(tmp)/'world.json'
    shutil.copy(ROOT/'fixtures/v2-save.json', save)
    old = json.loads(save.read_text())
    env = dict(os.environ, PORT=str(port), SAVE=str(save))
    def start():
        process = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=env)
        for _ in range(100):
            if process.poll() is not None:
                raise RuntimeError('Server exited')
            try:
                client.state()
                return process
            except OSError:
                time.sleep(.05)
        process.terminate()
        process.wait(timeout=5)
        raise RuntimeError('Server not ready')
    def stop(process):
        process.terminate()
        process.wait(timeout=5)
    server = start()
    try:
        new = client.state()
        assert new['version'] == 4
        manifest=discover(base)
        assert manifest['authority'] is None and manifest['federation'] is None and len(manifest['worlds'])==2
        assert 'merchant' in [r['id'] for r in manifest['local']['roles']]
        assert new['turn'] == old['turn'] and new['routes'] == old['routes']
        assert new['receipts'] == old['receipts']
        assert sum(t['cash'] for t in old['towns']) == sum(t['cash'] for t in new['towns']) + sum(p['cash'] for p in new['citizens'])
        assert new['events'][:len(old['events'])] == old['events']
        for url in ('/', '/citizen', '/citizen.js', '/style.css', '/rail', '/council', '/merchant', '/client.js'):
            with urllib.request.urlopen(base+url) as r:
                assert r.status == 200 and len(r.read()) > 100
        def cmd(actor, kind, **fields):
            result = client.command(actor, kind, **fields)
            assert result['ok'], result
            return result
        person = 'person-iron'
        assert not client.command('citizen', 'travel', citizen=person, b='mill')['ok']
        cmd('citizen', 'take-control', citizen=person)
        cmd('citizen', 'travel', citizen=person, b='mill', command_id='travel-once')
        saved = client.state()
        assert next(p for p in saved['citizens'] if p['id']==person)['town']=='mill'
        cmd('citizen', 'travel', citizen=person, b='mill', command_id='travel-once')
        assert client.state()==saved
        cmd('citizen', 'choose-job', citizen=person, job='food')
        cmd('clock', 'advance')
        cmd('citizen', 'choose-goal', citizen=person, goal='home')
        quote = client.economy()
        assert quote['seq'] == client.state()['seq']
        assert next(t for t in quote['towns'] if t['town']=='mill')['housingAvailable']==1
        cmd('citizen', 'rent-home', citizen=person)
        assert next(t for t in client.economy()['towns'] if t['town']=='mill')['housingAvailable']==0
        cmd('citizen', 'release', citizen=person)
        saved = client.state()
        stop(server)
        server = start()
        assert client.state() == saved
        print('PASS: actual v2 save migration, HTTP assets, independent Python client, citizen commands, idempotency, persistence across server restart')
    finally:
        if server.poll() is None:
            stop(server)
