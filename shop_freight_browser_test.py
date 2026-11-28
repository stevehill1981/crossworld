"""Optional browser test of the freight consent checkbox and persisted status."""
import os,tempfile
from pathlib import Path
from federation_test import World
from shop_freight_http_test import play
from playwright.sync_api import sync_playwright,expect

with tempfile.TemporaryDirectory() as d:
    w=World(Path(d),'steam')
    try:
        w.start();play(w.client)
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,**({'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}))
            try:
                page=browser.new_page();page.goto(w.client.base+'/market',timeout=10000)
                page.select_option('#person','person-mill');expect(page.locator('#shop-freight')).to_be_checked()
                page.uncheck('#shop-freight');page.click('#shop-enable');expect(page.locator('#procurement-status')).to_contain_text('local only')
                page.check('#shop-freight');page.click('#shop-enable');expect(page.locator('#procurement-status')).to_contain_text('freight allowed')
                print('PASS: browser opt-in and status')
            finally:browser.close()
    finally:w.stop()
