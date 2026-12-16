'use client';
import { useState } from 'react';

export const emptyGroup = { name: '', budget: '', event_date: '', place: '', note: '', names: '', rules: '', single_cycle: false, avoid_repeat: true };

/** Formulario del grupo. lockList: el sorteo ya está hecho (no se editan participantes ni reglas). */
export default function GroupForm({ initial = emptyGroup, lockList = false, prevName = null, avoidFrom = null, submitLabel, busy, onSubmit }) {
  const [f, setF] = useState({ ...emptyGroup, ...initial, budget: initial.budget ?? '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const count = f.names.split('\n').filter((s) => s.trim()).length;

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(f);
      }}
    >
      <div className="card stack">
        <h2>El evento</h2>
        <div>
          <label htmlFor="name">Nombre del grupo</label>
          <input id="name" required maxLength={80} value={f.name} onChange={set('name')} placeholder="Ej: Navidad familia Hernández" />
        </div>
        <div className="grid2">
          <div>
            <label htmlFor="budget">Presupuesto <span className="hint">(opcional, en pesos)</span></label>
            <input id="budget" inputMode="numeric" value={f.budget} onChange={set('budget')} placeholder="Ej: 15000" />
          </div>
          <div>
            <label htmlFor="date">Fecha del intercambio <span className="hint">(opcional)</span></label>
            <input id="date" type="date" value={f.event_date || ''} onChange={set('event_date')} />
          </div>
        </div>
        <div>
          <label htmlFor="place">Lugar <span className="hint">(opcional)</span></label>
          <input id="place" maxLength={120} value={f.place || ''} onChange={set('place')} placeholder="Ej: Casa de la abuela" />
        </div>
        <div>
          <label htmlFor="note">Mensaje para todos <span className="hint">(opcional)</span></label>
          <textarea id="note" maxLength={500} style={{ minHeight: 80 }} value={f.note || ''} onChange={set('note')} placeholder="Ej: ¡Traigan el regalo envuelto y con el nombre escrito!" />
        </div>
      </div>

      {!lockList && (
        <div className="card stack">
          <h2>Participantes y reglas</h2>
          <div className="grid2">
            <div>
              <label htmlFor="names">
                Participantes <span className="hint">(uno por línea{count ? ` · ${count}` : ''})</span>
              </label>
              <textarea id="names" required value={f.names} onChange={set('names')} placeholder={'Sebastián\nPaula\nJuan\nMaría\n…'} />
              <p className="tiny muted">Si tú también participas, inclúyete: nadie verá el resultado, ni siquiera tú.</p>
            </div>
            <div>
              <label htmlFor="rules">
                Quién no le regala a quién <span className="hint">(opcional)</span>
              </label>
              <textarea id="rules" value={f.rules} onChange={set('rules')} placeholder={'Sebastián = Paula\nJuan > María'} />
              <p className="tiny muted">
                <b>Ana = Pedro</b>: pareja, no se regalan entre ellos.
                <br />
                <b>Ana &gt; Pedro</b>: solo Ana no le regala a Pedro (ej: le tocó el año pasado).
              </p>
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={f.single_cycle} onChange={set('single_cycle')} />
            <span>
              Una sola cadena <span className="hint">— todos en un círculo (A→B→C→…→A), sin grupitos que se regalan entre sí.</span>
            </span>
          </label>
          {prevName && (
            <label className="check">
              <input type="checkbox" checked={f.avoid_repeat} onChange={set('avoid_repeat')} />
              <span>
                No repetir el sorteo de «{prevName}»{' '}
                <span className="hint">— a nadie le vuelve a tocar la misma persona. El servidor lo revisa sin mostrarte ese sorteo.</span>
              </span>
            </label>
          )}
          {avoidFrom && <p className="tiny muted" style={{ margin: 0 }}>🔁 Este grupo evita repetir el sorteo de «{avoidFrom}».</p>}
        </div>
      )}

      <div className="row">
        <button className="primary big" disabled={busy}>
          {busy ? 'Guardando…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
