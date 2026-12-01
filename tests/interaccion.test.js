// Selección de obras con el punto de mira: resaltado, ficha, distancia y muros.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const MODS = ['config', 'scene', 'textures', 'materials', 'environment', 'lighting', 'artworks', 'pieces', 'plaques', 'animation', 'interaction'];

function setup() {
  const sb = createSandbox({ modules: MODS });
  const { Nexus } = sb;
  const slot = i => Nexus.pedestalSlots[i];
  const api = {
    sb, Nexus, cfg: Nexus.config.interaction,
    info: sb.document.getElementById('info'),
    title: sb.document.getElementById('info-title'),
    target: () => Nexus.interaction.getTarget(),
    // Mira desde una distancia dada hacia la obra i, por el lado de -Z (o +Z) de su pedestal.
    lookAt(i, distance, side = 1) {
      const s = slot(i);
      const piece = Nexus.pieces[i];
      const yaw = side === 1 ? 0 : Math.PI;
      const camY = Nexus.config.eyeHeight;
      sb.place(s.x, camY, s.z + side * distance, yaw, Math.atan2(piece.baseY - camY, distance));
    },
    settle(frames = 80, dt = 0.05) { for (let k = 0; k < frames; k++) Nexus.interaction.update(dt); }
  };
  return api;
}

test('interacción: sin el cursor capturado no se selecciona nada', () => {
  const t = setup();
  t.lookAt(0, 3);
  t.sb.lock(false);
  t.settle(3);
  assert.equal(t.target(), -1);
  assert.ok(!t.info.classList.contains('visible'));
});

test('interacción: apuntar a cada obra la selecciona y muestra su ficha', () => {
  const t = setup();
  t.sb.lock(true);
  for (let i = 0; i < 8; i++) {
    // Se mira desde el lado del centro de la sala (el lado opuesto podría tener un muro cerca).
    const room = t.Nexus.pedestalSlots[i].room;
    const centerZ = room === 0 ? 0 : t.Nexus.config.roomSize + t.Nexus.config.hallwayLength;
    const side = t.Nexus.pedestalSlots[i].z < centerZ ? 1 : -1;
    t.lookAt(i, 3, side);
    t.settle(2);
    assert.equal(t.target(), i, `no seleccionó la obra ${i + 1}`);
    assert.equal(t.title.textContent, t.Nexus.artworks[i].title);
    assert.ok(t.info.classList.contains('visible'));
    assert.ok(t.sb.document.getElementById('crosshair').classList.contains('active'));
  }
});

test('interacción: al mirar a otro lado la ficha desaparece', () => {
  const t = setup();
  t.sb.lock(true);
  t.lookAt(0, 3);
  t.settle(2);
  assert.equal(t.target(), 0);
  t.sb.place(-5, 1.6, -2, Math.PI / 2, 0);   // mirando hacia el muro lateral
  t.settle(2);
  assert.equal(t.target(), -1);
  assert.ok(!t.info.classList.contains('visible'));
});

test('interacción: la obra apuntada crece un 10 % y vuelve a su tamaño', () => {
  const t = setup();
  t.sb.lock(true);
  t.lookAt(0, 3);
  t.settle(80);
  const boost = t.Nexus.config.interaction.scaleBoost;
  assert.ok(Math.abs(t.Nexus.pieces[0].object.scale.x - (1 + boost)) < 0.002);
  t.sb.place(-5, 1.6, -2, Math.PI / 2, 0);
  t.settle(120);
  assert.ok(Math.abs(t.Nexus.pieces[0].object.scale.x - 1) < 0.002);
  assert.ok(t.Nexus.pieces.slice(1).every(p => Math.abs(p.object.scale.x - 1) < 1e-9), 'otras obras cambiaron de tamaño');
});

test('interacción: solo una obra a la vez se resalta', () => {
  const t = setup();
  t.sb.lock(true);
  t.lookAt(0, 3);
  t.settle(80);
  t.lookAt(1, 3);
  t.settle(80);
  assert.equal(t.target(), 1);
  assert.ok(Math.abs(t.Nexus.pieces[0].object.scale.x - 1) < 0.002);
  assert.ok(t.Nexus.pieces[1].object.scale.x > 1.09);
});

test('interacción: no se alcanza una obra más lejos que la distancia máxima', () => {
  const t = setup();
  t.sb.lock(true);
  t.lookAt(0, 3);
  t.settle(2);
  assert.equal(t.target(), 0);
  t.lookAt(0, t.cfg.maxDistance + t.cfg.pickRadius + 0.5);
  t.settle(2);
  assert.equal(t.target(), -1);
});

test('interacción: un muro entre el visitante y la obra impide seleccionarla', () => {
  const t = setup();
  t.sb.lock(true);
  // Obra 3 (sala A, z = 5) mirada desde fuera de la sala, con la pared de z = 8 en medio.
  t.lookAt(2, 3, -1);
  t.settle(2);
  assert.equal(t.target(), 2, 'control: desde dentro de la sala sí debe verse');
  t.lookAt(2, 5.5, 1);
  t.settle(2);
  assert.equal(t.target(), -1, 'se seleccionó una obra a través de la pared');
});

test('interacción: el aro de resaltado y la luz acompañan a la obra apuntada', () => {
  const t = setup();
  t.sb.lock(true);
  t.lookAt(4, 3, 1);
  t.settle(80);
  const halos = t.Nexus.scene.children.filter(o => o.isMesh && o.geometry.type === 'TorusGeometry' && o.geometry.parameters.tube === 0.015);
  const visible = halos.filter(h => h.visible);
  assert.equal(visible.length, 1);
  assert.ok(visible[0].position.distanceTo(t.Nexus.pieces[4].object.position) < 1e-6);
  const light = t.Nexus.scene.children.find(o => o.isPointLight && o.intensity > 0);
  assert.ok(light && Math.abs(light.intensity - t.Nexus.config.interaction.lightIntensity) < 0.01);
});

test('interacción: el punto de mira solo se muestra con el cursor capturado', () => {
  const t = setup();
  t.sb.lock(true);
  assert.ok(t.sb.document.body.classList.contains('locked'));
  t.sb.lock(false);
  assert.ok(!t.sb.document.body.classList.contains('locked'));
});
