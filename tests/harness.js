// Entorno de pruebas: ejecuta los módulos reales de js/ en Node, con Three.js real y
// node-canvas para las texturas. Solo se sustituye lo que necesita una tarjeta gráfica
// (WebGLRenderer) y los elementos del DOM, que aquí son objetos simples.
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');

const ROOT = path.resolve(__dirname, '..');
const THREE_DIR = path.dirname(require.resolve('three/package.json'));

// Mismo orden que las etiquetas <script> de index.html (se comprueba en estatico.test.js).
const MODULES = ['config', 'scene', 'textures', 'materials', 'environment', 'lighting', 'artworks',
  'pieces', 'plaques', 'animation', 'interaction', 'performance', 'postprocessing', 'controls'];

function makeElement() {
  const classes = new Set();
  const listeners = {};
  return {
    hidden: false, textContent: '', dataset: {}, style: { setProperty() {} },
    classList: {
      add: c => classes.add(c), remove: c => classes.delete(c),
      toggle(c, force) { const on = force === undefined ? !classes.has(c) : force; on ? classes.add(c) : classes.delete(c); },
      contains: c => classes.has(c)
    },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    click() { (listeners.click || []).forEach(fn => fn({})); }
  };
}

class FakeRenderer {
  constructor(options) {
    this.domElement = options.canvas;
    this.capabilities = { getMaxAnisotropy: () => 4 };
    this._ratio = 1;
  }
  setPixelRatio(r) { this._ratio = r; }
  getPixelRatio() { return this._ratio; }
  setSize() {}
  getSize(target) { return target.set(1280, 720); }
  render() {}
  setRenderTarget() {}
  getRenderTarget() { return null; }
  clear() {}
  setClearColor() {}
  getClearColor(target) { return target; }
  getClearAlpha() { return 0; }
  setViewport() {}
  setScissor() {}
  setScissorTest() {}
}

// Crea un entorno nuevo y carga los módulos indicados (por defecto, todos los que forman el mundo).
function createSandbox(options = {}) {
  const { modules = MODULES, storage = {}, devicePixelRatio = 2, brokenStorage = false } = options;
  const listeners = {};
  const elements = {};
  const store = Object.assign({}, storage);

  const canvas = createCanvas(1280, 720);
  canvas.requestPointerLock = () => {};
  canvas.style = {};
  elements.c = canvas;

  const document = {
    pointerLockElement: null,
    body: makeElement(),
    getElementById(id) { return elements[id] || (elements[id] = makeElement()); },
    createElement(tag) {
      if (tag === 'canvas') { const c = createCanvas(300, 150); c.style = {}; return c; }
      return makeElement();
    },
    querySelectorAll: () => [],
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); }
  };

  const context = vm.createContext({
    document, console, innerWidth: 1280, innerHeight: 720, devicePixelRatio,
    localStorage: {
      getItem: key => { if (brokenStorage) throw new Error('sin almacenamiento'); return key in store ? store[key] : null; },
      setItem: (key, value) => { store[key] = String(value); }
    },
    addEventListener() {}, location: { reload() {} },
    requestAnimationFrame() {}, performance
  });
  context.window = context;

  const run = (file) => vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  run(path.join(THREE_DIR, 'build', 'three.min.js'));
  context.THREE.WebGLRenderer = FakeRenderer;
  // El mapa de entorno se prefiltra en la GPU; aquí basta con una textura vacía.
  context.THREE.PMREMGenerator = class {
    fromScene() { return { texture: new context.THREE.Texture() }; }
    dispose() {}
  };
  ['shaders/CopyShader', 'shaders/LuminosityHighPassShader', 'shaders/GammaCorrectionShader',
    'postprocessing/EffectComposer', 'postprocessing/MaskPass', 'postprocessing/RenderPass',
    'postprocessing/ShaderPass', 'postprocessing/UnrealBloomPass'].forEach(name =>
    run(path.join(THREE_DIR, 'examples', 'js', name + '.js')));
  modules.forEach(name => run(path.join(ROOT, 'js', name + '.js')));

  const sandbox = {
    THREE: context.THREE, Nexus: context.Nexus, document, canvas, elements, context,
    // Simula un evento del documento (teclado, ratón, bloqueo del puntero).
    emit(type, event = {}) { (listeners[type] || []).forEach(fn => fn(event)); },
    key(code, down) { sandbox.emit(down ? 'keydown' : 'keyup', { code }); },
    lock(on = true) { document.pointerLockElement = on ? canvas : null; sandbox.emit('pointerlockchange'); },
    // Un cuadro del ciclo principal (igual que main.js).
    frame(time, delta) {
      const N = context.Nexus;
      N.controls.update(delta);
      N.animation.update(time, delta);
      N.interaction.update(delta);
      N.performance.update(delta);
    },
    // Coloca la cámara y actualiza las matrices (en el navegador lo hace el renderer).
    place(x, y, z, yaw = 0, pitch = 0) {
      const camera = context.Nexus.camera;
      camera.position.set(x, y, z);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      camera.updateMatrixWorld(true);
      context.Nexus.scene.updateMatrixWorld(true);
    }
  };
  return sandbox;
}

// Cuenta lo que realmente se dibuja: objetos visibles y con material visible (las esferas de
// selección y los aros de resaltado no cuentan mientras estén ocultos). Son las cifras del documento.
function sceneStats(scene) {
  const stats = { triangles: 0, meshes: 0, lights: 0, materials: new Set() };
  scene.traverseVisible(object => {
    if (object.isLight) stats.lights++;
    if (!object.isMesh) return;
    const materials = [].concat(object.material).filter(m => m.visible !== false);
    if (materials.length === 0) return;
    stats.meshes++;
    const g = object.geometry;
    stats.triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    materials.forEach(m => stats.materials.add(m));
  });
  return stats;
}

module.exports = { createSandbox, sceneStats, makeElement, ROOT, MODULES };
