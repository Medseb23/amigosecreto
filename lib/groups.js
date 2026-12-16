import 'server-only';
import { q } from './db';
import { newId, seal, makeToken } from './secure';
import { draw, key, parseNames, parseRules } from './draw.mjs';
import { userError } from './api';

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

/** Valida nombres y reglas; devuelve { names, rulesText } o error 400. */
export function validateList(namesText, rulesText, singleCycle = false) {
  const names = userError(() => parseNames(namesText));
  const rules = userError(() => parseRules(rulesText, names));
  userError(() => draw(names, rules, { singleCycle })); // ¿existe al menos un sorteo posible?
  return { names, rulesText: String(rulesText ?? '').trim().slice(0, 5000) };
}

/** Hace el sorteo en el servidor y guarda cada asignación cifrada. Nadie (ni el admin) la ve. */
export async function runDraw(g) {
  const ps = await q('SELECT id, name FROM participants WHERE group_id = $1 ORDER BY pos', [g.id]);
  const idByName = new Map(ps.map((p) => [p.name, p.id]));
  const banned = userError(() => parseRules(g.rules_text, ps.map((p) => p.name))).map(([a, b]) => [idByName.get(a), idByName.get(b)]);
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
