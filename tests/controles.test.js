// Navegación en primera persona: dirección de las teclas, paredes y pedestales.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const MODS = ['config', 'scene', 'textures', 'materials', 'environment', 'lighting', 'artworks', 'pieces', 'plaques', 'controls'];

function setup() {
  const sb = createSandbox({ modules: MODS });
  const { Nexus } = sb;
  const cfg = Nexus.config;
  const half = cfg.roomSize / 2;
  const zoneB = cfg.roomSize + cfg.hallwayLength;
  const obstacleRadius = Nexus.pedestalSpec.radiusBottom + cfg.obstacleMargin;
  let yaw = cfg.startYaw;
  const api = {
    sb, Nexus, cfg, half, zoneB, obstacleRadius,
    pos: () => Nexus.camera.position,
    teleport(x, z) { Nexus.camera.position.set(x, cfg.eyeHeight, z); },
    // Gira con el ratón (solo funciona con el cursor capturado).
    turnTo(target) {
      sb.lock(true);
      sb.emit('mousemove', { movementX: -(target - yaw) / cfg.mouseSensitivity, movementY: 0 });
      yaw = target;
    },
    hold(keys, seconds, dt = 1 / 60) {
      keys.forEach(k => sb.key(k, true));
      for (let t = 0; t < seconds; t += dt) Nexus.controls.update(dt);
      keys.forEach(k => sb.key(k, false));
    },
    walkable(x, z) {
      const m = cfg.collisionMargin, hw = cfg.doorWidth / 2 - 0.3;
      const inA = Math.abs(x) <= half - m && Math.abs(z) <= half - m;
      const inHall = Math.abs(x) <= hw && z >= half - m && z <= half + cfg.hallwayLength + m;
      const inB = Math.abs(x) <= half - m && Math.abs(z - zoneB) <= half - m;
      return inA || inHall || inB;
    }
  };
  return api;
}

test('controles: W avanza hacia el pasillo (+Z) y S retrocede', () => {
  const c = setup();
  const z0 = c.pos().z;
  c.hold(['KeyW'], 0.5);
  assert.ok(c.pos().z > z0 + 1, 'W debe acercarte al pasillo');
  const z1 = c.pos().z;
  c.hold(['KeyS'], 0.25);
  assert.ok(c.pos().z < z1, 'S debe alejarte del pasillo');
});

test('controles: A y D se desplazan de lado, en sentidos opuestos', () => {
  const c = setup();
  c.hold(['KeyD'], 0.5);
  const right = c.pos().x;
  c.teleport(0, -4);
  c.hold(['KeyA'], 0.5);
  const left = c.pos().x;
  assert.ok(right * left < 0, 'A y D deben ir a lados distintos');
  assert.ok(Math.abs(Math.abs(right) - 1.6) < 0.1 && Math.abs(Math.abs(left) - 1.6) < 0.1);
});

test('controles: la velocidad es la configurada y no aumenta en diagonal', () => {
  const c = setup();
  c.hold(['KeyW'], 1);
  const straight = Math.hypot(c.pos().x, c.pos().z + 4);
  c.teleport(0, -4);
  c.hold(['KeyW', 'KeyD'], 1);
  const diagonal = Math.hypot(c.pos().x, c.pos().z + 4);
  assert.ok(Math.abs(straight - c.cfg.walkSpeed) < 0.05, `recorrió ${straight.toFixed(2)} m en 1 s`);
  assert.ok(Math.abs(diagonal - c.cfg.walkSpeed) < 0.05, `en diagonal recorrió ${diagonal.toFixed(2)} m`);
});

test('controles: la altura de los ojos no cambia al caminar', () => {
  const c = setup();
  c.hold(['KeyW', 'KeyA'], 2);
  assert.equal(c.pos().y, c.cfg.eyeHeight);
});

test('controles: sin teclas presionadas no se mueve', () => {
  const c = setup();
  const before = c.pos().clone();
  c.hold([], 1);
  assert.ok(c.pos().equals(before));
});

test('controles: las paredes de la sala A detienen en todos los sentidos', () => {
  const c = setup();
  const limit = c.half - c.cfg.collisionMargin;
  [Math.PI, 0, Math.PI / 2, -Math.PI / 2].forEach(yaw => {
    c.teleport(-5, 0);
    c.turnTo(yaw);
    c.hold(['KeyW'], 8);
    assert.ok(c.walkable(c.pos().x, c.pos().z), `salió de la zona caminable con yaw ${yaw}`);
  });
  c.teleport(0, 0); c.turnTo(Math.PI / 2); c.hold(['KeyW'], 8);
  assert.ok(Math.abs(c.pos().x) <= limit + 1e-9);
});

