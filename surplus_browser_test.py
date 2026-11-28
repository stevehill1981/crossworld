"""Optional UI smoke test for surplus mandate authorization."""
import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World
from harbor_test import Harbor
from private_commerce_walkthrough import setup

with tempfile.TemporaryDirectory() as tmp:
    a,b=World(Path(tmp),'steam'),Harbor(Path(tmp));a.trust(b);b.trust(a)
    try:
        a.start();b.start();setup(a.client,True)
        with sync_playwright() as p:
            kwargs={'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}
            browser=p.chromium.launch(headless=True,**kwargs)
            try:
                page=browser.new_page();page.goto(a.client.base+'/mandates',timeout=10000)
                page.locator('#form').wait_for(state='visible');page.select_option('#owner','person-iron');page.select_option('#peer',b.id)
                page.select_option('#give','coal');page.select_option('#want','tools');page.fill('#giveQty','1');page.fill('#wantQty','1')
                page.check('#surplus');page.fill('#batchLimit','3');page.fill('#importTarget','4');page.click('#create')
                expect(page.locator('#status')).to_contain_text('Authorized.',timeout=5000)
                expect(page.locator('#journal')).to_contain_text('Surplus mode: up to 3 lots/offer')
                page.click('#revoke');expect(page.locator('#status')).to_contain_text('Revoked.')
                print('PASS: surplus mandate browser create and revoke')
            finally:browser.close()
    finally:a.stop();b.stop()
