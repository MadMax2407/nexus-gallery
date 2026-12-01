// Revisión de los archivos del proyecto: index.html, módulos, recursos externos y coherencia.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, MODULES } = require('./harness');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'css', 'styles.css'), 'utf8');
const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
const local = scripts.filter(src => !/^https?:/.test(src));
const jsFiles = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'));

test('proyecto: los módulos locales se cargan en el orden que usan las pruebas', () => {
  assert.deepEqual(local, [...MODULES, 'ui', 'main'].map(name => `js/${name}.js`));
});

test('proyecto: todos los archivos de js/ están cargados, una sola vez, y existen', () => {
  assert.equal(new Set(local).size, local.length, 'hay un script repetido');
  local.forEach(src => assert.ok(fs.existsSync(path.join(ROOT, src)), `falta ${src}`));
  jsFiles.forEach(file => assert.ok(local.includes(`js/${file}`), `js/${file} no se carga en index.html`));
  assert.equal(jsFiles.length, 16);
});

test('proyecto: la hoja de estilos referenciada existe', () => {
  const href = html.match(/<link[^>]*href="([^"]+\.css)"/)[1];
  assert.ok(fs.existsSync(path.join(ROOT, href)));
});

test('proyecto: Three.js y sus complementos usan la misma versión (0.128.0 / r128)', () => {
  const external = scripts.filter(src => /^https?:/.test(src));
  assert.ok(external.some(src => /three\.js\/r128\//.test(src)), 'falta Three.js r128');
  external.filter(src => /jsdelivr/.test(src)).forEach(src => assert.match(src, /three@0\.128\.0/, src));
  assert.ok(external.length > 0 && external.every(src => src.startsWith('https://')), 'todo script externo debe ir por HTTPS');
});

test('proyecto: sin imágenes ni fuentes externas (las texturas son procedurales)', () => {
  assert.ok(!/<img\b/i.test(html), 'index.html usa <img>');
  assert.ok(!/url\(\s*['"]?(https?:|data:image)/i.test(css), 'styles.css carga imágenes externas');
  assert.ok(!/@import|@font-face/i.test(css), 'styles.css importa fuentes o estilos externos');
  const files = fs.readdirSync(ROOT, { recursive: true }).filter(f => !/node_modules|^\.git|tests/.test(f));
  assert.deepEqual(files.filter(f => /\.(png|jpe?g|gif|webp|svg|hdr|glb|gltf|obj|mp3|wav)$/i.test(f)), [],
    'hay recursos binarios en el proyecto');
});

test('proyecto: cada id que usa el código existe en index.html', () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  jsFiles.forEach(file => {
    const code = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    [...code.matchAll(/getElementById\('([^']+)'\)/g)].forEach(m =>
      assert.ok(ids.has(m[1]), `js/${file} busca #${m[1]}, que no está en index.html`));
  });
});

test('proyecto: todos los módulos cuelgan del espacio de nombres Nexus', () => {
  jsFiles.forEach(file => {
    const code = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    assert.ok(/Nexus/.test(code), `js/${file} no usa Nexus`);
    assert.ok(/^\s*\(function \(\) \{/m.test(code) || file === 'config.js', `js/${file} no está encapsulado`);
  });
});

test('código: sin eval, document.write ni console.log olvidados', () => {
  jsFiles.forEach(file => {
    const code = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    assert.ok(!/\beval\s*\(/.test(code), `eval en js/${file}`);
    assert.ok(!/document\.write\s*\(/.test(code), `document.write en js/${file}`);
    assert.ok(!/console\.log\s*\(/.test(code), `console.log en js/${file}`);
  });
});

test('código: todos los módulos tienen sintaxis válida', () => {
  const vm = require('vm');
  jsFiles.forEach(file => {
    const code = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    assert.doesNotThrow(() => new vm.Script(code, { filename: file }), `js/${file}`);
  });
});

test('proyecto: el documento declara el idioma y la codificación', () => {
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<meta charset="UTF-8">/i);
});
