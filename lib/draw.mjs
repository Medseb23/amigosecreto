// Lógica pura del sorteo (sin servidor): se usa en la API y en los tests.
import { randomInt } from 'node:crypto';

/** "José  Pérez" → "jose perez" (para comparar nombres sin tildes ni mayúsculas). */
export const key = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Una persona por línea. Error si hay repetidos. */
export function parseNames(text) {
  const names = String(text ?? '').split('\n').map(clean).filter(Boolean);
  const seen = new Map();
  for (const n of names) {
    if (n.length > 40) throw new Error(`El nombre "${n.slice(0, 20)}…" es muy largo (máximo 40 letras).`);
    if (seen.has(key(n))) throw new Error(`"${n}" está repetido (o se parece mucho a "${seen.get(key(n))}").`);
    seen.set(key(n), n);
  }
  if (names.length < 3) throw new Error('Se necesitan al menos 3 participantes.');
  if (names.length > 200) throw new Error('Máximo 200 participantes.');
  return names;
}

/**
 * Restricciones, una por línea:
 *   "Ana = Pedro"  → pareja: ni Ana le regala a Pedro ni Pedro a Ana
 *   "Ana > Pedro"  → solo Ana no le regala a Pedro
 * Devuelve pares [giver, receiver] con los nombres tal como están en la lista.
 */
export function parseRules(text, names) {
  const byKey = new Map(names.map((n) => [key(n), n]));
  const out = [];
  for (const raw of String(text ?? '').split('\n')) {
    const line = clean(raw);
    if (!line) continue;
    const m = /^(.+?)\s*(=|>)\s*(.+)$/.exec(line);
    if (!m) throw new Error(`No entiendo la regla "${line}". Usa "Ana = Pedro" o "Ana > Pedro".`);
    const a = byKey.get(key(m[1]));
    const b = byKey.get(key(m[3]));
    if (!a) throw new Error(`En la regla "${line}": "${clean(m[1])}" no está en la lista de participantes.`);
    if (!b) throw new Error(`En la regla "${line}": "${clean(m[3])}" no está en la lista de participantes.`);
    if (a === b) throw new Error(`La regla "${line}" usa a la misma persona dos veces.`);
    out.push([a, b]);
    if (m[2] === '=') out.push([b, a]);
  }
  return out;
}

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * ids: participantes; banned: pares [giver, receiver] prohibidos.
 * singleCycle: todos en una sola cadena (A→B→C→…→A).
 * Devuelve Map giver → receiver, o lanza error si es imposible.
 */
export function draw(ids, banned = [], { singleCycle = false, maxSteps = 500_000 } = {}) {
  const no = new Set(banned.map(([g, r]) => `${g}\u0000${r}`));
  const ok = (g, r) => g !== r && !no.has(`${g}\u0000${r}`);
  let steps = 0;
  const tooHard = () => {
    if (++steps > maxSteps) throw new Error('Las reglas son demasiado restrictivas: no encontré un sorteo posible. Quita alguna regla.');
  };

  if (singleCycle) {
    const order = shuffle(ids);
    const path = [order[0]];
    const used = new Set(path);
    const walk = () => {
      tooHard();
      if (path.length === ids.length) return ok(path.at(-1), path[0]);
      for (const nx of shuffle(ids)) {
        if (used.has(nx) || !ok(path.at(-1), nx)) continue;
        path.push(nx); used.add(nx);
        if (walk()) return true;
        path.pop(); used.delete(nx);
      }
      return false;
    };
    if (!walk()) throw new Error('Con estas reglas no se puede armar una sola cadena. Quita reglas o desmarca "una sola cadena".');
    return new Map(path.map((g, i) => [g, path[(i + 1) % path.length]]));
  }

  // Asignación general. Primero al azar puro (todas las combinaciones válidas igual de probables)…
  for (let t = 0; t < 5000; t++) {
    const rs = shuffle(ids);
    if (ids.every((g, i) => ok(g, rs[i]))) return new Map(ids.map((g, i) => [g, rs[i]]));
  }
  // …y si las reglas son muy apretadas, búsqueda con retroceso: primero quien tiene menos opciones.
  const givers = shuffle(ids).sort((a, b) => ids.filter((r) => ok(a, r)).length - ids.filter((r) => ok(b, r)).length);
  const taken = new Set();
  const out = new Map();
  const go = (i) => {
    tooHard();
    if (i === givers.length) return true;
    const g = givers[i];
    for (const r of shuffle(ids)) {
      if (taken.has(r) || !ok(g, r)) continue;
      taken.add(r); out.set(g, r);
      if (go(i + 1)) return true;
      taken.delete(r); out.delete(g);
    }
    return false;
  };
  if (!go(0)) throw new Error('Con estas reglas no existe un sorteo posible. Quita alguna regla.');
  return out;
}
