# JDM Street Racing Sim

## Publicar (uma vez)
Envie esta pasta a um serviço Node (Render, Railway, Fly etc.). Build: `npm install`. Start: `npm start`. Use uma única instância (as salas ficam na memória). Depois, os dois jogadores só abrem o link.
Local: `npm install && npm start`, abra http://localhost:3000. Testes: `npm test`.

## Controles
W/S acelerar e frear, A/D direção, Q/E marchas, R ré (parado; E volta à 1ª), Backspace reposiciona, M manual/automático, Shift embreagem, Espaço freio de mão, C câmera (livre: IJKL e arrastar o mouse), T telemetria.
Gamepad: analógico, RT, LT, LB/RB marchas, B embreagem, A freio de mão, X ré, Back reposiciona, Y câmera.

## Carros
`public/models/*.glb` são modelos originais (Raijin e Kaze), gerados por `tools/cars.py`:
`blender -b -P tools/cars.py`
Para usar outro GLB: nome de arquivo raijin.glb ou kaze.glb, frente em +Z, em metros, chão em y=0, rodas nos nós `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` (origem no centro da roda); opcionais `steering`, `screen` e materiais `brakelight` e `reverselight`.

## Testes
`npm test` (física e servidor) e `python3 test/browser.py` (dois navegadores, requer Playwright).

## Limites
Física sem geometria de suspensão e pista plana; números não comparados com telemetria real. Áudio sintetizado.

## Créditos
"Nissan Skyline R34 GT-R" de Lexyc16 (https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c), licença CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/). Modificado: escala, rodas separadas, materiais de luz e vidro, interior adicionado. Gerado por `blender -b -P tools/r34.py`. Mantenha este crédito.

## Áudio do R34
`python3 tools/audio.py sua-gravacao.opus` gera os loops em `public/audio/r34/`. Os tempos de corte no script valem para a gravação usada no desenvolvimento; para outra, ajuste-os.
Essa pasta está no `.gitignore` porque a licença da gravação não foi confirmada. Com autorização, remova a linha e faça o commit. Faltam: partida, desligamento, blow-off e troca de marcha isolada.
O Kaze usa som sintetizado; não há gravação do 2JZ-GTE.

## Touge, menu e modo solo (v6)
"Jogar · Modo solo" corre sem sala e continua funcionando se o servidor cair depois que a página abriu. A melhor volta vale para a sessão da aba. Esc abre reiniciar/menu.
A elevação é só visual: a física continua plana. Cenário e texturas são gerados em `public/scenery.js`. `public/models/relief.bin` é o relevo reduzido (SRTM) usado nas montanhas distantes.
Com vídeo integrado, se ficar abaixo de 45 FPS, use Gráficos: Baixo.

Configurações > Som do R34: gravação ou sintetizado. Sem os arquivos de gravação (como no Render), o sintetizado toca automaticamente.

## HUD e drift (v8)
Drift: acelere em curva ou toque Espaço com o volante virado, depois contraesterce e dose o acelerador. O combo é somado após 1,5 s sem drift; rodar, bater, sair da pista ou frear forte o perde. Recordes ficam no navegador (localStorage). Cada jogador calcula a própria pontuação no seu navegador (o servidor não valida).
Arquivos: `public/drift.js` (pontos), `public/hud.js` (velocímetro, minimapa, placar), ajuste de drift em `public/physics.js`.
Testes: `npm test`, `python3 test/browser.py`, `python3 test/drift_browser.py`.

## v9
Toyota Supra: "94' Toyota Supra" de DRIVER-FIRE (https://sketchfab.com/3d-models/94-toyota-supra-708716e072844cfaabd0a62111c12fb0), CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/). Modificado: menos polígonos, texturas de até 512 px, rodas e volante separados, luzes de ré. Gerado por `tools/supra.py`.
O Supra usa o motor sintetizado genérico; não há gravação autorizada do 2JZ-GTE.
Largada: 3 s de apresentação e 3 s de contagem, controlados pelo servidor (no solo, pelo navegador).

## v10
Novos carros:
- "2000 Ford Mustang SVT Cobra R", Ddiaz Design, https://sketchfab.com/3d-models/2000-ford-mustang-svt-cobra-r-b47749527ffe47ef987bb0f50561afb7 — CC BY-NC-SA 4.0 (http://creativecommons.org/licenses/by-nc-sa/4.0/). Uso NÃO comercial; o modelo adaptado (mustang.glb) continua sob a mesma licença.
- Modelo de 1970 Dodge Charger R/T, Emmanual Robinson, Jr., https://sketchfab.com/3d-models/dominic-torettos-1970-dodge-charger-rt-fast-x-0e2c80e2928d4b76b49914db5bbb47ca — CC BY 4.0. É réplica de um carro de filme; os direitos do filme e das marcas não são cobertos.
Modificados: rodas separadas, escala, menos polígonos, texturas até 512 px, lâmpadas. Gerados por `tools/muscle.py` (os GLB originais vão em tools/source/).
Sem gravações próprias: os dois usam o motor sintetizado genérico.
Ping: depende da distância até o servidor. Para quem joga no Brasil, escolha no Render a região Virginia.
