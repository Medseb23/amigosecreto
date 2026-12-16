'use client';
import { useCallback, useEffect, useState } from 'react';
import GroupForm from '@/components/GroupForm';
import { api, clp, copy, encodeTemplate, hashToken, prettyDate, when } from '@/components/client';

const SAVED = 'amigosecreto:admin';

/** Recuerda en este navegador los grupos que administras (para volver desde la portada). */
function remember(token, name) {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED) || '[]').filter((g) => g.token.split('.')[0] !== token.split('.')[0]);
    localStorage.setItem(SAVED, JSON.stringify([{ token, name }, ...list].slice(0, 20)));
  } catch {}
}
function forget(token) {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED) || '[]').filter((g) => g.token.split('.')[0] !== token.split('.')[0]);
    localStorage.setItem(SAVED, JSON.stringify(list));
  } catch {}
}

export default function Admin() {
  const [token, setToken] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async (t) => {
    try {
      const d = await api('/api/admin', { token: t });
      setData(d);
      remember(t, d.group.name);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    const t = hashToken();
    setToken(t);
    setIsNew(new URLSearchParams(location.search).has('nuevo'));
    if (t) load(t);
    else setError('Falta el link de administración.');
  }, [load]);

  async function act(body, okMsg) {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const d = await api('/api/admin', { token, method: 'POST', body });
      if (d.deleted) {
        forget(token);
        location.href = '/';
        return;
      }
      if (d.adminToken) {
        history.replaceState(null, '', `/admin#${d.adminToken}`);
        setToken(d.adminToken);
        forget(token);
        remember(d.adminToken, d.group.name);
      }
      setData(d);
      setEditing(false);
      if (okMsg) setMsg(okMsg);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <main className="wrap narrow">
        <a className="brand" href="/">🎁 Amigo Secreto</a>
        {error ? <p className="alert err">{error}</p> : <p className="muted">Cargando…</p>}
      </main>
    );
  }

  const g = data.group;
  const adminUrl = typeof location !== 'undefined' ? `${location.origin}/admin#${token}` : '';
  const linkOf = (p) => `${location.origin}/s#${p.token}`;
  const opened = data.participants.filter((p) => p.opened_at).length;
  const wished = data.participants.filter((p) => p.has_wishlist).length;
  const total = data.participants.length;
  const details = [g.budget != null && `💰 ${clp(g.budget)}`, g.event_date && `📅 ${prettyDate(g.event_date)}`, g.place && `📍 ${g.place}`].filter(Boolean);

  const waText = (p) =>
    `🎁 *Amigo secreto · ${g.name}*\n\nHola ${p.name}! Este es tu link personal para ver a quién le regalas${
      g.budget != null ? ` (presupuesto ${clp(g.budget)})` : ''
    }. Es solo tuyo, no lo reenvíes:\n${linkOf(p)}`;

  return (
    <main className="wrap">
      <a className="brand" href="/">🎁 Amigo Secreto</a>
      <div className="row spread">
        <h1>{g.name}</h1>
      </div>
      {details.length > 0 && <p className="muted">{details.join(' · ')}</p>}

      {isNew && (
        <div className="alert warn" style={{ margin: '14px 0' }}>
          <b>Guarda este link de administración</b>: es la única llave para volver a este grupo (también queda recordado en
          este navegador).
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" onClick={async () => setMsg((await copy(adminUrl)) ? 'Link de administración copiado ✅' : adminUrl)}>
              📋 Copiar link de administración
            </button>
          </div>
        </div>
      )}
      {error && <p className="alert err">{error}</p>}
      {msg && <p className="alert ok">{msg}</p>}

      {!g.drawn_at || editing ? (
        <>
          {!g.drawn_at && (
            <div className="card row spread" style={{ marginBottom: 16 }}>
              <div>
                <h3>¿Todo listo?</h3>
                <p className="small muted" style={{ margin: 0 }}>
                  {total} participantes. Al sortear se generan los links; el resultado queda cifrado y tú no lo verás.
                </p>
              </div>
              <button className="primary big" disabled={busy} onClick={() => act({ action: 'draw' }, '¡Sorteo hecho! 🎉 Ahora manda los links.')}>
                🎲 Sortear
              </button>
            </div>
          )}
          <GroupForm
            key={JSON.stringify(g) + data.names}
            initial={{ ...g, names: data.names }}
            lockList={!!g.drawn_at}
            avoidFrom={g.avoid_from}
            busy={busy}
            submitLabel="Guardar cambios"
            onSubmit={(f) => act({ action: 'update', ...f }, 'Cambios guardados ✅')}
          />
          {editing && (
            <p>
              <button className="ghost" onClick={() => setEditing(false)}>Cancelar</button>
            </p>
          )}
        </>
      ) : (
        <>
          <div className="card">
            <div className="row spread">
              <h2 style={{ margin: 0 }}>Links personales</h2>
              <span className="pill ok">Sorteado {when(g.drawn_at)}</span>
            </div>
            <p className="small muted">
              Manda a cada persona <b>su</b> link. Si abres el link de otra persona, ella verá que alguien ya lo abrió antes.
            </p>
            <div className="small">
              {opened} de {total} ya vieron a quién le regalan · {wished} con lista de deseos
            </div>
            <div className="progress" style={{ margin: '8px 0 6px' }}>
              <span style={{ width: `${(opened / total) * 100}%` }} />
            </div>
            <ul className="people">
              {data.participants.map((p) => (
                <li key={p.id}>
                  <div>
                    <div className="who">{p.name}</div>
                    <div className="tiny muted">
                      {p.opened_at ? `✅ Lo vio ${when(p.opened_at)}` : '⏳ Aún no lo abre'}
                      {p.has_wishlist ? ' · 📝 Tiene lista de deseos' : ''}
                    </div>
                  </div>
                  <div className="row">
                    <a className="btn wa" href={`https://wa.me/?text=${encodeURIComponent(waText(p))}`} target="_blank" rel="noopener noreferrer">
                      WhatsApp
                    </a>
                    <button onClick={async () => setMsg((await copy(linkOf(p))) ? `Link de ${p.name} copiado ✅` : linkOf(p))}>📋 Copiar</button>
                    <button
                      className="ghost small"
                      title="Invalida el link anterior y crea uno nuevo"
                      disabled={busy}
                      onClick={() =>
                        confirm(`¿Crear un link nuevo para ${p.name}? El anterior dejará de funcionar. Su sorteo no cambia.`) &&
                        act({ action: 'relink', id: p.id }, `Link nuevo para ${p.name}. Mándaselo de nuevo.`)
                      }
                    >
                      🔄
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3>Más opciones</h3>
            <div className="row">
              <button onClick={() => setEditing(true)}>✏️ Editar datos del evento</button>
              <a
                className="btn"
                href={`/#plantilla=${encodeTemplate({
                  name: g.name.replace(/\b(20\d\d)\b/, (y) => String(Number(y) + 1)),
                  budget: g.budget ?? '',
                  place: g.place || '',
                  note: g.note || '',
                  names: data.names,
                  rules: g.rules,
                  single_cycle: g.single_cycle,
                  prev: token,
                  prevName: g.name,
                })}`}
              >
                🔁 Repetir este grupo (otro año)
              </a>
              <button onClick={async () => setMsg((await copy(adminUrl)) ? 'Link de administración copiado ✅' : adminUrl)}>📋 Copiar link de admin</button>
              <button
                disabled={busy}
                onClick={() =>
                  confirm('¿Crear un link de administración nuevo? El actual dejará de funcionar (útil si se filtró).') &&
                  act({ action: 'new-admin-link' }, 'Nuevo link de administración listo. Guárdalo.')
                }
              >
                🔑 Nuevo link de admin
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() =>
                  confirm('¿Deshacer el sorteo para cambiar participantes o reglas? Todos los links actuales dejarán de funcionar y habrá que sortear y mandar links de nuevo.') &&
                  act({ action: 'undo' }, 'Sorteo deshecho. Ya puedes editar y volver a sortear.')
                }
              >
                ↩️ Deshacer sorteo
              </button>
            </div>
          </div>
        </>
      )}

      <p style={{ marginTop: 30 }}>
        <button
          className="danger ghost small"
          disabled={busy}
          onClick={() => confirm(`¿Borrar el grupo "${g.name}" para siempre? No se puede deshacer.`) && act({ action: 'delete' })}
        >
          🗑️ Borrar grupo
        </button>
      </p>
    </main>
  );
}
