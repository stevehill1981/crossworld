"""Optional end-to-end smoke test. Requires Python Playwright and Chromium."""
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
base = f'http://127.0.0.1:{port}'
with tempfile.TemporaryDirectory() as tmp:
    env = dict(os.environ, PORT=str(port), SAVE=str(Path(tmp)/'world.json'))
    def start():
        process = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=env)
        for _ in range(100):
            try:
                with urllib.request.urlopen(base+'/state', timeout=1) as response:
                    if response.status == 200:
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
        with sync_playwright() as p:
            binary = os.environ.get('CHROMIUM') or shutil.which('chromium')
            browser = p.chromium.launch(executable_path=binary, headless=True)
            context = browser.new_context(viewport={'width': 390, 'height': 844})
            citizen = context.new_page()
            errors = []
            citizen.on('pageerror', lambda error: errors.append(str(error)))
            citizen.goto(base+'/citizen')
            expect(citizen.locator('#location')).to_contain_text('Ironbridge')
            expect(citizen.locator('#cash')).to_have_text('8')
            expect(citizen.locator('#travel')).to_be_disabled()
            citizen.locator('#control').click()
            expect(citizen.locator('#mode')).to_contain_text('You direct')
            rail = context.new_page()
            rail.on('pageerror', lambda error: errors.append(str(error)))
            rail.goto(base+'/rail')
            rail.get_by_role('button', name='Build route (35)').click()
            expect(rail.locator('#message')).to_have_text('Accepted')
            expect(citizen.locator('#destination')).to_have_value('mill', timeout=7000)
            citizen.locator('#travel').click()
            expect(citizen.locator('#location')).to_contain_text('Millford')
            expect(citizen.locator('#cash')).to_have_text('5')
            citizen.locator('#job').select_option('food')
            citizen.locator('#choose').click()
            expect(citizen.locator('#last')).to_contain_text('Current preference: food')
            citizen.locator('#advance').click()
            expect(citizen.locator('#worked')).to_have_text('1')
            expect(citizen.locator('#meals')).to_have_text('1')
            expect(citizen.locator('#housing-market')).to_contain_text('1 vacant')
            citizen.locator('#rent').click()
            expect(citizen.locator('#home')).to_contain_text('Rented home')
            citizen.locator('#goal').select_option('home')
            citizen.locator('#set-goal').click()
            expect(citizen.locator('#current-goal')).to_contain_text('home')
            citizen.locator('#release').click()
            expect(citizen.locator('#mode')).to_contain_text('Autonomous')
            assert not errors, errors
            assert citizen.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            browser.close()
        with urllib.request.urlopen(base+'/state') as r:
            saved=json.load(r)
        stop(server)
        server=start()
        with urllib.request.urlopen(base+'/state') as r:
            assert json.load(r)==saved
        print('PASS: mobile-width browser, two independent clients, job, meal, travel, autonomy, restart persistence')
    finally:
        if server.poll() is None:
            stop(server)
