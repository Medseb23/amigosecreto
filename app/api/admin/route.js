import { q } from '@/lib/db';
import { adminGroup, body, eventFields, handle, HttpError } from '@/lib/api';
import { makeToken } from '@/lib/secure';
import { openPairs, participantLink, runDraw, setParticipants, validateList } from '@/lib/groups';

async function state(g) {
  const ps = await q('SELECT id, name, link_v, opened_at, wishlist <> \'\' AS has_wishlist FROM participants WHERE group_id = $1 ORDER BY pos', [g.id]);
  return {
    group: {
      name: g.name, budget: g.budget, event_date: g.event_date, place: g.place, note: g.note,
      rules: g.rules_text, single_cycle: g.single_cycle, drawn_at: g.drawn_at,
      avoid_from: g.hidden_bans ? g.prev_name : null,
    },
    names: ps.map((p) => p.name).join('\n'),
    // El admin ve links y estado, nunca a quién le tocó cada uno.
    participants: ps.map((p) => ({
      id: p.id,
      name: p.name,
      opened_at: p.opened_at,
      has_wishlist: p.has_wishlist,
      token: g.drawn_at ? participantLink(p) : null,
    })),
  };
}

export const GET = handle(async (req) => state(await adminGroup(req)));

export const POST = handle(async (req) => {
  let g = await adminGroup(req);
  const b = await body(req);
  const reload = async () => (g = (await q('SELECT * FROM groups WHERE id = $1', [g.id]))[0]);

  switch (b.action) {
    case 'update': {
      const ev = eventFields(b);
      await q('UPDATE groups SET name=$2, budget=$3, event_date=$4, place=$5, note=$6 WHERE id=$1', [g.id, ev.name, ev.budget, ev.event_date, ev.place, ev.note]);
      if (!g.drawn_at && b.names != null) {
        const { names, rulesText } = validateList(b.names, b.rules, !!b.single_cycle, openPairs(g));
        await q('UPDATE groups SET rules_text=$2, single_cycle=$3 WHERE id=$1', [g.id, rulesText, !!b.single_cycle]);
        await setParticipants(g.id, names);
      }
      break;
    }
    case 'draw':
      if (g.drawn_at) throw new HttpError(409, 'El sorteo ya está hecho.');
      await runDraw(g);
      break;
    case 'undo':
      // Volver a editar: borra el sorteo e invalida todos los links.
      await q('UPDATE participants SET assignment=NULL, opened_at=NULL, link_v=link_v+1 WHERE group_id=$1', [g.id]);
      await q('UPDATE groups SET drawn_at=NULL WHERE id=$1', [g.id]);
      break;
    case 'relink': {
      const r = await q('UPDATE participants SET link_v=link_v+1, opened_at=NULL WHERE id=$1 AND group_id=$2 RETURNING id', [String(b.id), g.id]);
      if (!r.length) throw new HttpError(404, 'No encontré a esa persona.');
      break;
    }
    case 'new-admin-link': {
      await q('UPDATE groups SET admin_v=admin_v+1 WHERE id=$1', [g.id]);
      await reload();
      return { ...(await state(g)), adminToken: makeToken('a', g.id, g.admin_v) };
    }
    case 'delete':
      await q('DELETE FROM groups WHERE id=$1', [g.id]);
      return { deleted: true };
    default:
      throw new HttpError(400, 'Acción desconocida.');
  }
  await reload();
  return state(g);
});
