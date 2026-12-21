"""Actual dialog assets, simulated trusted Electron preload; no network or real credentials."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':760,'height':590});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 import re
 html=(ui/'property-install.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html);html=re.sub(r'<script src="property-install.js" defer></script>','',html)
 page.set_content(html);page.add_style_tag(content=(ui/'property-install.css').read_text());page.evaluate("window.propertyInstall={onContext:cb=>window.sendContext=cb,submit:row=>window.result=row,cancel:()=>window.result=null}");page.evaluate('(function(){'+(ui/'property-install.js').read_text()+'})()')
 page.evaluate("sendContext({mode:'configure',name:'Eiendommer',connection:{host:'',port:3306,database:'',username:'',hasPassword:false},api:{url:'',hasToken:false}})")
 assert page.locator('#initialize').is_hidden();assert page.locator('#host').input_value()=='';assert page.locator('#database').input_value()==''
 assert page.locator('#password').get_attribute('type')=='password';assert page.locator('#token').get_attribute('type')=='password'
 for id,value in [('host','mysql.example.test'),('database','example_db'),('user','example_user'),('password','fixture-password'),('url','https://example.test/api/property-v2/')]:page.locator('#'+id).fill(value)
 page.locator('#submit').click();assert page.evaluate("result.database==='example_db' && result.password==='fixture-password' && !('initializeEmpty' in result) && result.token==='' ")
 assert page.locator('#password').input_value()=='';assert page.locator('#token').input_value()==''
 page.screenshot(path='/tmp/wset310-dialog.png')
 page.evaluate("sendContext({mode:'initialize',name:'Eiendommer'})");assert page.locator('#configuration').is_hidden();assert page.locator('#initialize').is_visible();assert not page.locator('#initialize').is_checked();page.locator('#submit').click();assert page.evaluate('JSON.stringify(result)===JSON.stringify({initializeEmpty:false})')
 page.locator('#initialize').check();page.locator('#submit').click();assert page.evaluate('result.initializeEmpty===true')
 assert not errors,errors
 print('PASS: compact configure dialog has no DB initialization; separate install dialog defaults to preserving existing data.')
 b.close()
