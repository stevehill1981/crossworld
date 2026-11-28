"""Optional actual two-tab UI test. Requires Playwright and Chromium."""
import json
import os
import shutil
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from federation_test import World, stock

with tempfile.TemporaryDirectory() as directory:
    tmp=Path(directory)
    steam,electric=World(tmp,'steam'),World(tmp,'electric')
    steam.trust(electric);electric.trust(steam)
    try:
        steam.start();electric.start()
        with sync_playwright() as playwright:
            binary=os.environ.get('CHROMIUM') or shutil.which('chromium')
            browser=playwright.chromium.launch(executable_path=binary,headless=True)
            context=browser.new_context(viewport={'width':390,'height':844})
            a,b=context.new_page(),context.new_page();errors=[]
            for page,world in [(a,steam),(b,electric)]:
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(world.client.base+'/federation')
                expect(page.locator('#status')).to_contain_text('Authority ready')
            a.locator('#offer').click()
            expect(a.locator('#status')).to_contain_text('offered')
            def relay(source,destination,button,state):
                message=source.locator('#outgoing').input_value()
                assert json.loads(message)['signature']
                destination.locator('#incoming').fill(message)
                expect(destination.locator('#preview')).to_contain_text('4 coal')
                destination.locator('#'+button).click()
                expect(destination.locator('#status')).to_contain_text(state)
            relay(a,b,'accept','accepted');relay(b,a,'commit','committed');relay(a,b,'finish','finished')
            assert stock(steam.client,'iron','tools')==13 and stock(electric.client,'port','coal')==24
            assert not errors,errors
            for page in (a,b):assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            browser.close()
            print('PASS: two browser tabs, signed term preview, complete exchange, mobile viewport')
    finally:steam.stop();electric.stop()
