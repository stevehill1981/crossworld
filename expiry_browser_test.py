"""Optional UI interaction smoke test; actual browser required."""
import os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World
from harbor_test import Harbor
from private_commerce_walkthrough import setup, command, OWNER

with tempfile.TemporaryDirectory() as directory:
    seller, buyer=World(Path(directory),'steam'),Harbor(Path(directory));seller.trust(buyer);buyer.trust(seller)
    try:
        seller.start();buyer.start();setup(seller.client)
        with sync_playwright() as p:
            kwargs={'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}
            browser=p.chromium.launch(headless=True,**kwargs)
            try:
                page=browser.new_page();page.goto(seller.client.base+'/mandates',timeout=10000)
                page.locator('#form').wait_for(state='visible');page.select_option('#owner',OWNER);page.select_option('#peer',buyer.id)
                page.fill('#remote','haven');page.fill('#giveQty','2');page.fill('#wantQty','1');page.fill('#lots','1');page.fill('#keep','0')
                page.check('#expires');page.fill('#offerLifetime','1');page.click('#create')
                expect(page.locator('#journal')).to_contain_text('Offer lifetime: 1 seller turns')
                command(seller.client,'citizen','release',citizen=OWNER);command(seller.client,'clock','advance');page.click('#refresh')
                expect(page.locator('#journal')).to_contain_text('offered, deadline turn')
                command(seller.client,'clock','advance');page.click('#refresh');expect(page.locator('#journal')).to_contain_text('cancelled, deadline turn')
            finally:browser.close()
        print('PASS: authorize and inspect expiring offers through the actual browser')
    finally:seller.stop();buyer.stop()
