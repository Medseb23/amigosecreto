import { q } from '@/lib/db';
import { body, eventFields, handle } from '@/lib/api';
import { makeToken, newId } from '@/lib/secure';
import { previousPairs, sealPairs, setParticipants, validateList } from '@/lib/groups';

// Crear grupo. Devuelve el link de administración (es la única llave del grupo).
// prev + avoid_repeat: copiar de un grupo anterior sin repetir sus asignaciones (el servidor las lee; nadie las ve).
export const POST = handle(async (req) => {
  const b = await body(req);
  const ev = eventFields(b);
  let pairs = [];
  let prevName = null;
  if (b.prev && b.avoid_repeat) {
    ({ pairs, prevName } = await previousPairs(String(b.prev)));
  }
  const { names, rulesText } = validateList(b.names, b.rules, !!b.single_cycle, pairs);
  const id = newId();
  await q(
    `INSERT INTO groups (id, name, budget, event_date, place, note, rules_text, single_cycle, hidden_bans, prev_name)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id, ev.name, ev.budget, ev.event_date, ev.place, ev.note, rulesText, !!b.single_cycle, sealPairs(id, pairs), pairs.length ? prevName : null],
  );
  await setParticipants(id, names);
  return { adminToken: makeToken('a', id, 1) };
});
