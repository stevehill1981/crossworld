"""Optional browser interaction test for direct market gameplay."""
import os, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World, ok
from employment_http_test import prepare

with tempfile.TemporaryDirectory() as directory:
    world = World(Path(directory), 'steam'); world.start()
    try:
        a = world.client; prepare(a)
        ok(a.command('employment','enable')); ok(a.command('business','enable'))
        mine, forge = 'person-iron', 'person-ash'
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True)
            page = browser.new_page(viewport={'width':390,'height':844}); errors = []
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('dialog',lambda dialog: dialog.accept())
            page.goto(a.base+'/market'); expect(page.locator('#mode')).to_contain_text('Ready')
            page.locator('#enable').click(); expect(page.locator('#mode')).to_contain_text('Enabled')
            page.locator('#person').select_option(mine)
            page.locator('#mine').click(); expect(page.locator('#firm')).to_contain_text('mine')
            ok(a.command('citizen','choose-job',citizen=mine,job='workshop'))
            ok(a.command('rail','build',a='ash',b='iron',good='food'))
            ok(a.command('citizen','take-control',citizen=forge)); ok(a.command('citizen','travel',citizen=forge,b='iron'))
            ok(a.command('citizen','open-workshop',citizen=forge)); ok(a.command('citizen','choose-job',citizen=forge,job='workshop'))
            ok(a.command('business','fund',citizen=forge,amount=4))
            page.locator('#advance').click(); expect(page.locator('#firm')).to_contain_text('coal 2')
            page.locator('#quantity').fill('2'); page.locator('#list').click(); expect(page.locator('#listing')).to_contain_text('2 coal at 2')
            page.locator('#person').select_option(forge); page.locator('#offer').select_option(mine)
            page.locator('#buy').click(); expect(page.locator('#firm')).to_contain_text('coal 1')
            page.locator('#advance').click(); expect(page.locator('#firm')).to_contain_text('tools 2')
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert not errors,errors
            browser.close()
    finally: world.stop()
print('PASS: market browser enable, specialty, listing, buy, production and mobile overflow')
