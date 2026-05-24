'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// ─── Tipos ───────────────────────────────────────────────────────────────────
interface Venta {
  id: number; cliente: string; detalle: string;
  precio: number; estado: 'proceso' | 'impreso' | 'entregado' | 'pagado'; fecha: string;
}
interface Gasto {
  id: number; descripcion: string; categoria: string; monto: number; fecha: string;
}
interface Config {
  fil_kg: number; watts: number; kwh: number;
  costo_imp: number; vida_util: number; amort_directa: number;
}
interface Usuario {
  id: number; nombre: string; email: string; activo: boolean; created_at: string;
}
type Tab = 'cotizador' | 'ventas' | 'gastos' | 'config' | 'usuarios';
type EstadoVenta = 'proceso' | 'impreso' | 'entregado' | 'pagado';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmt = (n: number) => '$' + n.toFixed(2);
const fmtFecha = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });
};
const initiales = (str: string) =>
  str.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
const calcFilG   = (c: Config) => c.fil_kg / 1000;
const calcElecH  = (c: Config) => (c.watts / 1000) * c.kwh;
const calcAmortH = (c: Config) =>
  c.amort_directa > 0 ? c.amort_directa : c.vida_util > 0 ? c.costo_imp / c.vida_util : 0;

const estadoInfo: Record<EstadoVenta, { label: string; cls: string }> = {
  proceso:   { label: 'En proceso',  cls: 'chip-proceso'   },
  impreso:   { label: 'Impreso',     cls: 'chip-impreso'   },
  entregado: { label: 'Entregado',   cls: 'chip-entregado' },
  pagado:    { label: 'Pagado',      cls: 'chip-pagado'    },
};
const catColors: Record<string, string> = {
  material: '#a8f080', equipo: '#64a0ff', insumos: '#ffb347',
  electricidad: '#ff8c61', 'envíos': '#c8a0f0', software: '#4ecca3', otro: '#888880',
};
const EMPTY_CONFIG: Config = { fil_kg: 0, watts: 0, kwh: 0, costo_imp: 0, vida_util: 2000, amort_directa: 0 };

