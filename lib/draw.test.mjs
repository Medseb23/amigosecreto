import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, parseNames, parseRules } from './draw.mjs';

const valid = (m, ids, banned) => {
  assert.equal(m.size, ids.length);
  assert.deepEqual([...m.values()].sort(), [...ids].sort());
  for (const [g, r] of m) {
    assert.notEqual(g, r);
    assert.ok(!banned.some(([a, b]) => a === g && b === r), `${g}→${r} prohibido`);
  }
};

test('respeta parejas y nadie se regala a sí mismo', () => {
  const names = parseNames('Emiliano\nMarianela\nPaula\nSebastián\nSoledad\nJuan\nTomás\nPablo');
  const rules = parseRules('emiliano = MARIANELA\nPaula=Sebastian\nJuan > Tomas', names);
  for (let i = 0; i < 300; i++) valid(draw(names, rules), names, rules);
});

test('una sola cadena recorre a todos', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (let i = 0; i < 200; i++) {
    const m = draw(ids, [['a', 'b'], ['b', 'a']], { singleCycle: true });
    valid(m, ids, [['a', 'b'], ['b', 'a']]);
    let cur = 'a', n = 0;
    do { cur = m.get(cur); n++; } while (cur !== 'a');
    assert.equal(n, ids.length);
  }
});

test('detecta sorteos imposibles', () => {
  // 3 personas, A no puede regalar a nadie
  assert.throws(() => draw(['a', 'b', 'c'], [['a', 'b'], ['a', 'c']]), /no existe/);
});

test('es razonablemente aleatorio', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(JSON.stringify([...draw(ids)].sort()));
  assert.equal(seen.size, 9); // los 9 desarreglos de 4 elementos
});

test('valida nombres y reglas', () => {
  assert.throws(() => parseNames('Ana\nana\nPedro'), /repetido/);
  assert.throws(() => parseNames('Ana\nPedro'), /al menos 3/);
  assert.throws(() => parseRules('Ana = Lucas', ['Ana', 'Pedro', 'Juan']), /no está/);
  assert.throws(() => parseRules('Ana y Pedro', ['Ana', 'Pedro', 'Juan']), /No entiendo/);
});
