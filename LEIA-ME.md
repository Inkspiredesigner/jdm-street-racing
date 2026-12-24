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
