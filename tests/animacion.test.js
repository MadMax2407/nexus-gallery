'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const MODS = ['config', 'scene', 'textures', 'materials', 'environment', 'lighting', 'artworks', 'pieces', 'plaques', 'animation'];
const TWO_PI = Math.PI * 2;

test('animación: cada obra gira a su velocidad y en su sentido', () => {
  const { Nexus } = createSandbox({ modules: MODS });
  const spins = Nexus.config.animation.pieceSpin;
  const before = Nexus.pieces.map(p => p.object.rotation.y);
  Nexus.animation.update(0, 0.5);
  Nexus.pieces.forEach((p, i) => {
    assert.ok(Math.abs(p.object.rotation.y - before[i] - spins[i] * 0.5) < 1e-9, `obra ${i + 1}`);
  });
  assert.ok(spins.some(s => s < 0) && spins.some(s => s > 0), 'debe haber giros en ambos sentidos');
});

test('animación: la flotación nunca supera la amplitud y se repite cada ciclo', () => {
  const { Nexus } = createSandbox({ modules: MODS });
  const { floatAmplitude, floatFrequency } = Nexus.config.animation;
  let maxOffset = 0;
  for (let t = 0; t < 40; t += 0.05) {
    Nexus.animation.update(t, 0);
    Nexus.pieces.forEach(p => { maxOffset = Math.max(maxOffset, Math.abs(p.object.position.y - p.baseY)); });
  }
  assert.ok(maxOffset <= floatAmplitude + 1e-9, `subida de ${maxOffset}`);
  assert.ok(maxOffset > floatAmplitude * 0.95, 'la flotación casi no se mueve');

  const period = 1 / floatFrequency;
  Nexus.animation.update(1.3, 0);
  const a = Nexus.pieces.map(p => p.object.position.y);
  Nexus.animation.update(1.3 + period, 0);
  Nexus.pieces.forEach((p, i) => assert.ok(Math.abs(p.object.position.y - a[i]) < 1e-9));
});

test('animación: las obras no flotan al unísono (fases distintas)', () => {
  const { Nexus } = createSandbox({ modules: MODS });
  Nexus.animation.update(1, 0);
  const offsets = Nexus.pieces.map(p => p.object.position.y - p.baseY);
  assert.ok(new Set(offsets.map(v => v.toFixed(6))).size > 4);
});

test('animación: el neón pulsa dentro de ±25 % de su brillo base', () => {
  const { Nexus } = createSandbox({ modules: MODS });
  const amount = Nexus.config.animation.pulseAmount;
  const L = Nexus.lighting;
  const baseMaterials = L.neonMaterials.map(m => m.emissiveIntensity);
  const baseLights = L.neonLights.map(l => l.intensity);
  let lowest = Infinity, highest = -Infinity;
  for (let t = 0; t < 60; t += 0.1) {
    Nexus.animation.update(t, 0);
    L.neonMaterials.forEach((m, i) => {
      const ratio = m.emissiveIntensity / baseMaterials[i];
      lowest = Math.min(lowest, ratio); highest = Math.max(highest, ratio);
    });
    L.neonLights.forEach((light, i) => {
      const ratio = light.intensity / baseLights[i];
      assert.ok(ratio >= 1 - amount - 1e-9 && ratio <= 1 + amount + 1e-9);
    });
  }
  assert.ok(lowest >= 1 - amount - 1e-9 && highest <= 1 + amount + 1e-9, `rango ${lowest}–${highest}`);
  assert.ok(highest - lowest > amount, 'el pulso casi no varía');
});

test('animación: los aros del piso pulsan sin cambiar de color', () => {
  const { Nexus, THREE } = createSandbox({ modules: MODS });
  const rings = Nexus.lighting.floorRingMaterials;
  assert.ok(rings.length > 0);
  const hue = c => { const o = {}; c.getHSL(o); return o.h; };
  const base = rings.map(m => hue(m.color));
  for (let t = 0; t < 10; t += 0.5) {
    Nexus.animation.update(t, 0);
    rings.forEach((m, i) => assert.ok(Math.abs(hue(m.color) - base[i]) < 1e-3));
  }
});

test('animación: las piezas con giro propio también giran', () => {
  const { Nexus } = createSandbox({ modules: MODS });
  const spinners = [];
  Nexus.pieces.forEach(p => p.object.traverse(part => { if (part.userData.spinY) spinners.push(part); }));
  assert.ok(spinners.length > 0, 'ninguna pieza define spinY');
  const before = spinners.map(s => s.rotation.y);
  Nexus.animation.update(0, 1);
  spinners.forEach((s, i) => assert.ok(Math.abs(s.rotation.y - before[i] - s.userData.spinY) < 1e-9));
});

test('animación: con paso de tiempo cero no cambia la rotación', () => {
  const { Nexus } = createSandbox({ modules: MODS });
  const before = Nexus.pieces.map(p => p.object.rotation.y);
  Nexus.animation.update(3, 0);
  Nexus.pieces.forEach((p, i) => assert.equal(p.object.rotation.y, before[i]));
});
