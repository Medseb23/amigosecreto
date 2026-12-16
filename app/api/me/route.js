import { q } from '@/lib/db';
import { body, handle, participant, publicGroup } from '@/lib/api';
import { open } from '@/lib/secure';

// Lo que ve cada participante: su grupo, su lista de deseos, y a quién le regala (con su lista).
export const GET = handle(async (req) => {
  const me = await participant(req);
  const [g] = await q('SELECT * FROM groups WHERE id = $1', [me.group_id]);
  let receiver = null;
  let firstOpen = me.opened_at;
  if (me.assignment) {
    const [r] = await q('SELECT name, wishlist, wishlist_at FROM participants WHERE id = $1', [open(me.id, me.assignment)]);
    receiver = r ? { name: r.name, wishlist: r.wishlist, wishlist_at: r.wishlist_at } : null;
    if (!firstOpen) {
      const [u] = await q('UPDATE participants SET opened_at = now() WHERE id = $1 AND opened_at IS NULL RETURNING opened_at', [me.id]);
      firstOpen = u?.opened_at ?? null;
    }
  }
  return {
    group: publicGroup(g),
    me: { name: me.name, wishlist: me.wishlist, first_open: firstOpen, seen_before: !!me.opened_at },
    receiver,
  };
});

export const PUT = handle(async (req) => {
  const me = await participant(req);
  const b = await body(req);
  const wish = String(b.wishlist ?? '').trim().slice(0, 1000);
  await q('UPDATE participants SET wishlist = $2, wishlist_at = now() WHERE id = $1', [me.id, wish]);
  return { ok: true, wishlist: wish };
});
