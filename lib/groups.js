import 'server-only';
import { q } from './db';
import { checkToken, newId, open, seal, makeToken, tokenId } from './secure';
import { draw, key, parseNames, parseRules } from './draw.mjs';
import { HttpError, userError } from './api';

/** Reemplaza la lista de participantes (solo antes de sortear). Conserva la lista de deseos de quien sigue. */
export async function setParticipants(groupId, names) {
  const old = await q('SELECT name, wishlist, wishlist_at FROM participants WHERE group_id = $1', [groupId]);
  const keep = new Map(old.map((p) => [key(p.name), p]));
  await q('DELETE FROM participants WHERE group_id = $1', [groupId]);
  const ids = names.map(() => newId());
  await q(
    `INSERT INTO participants (id, group_id, name, pos, wishlist, wishlist_at)
     SELECT v.id, $1, v.name, v.pos, v.wish, v.wish_at
     FROM unnest($2::text[], $3::text[], $4::int[], $5::text[], $6::timestamptz[]) AS v(id, name, pos, wish, wish_at)`,
    [
      groupId,
      ids,
      names,
      names.map((_, i) => i),
      names.map((n) => keep.get(key(n))?.wishlist ?? ''),
      names.map((n) => keep.get(key(n))?.wishlist_at ?? null),
    ],
  );
}

// ——— "No repetir lo del año pasado": pares [giver, receiver] (por nombre) que nadie ve, guardados cifrados.

/** Lee las asignaciones de un grupo anterior, verificando que quien pide es su admin. */
export async function previousPairs(prevAdminToken) {
  const id = tokenId(prevAdminToken);
  const [g] = id ? await q('SELECT id, admin_v, name FROM groups WHERE id = $1', [id]) : [];
  if (!g || !checkToken('a', prevAdminToken, g.admin_v)) throw new HttpError(400, 'No pude leer el grupo anterior (su link de admin cambió o se borró).');
  const ps = await q('SELECT id, name, assignment FROM participants WHERE group_id = $1', [g.id]);
  const nameById = new Map(ps.map((p) => [p.id, p.name]));
  const pairs = ps.filter((p) => p.assignment).map((p) => [p.name, nameById.get(open(p.id, p.assignment))]).filter(([, r]) => r);
  if (!pairs.length) throw new HttpError(400, 'El grupo anterior todavía no tiene sorteo, así que no hay nada que evitar repetir.');
  return { pairs, prevName: g.name };
}

export const sealPairs = (groupId, pairs) => (pairs?.length ? seal(`bans:${groupId}`, JSON.stringify(pairs)) : null);
export const openPairs = (g) => (g.hidden_bans ? JSON.parse(open(`bans:${g.id}`, g.hidden_bans)) : []);

/** Pares ocultos que aplican a esta lista de nombres (comparando sin tildes ni mayúsculas). */
function hiddenFor(names, pairs) {
  const byKey = new Map(names.map((n) => [key(n), n]));
  return pairs.map(([a, b]) => [byKey.get(key(a)), byKey.get(key(b))]).filter(([a, b]) => a && b && a !== b);
}

/** Valida nombres y reglas, y que exista al menos un sorteo posible. */
export function validateList(namesText, rulesText, singleCycle = false, hiddenPairs = []) {
  const names = userError(() => parseNames(namesText));
  const rules = userError(() => parseRules(rulesText, names));
  const hidden = hiddenFor(names, hiddenPairs);
  try {
    draw(names, [...rules, ...hidden], { singleCycle });
  } catch (e) {
    if (hidden.length) {
      try {
        draw(names, rules, { singleCycle });
        throw new HttpError(400, 'Sin repetir lo del sorteo anterior no hay combinación posible. Desmarca "no repetir" o quita alguna regla.');
      } catch (e2) {
        if (e2 instanceof HttpError) throw e2;
      }
    }
    throw new HttpError(400, e.message);
  }
  return { names, rulesText: String(rulesText ?? '').trim().slice(0, 5000) };
}

/** Hace el sorteo en el servidor y guarda cada asignación cifrada. Nadie (ni el admin) la ve. */
export async function runDraw(g) {
  const ps = await q('SELECT id, name FROM participants WHERE group_id = $1 ORDER BY pos', [g.id]);
  const names = ps.map((p) => p.name);
  const idByName = new Map(ps.map((p) => [p.name, p.id]));
  const pairs = [...userError(() => parseRules(g.rules_text, names)), ...hiddenFor(names, openPairs(g))];
  const banned = pairs.map(([a, b]) => [idByName.get(a), idByName.get(b)]);
  const result = userError(() => draw(ps.map((p) => p.id), banned, { singleCycle: g.single_cycle }));
  const ids = ps.map((p) => p.id);
  await q(
    `UPDATE participants p SET assignment = v.enc, opened_at = NULL, link_v = p.link_v + 1
     FROM unnest($1::text[], $2::text[]) AS v(id, enc) WHERE p.id = v.id`,
    [ids, ids.map((id) => seal(id, result.get(id)))],
  );
  await q('UPDATE groups SET drawn_at = now() WHERE id = $1', [g.id]);
}

export const participantLink = (p) => makeToken('p', p.id, p.link_v);
