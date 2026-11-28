"""Optional real browser test; requires Playwright and Chromium."""
import os, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World, ok
from employment_http_test import prepare

with tempfile.TemporaryDirectory() as directory:
    world=World(Path(directory),'steam'); world.start()
    try:
        a=world.client; prepare(a)
        ok(a.command('employment','enable'))
        ok(a.command('employment','post-job',citizen='person-iron',wage=3))
        ok(a.command('employment','accept-job',citizen='person-mill',owner='person-iron'))
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True)
            page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
            page.on('pageerror',lambda error: errors.append(str(error)))
            page.on('dialog',lambda dialog: dialog.accept())
            page.goto(a.base+'/business'); expect(page.locator('#mode')).to_contain_text('Ready')
            page.locator('#enable').click(); expect(page.locator('#mode')).to_contain_text('Enabled')
            page.locator('#person').select_option('person-iron'); page.locator('#amount').fill('6'); page.locator('#fund').click(); expect(page.locator('#cash')).to_have_text('6')
            page.locator('#buy').click(); expect(page.locator('#coal')).to_have_text('1')
            page.locator('#advance').click(); expect(page.locator('#tools')).to_have_text('2')
            page.locator('#quantity').fill('2'); page.locator('#sell').click(); expect(page.locator('#tools')).to_have_text('0')
            assert a.business()['accounts'][0]['revenue']>0
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert not errors,errors
            browser.close()
    finally: world.stop()
print('PASS: business browser controls, inventory, sale and mobile overflow')
