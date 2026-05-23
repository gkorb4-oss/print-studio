'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) { setError('Completá los dos campos.'); return; }
    setLoading(true);
    setError('');

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || 'Error al iniciar sesión');
      return;
    }

    router.push('/');
    router.refresh();
  };

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1rem',
    }}>
      <div style={{ width: '100%', maxWidth: 380 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            fontFamily: 'var(--mono)', fontSize: 13, letterSpacing: '0.15em',
            color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 8,
          }}>◈ Print Studio</div>
          <div style={{ fontSize: 22, fontWeight: 500 }}>Bienvenido</div>
          <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
            Ingresá con tu cuenta para continuar
          </div>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--surface)', border: '0.5px solid var(--border2)',
          borderRadius: 'var(--radius)', padding: '1.75rem',
        }}>
          <div className="mb1">
            <label>Email</label>
            <input
              type="email" value={email}
              placeholder="tu@email.com"
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              autoFocus
            />
          </div>
          <div className="mb1">
            <label>Contraseña</label>
            <input
              type="password" value={password}
              placeholder="••••••••"
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
            />
          </div>

          {error && (
            <div style={{
              background: 'rgba(255,94,87,0.1)', border: '0.5px solid rgba(255,94,87,0.3)',
              borderRadius: 'var(--radius-sm)', padding: '8px 12px',
              fontSize: 13, color: 'var(--danger)', marginBottom: '1rem',
            }}>
              {error}
            </div>
          )}

          <button
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
        </div>
      </div>
    </div>
  );
}
