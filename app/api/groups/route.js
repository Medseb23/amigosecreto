import { q } from '@/lib/db';
import { body, eventFields, handle } from '@/lib/api';
import { makeToken, newId } from '@/lib/secure';
import { setParticipants, validateList } from '@/lib/groups';

// Crear grupo. Devuelve el link de administración (es la única llave del grupo).
export const POST = handle(async (req) => {
  const b = await body(req);
  const ev = eventFields(b);
  const { names, rulesText } = validateList(b.names, b.rules, !!b.single_cycle);
  const id = newId();
  await q(
    `INSERT INTO groups (id, name, budget, event_date, place, note, rules_text, single_cycle) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, ev.name, ev.budget, ev.event_date, ev.place, ev.note, rulesText, !!b.single_cycle],
  );
  await setParticipants(id, names);
  return { adminToken: makeToken('a', id, 1) };
});
