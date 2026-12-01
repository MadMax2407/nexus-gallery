// Datos de las obras, pedestales, figuras y placas.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox, sceneStats } = require('./harness');

const sb = createSandbox({ modules: ['config', 'scene', 'textures', 'materials', 'environment', 'lighting', 'artworks', 'pieces', 'plaques'] });
const { Nexus, THREE } = sb;
const cfg = Nexus.config;

test('obras: hay 8 con título, técnica y descripción', () => {
  assert.equal(Nexus.artworks.length, 8);
  Nexus.artworks.forEach(a => {
    ['title', 'technique', 'description'].forEach(field =>
      assert.ok(typeof a[field] === 'string' && a[field].trim().length > 3, `${a.title}: falta ${field}`));
  });
});

test('obras: los títulos no se repiten', () => {
  assert.equal(new Set(Nexus.artworks.map(a => a.title)).size, 8);
});

test('pedestales: 4 por sala, 8 en total', () => {
  assert.equal(Nexus.pedestalSlots.length, 8);
  assert.equal(Nexus.pedestalSlots.filter(s => s.room === 0).length, 4);
  assert.equal(Nexus.pedestalSlots.filter(s => s.room === 1).length, 4);
});

test('pedestales: la sala B está desplazada por sala + pasillo', () => {
  const offsetZ = cfg.roomSize + cfg.hallwayLength;
  Nexus.pedestalSlots.filter(s => s.room === 1).forEach((slot, i) => {
    assert.equal(slot.x, cfg.pedestalOffsets[i][0]);
    assert.equal(slot.z, offsetZ + cfg.pedestalOffsets[i][1]);
  });
});

test('pedestales: no se tocan entre sí y dejan paso', () => {
  const slots = Nexus.pedestalSlots;
  const need = 2 * Nexus.pedestalSpec.radiusBottom + 2 * cfg.obstacleMargin;
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const d = Math.hypot(slots[i].x - slots[j].x, slots[i].z - slots[j].z);
      assert.ok(d > need, `los pedestales ${i + 1} y ${j + 1} están a ${d.toFixed(2)} m`);
    }
  }
});

test('figuras: una por pedestal, con su obra y sobre el pedestal', () => {
  assert.equal(Nexus.pieces.length, 8);
  Nexus.pieces.forEach((piece, i) => {
    const slot = Nexus.pedestalSlots[i];
    assert.equal(piece.artwork, Nexus.artworks[i]);
    assert.equal(piece.object.position.x, slot.x);
    assert.equal(piece.object.position.z, slot.z);
    assert.ok(piece.baseY > Nexus.pedestalSpec.height, 'la figura debe quedar por encima del pedestal');
  });
});

test('figuras: geometría sin valores inválidos (NaN o infinito)', () => {
  Nexus.pieces.forEach((piece, i) => {
    let meshes = 0;
    piece.object.traverse(part => {
      if (!part.isMesh) return;
      meshes++;
      const array = part.geometry.attributes.position.array;
      for (let k = 0; k < array.length; k++) {
        assert.ok(Number.isFinite(array[k]), `figura ${i + 1}: vértice inválido en ${k}`);
      }
    });
    assert.ok(meshes >= 1, `la figura ${i + 1} no tiene mallas`);
  });
});

test('figuras: caben en la zona de selección y no tocan el techo ni el piso', () => {
  Nexus.scene.updateMatrixWorld(true);
  Nexus.pieces.forEach((piece, i) => {
    const box = new THREE.Box3().setFromObject(piece.object);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.max(size.x, size.y, size.z) < 2.6, `la figura ${i + 1} mide ${Math.max(size.x, size.y, size.z).toFixed(2)} m`);
    assert.ok(box.min.y > Nexus.pedestalSpec.height - 0.3, `la figura ${i + 1} se hunde en el pedestal`);
    assert.ok(box.max.y < cfg.wallHeight - 1, `la figura ${i + 1} llega al techo`);
  });
});

