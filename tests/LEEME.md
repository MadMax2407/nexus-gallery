# Pruebas automatizadas

Ejecutan los módulos reales de `js/` en Node, con Three.js 0.128.0 real y `@napi-rs/canvas`
para dibujar las texturas. Solo se sustituyen la tarjeta gráfica (`WebGLRenderer`, `PMREMGenerator`)
y el DOM, que no existen en Node.

    npm install      # una sola vez
    npm test         # todas las pruebas (≈ 10 s); al final de la simulación se imprimen los cuadros por segundo simulados

Simulación larga, como la del documento técnico (200 000 cuadros):

    NEXUS_FRAMES=200000 npm test          (macOS / Linux / Git Bash)
    $env:NEXUS_FRAMES=200000; npm test    (PowerShell)

| Archivo | Qué comprueba |
|---|---|
| `config.test.js` | Valores de configuración, niveles de calidad y lectura del almacenamiento |
| `datos.test.js` | Obras, pedestales, figuras, placas y las cifras del documento (36,524 triángulos, 103 mallas, 6 luces, 45 materiales) |
| `texturas.test.js` | 12 texturas procedurales, memoria, costuras, determinismo y materiales por zona |
| `animacion.test.js` | Giro, flotación y pulso del neón |
| `controles.test.js` | Dirección de W/A/S/D, paredes, pedestales y límites de la cámara |
| `interaccion.test.js` | Selección de obras, ficha, distancia máxima y oclusión por muros |
| `rendimiento.test.js` | Resolución adaptativa y contador de FPS (tecla F) |
| `estatico.test.js` | Orden de scripts, recursos externos, ids del HTML y sintaxis |
| `simulacion.test.js` | Visitante virtual: ruta por las 8 obras y paseo aleatorio, con reglas verificadas en cada cuadro |

No prueban el aspecto visual ni el rendimiento real en una GPU: eso se verifica a mano en el navegador.
