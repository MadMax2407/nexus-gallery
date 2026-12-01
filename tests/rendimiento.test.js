// Resolución adaptativa y contador de FPS.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const MODS = ['config', 'scene', 'textures', 'materials', 'environment', 'lighting', 'artworks', 'pieces', 'plaques', 'animation', 'interaction', 'performance', 'postprocessing'];

function setup(options = {}) {
  const sb = createSandbox(Object.assign({ modules: MODS }, options));
  const perf = sb.Nexus.performance;
  return {
    sb, perf, cfg: sb.Nexus.config.quality,
    run(seconds, fps) { const dt = 1 / fps; for (let t = 0; t < seconds; t += dt) perf.update(dt); }
  };
}

test('rendimiento: empieza en la resolución máxima configurada', () => {
  const p = setup();
  assert.equal(p.perf.getRatio(), p.cfg.maxPixelRatio);
});

test('rendimiento: con pocos cuadros por segundo baja la resolución', () => {
  const p = setup();
  p.run(2.1, 15);
  assert.equal(p.perf.getRatio(), p.cfg.maxPixelRatio - 0.25);
  assert.ok(Math.abs(p.perf.getFps() - 15) < 1);
});

test('rendimiento: espera entre ajustes para no oscilar', () => {
  const p = setup();
  p.run(2.1, 15);
  const first = p.perf.getRatio();
  p.run(3, 15);                       // aún dentro del enfriamiento de 6 s
  assert.equal(p.perf.getRatio(), first);
  p.run(6, 15);
  assert.equal(p.perf.getRatio(), first - 0.25);
});

test('rendimiento: nunca baja del mínimo configurado', () => {
  const p = setup();
  p.run(120, 10);
  assert.equal(p.perf.getRatio(), p.cfg.minPixelRatio);
});

test('rendimiento: recupera resolución cuando sobran cuadros, sin pasar del máximo', () => {
  const p = setup();
  p.run(120, 10);
  assert.equal(p.perf.getRatio(), p.cfg.minPixelRatio);
  p.run(120, 60);
  assert.equal(p.perf.getRatio(), p.cfg.maxPixelRatio);
});

test('rendimiento: con fps normales (30–57) no cambia nada', () => {
  const p = setup();
  p.run(60, 45);
  assert.equal(p.perf.getRatio(), p.cfg.maxPixelRatio);
});

test('rendimiento: con adaptive = false la resolución no cambia', () => {
  const p = setup();
  p.cfg.adaptive = false;
  p.run(60, 10);
  assert.equal(p.perf.getRatio(), p.cfg.maxPixelRatio);
});

test('rendimiento: el renderer recibe la nueva resolución', () => {
  const p = setup();
  p.run(2.1, 15);
  assert.equal(p.sb.Nexus.renderer.getPixelRatio(), p.perf.getRatio());
});

test('rendimiento: respeta una pantalla de baja densidad (no sube de la inicial)', () => {
  const p = setup({ devicePixelRatio: 1 });
  assert.equal(p.perf.getRatio(), 1);
  p.run(60, 120);
  assert.equal(p.perf.getRatio(), 1);
});

test('rendimiento: reset descarta el tiempo medido durante la pausa', () => {
  const p = setup();
  p.perf.update(1.9);
  p.perf.reset();
  p.perf.update(0.2);                  // sin reset, 1.9 + 0.2 completaría la ventana de 2 s
  assert.equal(p.perf.getFps(), 0);
});

test('rendimiento: la tecla F muestra y oculta el contador', () => {
  const p = setup();
  const label = p.sb.document.getElementById('fps');
  p.sb.key('KeyF', true);
  assert.equal(label.hidden, false);
  p.run(2.1, 60);
  assert.match(label.textContent, /^\d+ FPS · resolución ×\d\.\d\d$/);
  p.sb.key('KeyF', true);
  assert.equal(label.hidden, true);
});

test('rendimiento: otras teclas no afectan al contador', () => {
  const p = setup();
  const label = p.sb.document.getElementById('fps');
  label.hidden = true;
  p.sb.key('KeyG', true);
  assert.equal(label.hidden, true);
});
