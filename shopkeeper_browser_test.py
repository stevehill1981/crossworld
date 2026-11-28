"""Optional live browser check of the shopkeeper controls."""
import os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from federation_test import World
from shopkeeper_http_test import play
with tempfile.TemporaryDirectory() as d:
    w=World(Path(d),'steam')
    try:
        w.start();play(w.client)
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,**({'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}))
            try:
                page=browser.new_page();page.goto(w.client.base+'/market',timeout=10000)
                page.select_option('#person','person-mill');expect(page.locator('#procurement-status')).to_contain_text('Paused')
                page.fill('#shop-target','4');page.click('#shop-enable');expect(page.locator('#procurement-status')).to_contain_text('stock target 4')
                page.click('#shop-pause');expect(page.locator('#procurement-status')).to_contain_text('Paused')
            finally:browser.close()
        print('PASS: actual browser shop procurement authorization, status and pause')
    finally:w.stop()