// ─── Componente principal ─────────────────────────────────────────────────────
export default function Home() {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("ps_theme");
    const isDark = saved ? saved === "dark" : false;
    setDarkMode(isDark);
    document.body.classList.toggle("light", !isDark);
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.body.classList.toggle("light", !next);
    localStorage.setItem("ps_theme", next ? "dark" : "light");
  };
  const [tab, setTab] = useState<Tab>('cotizador');
  const [ventas, setVentas]   = useState<Venta[]>([]);
  const [gastos, setGastos]   = useState<Gasto[]>([]);
  const [config, setConfig]   = useState<Config>(EMPTY_CONFIG);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [filtro, setFiltro]   = useState('todos');
  const [loading, setLoading] = useState(false);
  const [cfgSaved, setCfgSaved] = useState(false);

  // Cotizador
  const [filamento, setFilamento] = useState(0);
  const [gramos, setGramos]       = useState(0);
  const [insumos, setInsumos]     = useState(0);
  const [horas, setHoras]         = useState(0);
  const [amortExtra, setAmortExtra] = useState(0);
  const [fallos, setFallos]       = useState(10);
  const [margen, setMargen]       = useState(40);
  const [manoobra, setManoobra]   = useState(0);
  const [hsTrab, setHsTrab]       = useState(0);

  // Modal venta
  const [modalVenta, setModalVenta] = useState(false);
  const [vCliente, setVCliente]     = useState('');
  const [vDetalle, setVDetalle]     = useState('');
  const [vPrecio, setVPrecio]       = useState(0);
  const [vEstado, setVEstado]       = useState<EstadoVenta>('proceso');
  const [savingVenta, setSavingVenta] = useState(false);

  // Modal gasto
  const [modalGasto, setModalGasto] = useState(false);
  const [gDesc, setGDesc]   = useState('');
  const [gCat, setGCat]     = useState('material');
  const [gMonto, setGMonto] = useState(0);
  const [gFecha, setGFecha] = useState('');
  const [savingGasto, setSavingGasto] = useState(false);

  // Config form
  const [cfgForm, setCfgForm]     = useState<Config>(EMPTY_CONFIG);
  const [savingCfg, setSavingCfg] = useState(false);

  // Modal usuario
  const [modalUsuario, setModalUsuario]   = useState(false);
  const [uNombre, setUNombre]             = useState('');
  const [uEmail, setUEmail]               = useState('');
  const [uPassword, setUPassword]         = useState('');
  const [savingUsuario, setSavingUsuario] = useState(false);
  const [uError, setUError]               = useState('');

  // Modal cambiar contraseña
  const [modalPwd, setModalPwd]     = useState(false);
  const [pwdUserId, setPwdUserId]   = useState(0);
  const [pwdNombre, setPwdNombre]   = useState('');
  const [newPwd, setNewPwd]         = useState('');
  const [savingPwd, setSavingPwd]   = useState(false);

  // ── Fetch inicial ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetch('/api/config').then(r => r.json()).then((data: Config) => {
      if (data?.fil_kg !== undefined) {
        setConfig(data); setFilamento(calcFilG(data)); setCfgForm(data);
      }
    });
  }, []);

  const fetchVentas   = useCallback(() => {
    setLoading(true);
    fetch('/api/ventas').then(r => r.json()).then((d: Venta[]) => { setVentas(Array.isArray(d) ? d : []); setLoading(false); });
  }, []);
  const fetchGastos   = useCallback(() => {
    setLoading(true);
    fetch('/api/gastos').then(r => r.json()).then((d: Gasto[]) => { setGastos(Array.isArray(d) ? d : []); setLoading(false); });
  }, []);
  const fetchUsuarios = useCallback(() => {
    setLoading(true);
    fetch('/api/usuarios').then(r => r.json()).then((d: Usuario[]) => { setUsuarios(Array.isArray(d) ? d : []); setLoading(false); });
  }, []);

  useEffect(() => {
    if (tab === 'ventas')   fetchVentas();
    if (tab === 'gastos')   fetchGastos();
    if (tab === 'config')   setCfgForm(config);
    if (tab === 'usuarios') fetchUsuarios();
  }, [tab]);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  // ── Cotizador ─────────────────────────────────────────────────────────────
  const elecH   = calcElecH(config);
  const amortH  = calcAmortH(config);
  const material  = filamento * gramos + insumos;
  const electrico = elecH * horas;
  const amortiz   = amortH * horas + amortExtra;
  const labor     = manoobra * hsTrab;
  const base      = material + electrico + amortiz + labor;
  const conFallos = base * (1 + fallos / 100);
  const precio    = conFallos * (1 + margen / 100);
  const ganancia  = precio - base;

  // ── Ventas ────────────────────────────────────────────────────────────────
  const guardarVenta = async () => {
    if (!vCliente.trim()) return alert('Ingresá el nombre del cliente.');
    setSavingVenta(true);
    await fetch('/api/ventas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cliente: vCliente, detalle: vDetalle, precio: vPrecio, estado: vEstado }),
    });
    setSavingVenta(false);
    setModalVenta(false); setVCliente(''); setVDetalle(''); setVPrecio(0); setVEstado('proceso');
    fetchVentas();
  };
  const cambiarEstado = async (id: number, estado: EstadoVenta) => {
    await fetch(`/api/ventas/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado }) });
    fetchVentas();
  };
  const eliminarVenta = async (id: number) => {
    if (!confirm('¿Eliminar esta venta?')) return;
    await fetch(`/api/ventas/${id}`, { method: 'DELETE' }); fetchVentas();
  };

  // ── Gastos ────────────────────────────────────────────────────────────────
  const guardarGasto = async () => {
    if (!gDesc.trim()) return alert('Ingresá una descripción.');
    if (gMonto <= 0) return alert('El monto debe ser mayor a 0.');
    setSavingGasto(true);
    await fetch('/api/gastos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ descripcion: gDesc, categoria: gCat, monto: gMonto, fecha: gFecha || undefined }),
    });
    setSavingGasto(false); setModalGasto(false); setGDesc(''); setGMonto(0); setGCat('material');
    fetchGastos();
  };
  const eliminarGasto = async (id: number) => {
    if (!confirm('¿Eliminar este gasto?')) return;
    await fetch(`/api/gastos/${id}`, { method: 'DELETE' }); fetchGastos();
  };

  // ── Config ────────────────────────────────────────────────────────────────
  const guardarConfig = async () => {
    if (savingCfg) return;
    setSavingCfg(true);
    try {
      const res = await fetch('/api/config?v=2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfgForm),
      });
      if (!res.ok) throw new Error('Error ' + res.status);
      const data: Config = await res.json();
      setConfig(data);
      setFilamento(calcFilG(data));
      setCfgSaved(true);
      setTimeout(() => setCfgSaved(false), 3000);
    } catch (e) {
      console.error('Error guardando config:', e);
      alert('No se pudo guardar la configuración. Revisá la consola.');
    } finally {
      setSavingCfg(false);
    }
  };

  // ── Usuarios ──────────────────────────────────────────────────────────────
  const guardarUsuario = async () => {
    if (!uNombre || !uEmail || !uPassword) { setUError('Completá todos los campos.'); return; }
    setSavingUsuario(true); setUError('');
    const res = await fetch('/api/usuarios', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: uNombre, email: uEmail, password: uPassword }),
    });
    const data = await res.json();
    setSavingUsuario(false);
    if (!res.ok) { setUError(data.error); return; }
    setModalUsuario(false); setUNombre(''); setUEmail(''); setUPassword('');
    fetchUsuarios();
  };
  const toggleActivo = async (id: number, activo: boolean) => {
    await fetch(`/api/usuarios/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activo }) });
    fetchUsuarios();
  };
  const eliminarUsuario = async (id: number) => {
    if (!confirm('¿Eliminar este usuario? Esta acción no se puede deshacer.')) return;
    await fetch(`/api/usuarios/${id}`, { method: 'DELETE' }); fetchUsuarios();
  };
  const cambiarPassword = async () => {
    if (newPwd.length < 6) return alert('Mínimo 6 caracteres.');
    setSavingPwd(true);
    await fetch(`/api/usuarios/${pwdUserId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: newPwd }) });
    setSavingPwd(false); setModalPwd(false); setNewPwd('');
  };

  // ── Stats ─────────────────────────────────────────────────────────────────
  const totalVentas = ventas.reduce((a, v) => a + Number(v.precio), 0);
  const cobrado     = ventas.filter(v => v.estado === 'pagado').reduce((a, v) => a + Number(v.precio), 0);
  const activos     = ventas.filter(v => ['proceso', 'impreso'].includes(v.estado)).length;
  const ventasFiltradas = filtro === 'todos' ? ventas : ventas.filter(v => v.estado === filtro);
  const totalGastos = gastos.reduce((a, g) => a + Number(g.monto), 0);
  const now = new Date();
  const gastosMes = gastos.filter(g => { const d = new Date(g.fecha); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).reduce((a, g) => a + Number(g.monto), 0);
  const previewFilG   = calcFilG(cfgForm);
  const previewElecH  = calcElecH(cfgForm);
  const previewAmortH = calcAmortH(cfgForm);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* NAV */}
      <nav>
        <div className="logo">◈ Print Studio</div>
        {(['cotizador', 'ventas', 'gastos', 'config', 'usuarios'] as Tab[]).map(t => (
          <button key={t} className={`nav-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {t === 'config' ? '⚙ Config' : t === 'usuarios' ? '👥 Usuarios' : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        <button className="theme-btn" onClick={toggleTheme} title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
          {darkMode ? '☀️' : '🌙'}
        </button>
        <button className="btn btn-secondary btn-sm" style={{ marginLeft: '0.5rem', fontSize: 12 }} onClick={logout}>
          Salir
        </button>
      </nav>

      <main>

        {/* ══════════ COTIZADOR ══════════ */}
        {tab === 'cotizador' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Cotizador de impresión</div><div className="section-sub">Calculá el precio de venta sugerido</div></div>
              <button className="btn btn-secondary btn-sm" onClick={() => { setGramos(0); setInsumos(0); setHoras(0); setAmortExtra(0); setFallos(10); setMargen(40); setManoobra(0); setHsTrab(0); setFilamento(calcFilG(config)); }}>Limpiar</button>
            </div>
            <div className="grid-2">
              <div>
                <div className="card">
                  <div className="card-title">Materiales e insumos</div>
                  <div className="mb1"><label>Costo de filamento / material ($ por gramo)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={filamento} min={0} step={0.0001} onChange={e => setFilamento(+e.target.value)} /></div></div>
                  <div className="mb1"><label>Gramos usados en la pieza</label>
                    <input type="number" value={gramos} min={0} step={1} onChange={e => setGramos(+e.target.value)} /></div>
                  <div className="mb1"><label>Insumos extras ($)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={insumos} min={0} step={0.01} onChange={e => setInsumos(+e.target.value)} /></div></div>
                </div>
                <div className="card">
                  <div className="card-title">Costos operativos</div>
                  <div className="mb1"><label>Tiempo de impresión (horas)</label>
                    <input type="number" value={horas} min={0} step={0.5} onChange={e => setHoras(+e.target.value)} /></div>
                  <div style={{ background: 'var(--surface2)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px 14px', marginBottom: '0.75rem' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Valores desde configuración</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {[['Consumo impresora', config.watts + ' W'], ['Precio kWh', '$' + config.kwh], ['Amortización/h', '$' + amortH.toFixed(4)], ['Filamento/g', '$' + calcFilG(config).toFixed(4)]].map(([k, v]) => (
                        <div key={k}><div style={{ fontSize: 10, color: 'var(--muted2)', marginBottom: 2 }}>{k}</div><div style={{ fontFamily: 'var(--mono)', fontSize: 13 }}>{v}</div></div>
                      ))}
                    </div>
                    <button className="btn btn-secondary btn-sm" style={{ marginTop: 10, fontSize: 11 }} onClick={() => setTab('config')}>Editar en configuración →</button>
                  </div>
                  <div className="mb1"><label>Amortización extra por trabajo ($)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={amortExtra} min={0} step={0.01} onChange={e => setAmortExtra(+e.target.value)} /></div></div>
                </div>
                <div className="card">
                  <div className="card-title">Margen y riesgo</div>
                  <div className="mb1 slider-group">
                    <div className="slider-header"><label>Tasa de fallos</label><span style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--accent)' }}>{fallos}%</span></div>
                    <input type="range" min={0} max={60} value={fallos} onChange={e => setFallos(+e.target.value)} /></div>
                  <div className="mb1 slider-group">
                    <div className="slider-header"><label>Margen de ganancia</label><span style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--accent2)' }}>{margen}%</span></div>
                    <input type="range" min={0} max={300} value={margen} onChange={e => setMargen(+e.target.value)} /></div>
                  <div className="mb1"><label>Tarifa mano de obra ($/h)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={manoobra} min={0} step={0.01} onChange={e => setManoobra(+e.target.value)} /></div></div>
                  <div className="mb1"><label>Horas de trabajo (diseño, post-proceso…)</label>
                    <input type="number" value={hsTrab} min={0} step={0.5} onChange={e => setHsTrab(+e.target.value)} /></div>
                </div>
              </div>
              <div>
                <div className="result-box">
                  <div className="card-title" style={{ marginBottom: '0.5rem' }}>Precio sugerido de venta</div>
                  <div className="result-total">{fmt(precio)}</div>
                  <ul className="result-breakdown">
                    {[['Material + insumos', fmt(material)], ['Electricidad', fmt(electrico)], ['Amortización', fmt(amortiz)], ['Mano de obra', fmt(labor)], [`Costo con fallos (${fallos}%)`, fmt(conFallos)], [`Margen (${margen}%)`, fmt(precio - conFallos)]].map(([k, v]) => (
                      <li key={k}><span>{k}</span><span>{v}</span></li>
                    ))}
                  </ul>
                </div>
                <div className="card mt1">
                  <div className="card-title">Desglose</div>
                  <div className="grid-2" style={{ gap: '0.75rem' }}>
                    {[['Material', fmt(material), ''], ['Electricidad', fmt(electrico), ''], ['Amortización', fmt(amortiz), ''], ['Mano de obra', fmt(labor), ''], ['Costo base total', fmt(conFallos), 'accent'], ['Ganancia neta', fmt(ganancia), 'success']].map(([label, val, cls]) => (
                      <div className="stat" key={label}><div className="stat-label">{label}</div><div className={`stat-value${cls ? ' ' + cls : ''}`}>{val}</div></div>
                    ))}
                  </div>
                </div>
                <div className="card mt1" style={{ background: 'rgba(232,255,71,0.03)', borderColor: 'rgba(232,255,71,0.12)' }}>
                  <div className="card-title">¿Cómo usar este precio?</div>
                  <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.7 }}>Anotá el precio sugerido y registrá la venta manualmente desde <strong style={{ color: 'var(--text)' }}>Ventas</strong>.</p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══════════ VENTAS ══════════ */}
        {tab === 'ventas' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Registro de ventas</div><div className="section-sub">Seguí el estado de cada pedido</div></div>
              <button className="btn btn-primary" onClick={() => setModalVenta(true)}>+ Nueva venta</button>
            </div>
            <div className="grid-4 mb1">
              {[['Total ventas', fmt(totalVentas), 'accent'], ['Cobrado', fmt(cobrado), 'success'], ['Por cobrar', fmt(totalVentas - cobrado), 'warn'], ['Pedidos activos', String(activos), '']].map(([label, val, cls]) => (
                <div className="stat" key={label}><div className="stat-label">{label}</div><div className={`stat-value${cls ? ' ' + cls : ''}`}>{val}</div></div>
              ))}
            </div>
            <div className="filter-row">
              {['todos', 'proceso', 'impreso', 'entregado', 'pagado'].map(f => (
                <div key={f} className={`filter-chip${filtro === f ? ' on' : ''}`} onClick={() => setFiltro(f)}>
                  {f === 'todos' ? 'Todos' : estadoInfo[f as EstadoVenta]?.label}
                </div>
              ))}
            </div>
            {loading ? <div className="empty"><div className="spinner" /></div> : (
              <div className="scrollable"><div className="ventas-list">
                {ventasFiltradas.length === 0 ? (
                  <div className="empty"><div className="empty-icon">📦</div>No hay ventas {filtro === 'todos' ? 'registradas' : 'con este estado'}.</div>
                ) : ventasFiltradas.map(v => (
                  <div className="venta-card" key={v.id}>
                    <div className="venta-header">
                      <div className="venta-avatar">{initiales(v.cliente)}</div>
                      <div><div className="venta-name">{v.cliente}</div><div className="venta-detail">{v.detalle}</div></div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, marginLeft: 'auto' }}>
                        <div className="venta-price">${Number(v.precio).toFixed(2)}</div>
                        <div className="venta-date">{fmtFecha(v.fecha)}</div>
                      </div>
                    </div>
                    <div className="venta-meta">
                      {(Object.entries(estadoInfo) as [EstadoVenta, { label: string; cls: string }][]).map(([k, e]) => (
                        <button key={k} className={`chip ${e.cls}`} style={{ opacity: v.estado === k ? 1 : 0.45 }} onClick={() => cambiarEstado(v.id, k)}>
                          <span className="chip-dot" />{e.label}
                        </button>
                      ))}
                      <button className="btn-icon ml-auto" onClick={() => eliminarVenta(v.id)}>✕</button>
                    </div>
                  </div>
                ))}
              </div></div>
            )}
          </>
        )}

        {/* ══════════ GASTOS ══════════ */}
        {tab === 'gastos' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Registro de gastos</div><div className="section-sub">Controlá tus egresos</div></div>
              <button className="btn btn-primary" onClick={() => { setGFecha(new Date().toISOString().split('T')[0]); setModalGasto(true); }}>+ Nuevo gasto</button>
            </div>
            <div className="grid-3 mb1">
              {[['Total gastado', '$' + totalGastos.toFixed(2), 'danger'], ['Este mes', '$' + gastosMes.toFixed(2), 'warn'], ['Registrados', String(gastos.length), '']].map(([label, val, cls]) => (
                <div className="stat" key={label}><div className="stat-label">{label}</div><div className={`stat-value${cls ? ' ' + cls : ''}`}>{val}</div></div>
              ))}
            </div>
            <div className="card">
              <div className="card-title">Historial</div>
              {loading ? <div className="empty"><div className="spinner" /></div> : (
                <div className="scrollable">
                  {gastos.length === 0 ? <div className="empty"><div className="empty-icon">💸</div>No hay gastos registrados.</div>
                  : [...gastos].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()).map(g => (
                    <div className="gasto-row" key={g.id}>
                      <span className="gasto-cat" style={{ color: catColors[g.categoria] ?? '#888' }}>{g.categoria}</span>
                      <span className="gasto-desc">{g.descripcion}</span>
                      <span className="gasto-fecha">{fmtFecha(g.fecha)}</span>
                      <span className="gasto-monto">-${Number(g.monto).toFixed(2)}</span>
                      <button className="btn-icon" onClick={() => eliminarGasto(g.id)}>✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ══════════ CONFIGURACIÓN ══════════ */}
        {tab === 'config' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Configuración</div><div className="section-sub">Costos fijos de tu impresora</div></div>
            </div>
            <div className="grid-2">
              <div>
                <div className="card">
                  <div className="card-title">Filamento / material</div>
                  <div className="mb1"><label>Precio del filamento ($ por kg)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={cfgForm.fil_kg} min={0} step={0.01} onChange={e => setCfgForm(f => ({ ...f, fil_kg: +e.target.value }))} /></div></div>
                  <div className="mb1" style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-sm)', padding: '10px 14px' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>$ por gramo</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 18, color: 'var(--accent)' }}>${previewFilG.toFixed(4)}</div>
                  </div>
                </div>
                <div className="card">
                  <div className="card-title">Consumo eléctrico</div>
                  <div className="mb1"><label>Consumo de la impresora (W)</label>
                    <input type="number" value={cfgForm.watts} min={0} step={10} onChange={e => setCfgForm(f => ({ ...f, watts: +e.target.value }))} /></div>
                  <div className="mb1"><label>Precio de la electricidad ($ por kWh)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={cfgForm.kwh} min={0} step={0.01} onChange={e => setCfgForm(f => ({ ...f, kwh: +e.target.value }))} /></div></div>
                  <div style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-sm)', padding: '10px 14px' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>Costo eléctrico por hora</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 18, color: 'var(--accent3)' }}>${previewElecH.toFixed(4)}</div>
                  </div>
                </div>
              </div>
              <div>
                <div className="card">
                  <div className="card-title">Amortización de equipos</div>
                  <div className="mb1"><label>Costo total de la impresora ($)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={cfgForm.costo_imp} min={0} step={1} onChange={e => setCfgForm(f => ({ ...f, costo_imp: +e.target.value }))} /></div></div>
                  <div className="mb1"><label>Vida útil estimada (horas)</label>
                    <input type="number" value={cfgForm.vida_util} min={1} step={100} onChange={e => setCfgForm(f => ({ ...f, vida_util: +e.target.value }))} /></div>
                  <div style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-sm)', padding: '10px 14px', marginBottom: '0.75rem' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>Amortización por hora</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 18, color: 'var(--accent2)' }}>${previewAmortH.toFixed(4)}</div>
                  </div>
                  <div className="mb1"><label>O ingresá la amortización/h directamente ($)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={cfgForm.amort_directa} min={0} step={0.01} onChange={e => setCfgForm(f => ({ ...f, amort_directa: +e.target.value }))} /></div></div>
                </div>
                <div className="card" style={{ background: 'rgba(232,255,71,0.03)', borderColor: 'rgba(232,255,71,0.15)' }}>
                  <div className="card-title">Resumen</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[['Filamento/g', '$' + previewFilG.toFixed(4), 'var(--accent)'], ['Electricidad/h', '$' + previewElecH.toFixed(4), 'var(--accent3)'], ['Amortización/h', '$' + previewAmortH.toFixed(4), 'var(--accent2)']].map(([k, v, color], i) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: i < 2 ? 8 : 0, borderBottom: i < 2 ? '0.5px solid var(--border)' : 'none' }}>
                        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{k}</span>
                        <span style={{ fontFamily: 'var(--mono)', color }}>{v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="sep" />
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={guardarConfig} disabled={savingCfg}>
                    {savingCfg ? 'Guardando...' : 'Guardar configuración'}
                  </button>
                  {cfgSaved && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--success)', marginTop: 8 }}>✓ Guardado</div>}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══════════ USUARIOS ══════════ */}
        {tab === 'usuarios' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Usuarios</div><div className="section-sub">Gestioná quién tiene acceso a la app</div></div>
              <button className="btn btn-primary" onClick={() => { setUError(''); setModalUsuario(true); }}>+ Nuevo usuario</button>
            </div>
            {loading ? <div className="empty"><div className="spinner" /></div> : (
              <div className="card">
                <div className="card-title">Usuarios registrados</div>
                {usuarios.length === 0 ? (
                  <div className="empty"><div className="empty-icon">👤</div>No hay usuarios. Creá el primero.</div>
                ) : usuarios.map(u => (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '0.5px solid var(--border)' }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: u.activo ? 'rgba(232,255,71,0.12)' : 'rgba(136,136,128,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 500, color: u.activo ? 'var(--accent)' : 'var(--muted)', flexShrink: 0 }}>
                      {initiales(u.nombre)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>{u.nombre}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{u.email}</div>
                    </div>
                    <div style={{ fontSize: 11, padding: '3px 10px', borderRadius: 20, background: u.activo ? 'rgba(78,204,163,0.12)' : 'rgba(255,94,87,0.1)', color: u.activo ? 'var(--success)' : 'var(--danger)' }}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleActivo(u.id, !u.activo)}>
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => { setPwdUserId(u.id); setPwdNombre(u.nombre); setNewPwd(''); setModalPwd(true); }}>
                      Contraseña
                    </button>
                    <button className="btn-icon" onClick={() => eliminarUsuario(u.id)}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

      </main>

      {/* MODAL NUEVA VENTA */}
      <div className={`modal-overlay${modalVenta ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setModalVenta(false); }}>
        <div className="modal">
          <div className="modal-title">Nueva venta</div>
          <div className="mb1"><label>Cliente</label><input type="text" value={vCliente} placeholder="Nombre del cliente" onChange={e => setVCliente(e.target.value)} /></div>
          <div className="mb1"><label>Detalle del pedido</label><textarea value={vDetalle} placeholder="Descripción…" onChange={e => setVDetalle(e.target.value)} /></div>
          <div className="mb1"><label>Precio de venta ($)</label><div className="input-prefix"><span>$</span><input type="number" value={vPrecio} min={0} step={0.01} onChange={e => setVPrecio(+e.target.value)} /></div></div>
          <div className="mb1"><label>Estado inicial</label>
            <select value={vEstado} onChange={e => setVEstado(e.target.value as EstadoVenta)}>
              <option value="proceso">En proceso</option><option value="impreso">Impreso</option>
              <option value="entregado">Entregado</option><option value="pagado">Pagado</option>
            </select></div>
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalVenta(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={guardarVenta} disabled={savingVenta}>{savingVenta ? 'Guardando...' : 'Guardar venta'}</button>
          </div>
        </div>
      </div>

      {/* MODAL NUEVO GASTO */}
      <div className={`modal-overlay${modalGasto ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setModalGasto(false); }}>
        <div className="modal">
          <div className="modal-title">Nuevo gasto</div>
          <div className="mb1"><label>Descripción</label><input type="text" value={gDesc} placeholder="Ej: Bobina PLA 1kg" onChange={e => setGDesc(e.target.value)} /></div>
          <div className="mb1"><label>Categoría</label>
            <select value={gCat} onChange={e => setGCat(e.target.value)}>
              <option value="material">Material / filamento</option><option value="equipo">Equipo / herramientas</option>
              <option value="insumos">Insumos extras</option><option value="electricidad">Electricidad</option>
              <option value="envíos">Envíos / embalaje</option><option value="software">Software / suscripciones</option>
              <option value="otro">Otro</option>
            </select></div>
          <div className="mb1"><label>Monto ($)</label><div className="input-prefix"><span>$</span><input type="number" value={gMonto} min={0} step={0.01} onChange={e => setGMonto(+e.target.value)} /></div></div>
          <div className="mb1"><label>Fecha</label><input type="date" value={gFecha} onChange={e => setGFecha(e.target.value)} /></div>
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalGasto(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={guardarGasto} disabled={savingGasto}>{savingGasto ? 'Guardando...' : 'Guardar gasto'}</button>
          </div>
        </div>
      </div>

      {/* MODAL NUEVO USUARIO */}
      <div className={`modal-overlay${modalUsuario ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setModalUsuario(false); }}>
        <div className="modal">
          <div className="modal-title">Nuevo usuario</div>
          <div className="mb1"><label>Nombre</label><input type="text" value={uNombre} placeholder="Juan García" onChange={e => setUNombre(e.target.value)} /></div>
          <div className="mb1"><label>Email</label><input type="email" value={uEmail} placeholder="juan@email.com" onChange={e => setUEmail(e.target.value)} /></div>
          <div className="mb1"><label>Contraseña (mínimo 6 caracteres)</label><input type="password" value={uPassword} placeholder="••••••••" onChange={e => setUPassword(e.target.value)} /></div>
          {uError && <div style={{ background: 'rgba(255,94,87,0.1)', border: '0.5px solid rgba(255,94,87,0.3)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', fontSize: 13, color: 'var(--danger)', marginBottom: '1rem' }}>{uError}</div>}
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalUsuario(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={guardarUsuario} disabled={savingUsuario}>{savingUsuario ? 'Guardando...' : 'Crear usuario'}</button>
          </div>
        </div>
      </div>

      {/* MODAL CAMBIAR CONTRASEÑA */}
      <div className={`modal-overlay${modalPwd ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setModalPwd(false); }}>
        <div className="modal">
          <div className="modal-title">Cambiar contraseña — {pwdNombre}</div>
          <div className="mb1"><label>Nueva contraseña (mínimo 6 caracteres)</label><input type="password" value={newPwd} placeholder="••••••••" onChange={e => setNewPwd(e.target.value)} /></div>
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalPwd(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={cambiarPassword} disabled={savingPwd}>{savingPwd ? 'Guardando...' : 'Cambiar contraseña'}</button>
          </div>
        </div>
      </div>
    </>
  );
}
