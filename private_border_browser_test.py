"""Optional browser smoke test for private border page (requires Playwright)."""
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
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
            browser=p.chromium.launch(headless=True)
            page=browser.new_page(); page.goto(a.base+'/private-border',timeout=10000)
            page.locator('#exchange').wait_for(state='visible'); page.select_option('#owner','person-iron')
            assert page.locator('#local').input_value()=='iron'
            assert 'person-iron' in page.locator('#stocks').inner_text()
            browser.close()
        print('PASS: private border browser smoke test')
    finally: steam.stop(); harbor.stop()
