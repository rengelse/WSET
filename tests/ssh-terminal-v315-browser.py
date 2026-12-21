"""Chromium integration with xterm renderer and simulated IPC. No real SSH login.
Uses installed npm dependencies by default. For a lab with no npm network,
WSET_XTERM_TEST_BUNDLE and WSET_XTERM_TEST_CSS may select a local compatible ESM bundle.
"""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
bundle=os.environ.get('WSET_XTERM_TEST_BUNDLE'); css=os.environ.get('WSET_XTERM_TEST_CSS')
assets={'/server.css':(ui/'style.css').read_text()+(ui/'module-management.css').read_text()+(ui/'server-workspace.css').read_text(),'/base.css':'.btn{border:1px solid #cbd8e5;border-radius:6px;background:white;padding:8px 12px;color:#17354e;font:600 12px sans-serif;cursor:pointer}.btn-primary{background:#1769d2;color:white}.btn:disabled{opacity:.4}body{margin:16px;background:#f0f4f9;font:14px Segoe UI,sans-serif}select{padding:8px;border:1px solid #ccd7e2;border-radius:6px;background:white;font:inherit}', '/terminal.js':(ui/'ssh-terminal.js').read_text(),'/workspace.js':(ui/'server-workspace.js').read_text()}
if bundle:
 assets['/xterm.css']=Path(css).read_text();assets['/xterm.mjs']=Path(bundle).read_text();assets['/boot.mjs']="import xterm from './xterm.mjs'; window.Terminal=xterm.Terminal;window.FitAddon={FitAddon:xterm.FitAddon};window.wsetServerWorkspace.mount(document.querySelector('#utility-workspace'),'/project');"
 xterm_tags='<script src="/boot.mjs" type="module"></script>'
else:
 for url,p in {'/xterm.js':'@xterm/xterm/lib/xterm.js','/fit.js':'@xterm/addon-fit/lib/addon-fit.js','/xterm.css':'@xterm/xterm/css/xterm.css'}.items():assets[url]=(root/'node_modules'/p).read_text()
 assets['/boot.js']="window.wsetServerWorkspace.mount(document.querySelector('#utility-workspace'),'/project');"
 xterm_tags='<script src="/xterm.js" defer></script><script src="/fit.js" defer></script><script src="/boot.js" defer></script>'
assets['/mock.js']=r'''let connected=false,allowed=true,seq=0;const profile={id:'p1',name:'CBPM – utvikling',host:'ssh-cbpms.alwaysdata.net',username:'cbpms',port:22,protocol:'sftp',fingerprint:'SHA256:trusted'};window.calls=[];const output=new Map();window.setAllowed=v=>allowed=v;window.cbpm={serverStatus:async()=>({profiles:[profile],connected,profileId:connected?'p1':null,terminalAllowed:allowed,busy:false,queue:[],history:[],sessions:[],defaultLocal:'/project/Publish'}),serverList:async()=>({path:'/',entries:[]}),serverConnect:async()=>{connected=true;return{path:'/',entries:[]}},serverDisconnect:async()=>{connected=false},terminalOpen:async(p,d)=>{const id='s'+(++seq);calls.push(['open',id,p,d]);output.set(id,['\x1b[32mcbpms@ssh2:~$\x1b[0m ']);return{id}},terminalRead:async id=>({data:new TextEncoder().encode(output.get(id)?.shift()||''),ended:false}),terminalWrite:async(id,s)=>{calls.push(['write',id,s]);output.get(id)?.push(s==='\r'?'\r\nPHP 8.5 (cli)\r\ncbpms@ssh2:~$ ':s)},terminalResize:async(id,d)=>calls.push(['resize',id,d]),terminalClose:async id=>{calls.push(['close',id]);output.delete(id)},terminalCopy:async(id,s)=>calls.push(['copy',id,s]),terminalPaste:async id=>{calls.push(['paste',id]);return 'pwd'}};'''
assets['/']=f'''<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'"><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/server.css"><link rel="stylesheet" href="/xterm.css"><script src="/mock.js" defer></script><script src="/terminal.js" defer></script><script src="/workspace.js" defer></script>{xterm_tags}</head><body><div id="utility-workspace"></div></body></html>'''
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=browser.new_page(viewport={'width':1450,'height':920});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\'; style-src-elem \'self\' \'unsafe-inline\'; img-src \'self\' data:; base-uri \'none\'"></head><body><div id="utility-workspace"></div></body></html>')
 for key in ['/base.css','/server.css','/xterm.css']:pg.add_style_tag(content=assets[key])
 pg.evaluate(assets['/mock.js'])
 if bundle:
  import re
  code=re.sub(r'export\{(\w+) as default\};\s*$',r'window.Terminal=\1.Terminal;window.FitAddon={FitAddon:\1.FitAddon};',assets['/xterm.mjs']);assert 'export{' not in code[-100:];pg.evaluate(code)
 else:
  pg.evaluate(assets['/xterm.js']);pg.evaluate(assets['/fit.js'])
 pg.evaluate(assets['/terminal.js']);pg.evaluate(assets['/workspace.js']);pg.evaluate("window.wsetServerWorkspace.mount(document.querySelector('#utility-workspace'),'/project')")
 pg.locator('[data-tab=terminal]').click();pg.locator('[data-ssh=new]').wait_for();assert pg.locator('[data-ssh=new]').is_disabled();pg.get_by_role('button',name='Koble til',exact=True).click();pg.locator('[data-ssh=new]').click();pg.wait_for_function("()=>calls.some(x=>x[0]==='open')");pg.wait_for_function("()=>document.querySelector('.xterm-helper-textarea')!==null");pg.wait_for_timeout(200)
 pg.keyboard.type('php -v');pg.keyboard.press('Enter');pg.wait_for_function("()=>calls.filter(x=>x[0]==='write').map(x=>x[2]).join('').includes('php -v\\r')");pg.keyboard.press('Control+c');pg.keyboard.press('Tab');pg.wait_for_function("()=>calls.some(x=>x[0]==='write'&&x[2]==='\\x03')&&calls.some(x=>x[0]==='write'&&x[2]==='\\t')");pg.locator('[data-ssh=paste]').click();pg.wait_for_function("()=>calls.some(x=>x[0]==='write'&&x[2].includes('pwd'))");pg.locator('[data-ssh=new]').click();pg.wait_for_function("()=>calls.filter(x=>x[0]==='open').length===2");assert pg.locator('[data-ssh-tab]').count()==2;pg.locator('[data-ssh-tab="1"]').click();pg.wait_for_timeout(200)
 if os.environ.get('WSET_SCREENSHOT'):pg.screenshot(path=os.environ['WSET_SCREENSHOT'])
 pg.set_viewport_size({'width':1150,'height':780});pg.wait_for_function("()=>calls.some(x=>x[0]==='resize')");assert pg.locator('[data-ssh=close]').count()==0;pg.locator('[data-ssh-close="1"]').click();pg.wait_for_function("()=>calls.some(x=>x[0]==='close'&&x[1]==='s1')");pg.locator('[data-tab=files]').click();pg.wait_for_function("()=>calls.some(x=>x[0]==='close'&&x[1]==='s2')");pg.evaluate('setAllowed(false)');pg.wait_for_function("()=>document.querySelector('[data-tab=terminal]').hidden");assert not errors,errors
 print('PASS: real Chromium/xterm renderer, simulated IPC – connect, open, keyboard/UTF-8 PTY input, paste, 2 sessions, resize, close, tab/project permission UI. '+('Lab-compatible local xterm ESM (not pinned npm package).' if bundle else 'Pinned npm dependencies.'));browser.close()
