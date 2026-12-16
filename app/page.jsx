'use client';
import { useEffect, useState } from 'react';
import GroupForm from '@/components/GroupForm';
import { api } from '@/components/client';

export default function Home() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mine, setMine] = useState([]);
  useEffect(() => {
    try {
      setMine(JSON.parse(localStorage.getItem('amigosecreto:admin') || '[]'));
    } catch {}
  }, []);

  async function create(f) {
    setBusy(true);
    setError('');
    try {
      const { adminToken } = await api('/api/groups', { method: 'POST', body: f });
      location.href = `/admin?nuevo=1#${adminToken}`;
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <main className="wrap">
      <span className="brand">🎁 Amigo Secreto</span>
      <h1>Un sorteo de verdad secreto</h1>
      <p className="lead">
        Arma el grupo, sortea y manda a cada uno su link por WhatsApp. El resultado queda cifrado en el servidor:
        <b> nadie puede ver el sorteo completo, ni siquiera quien organiza</b>. Cada persona ve solo a quién le regala
        y puede dejar su lista de deseos.
      </p>
      {mine.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3>Tus grupos</h3>
          <div className="row">
            {mine.map((g) => (
              <a key={g.token} className="btn" href={`/admin#${g.token}`}>⚙️ {g.name}</a>
            ))}
          </div>
        </div>
      )}
      {error && <p className="alert err">{error}</p>}
      <GroupForm submitLabel="Crear grupo" busy={busy} onSubmit={create} />
    </main>
  );
}
