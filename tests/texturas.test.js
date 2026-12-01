// Texturas procedurales (Canvas 2D) y materiales por zona.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const MODS = ['config', 'scene', 'textures', 'materials'];
const sb = createSandbox({ modules: MODS });
const { Nexus, THREE } = sb;
const textures = Nexus.textures;
const names = Object.keys(textures);

function pixels(texture) {
  const canvas = texture.image;
  return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
}

function luminanceStats(texture) {
  const { data } = pixels(texture);
  let sum = 0, sumSq = 0, max = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += l; sumSq += l * l; if (l > max) max = l;
  }
  const mean = sum / n;
  return { mean, std: Math.sqrt(Math.max(0, sumSq / n - mean * mean)), max };
}

test('texturas: existen las 12 (hexágonos, piso y techo × color, rugosidad, relieve, emisión)', () => {
  assert.equal(names.length, 12);
  ['hex', 'floor', 'ceiling'].forEach(group =>
    ['Color', 'Roughness', 'Bump', 'Emissive'].forEach(kind =>
      assert.ok(textures[group + kind], `falta ${group}${kind}`)));
});

test('texturas: se repiten (wrap) y los mapas de color están en sRGB', () => {
  names.forEach(name => {
    const t = textures[name];
    assert.equal(t.wrapS, THREE.RepeatWrapping, name);
    assert.equal(t.wrapT, THREE.RepeatWrapping, name);
    const isColor = /(Color|Emissive)$/.test(name);
    assert.equal(t.encoding === THREE.sRGBEncoding, isColor, `${name}: codificación incorrecta`);
  });
});

test('texturas: tamaño acotado y memoria total de unos 13.8 MB con mipmaps', () => {
  let bytes = 0;
  names.forEach(name => {
    const { width, height } = textures[name].image;
    assert.ok(width > 0 && height > 0 && width <= 512 && height <= 512, `${name}: ${width}×${height}`);
    bytes += width * height * 4 * 4 / 3;
  });
  const mb = bytes / (1024 * 1024);
  assert.ok(mb > 12.5 && mb < 15, `memoria estimada: ${mb.toFixed(1)} MB`);
});

test('texturas: ninguna (salvo la rugosidad plana del techo) es de un solo color', () => {
  names.filter(name => name !== 'ceilingRoughness').forEach(name => {
    const { std } = luminanceStats(textures[name]);
    assert.ok(std > 1.5, `${name} es casi uniforme (σ = ${std.toFixed(2)})`);
  });
});

test('texturas: los mapas de emisión son oscuros con juntas muy brillantes', () => {
  names.filter(n => n.endsWith('Emissive')).forEach(name => {
    const { mean, max } = luminanceStats(textures[name]);
    assert.ok(mean < 90, `${name}: demasiado brillante en promedio (${mean.toFixed(0)})`);
    assert.ok(max > 200, `${name}: no tiene líneas de luz (máx ${max.toFixed(0)})`);
  });
});

test('texturas: sin costuras visibles al repetirse (borde izquierdo ≈ borde derecho)', () => {
  ['hexColor', 'hexRoughness', 'floorColor', 'floorRoughness', 'ceilingColor'].forEach(name => {
    const { data, width, height } = pixels(textures[name]);
    const column = x => { const out = []; for (let y = 0; y < height; y++) { const i = (y * width + x) * 4; out.push(data[i], data[i + 1], data[i + 2]); } return out; };
    const diff = (a, b) => a.reduce((s, v, k) => s + Math.abs(v - b[k]), 0) / a.length;
    const seam = diff(column(0), column(width - 1));
    let typical = 0;
    for (let x = 1; x < width; x += 8) typical += diff(column(x - 1), column(x));
    typical /= Math.floor((width - 1) / 8);
    assert.ok(seam <= typical * 2.5 + 3, `${name}: costura ${seam.toFixed(1)} frente a ${typical.toFixed(1)} típico`);
  });
});

test('texturas: se generan igual en cada carga (semilla fija)', () => {
  const other = createSandbox({ modules: MODS }).Nexus.textures;
  ['hexColor', 'floorBump', 'ceilingRoughness'].forEach(name => {
    const a = pixels(textures[name]).data, b = pixels(other[name]).data;
    assert.equal(Buffer.compare(Buffer.from(a), Buffer.from(b)), 0, name);
  });
});

test('materiales: hay una zona por color y cada una tiene muro, piso y techo', () => {
  assert.equal(Nexus.materials.zones.length, 3);
  Nexus.materials.zones.forEach(zone => ['wall', 'floor', 'ceiling'].forEach(part => {
    assert.ok(zone[part] instanceof THREE.MeshPhysicalMaterial, part);
    assert.ok(zone[part].userData.tile.length === 2 && zone[part].userData.tile.every(v => v > 0));
  }));
  assert.equal(Nexus.materials.glow.length, 9);
});

test('materiales: el color de las juntas es el de cada zona (cian, violeta, magenta)', () => {
  const { cyan, violet, magenta } = Nexus.config.neon;
  [cyan, violet, magenta].forEach((hex, i) => {
    const expected = new THREE.Color(hex);
    ['wall', 'floor', 'ceiling'].forEach(part => {
      assert.ok(Nexus.materials.zones[i][part].emissive.equals(expected), `zona ${i} ${part}`);
    });
  });
});

test('materiales: el brillo de cada junta alcanza la luminancia objetivo', () => {
  const pattern = Nexus.config.pattern;
  const targets = { wall: pattern.wallLuminance, floor: pattern.floorLuminance, ceiling: pattern.ceilingLuminance };
  Nexus.materials.zones.forEach((zone, i) => Object.keys(targets).forEach(part => {
    const m = zone[part];
    const luminance = 0.299 * m.emissive.r + 0.587 * m.emissive.g + 0.114 * m.emissive.b;
    assert.ok(Math.abs(luminance * m.emissiveIntensity - targets[part]) < 1e-6, `zona ${i} ${part}`);
  }));
});

test('materiales: los muros y techos bloquean la selección de obras', () => {
  assert.equal(Nexus.materials.occluders.length, 6);
  Nexus.materials.zones.forEach(zone => {
    assert.ok(Nexus.materials.occluders.includes(zone.wall));
    assert.ok(Nexus.materials.occluders.includes(zone.ceiling));
  });
});
