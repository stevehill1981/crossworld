"""Optional live browser test. Requires Playwright and Chromium."""
import tempfile
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from harbor_test import Harbor

with tempfile.TemporaryDirectory() as directory:
    world=Harbor(Path(directory)); world.start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True)
            page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
            page.on('pageerror',lambda error: errors.append(str(error)))
            page.goto(world.client.base+'/')
            expect(page.locator('#stats')).to_contain_text('Week 0')
            page.locator('#build').click(); expect(page.locator('#stats')).to_contain_text('Breakwater 1/1')
            page.locator('#planning').select_option('autonomous'); page.locator('#setPlanning').click()
            expect(page.locator('#status')).to_contain_text('Command completed')
            resident=browser.new_page(viewport={'width':390,'height':844}); resident.on('pageerror',lambda error: errors.append(str(error)))
            resident.goto(world.client.base+'/resident'); expect(resident.locator('#name')).to_have_text('Mara')
            resident.locator('#take').click(); expect(resident.locator('#details')).to_contain_text('Player')
            resident.locator('#job').select_option('forge'); resident.locator('#choose').click(); expect(resident.locator('#details')).to_contain_text('Forging')
            resident.locator('#tick').click(); expect(resident.locator('#settlement')).to_contain_text('Week 1')
            page.locator('#refresh').click(); expect(page.locator('#roster')).to_contain_text('Mara · forge · player · meals 1/1')
            assert resident.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert world.client.state()['week']==1 and not errors, errors
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            browser.close()
    finally: world.stop()
print('PASS: live Harbor browser, local commands and mobile layout')
