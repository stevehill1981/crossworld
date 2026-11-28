"""Optional real browser smoke test (Playwright and Chromium)."""
import os, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World, ok
from employment_http_test import prepare

with tempfile.TemporaryDirectory() as directory:
    world=World(Path(directory),'steam'); world.start()
    try:
        prepare(world.client)
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True)
            page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
            page.on('pageerror',lambda error: errors.append(str(error)))
            page.on('dialog',lambda dialog: dialog.accept())
            base=world.client.base
            page.goto(base+'/employment'); expect(page.locator('#mode')).to_contain_text('Ready')
            page.locator('#enable').click(); expect(page.locator('#mode')).to_contain_text('enabled')
            page.locator('#person').select_option('person-iron'); page.locator('#wage').select_option('3'); page.locator('#post').click(); expect(page.locator('#owner-info')).to_contain_text('vacant')
            page.locator('#person').select_option('person-mill'); page.locator('#offer').select_option('person-iron'); page.locator('#accept').click(); expect(page.locator('#contract')).to_contain_text('Employed by Ada')
            page.locator('#advance').click(); expect(page.locator('#ledger')).to_contain_text('pay 3, owner profit 2')
            assert world.client.employment()['offers'][0]['paid']==3
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            page.goto(base+'/citizen'); page.locator('#person').select_option('person-mill'); expect(page.locator('#employment-status')).to_contain_text('Private work'); expect(page.locator('#choose')).to_be_disabled()
            page.goto(base+'/employment'); page.locator('#person').select_option('person-mill'); page.locator('#quit').click(); expect(page.locator('#contract')).to_contain_text('No private employment contract')
            assert world.client.employment()['offers'][0]['worker'] is None and not errors,errors
            browser.close()
    finally: world.stop()
print('PASS: employment browser controls, citizen state and mobile overflow')