test('figuras: el visitante no puede meter la cabeza en ellas (alcance ≤ radio de colisión del pedestal)', () => {
  Nexus.scene.updateMatrixWorld(true);
  const radius = Nexus.pedestalSpec.radiusBottom + cfg.obstacleMargin;
  Nexus.pieces.forEach((piece, i) => {
    let reach = 0;
    const v = new THREE.Vector3();
    piece.object.traverse(part => {
      if (!part.isMesh) return;
      const position = part.geometry.attributes.position;
      for (let k = 0; k < position.count; k++) {
        v.fromBufferAttribute(position, k).applyMatrix4(part.matrixWorld);
        reach = Math.max(reach, Math.hypot(v.x - piece.object.position.x, v.z - piece.object.position.z));
      }
    });
    assert.ok(reach <= radius, `la figura ${i + 1} sobresale ${reach.toFixed(2)} m del eje; el radio de colisión es ${radius.toFixed(2)} m`);
  });
});

test('figuras: cada una usa materiales distintos de los del recinto', () => {
  const architecture = new Set(Nexus.materials.glow);
  Nexus.pieces.forEach(piece => piece.object.traverse(part => {
    if (part.isMesh) assert.ok(!architecture.has(part.material), 'una figura usa un material del recinto');
  }));
});

test('placas: una por pedestal', () => {
  assert.equal(Nexus.plaques.length, 8);
  Nexus.plaques.forEach(p => assert.ok(p.material.map, 'la placa no tiene textura'));
});

test('placas: apoyadas sobre el pedestal, sin hundirse (a ~4 mm de la superficie)', () => {
  const { radiusTop, radiusBottom, height } = Nexus.pedestalSpec;
  Nexus.plaques.forEach((plaque, i) => {
    const slot = Nexus.pedestalSlots[i];
    const position = plaque.geometry.attributes.position;
    for (let k = 0; k < position.count; k++) {
      const x = position.getX(k), y = position.getY(k) + plaque.position.y, z = position.getZ(k);
      assert.ok(y > 0 && y < height, `placa ${i + 1} fuera del pedestal`);
      const surface = radiusBottom + (radiusTop - radiusBottom) * (y / height);
      const gap = Math.hypot(x, z) - surface;
      assert.ok(gap > 0.001 && gap < 0.02, `placa ${i + 1}: separación de ${(gap * 1000).toFixed(1)} mm`);
    }
    assert.equal(plaque.position.x, slot.x);
    assert.equal(plaque.position.z, slot.z);
  });
});

test('placas: miran hacia el centro de su sala', () => {
  const centers = [0, cfg.roomSize + cfg.hallwayLength];
  Nexus.plaques.forEach((plaque, i) => {
    const slot = Nexus.pedestalSlots[i];
    const box = new THREE.Box3().setFromBufferAttribute(plaque.geometry.attributes.position);
    const middle = box.getCenter(new THREE.Vector3());
    const toCenter = new THREE.Vector2(-slot.x, centers[slot.room] - slot.z).normalize();
    assert.ok(middle.x * toCenter.x + middle.z * toCenter.y > 0, `la placa ${i + 1} mira hacia afuera`);
  });
});

test('placas: no se superponen entre sí', () => {
  Nexus.scene.updateMatrixWorld(true);
  const boxes = Nexus.plaques.map(p => new THREE.Box3().setFromObject(p));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      assert.ok(!boxes[i].intersectsBox(boxes[j]), `las placas ${i + 1} y ${j + 1} se superponen`);
    }
  }
});

test('escena: cifras del documento técnico (triángulos, mallas, luces, materiales)', () => {
  const full = createSandbox();
  const stats = sceneStats(full.Nexus.scene);
  assert.equal(stats.triangles, 36524);
  assert.equal(stats.meshes, 103);
  assert.equal(stats.lights, 6);
  assert.equal(stats.materials.size, 45);
});

test('escena: dentro del presupuesto de rendimiento', () => {
  const stats = sceneStats(sb.Nexus.scene);
  assert.ok(stats.triangles < 50000, 'demasiados triángulos');
  assert.ok(stats.lights <= 8, 'demasiadas luces dinámicas');
});
