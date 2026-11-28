"""Optional browser smoke test for both sides of voluntary demand exchange."""
import os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from federation_test import World
from private_commerce_walkthrough import setup

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp);(root/'b').mkdir();a,b=World(root,'steam'),World(root/'b','steam');a.trust(b);b.trust(a)
    try:
        a.start();b.start();setup(a.client,True);setup(b.client)
        with sync_playwright() as p:
            kwargs={'executable_path':os.environ['CHROMIUM_EXECUTABLE']} if os.environ.get('CHROMIUM_EXECUTABLE') else {}
            browser=p.chromium.launch(headless=True,**kwargs)
            try:
                page=browser.new_page();page.goto(a.client.base+'/mandates',timeout=10000)
                page.locator('#form').wait_for(state='visible');page.select_option('#owner','person-iron');page.select_option('#peer','*')
                page.select_option('#give','coal');page.select_option('#want','tools');page.fill('#giveQty','1');page.fill('#wantQty','1')
                page.check('#surplus');page.check('#onDemand');page.fill('#batchLimit','3');page.fill('#importTarget','4');page.click('#create')
                expect(page.locator('#journal')).to_contain_text('Respond to signed demand only')
                page.goto(b.client.base+'/purchases',timeout=10000);page.locator('#form').wait_for(state='visible');page.select_option('#owner','person-iron');page.select_option('#peer','*')
                page.select_option('#give','tools');page.select_option('#want','coal');page.fill('#giveQty','3');page.fill('#wantQty','1');page.fill('#target','4');page.check('#advertiseDemand');page.click('#create')
                expect(page.locator('#journal')).to_contain_text('Signed demand advertising enabled')
                page.click('#revoke');expect(page.locator('#journal')).to_contain_text('revoked')
                print('PASS: browser demand opt-in and revocation')
            finally:browser.close()
    finally:a.stop();b.stop()
