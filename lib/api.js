import 'server-only';
import { q } from './db';
import { bearer, checkToken, tokenId } from './secure';
import { clean } from './draw.mjs';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Envuelve un handler: errores → JSON con mensaje en español. */
export const handle = (fn) => async (req, ctx) => {
  try {
    return Response.json(await fn(req, ctx), { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    const status = e.status || (e.userError ? 400 : 500);
    if (status === 500) console.error(e);
    return Response.json({ error: status === 500 && !e.expose ? 'Error del servidor. Intenta de nuevo.' : `${status === 500 ? 'Configuración: ' : ''}${e.message}` }, { status, headers: { 'cache-control': 'no-store' } });
  }
};

/** Errores de validación del sorteo (parseNames, parseRules, draw) son 400. */
export function userError(fn) {
  try {
    return fn();
  } catch (e) {
    throw new HttpError(400, e.message);
  }
}

export async function body(req) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'Pedido inválido.');
  }
}

/** Grupo del admin según su token, o 401. */
export async function adminGroup(req) {
  const t = bearer(req);
  const id = tokenId(t);
  const [g] = id ? await q('SELECT * FROM groups WHERE id = $1', [id]) : [];
  if (!g || !checkToken('a', t, g.admin_v)) throw new HttpError(401, 'Este link de administrador no es válido.');
  return g;
}

/** Participante según su token, o 401. */
export async function participant(req) {
  const t = bearer(req);
  const id = tokenId(t);
  const [p] = id ? await q('SELECT * FROM participants WHERE id = $1', [id]) : [];
  if (!p || !checkToken('p', t, p.link_v)) throw new HttpError(401, 'Este link no es válido o fue reemplazado. Pídele uno nuevo a quien organiza.');
  return p;
}

/** Datos del evento que se pueden editar. */
export function eventFields(b) {
  const name = clean(b.name).slice(0, 80);
  if (!name) throw new HttpError(400, 'Ponle un nombre al grupo.');
  const budget = b.budget === '' || b.budget == null ? null : Math.round(Number(String(b.budget).replace(/[^\d]/g, '')));
  if (budget != null && (!Number.isFinite(budget) || budget < 0 || budget > 100_000_000)) throw new HttpError(400, 'El presupuesto no es válido.');
  const date = clean(b.event_date);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'La fecha no es válida.');
  return {
    name,
    budget,
    event_date: date || null,
    place: clean(b.place).slice(0, 120) || null,
    note: String(b.note ?? '').trim().slice(0, 500) || null,
  };
}

export const publicGroup = (g) => ({
  name: g.name,
  budget: g.budget,
  event_date: g.event_date,
  place: g.place,
  note: g.note,
});
