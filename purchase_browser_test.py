"""Optional live UI check; requires Playwright and Chromium."""
import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World
from harbor_test import Harbor

with tempfile.TemporaryDirectory() as directory:
    steam, harbor=World(Path(directory),'steam'),Harbor(Path(directory))
    steam.trust(harbor);harbor.trust(steam)
    try:
        harbor.start()
        with sync_playwright() as p:
            kwargs={'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}
            browser=p.chromium.launch(headless=True,**kwargs)
            try:
                page=browser.new_page(); page.goto(harbor.client.base+'/purchases',timeout=10000)
                page.select_option('#peer',steam.id);page.click('#authorize')
                expect(page.locator('#entries')).to_contain_text('2 lots left',timeout=5000)
                page.get_by_role('button',name='Revoke',exact=True).click()
                expect(page.locator('#entries')).to_contain_text('Revoked',timeout=5000)
                assert harbor.client.state()['purchaseMandates'][0]['revoked']
            finally: browser.close()
        print('PASS: actual purchase authorization and revocation browser interactions')
    finally: steam.stop();harbor.stop()
