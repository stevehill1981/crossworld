"""Optional real browser smoke test; requires Playwright and Chromium."""
import tempfile, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World
with tempfile.TemporaryDirectory() as directory:
    world=World(Path(directory),'steam'); world.start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True)
            page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
            page.on('pageerror',lambda error: errors.append(str(error)))
            page.on('dialog',lambda dialog: dialog.accept())
            page.goto(world.client.base+'/treasury'); expect(page.locator('#mode')).to_contain_text('Legacy')
            page.locator('#enable').click(); expect(page.locator('#mode')).to_contain_text('Circular')
            page.locator('#town').select_option('ash'); page.locator('#wage').select_option('2'); page.locator('#set').click()
            expect(page.locator('#message')).to_have_text('Accepted'); page.locator('#advance').click()
            expect(page.locator('#total')).to_contain_text('Difference 0'); expect(page.locator('#rows tr').filter(has_text='Ashwick').locator('td').nth(5)).not_to_have_text('—')
            assert world.client.state()['worlds'][0]['week']==1 and not errors,errors
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            browser.close()
    finally: world.stop()
print('PASS: fiscal browser gameplay and mobile layout')
