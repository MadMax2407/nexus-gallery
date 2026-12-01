'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const load = (options = {}) => createSandbox(Object.assign({ modules: ['config'] }, options)).Nexus.config;

test('config: valores numéricos válidos', () => {
  const c = load();
  assert.ok(c.roomSize > 0 && c.wallHeight > 0 && c.hallwayLength > 0);
  assert.ok(c.doorWidth > 0 && c.doorWidth < c.roomSize, 'la puerta debe caber en la pared');
  assert.ok(c.fogDensity > 0 && c.exposure > 0);
  assert.ok(c.walkSpeed > 0 && c.mouseSensitivity > 0);
  assert.ok(c.eyeHeight > 1 && c.eyeHeight < c.wallHeight);
  assert.ok(c.bloom.strength > 0 && c.bloom.threshold > 0);
});

test('config: el neón usa tres colores distintos', () => {
  const { cyan, magenta, violet } = load().neon;
  assert.equal(new Set([cyan, magenta, violet]).size, 3);
});

test('config: luminancias objetivo (muros < techo, piso por debajo de todos)', () => {
  const p = load().pattern;
  assert.ok(p.floorLuminance < p.wallLuminance && p.wallLuminance < p.ceilingLuminance);
  assert.ok(p.floorLuminance < 1, 'el piso no debe pasar el umbral del bloom');
});

test('config: posición inicial dentro de la sala A y mirando al pasillo', () => {
  const c = load();
  const half = c.roomSize / 2 - c.collisionMargin;
  assert.ok(Math.abs(c.startPosition.x) <= half && Math.abs(c.startPosition.z) <= half);
  assert.equal(c.startPosition.y, c.eyeHeight);
  assert.equal(c.startYaw, Math.PI);
});

test('config: los pedestales caben dentro de la sala con espacio para caminar', () => {
  const c = load();
  assert.equal(c.pedestalOffsets.length, 4);
  const limit = c.roomSize / 2 - c.collisionMargin - 0.65 - c.obstacleMargin;
  c.pedestalOffsets.forEach(([x, z]) => {
    assert.ok(Math.abs(x) <= limit && Math.abs(z) <= limit, `pedestal ${x},${z} fuera de la zona útil`);
  });
});

test('config: animación coherente con las 8 obras', () => {
  const a = load().animation;
  assert.equal(a.pieceSpin.length, 8);
  assert.ok(a.pulseAmount > 0 && a.pulseAmount < 1, 'el pulso no puede apagar el neón');
  assert.ok(a.floatAmplitude >= 0 && a.floatAmplitude < 0.5);
  assert.ok(a.floatFrequency > 0 && a.pulseFrequency > 0);
});

test('config: parámetros de calidad ordenados', () => {
  const q = load().quality;
  assert.ok(q.minPixelRatio > 0 && q.minPixelRatio <= q.maxPixelRatio);
  assert.ok(q.bloomScale > 0 && q.bloomScale <= 1);
  assert.equal(q.spotlights, false, 'los reflectores extra deben estar apagados por defecto');
});

test('config: sin elección guardada se usa el nivel «alta»', () => {
  const c = load();
  assert.equal(c.qualityPreset, 'alta');
  assert.equal(c.quality.hdr, true);
  assert.equal(c.quality.bloomEnabled, true);
});

test('config: el nivel «media» guardado se aplica', () => {
  const c = load({ storage: { nexusQuality: 'media' } });
  assert.equal(c.qualityPreset, 'media');
  assert.equal(c.quality.maxPixelRatio, 1);
  assert.equal(c.quality.hdr, false);
  assert.equal(c.quality.bloomScale, 0.35);
});

test('config: el nivel «baja» guardado se aplica y apaga el bloom', () => {
  const c = load({ storage: { nexusQuality: 'baja' } });
  assert.equal(c.qualityPreset, 'baja');
  assert.equal(c.quality.maxPixelRatio, 0.75);
  assert.equal(c.quality.bloomEnabled, false);
});

test('config: un valor guardado inválido se ignora', () => {
  const c = load({ storage: { nexusQuality: 'ultra' } });
  assert.equal(c.qualityPreset, 'alta');
});

test('config: si el navegador no permite leer el almacenamiento, no falla', () => {
  const c = load({ brokenStorage: true });
  assert.equal(c.qualityPreset, 'alta');
});

test('config: cada nivel de calidad es más ligero que el anterior', () => {
  const alta = load().quality;
  const media = load({ storage: { nexusQuality: 'media' } }).quality;
  const baja = load({ storage: { nexusQuality: 'baja' } }).quality;
  assert.ok(alta.maxPixelRatio >= media.maxPixelRatio && media.maxPixelRatio >= baja.maxPixelRatio);
  assert.ok(alta.bloomScale >= media.bloomScale && media.bloomScale >= baja.bloomScale);
});
