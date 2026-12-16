// Links firmados (sin guardar tokens) y cifrado de la asignación de cada participante.
import 'server-only';
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

function secret() {
  const s = process.env.APP_SECRET || '';
  if (s.length < 32) {
    throw Object.assign(
      new Error(s ? `APP_SECRET es muy corto (${s.length} caracteres, mínimo 32). Corrígelo en Vercel y redespliega.` : 'Falta configurar APP_SECRET en Vercel (Settings → Environment Variables) y redesplegar.'),
      { expose: true },
    );
  }
  return s;
}

const hmac = (label, data) => createHmac('sha256', secret()).update(`${label}\n${data}`).digest();

export const newId = (bytes = 9) => randomBytes(bytes).toString('base64url');

/** Token de un link: "<id>.<firma>". La firma depende de la versión (al regenerar, el link viejo deja de servir). */
export function makeToken(kind, id, version) {
  return `${id}.${hmac(`link:${kind}`, `${id}:${version}`).subarray(0, 24).toString('base64url')}`;
}

/** Devuelve el id si el token tiene buen formato; la firma se valida con checkToken una vez leída la versión. */
export function tokenId(token) {
  const m = /^([A-Za-z0-9_-]{6,32})\.([A-Za-z0-9_-]{32})$/.exec(String(token || ''));
  return m ? m[1] : null;
}

export function checkToken(kind, token, version) {
  const id = tokenId(token);
  if (!id) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(makeToken(kind, id, version));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Lee "Authorization: Bearer <token>". */
export function bearer(req) {
  const h = req.headers.get('authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

// AES-256-GCM, con el id del participante como dato asociado (no se puede mover una asignación a otra fila).
const encKey = () => hmac('enc', 'v1');

export function seal(participantId, receiverId) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', encKey(), iv);
  c.setAAD(Buffer.from(participantId));
  const ct = Buffer.concat([c.update(receiverId, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}

export function open(participantId, sealed) {
  const buf = Buffer.from(sealed, 'base64url');
  const d = createDecipheriv('aes-256-gcm', encKey(), buf.subarray(0, 12));
  d.setAAD(Buffer.from(participantId));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
}
