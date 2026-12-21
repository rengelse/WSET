"""Real Chromium UI, simulated translation/Property Service requests only."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1640,'height':1000})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content('<style>'+ (ui/'style.css').read_text() + '</style><div id="workspace" class="pm-workspace" style="padding:16px"></div>')
    page.evaluate((ui/'property-drafts.js').read_text())
    page.evaluate("""()=>{
      const root=document.querySelector('#workspace'),d=window.wsetPropertyDrafts;
      const original=Array.from({length:16},(_,i)=>'Punto '+(i+1)).join('\u005cn');
      const site={defaultLanguage:'no',languages:[{code:'no',name:'Norsk'},{code:'en',name:'Engelsk'},{code:'es',name:'Español'},{code:'de',enabled:false}]};
      const data={category:'Existing',descSource:'es',title:{es:'Villa',no:'Min manuelle overskrift'},desc:{es:'Casa',no:'Beskrivelse'},features:original,featureText:{es:original,no:'Ett punkt'},marking:{status:'available',visible:true,badges:[]},photos:[]};
      window.calls=[];window.confirms=[];window.allow=true;
      window.wsetConfirm={confirm:async(...args)=>{confirms.push(args);return allow}};
      const draw=()=>{root.innerHTML=d.render();d.mountModal()};
      d.init({site:()=>site,projectSession:()=>1,publishedMode:()=>true,nativeRecords:()=>[{id:'1',reference:'IV-G4SGFRXB',data}],translate:async input=>{calls.push(input);return {text:input.target+' '+input.text}},translateFresh:async input=>{calls.push(input);return {text:input.target+' '+input.text}}},()=>{},draw);
      root.addEventListener('click',e=>{const btn=e.target.closest('button');if(btn)d.click(btn)});
      root.addEventListener('input',e=>d.input(e));
      d.openPublished('1');draw();
      window.reopen=()=>{d.openPublished('1');draw()};
    }""")
    toggle=page.locator('[data-pd-translation-toggle]')
    panel=page.locator('#pd-translation-details')
    page.locator('[data-pd-language=no]').click()
    expect(toggle).to_have_attribute('aria-expanded','false')
    expect(panel).to_be_hidden()
    expect(page.locator('[data-pd-lang-state=no]')).to_have_text('Kontroller')
    before=page.evaluate('wsetPropertyDrafts.snapshot()')
    expect(page.locator('[data-pd-save-status]')).to_have_text('Lagret i databasen')
    toggle.focus()
    toggle.press('Enter')
    expect(toggle).to_have_attribute('aria-expanded','true')
    expect(panel).to_be_visible()
    expect(page.locator('[data-pd-field-status=featureText]')).to_contain_text('1 av 16 punkter')
    expect(page.locator('[data-pd-field-progress]')).to_have_text('2 av 3 tekstfelt utfylt')
    assert page.locator('[data-pd-language-review]').count()==0
    assert before==page.evaluate('wsetPropertyDrafts.snapshot()')
    assert page.evaluate('calls.length')==0
    # Explicit retry preserves existing text on cancellation, then uses existing engine.
    page.evaluate('window.allow=false')
    page.locator('[data-pd-translate-field=featureText]').click()
    expect(page.locator('[data-pd-field-status=featureText]')).to_contain_text('1 av 16 punkter')
    assert page.evaluate('calls.length')==0
    page.evaluate('window.allow=true')
    page.locator('[data-pd-translate-field=featureText]').click()
    expect(page.locator('[data-pd-field-status=featureText]')).to_contain_text('16 av 16 punkter')
    expect(toggle).to_have_attribute('aria-expanded','true')
    expect(page.locator('[data-pd-field-progress]')).to_have_text('3 av 3 tekstfelt utfylt')
    assert page.evaluate('calls.length')==16
    assert page.evaluate('wsetPropertyDrafts.snapshot().title.no')=='Min manuelle overskrift'
    page.locator('[data-pd-language-review]').click()
    expect(page.locator('[data-pd-lang-state=no]')).to_have_text('Kontrollert')
    assert page.locator('[data-pd-language-review]').count()==0
    page.locator('[data-pd-language=en]').click()
    expect(panel).to_be_visible()
    expect(panel).to_contain_text('Oversettelsesdetaljer – Engelsk')
    expect(page.locator('[data-pd-field-status=title]')).to_contain_text('Mangler')
    page.locator('[data-pd-language=es]').click()
    assert toggle.count()==0
    page.locator('[data-pd-language=no]').click()
    expect(toggle).to_have_attribute('aria-expanded','true')
    for width in [1640,1200,1040,768,480]:
        page.set_viewport_size({'width':width,'height':1000})
        assert panel.evaluate('(el)=>el.scrollWidth<=el.clientWidth+2'),width
        assert page.locator('.pd-listing-toolbar').evaluate('(el)=>el.scrollWidth<=el.clientWidth+2'),width
    toggle.click()
    expect(panel).to_be_hidden()
    page.evaluate('reopen()')
    page.locator('[data-pd-language=no]').click()
    expect(toggle).to_have_attribute('aria-expanded','false')
    assert not errors,errors
    print('PASS real Chromium: collapse, keyboard, warnings, retry cancellation/success, manual text, review, switch/reset, responsive 480–1640 px.')
    browser.close()