test('controles: se desliza a lo largo de la pared en vez de quedarse pegado', () => {
  const c = setup();
  const limit = c.half - c.cfg.collisionMargin;
  c.teleport(limit, -4);
  c.turnTo(Math.PI * 1.25);          // avanza hacia +X y +Z: contra la pared este
  const z0 = c.pos().z;
  c.hold(['KeyW'], 1);
  assert.ok(c.pos().x <= limit + 1e-9, 'atravesó la pared');
  assert.ok(c.pos().z > z0 + 1, 'debía seguir avanzando a lo largo de la pared');
});

test('controles: se puede ir de la sala A a la sala B por el pasillo', () => {
  const c = setup();
  c.turnTo(Math.PI);
  c.hold(['KeyW'], 12);
  assert.ok(c.pos().z > c.zoneB, `llegó a z = ${c.pos().z.toFixed(2)}`);
  assert.ok(Math.abs(c.pos().x) < 1e-9, 'debía conservar el centro del pasillo');
});

test('controles: el pasillo no se puede abandonar de lado', () => {
  const c = setup();
  c.teleport(0, 13);
  c.turnTo(Math.PI / 2);
  c.hold(['KeyW'], 4);
  assert.ok(Math.abs(c.pos().x) <= c.cfg.doorWidth / 2 - 0.3 + 1e-9);
});

test('controles: no se atraviesa ningún pedestal (se rodea sin atorarse)', () => {
  const c = setup();
  c.Nexus.pedestalSlots.forEach((slot, i) => {
    // Se acerca desde el lado del centro de la sala, directo hacia el pedestal.
    const towardCenter = slot.z - (slot.room === 0 ? 0 : c.zoneB) < 0 ? 1 : -1;
    c.teleport(slot.x, slot.z + 3 * towardCenter);
    c.turnTo(towardCenter === 1 ? 0 : Math.PI);
    let minDistance = Infinity;
    c.sb.key('KeyW', true);
    for (let k = 0; k < 240; k++) {
      c.Nexus.controls.update(1 / 60);
      minDistance = Math.min(minDistance, Math.hypot(c.pos().x - slot.x, c.pos().z - slot.z));
    }
    c.sb.key('KeyW', false);
    assert.ok(minDistance >= c.obstacleRadius - 1e-6, `pedestal ${i + 1}: se acercó a ${minDistance.toFixed(2)} m`);
    assert.ok(c.walkable(c.pos().x, c.pos().z));
  });
});

test('controles: un pedestal pegado a la pared no deja salir de la zona caminable', () => {
  const c = setup();
  const slot = c.Nexus.pedestalSlots[0];
  c.teleport(slot.x - c.obstacleRadius, slot.z);
  c.hold([], 0.1);
  c.turnTo(Math.PI / 2 * 3);
  c.hold(['KeyW'], 2);
  assert.ok(c.walkable(c.pos().x, c.pos().z));
});

test('controles: la cámara no pasa de ±1.3 rad hacia arriba o abajo', () => {
  const c = setup();
  c.sb.lock(true);
  c.sb.emit('mousemove', { movementX: 0, movementY: -100000 });
  c.Nexus.controls.update(0.016);
  assert.ok(Math.abs(c.Nexus.camera.rotation.x - 1.3) < 1e-9);
  c.sb.emit('mousemove', { movementX: 0, movementY: 100000 });
  c.Nexus.controls.update(0.016);
  assert.ok(Math.abs(c.Nexus.camera.rotation.x + 1.3) < 1e-9);
});

test('controles: el ratón no gira la vista si el cursor no está capturado', () => {
  const c = setup();
  c.sb.lock(false);
  c.sb.emit('mousemove', { movementX: 5000, movementY: 5000 });
  c.Nexus.controls.update(0.016);
  assert.equal(c.Nexus.camera.rotation.x, 0);
  assert.ok(Math.abs(c.Nexus.camera.rotation.y - c.cfg.startYaw) < 1e-9);
});

test('controles: al soltar una tecla se detiene', () => {
  const c = setup();
  c.sb.key('KeyW', true);
  c.Nexus.controls.update(0.1);
  c.sb.key('KeyW', false);
  const z = c.pos().z;
  c.Nexus.controls.update(0.1);
  assert.equal(c.pos().z, z);
});
