# Supra, largada e resultados no navegador (a chegada é antecipada só dentro do teste)
import subprocess,time,os
from playwright.sync_api import sync_playwright
src=open('server.js').read().replace('(p.cp-1)/4>=r.laps','r.t>5+p.slot')
open('_srv_test.js','w').write(src)
srv=subprocess.Popen(['node','_srv_test.js'],env={**os.environ,'PORT':'3995'},stdout=subprocess.PIPE);srv.stdout.readline()
def hook(route):
  body=open('public/main.js').read()+"\nwindow.__end=()=>{solo.cp=1+4*solo.laps};window.__view=v=>view=v;"
  route.fulfill(body=body,content_type='application/javascript')
try:
  with sync_playwright() as p:
    br=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);errs=[]
    def page(car):
      g=br.new_page(viewport={'width':640,'height':360});g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text))
      g.route('**/main.js',hook);g.goto('http://localhost:3995');time.sleep(14)
      g.evaluate(f"document.querySelector('#car').value='{car}';document.querySelector('#car').onchange();document.querySelector('#quality').value='0';document.querySelector('#quality').onchange()");return g
    s=page('supra');time.sleep(5);s.screenshot(path='/tmp/garage.png');s.click('#mSolo');time.sleep(5);s.screenshot(path='/tmp/intro.png')
    s.wait_for_function("document.querySelector('#count').textContent!=''",timeout=90000);print('contagem',s.inner_text('#count'),'velocidade',s.evaluate('__info.u'))
    s.wait_for_function("__info.t>0.3",timeout=90000);s.evaluate('__view(0)');time.sleep(4);s.screenshot(path='/tmp/cockpit.png')
    s.evaluate('__end()');time.sleep(8);s.screenshot(path='/tmp/result.png');print('solo',s.inner_text('#results').replace('\n',' | ')[:300])
    s.click('text=Correr novamente');time.sleep(2);print('reinício t',s.evaluate('__info.t'),'resultado oculto',s.is_hidden('#results'));s.close()
    a,b=page('supra'),page('raijin')
    for g in(a,b):g.click('#mMulti')
    a.click('#create');a.wait_for_function("document.querySelector('#info').textContent.includes('Sala')")
    b.fill('#code',a.inner_text('#info').split()[1]);b.click('#join');time.sleep(2);a.click('#start')
    for g in(a,b):g.wait_for_selector('#results',state='visible',timeout=120000)
    time.sleep(3)
    for g in(a,b):print('multi',g.inner_text('#results').replace('\n',' | ')[:300])
    b.screenshot(path='/tmp/lost.png');a.click('text=Correr novamente');b.wait_for_selector('#results',state='hidden',timeout=30000);print('revanche ok')
    print('erros',errs[:5]);br.close()
finally:
  srv.kill();os.remove('_srv_test.js')
