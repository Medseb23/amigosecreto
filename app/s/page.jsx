'use client';
import { useEffect, useRef, useState } from 'react';
import Confetti from '@/components/Confetti';
import Gift from '@/components/Gift';
import { api, clp, hashToken, prettyDate, when } from '@/components/client';

export default function Reveal() {
  const [token, setToken] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [clicked, setClicked] = useState(false);
  const [wish, setWish] = useState('');
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);
  const [peeked, setPeeked] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // una sola carga (en desarrollo React monta dos veces)
    started.current = true;
    const t = hashToken();
    setToken(t);
    if (!t) return setError('Este link está incompleto. Pídele tu link personal a quien organiza.');
    api('/api/me', { token: t })
      .then((d) => {
        setData(d);
        setWish(d.me.wishlist || '');
        // Este dispositivo ya lo abrió: no hace falta volver a abrir el regalo.
        const mark = `amigosecreto:visto:${t.split('.')[0]}`;
        let mine = false;
        try {
          mine = !!localStorage.getItem(mark);
          localStorage.setItem(mark, '1');
        } catch {}
        if (mine) setOpen(true);
        // Alguien lo abrió antes, y no desde este dispositivo: avisar.
        else if (d.me.seen_before) setPeeked(true);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function saveWish(e) {
    e.preventDefault();
    setSaving(true);
    setSaved('');
    try {
      const r = await api('/api/me', { token, method: 'PUT', body: { wishlist: wish } });
      setWish(r.wishlist);
      setSaved('Guardado ✅ Quien te regala ya puede verlo.');
    } catch (e) {
      setSaved(e.message);
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <main className="reveal-bg">
        <div className="wrap narrow center">
          <p className="brand" style={{ color: '#ffe7a8' }}>🎁 Amigo Secreto</p>
          {error ? <p className="alert err">{error}</p> : <p className="muted-light">Abriendo…</p>}
        </div>
      </main>
    );
  }

  const { group: g, me, receiver } = data;
  const facts = [g.budget != null && `💰 ${clp(g.budget)}`, g.event_date && `📅 ${prettyDate(g.event_date)}`, g.place && `📍 ${g.place}`].filter(Boolean);

  return (
    <main className="reveal-bg">
      <Confetti fire={open && clicked} />
      <div className="wrap narrow center above">
        <p className="brand" style={{ color: '#ffe7a8', marginBottom: 6 }}>🎁 {g.name}</p>
        <p className="muted-light" style={{ margin: 0 }}>Hola, <b>{me.name}</b></p>
        {peeked && (
          <p className="alert warn" style={{ marginTop: 16 }}>
            ⚠️ Este link ya se había abierto el {when(me.first_open)}, en otro dispositivo. Si no fuiste tú, avísale a quien
            organiza para que te mande un link nuevo.
          </p>
        )}

        {!receiver ? (
          <div className="card" style={{ marginTop: 24 }}>
            <p>Todavía no se hace el sorteo. Vuelve a abrir este link más tarde.</p>
          </div>
        ) : !open ? (
          <>
            <button className="gift" onClick={() => { setOpen(true); setClicked(true); }} aria-label="Abrir regalo para ver a quién le regalas">
              <Gift />
            </button>
            <p className="display" style={{ fontSize: '1.4rem', margin: '6px 0 0' }}>Toca el regalo para descubrir a quién le regalas</p>
            <p className="tiny muted-light">Asegúrate de que nadie esté mirando tu pantalla 👀</p>
          </>
        ) : (
          <>
            <p className="muted-light" style={{ marginTop: 28, marginBottom: 0 }}>Te tocó regalarle a</p>
            <div className="target">{receiver.name}</div>
            <p className="muted-light small">Shhh… es secreto 🤫</p>
            {facts.length > 0 && (
              <div className="facts">
                {facts.map((f) => (
                  <span className="fact" key={f}>{f}</span>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {receiver && open && (
        <div className="wrap narrow above" style={{ paddingTop: 0 }}>
          {g.note && (
            <div className="card">
              <h3>📣 Mensaje del grupo</h3>
              <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{g.note}</p>
            </div>
          )}

          <div className="card">
            <h3>🎯 Lo que le gustaría a {receiver.name}</h3>
            {receiver.wishlist ? (
              <>
                <div className="wishbox">{receiver.wishlist}</div>
                <p className="tiny muted">Actualizado {when(receiver.wishlist_at)}</p>
              </>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>
                Todavía no escribe su lista de deseos. Vuelve a abrir tu link más adelante.
              </p>
            )}
          </div>

          <form className="card" onSubmit={saveWish}>
            <h3>📝 Tu lista de deseos</h3>
            <p className="small muted" style={{ marginTop: 0 }}>
              Solo la ve quien te regala (no sabrás quién es). Ideas, tallas, colores, lo que no te gusta…
            </p>
            <textarea value={wish} maxLength={1000} onChange={(e) => setWish(e.target.value)} placeholder={'Ej: talla M, me gusta el café, libros de misterio.\nNada de chocolates 😅'} />
            <div className="row" style={{ marginTop: 10 }}>
              <button className="primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar mi lista'}</button>
              {saved && <span className="small">{saved}</span>}
            </div>
          </form>

          <p className="tiny center muted-light">
            Abriste este link por primera vez el {when(me.first_open)}. Si no fuiste tú, avísale a quien organiza para que te
            dé un link nuevo.
          </p>
        </div>
      )}
    </main>
  );
}
