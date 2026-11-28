"""Optional browser smoke test for citizen budgeting."""
import os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from federation_test import World
with tempfile.TemporaryDirectory() as directory:
    w=World(Path(directory),'steam')
    try:
        w.start()
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,**({'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}))
            try:
                page=browser.new_page();page.goto(w.client.base+'/citizen',timeout=10000)
                page.select_option('#person','person-ash');page.click('#control');expect(page.locator('#mode')).to_contain_text('You direct')
                page.click('#rent');expect(page.locator('#home')).to_contain_text('Rented home')
                page.check('#budget-enabled');page.fill('#budget-savings','5');page.fill('#budget-price','3');page.click('#budget-save');expect(page.locator('#budget-status')).to_contain_text('Heating authorized')
                page.click('#release');expect(page.locator('#mode')).to_contain_text('Autonomous');page.click('#advance');expect(page.locator('#budget-last')).to_contain_text('Last decision:')
                page.click('#control');expect(page.locator('#budget-save')).to_be_enabled();page.uncheck('#budget-enabled');page.click('#budget-save');expect(page.locator('#budget-status')).to_contain_text('Heating paused')
            finally:browser.close()
        print('PASS: household budget authorization, autonomy, weekly decision and pause via browser')
    finally:w.stop()
