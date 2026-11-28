"""Optional real browser check of retail controls against a live world."""
import os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from federation_test import World
from household_retail_http_test import play
with tempfile.TemporaryDirectory() as d:
    w=World(Path(d),'steam')
    try:
        w.start();play(w.client)
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,**({'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}))
            try:
                page=browser.new_page();page.goto(w.client.base+'/market',timeout=10000)
                page.select_option('#person','person-ash');expect(page.locator('#retail-status')).to_contain_text('Paused')
                page.fill('#retail-keep','3');page.click('#retail-enable');expect(page.locator('#retail-status')).to_contain_text('retain 3');expect(page.locator('#list')).to_be_disabled()
                page.click('#retail-pause');expect(page.locator('#retail-status')).to_contain_text('Paused');expect(page.locator('#list')).to_be_enabled()
            finally:browser.close()
        print('PASS: actual retail browser authorization, status, manual-list exclusion and pause')
    finally:w.stop()
