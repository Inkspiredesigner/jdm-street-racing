# dois navegadores reais (Chromium) na mesma sala; pip install playwright
import subprocess,time,os
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':'3998'},stdout=subprocess.PIPE);srv.stdout.readline()
try:
  with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    errs=[];pages=[br.new_page(viewport={'width':420,'height':240}) for _ in range(2)]
    for g in pages:
      g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text))
      g.goto('http://localhost:3998');g.evaluate("document.querySelector('#quality').value='0';document.querySelector('#quality').onchange()");g.click('#mMulti')
    a,b=pages;a.click('#create');a.wait_for_function("document.querySelector('#info').textContent.includes('Sala')")
    code=a.inner_text('#info').split()[1];b.fill('#code',code);b.click('#join');time.sleep(3);a.click('#start')
    time.sleep(5);a.keyboard.down('KeyW');b.keyboard.down('KeyW');time.sleep(8)
    for n,g in enumerate(pages):print('HUD',n,g.inner_text('#hud'),'erro de predição',g.evaluate('window.__err'))
    a.screenshot(path='/tmp/chase.png')
    for _ in range(2):a.keyboard.press('KeyC')
    time.sleep(2);a.screenshot(path='/tmp/cockpit.png')
    a.keyboard.up('KeyW');a.keyboard.press('Backspace');time.sleep(4);a.keyboard.press('KeyR');time.sleep(2)
    a.keyboard.down('KeyW');time.sleep(6)
    print('A marcha',a.evaluate('window.__gear'),'vel',a.evaluate('window.__u'))
    print('B vê adversário: marcha',b.evaluate('window.__remote.gear'),'vel',b.evaluate('window.__remote.u'))
    a.screenshot(path='/tmp/re.png')
    W="(()=>{const c=__cars[1-__slot];return c.wheels.map(w=>+w.spin.rotation.x.toFixed(1))})()"
    before=b.evaluate(W);a.keyboard.down('KeyA');time.sleep(3)
    print('rodas do adversário',before,b.evaluate(W),'direção',b.evaluate("__cars[1-__slot].wheels.map(w=>+w.hub.rotation.y.toFixed(2))"))
    print('luz de ré',b.evaluate("__cars[1-__slot].lights.reverselight.map(m=>m.emissiveIntensity)"))
    a.screenshot(path='/tmp/re.png')
    print('loops RB26',a.evaluate("__audio.rb.loops.map(l=>[l.rpm,+l.g.gain.value.toFixed(2),+l.s.playbackRate.value.toFixed(2)])"),'contexto',a.evaluate('__audio.c.state'))
    print('hud multi',b.inner_text('#race').replace(chr(10),' | '));a.screenshot(path='/tmp/multi.png');print('erros multi:',errs[:5]);print('semáforo/cena',a.evaluate('__info'))
    for g in pages:g.close()
    errs.clear();s=br.new_page(viewport={'width':960,'height':540});s.on('pageerror',lambda e:errs.append(str(e)));s.goto('http://localhost:3998');time.sleep(20);s.screenshot(path='/tmp/menu.png')
    srv.kill();s.click('#mSolo');time.sleep(1);s.screenshot(path='/tmp/largada.png');print('largada',s.evaluate('__info'))
    s.keyboard.press('KeyC');s.keyboard.press('KeyC');s.keyboard.down('KeyW');time.sleep(12);s.screenshot(path='/tmp/solo.png');print('solo sem servidor',s.evaluate('__info'),s.inner_text('#hud'))
    s.keyboard.press('Escape');s.click('#restart');time.sleep(1);print('reinício',s.evaluate('__info'))
    print('erros solo:',errs[:5])
    br.close()
finally:srv.kill()
