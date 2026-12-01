// Simulación de uso prolongado: un visitante virtual camina y mira al azar y se comprueba, en cada
// cuadro, que nada se rompe. Por defecto 20 000 cuadros; el documento técnico reporta 200 000:
//   NEXUS_FRAMES=200000 npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./harness');

const FRAMES = Number(process.env.NEXUS_FRAMES) || 20000;

// Generador pseudoaleatorio con semilla: la simulación es reproducible.
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test(`simulación: ${FRAMES} cuadros de uso aleatorio sin romper ninguna regla`, () => {
  const sb = createSandbox();
  const { Nexus } = sb;
  const cfg = Nexus.config;
  const random = rng(20261129);
  const half = cfg.roomSize / 2, margin = cfg.collisionMargin, zoneB = cfg.roomSize + cfg.hallwayLength;
  const hallway = cfg.doorWidth / 2 - 0.3;
  const obstacleRadius = Nexus.pedestalSpec.radiusBottom + cfg.obstacleMargin;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const pressed = {};
  const q = cfg.quality;

  sb.lock(true);
  let time = 0, minFps = Infinity, maxFps = 0, selected = 0, visited = new Set(), reachedB = false;

  // Ruta guiada: frente a cada pedestal de la sala A, el pasillo y la sala B. Después, paseo al azar.
  const front = slot => {
    const cz = slot.room === 0 ? 0 : zoneB;
    const dx = -slot.x, dz = cz - slot.z, d = Math.hypot(dx, dz);
    return { x: slot.x + dx / d * 2.2, z: slot.z + dz / d * 2.2, look: slot };
  };
  const route = [];
  Nexus.pedestalSlots.slice(0, 4).forEach(s => route.push(front(s)));
  route.push({ x: 0, z: 0 }, { x: 0, z: half }, { x: 0, z: zoneB - half }, { x: 0, z: zoneB });
  Nexus.pedestalSlots.slice(4).forEach(s => route.push(front(s)));
  let step = 0, stuck = 0, dwell = 0;
  const turn = (target, pitchTarget) => {
    const yaw = Nexus.camera.rotation.y;
    const delta = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
    sb.emit('mousemove', { movementX: -delta / cfg.mouseSensitivity * 0.5, movementY: -(pitchTarget - Nexus.camera.rotation.x) / cfg.mouseSensitivity * 0.5 });
  };

  for (let frame = 0; frame < FRAMES; frame++) {
    if (step < route.length) {
      const goal = route[step];
      const { x: cx, z: cz } = Nexus.camera.position;
      const arrived = Math.hypot(goal.x - cx, goal.z - cz) < 0.5 || stuck > 900;
      if (dwell > 0 || (arrived && goal.look)) {
        // Se detiene a mirar la obra un momento.
        sb.key('KeyW', false);
        const look = goal.look;
        turn(Math.atan2(-(look.x - cx), -(look.z - cz)), Math.atan2(2 - cfg.eyeHeight, Math.hypot(look.x - cx, look.z - cz)));
        if (dwell === 0) dwell = 90;
        if (--dwell === 0) { step++; stuck = 0; }
      } else if (arrived) { step++; stuck = 0; }
      else {
        sb.key('KeyW', true);
        turn(Math.atan2(-(goal.x - cx), -(goal.z - cz)), 0);
        stuck++;
      }
    } else {
      if (random() < 0.03) {
        const k = keys[Math.floor(random() * 4)];
        pressed[k] = !pressed[k];
        sb.key(k, pressed[k]);
      }
      if (random() < 0.3) sb.emit('mousemove', { movementX: (random() - 0.5) * 120, movementY: (random() - 0.5) * 60 });
    }
    const dt = 1 / (30 + random() * 114);
    time += dt;
    minFps = Math.min(minFps, 1 / dt); maxFps = Math.max(maxFps, 1 / dt);
    sb.frame(time, dt);
    Nexus.camera.updateMatrixWorld(true);
    Nexus.scene.updateMatrixWorld(true);

    const { x, y, z } = Nexus.camera.position;
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `posición inválida en el cuadro ${frame}`);
    const inA = Math.abs(x) <= half - margin + 1e-9 && Math.abs(z) <= half - margin + 1e-9;
    const inHall = Math.abs(x) <= hallway + 1e-9 && z >= half - margin - 1e-9 && z <= half + cfg.hallwayLength + margin + 1e-9;
    const inB = Math.abs(x) <= half - margin + 1e-9 && Math.abs(z - zoneB) <= half - margin + 1e-9;
    assert.ok(inA || inHall || inB, `fuera del recorrido en el cuadro ${frame}: (${x.toFixed(2)}, ${z.toFixed(2)})`);
    Nexus.pedestalSlots.forEach(s => assert.ok(
      Math.hypot(x - s.x, z - s.z) >= obstacleRadius - 1e-6, `dentro de un pedestal en el cuadro ${frame}`));
    assert.ok(Math.abs(Nexus.camera.rotation.x) <= 1.3 + 1e-9, 'inclinación fuera de rango');
    assert.equal(y, cfg.eyeHeight);

    const target = Nexus.interaction.getTarget();
    assert.ok(target >= -1 && target < 8);
    if (target >= 0) { selected++; visited.add(target); }
    if (z > zoneB - half) reachedB = true;

    const ratio = Nexus.performance.getRatio();
    assert.ok(ratio >= q.minPixelRatio - 1e-9 && ratio <= q.maxPixelRatio + 1e-9, 'resolución fuera de rango');
    if (frame % 500 === 0) {
      Nexus.pieces.forEach(p => {
        assert.ok(Number.isFinite(p.object.position.y) && Number.isFinite(p.object.rotation.y));
        assert.ok(p.object.scale.x >= 1 - 1e-9 && p.object.scale.x <= 1 + cfg.interaction.scaleBoost + 1e-9);
      });
      Nexus.lighting.neonMaterials.forEach(m => assert.ok(m.emissiveIntensity > 0 && Number.isFinite(m.emissiveIntensity)));
    }
  }
  const perf = Nexus.performance;
  console.log(`  cuadros por segundo simulados: promedio ${(FRAMES / time).toFixed(1)} FPS (mín ${minFps.toFixed(0)}, máx ${maxFps.toFixed(0)}) · último valor medido: ${perf.getFps().toFixed(1)} FPS · resolución final ×${perf.getRatio().toFixed(2)}`);
  console.log(`  ${FRAMES} cuadros · obras seleccionadas: ${visited.size}/8 · cuadros apuntando a una obra: ${selected} · llegó a la sala B: ${reachedB}`);
  assert.ok(reachedB, 'el visitante nunca llegó a la sala B (la simulación no cubre el recorrido)');
  if (FRAMES >= 5000) assert.equal(visited.size, 8, 'la ruta guiada debía seleccionar las 8 obras');
});
