"""Optional browser scenario (requires Playwright and Chromium)."""
import os, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World, ok
from employment_http_test import prepare

with tempfile.TemporaryDirectory() as directory:
    world=World(Path(directory),'steam'); world.start()
    try:
        a=world.client; prepare(a)
        for actor in ('employment','business','market'): ok(a.command(actor,'enable'))
        mine,forge='person-iron','person-ash'
        ok(a.command('market','specialize',citizen=mine,specialty='mine'))
        ok(a.command('citizen','choose-job',citizen=mine,job='workshop'))
        ok(a.command('rail','build',a='ash',b='iron',good='food'))
        ok(a.command('citizen','take-control',citizen=forge))
        ok(a.command('citizen','open-workshop',citizen=forge))
        ok(a.command('citizen','choose-job',citizen=forge,job='workshop'))
        ok(a.command('business','fund',citizen=forge,amount=6))
        ok(a.command('clock','advance'))
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True)
            page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('dialog',lambda dialog: dialog.accept())
            page.goto(a.base+'/freight'); expect(page.locator('#mode')).to_contain_text('Ready')
            page.locator('#enable').click(); expect(page.locator('#mode')).to_have_text('Enabled')
            page.goto(a.base+'/shipments'); expect(page.locator('#mode')).to_contain_text('Ready')
            page.locator('#enable').click(); expect(page.locator('#mode')).to_have_text('Contracts enabled')
            page.goto(a.base+'/freight'); expect(page.locator('#mode')).to_contain_text('payment on arrival')
            page.locator('#line').select_option('ash:iron'); page.locator('#capacity').fill('1')
            page.locator('#offer').click(); expect(page.locator('#details')).to_contain_text('1/1 available')
            page.goto(a.base+'/market'); expect(page.locator('#mode')).to_contain_text('Enabled')
            page.locator('#person').select_option(mine); page.locator('#remote').check(); page.locator('#quantity').fill('2'); page.locator('#list').click()
            expect(page.locator('#listing')).to_contain_text('delivery allowed')
            page.locator('#person').select_option(forge); page.locator('#offer').select_option(mine)
            expect(page.locator('#offer-info')).to_contain_text('total 3/unit')
            page.locator('#buy').click(); expect(page.locator('#firm')).to_contain_text('1 open shipment')
            expect(page.locator('#firm')).to_contain_text('coal 0')
            page.goto(a.base+'/shipments'); expect(page.locator('#escrow')).to_contain_text('3')
            expect(page.locator('#pending')).to_contain_text('1 coal')
            first_week=a.state()['worlds'][0]['week']
            page.locator('#advance').click(); expect(page.locator('#clocks')).to_contain_text(f'week {first_week+1}')
            expect(page.locator('#escrow')).to_contain_text('3')
            page.locator('#advance').click(); expect(page.locator('#delivered')).to_contain_text('1 coal')
            expect(page.locator('#escrow')).to_contain_text('0')
            page.goto(a.base+'/market'); page.locator('#person').select_option(forge)
            expect(page.locator('#firm')).to_contain_text('tools 2')
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert not errors,errors
            browser.close()
    finally: world.stop()
print('PASS: shipment desk activation, explicit terms, booking, transit, delivery and production')
