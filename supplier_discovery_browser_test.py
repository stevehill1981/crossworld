"""Optional live UI smoke test. Set CHROMIUM_EXECUTABLE for a system browser."""
import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from employment_http_test import prepare
from federation_test import World, ok
from harbor_test import Harbor

with tempfile.TemporaryDirectory() as directory:
    steam, harbor = World(Path(directory), 'steam'), Harbor(Path(directory))
    steam.trust(harbor); harbor.trust(steam)
    try:
        steam.start(); harbor.start(); a=steam.client; prepare(a)
        for actor in ('employment','business','market','freight','shipments'): ok(a.command(actor,'enable'))
        with sync_playwright() as p:
            kwargs={'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}
            browser=p.chromium.launch(headless=True,**kwargs)
            try:
                page=browser.new_page(); page.goto(a.base+'/purchases',timeout=10000)
                page.locator('#form').wait_for(state='visible'); page.select_option('#owner','person-iron')
                page.select_option('#peer','*'); page.fill('#target','3'); page.fill('#planning','4'); page.fill('#premium','3'); page.click('#create')
                expect(page.locator('#status')).to_contain_text('Authorized.',timeout=5000)
                expect(page.locator('#journal')).to_contain_text('2/2 acceptances remaining')
                expect(page.locator('#journal')).to_contain_text('Forecast 2 / cap 3;')
                expect(page.locator('#journal')).to_contain_text('Discovered counterparties (accepted trades):')
                assert a.state()['purchases']['entries'][0]['reliabilityPremium']==3
                assert a.state()['purchases']['entries'][0]['peer']==a.state()['purchases']['entries'][0]['remoteTown']=='*'
                assert a.state()['version']==18 and a.state()['purchases']['entries'][0]['planningTurns']==4
                page.click('#revoke'); expect(page.locator('#status')).to_contain_text('Revoked.',timeout=5000)
                expect(page.locator('#journal')).to_contain_text('revoked')
                assert a.state()['purchases']['entries'][0]['revoked']
            finally: browser.close()
        print('PASS: create and revoke adaptive discovery purchase mandate using the actual browser interface')
    finally: steam.stop(); harbor.stop()
