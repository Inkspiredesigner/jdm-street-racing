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
    for g in pages:g.close()
    s=br.new_page(viewport={'width':960,'height':540});s.on('pageerror',lambda e:errs.append(str(e)));s.goto('http://localhost:3998')
    for car in ['kaze','raijin']:
      s.reload();time.sleep(15);s.evaluate(f"document.querySelector('#car').value='{car}';document.querySelector('#car').onchange()");s.click('#mSolo')
      s.keyboard.press('KeyC');s.keyboard.press('KeyC');s.keyboard.down('KeyW');time.sleep(30);s.keyboard.down('Space');s.keyboard.down('KeyA');time.sleep(2);s.keyboard.up('Space');time.sleep(2);s.screenshot(path=f'/tmp/drift_{car}.png')
      print(car,'drift',s.evaluate('__drift'),'hud',s.inner_text('#race').replace(chr(10),' | '));s.keyboard.up('Space');s.keyboard.up('KeyA');s.keyboard.up('KeyW')
    print('erros solo:',errs[:5])
    br.close()
finally:srv.kill()
