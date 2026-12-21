# Run against the actual module-management UI. API/translation transport is simulated.
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
fixture=json.loads(Path(os.environ['WSET_DOCUMENT_BROWSER_FIXTURE']).read_text())
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'],headless=True)
 page=b.new_page(viewport={'width':1440,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<html><body><main id="workspace"></main></body></html>');page.evaluate("window.wsetPrefs={getItem:()=>null,setItem:()=>{}}");page.add_script_tag(content=(root/'designer/ui/module-management.js').read_text());page.add_style_tag(content=(root/'designer/ui/style.css').read_text())
 page.evaluate('''({site,m,values})=>{const config={enabled:true,settings:values},item={...m,scope:'universal',versions:[{version:m.version,checksum:'a'.repeat(64)}],selectionValid:true,selection:{version:m.version},presentation:{installed:true,state:'active',settings:{}},normalizedSettings:values,projectConfig:config,reviewStatus:{approved:false},documentContext:{contactForm:false,analytics:true,assistant:false,modules:[]}};window.saved=[];window.translated=[];window.wsetModuleManagement.mount(document.querySelector('#workspace'),{settingsModule:m.id,toast:(x)=>{window.toast=x},api:{moduleCatalog:async()=>({library:[item],archived:[],items:[],issues:[],project:{id:'p',name:'Test',languages:site.languages,defaultLanguage:site.defaultLanguage}}),translateContent:async job=>{window.translated.push(job);return {text:'Translated '+job.target+': '+job.text}},configureUniversalModule:async input=>{window.saved.push(structuredClone(input));item.normalizedSettings=input.settings;item.projectConfig.settings=input.settings;item.reviewStatus.approved=input.review;return null}}});}''',fixture)
 page.locator('[data-mm-tab=review]').click();approve=page.locator('[data-mm-approve-save]');assert approve.is_disabled()
 # The two original factual tasks are grouped; translations are separate.
 messages=page.locator('[data-mm-review-blockers] li').all_text_contents();assert len([x for x in messages if 'faktiske opplysninger' in x])==2,messages
 page.locator('[data-mm-review-blockers] button').filter(has_text='Cookieerklæring').first.click()
 field=page.locator('[data-mm-setting=documents] [data-mm-locale=no][data-mm-field=cookies]');assert field.is_visible();field.fill('Test source: confirmed cookie details.')
 page.locator('[data-mm-tab=review]').click();page.locator('[data-mm-review-blockers] button').filter(has_text='Personvernerklæring').first.click()
 privacy=page.locator('[data-mm-setting=documents] [data-mm-locale=no][data-mm-field=privacy]');assert privacy.is_visible();privacy.fill('Test source: confirmed processing details.')
 page.locator('[data-mm-tab=review]').click();assert approve.is_disabled();page.locator('[data-mm-pane=review] [data-mm-translate=missing]').click()
 page.wait_for_function("document.querySelector('[data-mm-translation-status]').textContent.includes('Kontroller teksten')")
 page.locator('[data-mm-tab=review]').click();assert approve.is_enabled(),page.locator('[data-mm-review-blockers]').inner_text()
 approve.click();page.wait_for_function('saved.length===1');saved=page.evaluate('saved[0]');assert saved['review'] is True;assert saved['settings']['interface_text']['en']['title']=='My preserved English title';assert all(saved['settings']['documents'][lang]['cookies'] for lang in ['no','en','es','de']);assert not errors,errors
 print('PASS: grouped factual issues, direct field navigation, missing/incomplete translation, preservation, one-click approval (simulated IPC and translator).');b.close()
