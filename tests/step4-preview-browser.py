"""Read-only local Chromium smoke test; requires playwright and Chromium."""
import os, subprocess, pathlib
from playwright.sync_api import sync_playwright
fixture = pathlib.Path(__file__).with_name('step4-preview-browser-fixture.mjs')
server = subprocess.Popen(['node', str(fixture)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=os.environ)
try:
    url=server.stdout.readline().strip(); assert url.startswith('http://127.0.0.1:'), url
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':1000}); errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(url+'/no/eiendommer/',wait_until='domcontentloaded'); page.locator('.cbpm-sale-card').first.wait_for(); assert page.locator('.cbpm-sale-card').count()==12
        page.locator('.cbpm-sale-pagination a').first.click();page.wait_for_function('document.querySelectorAll(".cbpm-sale-card").length===3'); assert page.locator('.cbpm-sale-card').count()==3
        # Native GET filter (works even if progressive enhancement is unavailable).
        page.locator('#cbpm-property-search select[name=city]').select_option('Torrevieja');page.locator('#cbpm-property-search button[type=submit]').click();page.wait_for_function('document.querySelectorAll(".cbpm-sale-card").length===1');assert page.locator('.cbpm-sale-card').count()==1
        page.locator('.cbpm-sale-card-image').first.click();page.locator('.cbpm-property-detail').wait_for();assert 'STEP4-0' in page.locator('.cbpm-sale-ref').inner_text();assert '123 456 GBP' in page.locator('.cbpm-sale-large-price').inner_text()
        if os.environ.get('STEP4_SCREENSHOT'): page.screenshot(path=os.environ['STEP4_SCREENSHOT'],full_page=True)
        print('PASS Chromium: listing / pagination / filter / exact property detail');print('Page errors:',errors);assert not errors
        browser.close()
finally:
    server.terminate(); server.wait(timeout=15)
