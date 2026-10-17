'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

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
  desc1: number; desc2: number;
}
interface Producto {
  id: number; nombre: string; categoria: string;
  gramos: number; tiempo: number; costo: number; precio: number; notas: string;
}
interface Usuario {
  id: number; nombre: string; email: string; activo: boolean; created_at: string;
}
type Tab = 'cotizador' | 'ventas' | 'gastos' | 'config' | 'catalogo';
type EstadoVenta = 'proceso' | 'impreso' | 'entregado' | 'pagado';

const fmt = (n: number) => '$' + n.toFixed(2);
const fmtFecha = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });
};
const initiales = (str: string) =>
  str.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
const calcFilG  = (c: Config) => parseFloat(String(c.fil_kg)) / 1000;
const calcElecH = (c: Config) => (parseFloat(String(c.watts)) / 1000) * parseFloat(String(c.kwh));
const calcAmortH = (c: Config) => {
  const amort = parseFloat(String(c.amort_directa));
  const costo = parseFloat(String(c.costo_imp));
  const vida  = parseFloat(String(c.vida_util));
  return amort > 0 ? amort : vida > 0 ? costo / vida : 0;
};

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
const EMPTY_CONFIG: Config = { fil_kg: 0, watts: 0, kwh: 0, costo_imp: 0, vida_util: 2000, amort_directa: 0, desc1: 10, desc2: 15 };

// Evalúa expresiones matemáticas simples de forma segura (sin eval)
function evalExpr(expr: string): number {
  const clean = expr.replace(/\s/g, '').replace(/,/g, '.');
  if (!clean) return 0;
  // Solo permite números, operadores y paréntesis
  if (!/^[\d+\-*/().]+$/.test(clean)) return NaN;
  try {
    // Parser recursivo de descenso
    let pos = 0;
    const peek = () => clean[pos];
    const consume = () => clean[pos++];
    const parseNum = (): number => {
      let s = '';
      if (peek() === '-') s += consume();
      while (peek() && /[\d.]/.test(peek())) s += consume();
      return parseFloat(s);
    };
    const parseExpr = (): number => {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };
    const parseTerm = (): number => {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const right = parseFactor();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };
    const parseFactor = (): number => {
      if (peek() === '(') {
        consume(); // (
        const val = parseExpr();
        consume(); // )
        return val;
      }
      return parseNum();
    };
    const result = parseExpr();
    return isFinite(result) ? Math.max(0, result) : 0;
  } catch {
    return 0;
  }
}

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function getMesesDisponibles(items: { fecha: string }[]) {
  const set = new Set<string>();
  items.forEach(i => {
    const d = new Date(i.fecha);
    set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

function labelMes(ym: string) {
  const [y, m] = ym.split('-');
  return `${MESES[parseInt(m) - 1]} ${y}`;
}

export default function Home() {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('ps_theme');
    const isDark = saved ? saved === 'dark' : false;
    setDarkMode(isDark);
    document.body.classList.toggle('light', !isDark);
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.body.classList.toggle('light', !next);
    localStorage.setItem('ps_theme', next ? 'dark' : 'light');
  };

  const [tab, setTab] = useState<Tab>('cotizador');
  const [ventas, setVentas]     = useState<Venta[]>([]);
  const [gastos, setGastos]     = useState<Gasto[]>([]);
  const [config, setConfig]     = useState<Config>(EMPTY_CONFIG);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [catalogo, setCatalogo]   = useState<Producto[]>([]);
  const [filtroCat, setFiltroCat] = useState('todos');
  const [busqueda, setBusqueda]   = useState('');
  const CATS_DEFAULT = ['hogar','oficina','organizacion','funkos','llaveros'];
  const [catsExtra, setCatsExtra] = useState<{id:number, nombre:string}[]>([]);
  const [nuevaCat, setNuevaCat]   = useState('');
  const todasCats = Array.from(new Set([...CATS_DEFAULT, ...catsExtra.map(c => c.nombre)]))
    .filter(c => c !== 'otras')
    .sort((a, b) => a.localeCompare(b, 'es'))
    .concat(['otras']);
    
  const fetchCategorias = useCallback(() => {
    fetch('/api/categorias').then(r => r.json()).then((d: {id:number, nombre:string}[]) => {
      setCatsExtra(Array.isArray(d) ? d : []);
    });
  }, []);

  const agregarCategoria = async () => {
    const cat = nuevaCat.trim().toLowerCase();
    if (!cat || todasCats.includes(cat)) { setNuevaCat(''); return; }
    await fetch('/api/categorias', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: cat }),
    });
    setNuevaCat('');
    fetchCategorias();
    setPCat(cat);
  };

  const eliminarCategoria = async (id: number) => {
    await fetch(`/api/categorias/${id}`, { method: 'DELETE' });
    fetchCategorias();
  };
  const [filtro, setFiltro]     = useState('todos');
  const [loading, setLoading]   = useState(false);
  const [cfgSaved, setCfgSaved] = useState(false);

  // Filtros de fecha
  const [filtroMesVentas, setFiltroMesVentas] = useState('todos');
  const [filtroMesGastos, setFiltroMesGastos] = useState('todos');

  // Cotizador
  const [filamento, setFilamento] = useState(0);
  const [gramos, setGramos]       = useState(0);
  const [gramosExpr, setGramosExpr] = useState('');
  const [cambiosColor, setCambiosColor] = useState(0);
<<<<<<< HEAD
  const [cambiosColorExpr, setCambiosColorExpr] = useState('');
=======
>>>>>>> c428cbefbf7d77ccd344f4e5bd6c900a94a8ff63
  const [insumos, setInsumos]     = useState(700);
  const [horas, setHoras]         = useState(0);
  const [minutos, setMinutos]     = useState(0);
  const [amortExtra, setAmortExtra] = useState(0);
  const [fallos, setFallos]       = useState(10);
  const [margen, setMargen]       = useState(3);
  const [manoobra, setManoobra]   = useState(1000);
  const [hsTrab, setHsTrab]       = useState(0);
  const [descSlider, setDescSlider] = useState(0);

  // Modal venta
  const [modalVenta, setModalVenta]   = useState(false);
  const [vCliente, setVCliente]       = useState('');
  const [vDetalle, setVDetalle]       = useState('');
  const [vPrecio, setVPrecio]         = useState(0);
  const [vEstado, setVEstado]         = useState<EstadoVenta>('proceso');
  const [vFecha, setVFecha]           = useState('');
  const [savingVenta, setSavingVenta] = useState(false);

  // Modal gasto
  const [modalGasto, setModalGasto]   = useState(false);
  const [gDesc, setGDesc]     = useState('');
  const [gCat, setGCat]       = useState('material');
  const [gMonto, setGMonto]   = useState(0);
  const [gFecha, setGFecha]   = useState('');
  const [savingGasto, setSavingGasto] = useState(false);

  // Config
  const [cfgForm, setCfgForm]     = useState<Config>(EMPTY_CONFIG);
  const [savingCfg, setSavingCfg] = useState(false);

  // Usuario
  const [modalUsuario, setModalUsuario]   = useState(false);
  const [uNombre, setUNombre]             = useState('');
  const [uEmail, setUEmail]               = useState('');
  const [uPassword, setUPassword]         = useState('');
  const [savingUsuario, setSavingUsuario] = useState(false);
  const [uError, setUError]               = useState('');

  // Modal catálogo
  const [modalProducto, setModalProducto] = useState(false);
  const [editandoId, setEditandoId]       = useState<number | null>(null);
  const [pNombre, setPNombre]   = useState('');
  const [pCat, setPCat]         = useState('hogar');
  const [pGramos, setPGramos]   = useState(0);
  const [pTiempo, setPTiempo]   = useState(0);
  const [pCosto, setPCosto]     = useState(0);
  const [pPrecio, setPPrecio]   = useState(0);
  const [pNotas, setPNotas]     = useState('');
  const [savingProd, setSavingProd] = useState(false);
  const [prodError, setProdError]   = useState('');

  // Cambiar contraseña
  const [modalPwd, setModalPwd]   = useState(false);
  const [pwdUserId, setPwdUserId] = useState(0);
  const [pwdNombre, setPwdNombre] = useState('');
  const [newPwd, setNewPwd]       = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    fetch('/api/config').then(r => r.json()).then((data: Config) => {
      if (data?.fil_kg !== undefined) {
        setConfig(data); setFilamento(calcFilG(data)); setCfgForm(data);
      }
    });
    fetch('/api/categorias').then(r => r.json()).then((d: {id:number, nombre:string}[]) => {
      setCatsExtra(Array.isArray(d) ? d : []);
    });
  }, []);

  const fetchVentas = useCallback(() => {
    setLoading(true);
    fetch('/api/ventas').then(r => r.json()).then((d: Venta[]) => {
      setVentas(Array.isArray(d) ? d : []); setLoading(false);
    });
  }, []);
  const fetchGastos = useCallback(() => {
    setLoading(true);
    fetch('/api/gastos').then(r => r.json()).then((d: Gasto[]) => {
      setGastos(Array.isArray(d) ? d : []); setLoading(false);
    });
  }, []);
  const fetchCatalogo = useCallback(() => {
    setLoading(true);
    fetch('/api/catalogo').then(r => r.json()).then((d: Producto[]) => {
      setCatalogo(Array.isArray(d) ? d : []); setLoading(false);
    });
  }, []);
  const fetchUsuarios = useCallback(() => {
    setLoading(true);
    fetch('/api/usuarios').then(r => r.json()).then((d: Usuario[]) => {
      setUsuarios(Array.isArray(d) ? d : []); setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (tab === 'ventas')   fetchVentas();
    if (tab === 'gastos')   fetchGastos();
    if (tab === 'config')   setCfgForm(config);
    if (tab === 'catalogo') { fetchCatalogo(); fetchCategorias(); }
  }, [tab]);

  const goTab = (t: Tab) => { setTab(t); setMenuOpen(false); };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  // Cotizador
  const elecH    = calcElecH(config);
  const amortH   = calcAmortH(config);
  const grCambios = cambiosColor * 0.62;
  const totalGramos = gramos + grCambios;
  const totalHoras = horas + minutos / 60;
  const material    = filamento * totalGramos;
  const electrico   = elecH * totalHoras;
  const amortiz     = amortH * totalHoras;
  const labor       = manoobra * hsTrab;
  const costoBase   = material + electrico + amortiz;
  const fallosMonto = costoBase * (fallos / 100);
  const conMargen   = (costoBase + fallosMonto) * margen;
  const precio      = conMargen + labor + insumos + amortExtra;
  const base        = costoBase + fallosMonto + labor + insumos + amortExtra;
  const ganancia    = precio - base;

  const guardarVenta = async () => {
    if (!vCliente.trim()) return alert('Ingresá el nombre del cliente.');
    setSavingVenta(true);
    await fetch('/api/ventas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cliente: vCliente, detalle: vDetalle, precio: vPrecio, estado: vEstado, fecha: vFecha || undefined }),
    });
    setSavingVenta(false);
    setModalVenta(false); setVCliente(''); setVDetalle(''); setVPrecio(0); setVEstado('proceso'); setVFecha('');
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

  const guardarConfig = async () => {
    if (savingCfg) return;
    setSavingCfg(true);
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfgForm),
      });
      if (!res.ok) throw new Error('Error ' + res.status);
      const data: Config = await res.json();
      setConfig(data); setFilamento(calcFilG(data));
      setCfgSaved(true); setTimeout(() => setCfgSaved(false), 3000);
    } catch (e) {
      console.error('Error guardando config:', e);
      alert('No se pudo guardar la configuración.');
    } finally {
      setSavingCfg(false);
    }
  };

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
    if (!confirm('¿Eliminar este usuario?')) return;
    await fetch(`/api/usuarios/${id}`, { method: 'DELETE' }); fetchUsuarios();
  };
  const cambiarPassword = async () => {
    if (newPwd.length < 6) return alert('Mínimo 6 caracteres.');
    setSavingPwd(true);
    await fetch(`/api/usuarios/${pwdUserId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: newPwd }) });
    setSavingPwd(false); setModalPwd(false); setNewPwd('');
  };

  const abrirNuevoProducto = () => {
    setEditandoId(null); setProdError('');
    setPNombre(''); setPCat('hogar'); setPGramos(0); setPTiempo(0); setPCosto(0); setPPrecio(0); setPNotas('');
    setModalProducto(true);
  };
  const abrirEditarProducto = (p: Producto) => {
    setEditandoId(p.id); setProdError('');
    setPNombre(p.nombre); setPCat(p.categoria); setPGramos(p.gramos);
    setPTiempo(p.tiempo); setPCosto(p.costo); setPPrecio(p.precio); setPNotas(p.notas ?? '');
    setModalProducto(true);
  };
  const guardarProducto = async () => {
    if (!pNombre.trim()) { setProdError('Ingresá el nombre del producto.'); return; }
    setSavingProd(true); setProdError('');
    const body = JSON.stringify({ nombre: pNombre, categoria: pCat, gramos: pGramos, tiempo: pTiempo, costo: pCosto, precio: pPrecio, notas: pNotas });
    const res = editandoId
      ? await fetch(`/api/catalogo/${editandoId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })
      : await fetch('/api/catalogo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const data = await res.json();
    setSavingProd(false);
    if (!res.ok) { setProdError(data.error); return; }
    setModalProducto(false); setEditandoId(null);
    setPNombre(''); setPCat('hogar'); setPGramos(0); setPTiempo(0); setPCosto(0); setPPrecio(0); setPNotas('');
    fetchCatalogo();
  };
  const eliminarProducto = async (id: number) => {
    if (!confirm('¿Eliminar este producto?')) return;
    await fetch(`/api/catalogo/${id}`, { method: 'DELETE' }); fetchCatalogo();
  };

  // Stats ventas (con filtro de mes)
  const mesesVentas = getMesesDisponibles(ventas);
  const ventasPorMes = filtroMesVentas === 'todos' ? ventas
    : ventas.filter(v => { const d = new Date(v.fecha); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}` === filtroMesVentas; });
  const ventasFiltradas = filtro === 'todos' ? ventasPorMes : ventasPorMes.filter(v => v.estado === filtro);
  const totalVentas = ventasPorMes.reduce((a, v) => a + Number(v.precio), 0);
  const cobrado     = ventasPorMes.filter(v => v.estado === 'pagado').reduce((a, v) => a + Number(v.precio), 0);
  const activos     = ventasPorMes.filter(v => ['proceso', 'impreso'].includes(v.estado)).length;

  // Stats gastos (con filtro de mes)
  const mesesGastos = getMesesDisponibles(gastos);
  const gastosPorMes = filtroMesGastos === 'todos' ? gastos
    : gastos.filter(g => { const d = new Date(g.fecha); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}` === filtroMesGastos; });
  const totalGastos = gastosPorMes.reduce((a, g) => a + Number(g.monto), 0);

  const previewFilG   = calcFilG(cfgForm);
  const previewElecH  = calcElecH(cfgForm);
  const previewAmortH = calcAmortH(cfgForm);

  const tabLabels: Record<Tab, string> = {
    cotizador: '🧮 Cotizador', ventas: '📦 Ventas',
    gastos: '💸 Gastos', config: '⚙ Config', catalogo: '📋 Catálogo',
  };

  return (
    <>
      {/* ══════ NAV ══════ */}
      <nav>
        <div className="logo">KobCraft</div>

        {/* Desktop tabs */}
        <div className="nav-desktop">
          {(['cotizador','ventas','gastos','catalogo','config'] as Tab[]).map(t => (
            <button key={t} className={`nav-tab${tab === t ? ' active' : ''}`} onClick={() => goTab(t)}>
              {tabLabels[t]}
            </button>
          ))}
        </div>

        {/* Mobile: tab actual + hamburger */}
        <div className="nav-mobile">
          <span className="nav-current">{tabLabels[tab]}</span>
          <button className="hamburger" onClick={() => setMenuOpen(o => !o)} aria-label="Menú">
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>

        <button className="theme-btn" onClick={toggleTheme}>
          {darkMode ? '☀️' : '🌙'}
        </button>
        <button className="btn btn-secondary btn-sm nav-salir" onClick={logout}>Salir</button>
      </nav>

      {/* Menú desplegable móvil */}
      {menuOpen && (
        <div className="mobile-menu">
          {(['cotizador','ventas','gastos','catalogo','config'] as Tab[]).map(t => (
            <button key={t} className={`mobile-menu-item${tab === t ? ' active' : ''}`} onClick={() => goTab(t)}>
              {tabLabels[t]}
            </button>
          ))}
        </div>
      )}

      <main>

        {/* ══════ COTIZADOR ══════ */}
        {tab === 'cotizador' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Cotizador</div><div className="section-sub">Calculá el precio de venta sugerido</div></div>
<<<<<<< HEAD
              <button className="btn btn-secondary btn-sm" onClick={() => { setGramos(0); setGramosExpr(''); setCambiosColor(0); setCambiosColorExpr(''); setInsumos(0); setHoras(0); setMinutos(0); setAmortExtra(0); setFallos(10); setMargen(40); setManoobra(0); setHsTrab(0); setDescSlider(0); setFilamento(calcFilG(config)); }}>Limpiar</button>
=======
              <button className="btn btn-secondary btn-sm" onClick={() => { setGramos(0); setGramosExpr(''); setCambiosColor(0); setInsumos(0); setHoras(0); setMinutos(0); setAmortExtra(0); setFallos(10); setMargen(40); setManoobra(0); setHsTrab(0); setDescSlider(0); setFilamento(calcFilG(config)); }}>Limpiar</button>
>>>>>>> c428cbefbf7d77ccd344f4e5bd6c900a94a8ff63
            </div>
            <div className="grid-2">
              <div>
                <div className="card">
                  <div className="card-title">Materiales e insumos</div>
                  <div className="mb1"><label>Costo de filamento ($ por gramo)</label>
                    <div className="input-prefix"><span>$</span><input type="number" placeholder= "0" inputMode="numeric" value={filamento || ''} min={0} step={0.0001} onChange={e => setFilamento(+e.target.value)} /></div></div>
                  <div className="mb1"><label>Gramos usados</label>
                    <input
                      type="text" inputMode="decimal"
<<<<<<< HEAD
                      placeholder="0 — ej: 300+10 o (2*150)+5"
=======
                      placeholder="0"
>>>>>>> c428cbefbf7d77ccd344f4e5bd6c900a94a8ff63
                      value={gramosExpr}
                      onChange={e => {
                        setGramosExpr(e.target.value);
                        const val = evalExpr(e.target.value);
                        if (!isNaN(val)) setGramos(val);
                      }}
                      onBlur={() => {
                        const val = evalExpr(gramosExpr);
                        if (!isNaN(val) && val > 0) setGramosExpr(val.toFixed(2));
                        else if (!gramosExpr) setGramos(0);
                      }}
                    />
                    {gramosExpr && evalExpr(gramosExpr) > 0 && gramosExpr !== evalExpr(gramosExpr).toFixed(2) && (
                      <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 4, fontFamily: 'var(--mono)' }}>
                        = {evalExpr(gramosExpr).toFixed(2)}g
                      </div>
                    )}
                  </div>
                  <div className="mb1"><label>Cambios de color (0.62g por cambio)</label>
<<<<<<< HEAD
                    <input
                      type="text" inputMode="decimal"
                      placeholder="0 — ej: 10/3 o 2+1"
                      value={cambiosColorExpr}
                      onChange={e => {
                        setCambiosColorExpr(e.target.value);
                        const val = evalExpr(e.target.value);
                        if (!isNaN(val)) setCambiosColor(val);
                      }}
                      onBlur={() => {
                        const val = evalExpr(cambiosColorExpr);
                        if (!isNaN(val) && val > 0) setCambiosColorExpr(val.toFixed(2));
                        else if (!cambiosColorExpr) setCambiosColor(0);
                      }}
                    />
                    {cambiosColor > 0 && (
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4, fontFamily: 'var(--mono)' }}>
                        {cambiosColorExpr && cambiosColorExpr !== cambiosColor.toFixed(2) && `= ${cambiosColor.toFixed(2)} cambios · `}+{grCambios.toFixed(2)}g
                      </div>
                    )}
=======
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input type="number" placeholder= "0" inputMode="numeric" value={cambiosColor || ''} min={0} step={1} onChange={e => setCambiosColor(+e.target.value)} />
                      {cambiosColor > 0 && <span style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>+{grCambios.toFixed(2)}g</span>}
                    </div>
>>>>>>> c428cbefbf7d77ccd344f4e5bd6c900a94a8ff63
                  </div>
                  <div className="mb1"><label>Tiempo de impresión</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <input type="number" placeholder="0" inputMode="numeric" value={horas || ''} min={0} step={1} onChange={e => setHoras(+e.target.value)} />
                        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4, textAlign: 'center' }}>horas</div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <input type="number" placeholder="0" inputMode="numeric" value={minutos || ''} min={0} max={59} step={1} onChange={e => setMinutos(Math.min(59, +e.target.value))} />
                        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4, textAlign: 'center' }}>minutos</div>
                      </div>
                    </div>
                    {(horas > 0 || minutos > 0) && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>Total: {totalHoras.toFixed(2)}h</div>}
                  </div>
                </div>
                <div className="card">
                  <div className="card-title">Gastos extras</div>
                  <div className="mb1"><label>Insumos extras ($)</label>
                    <div className="input-prefix"><span>$</span><input type="number" placeholder= "0" inputMode="numeric" value={insumos || ''} min={0} step={0.01} onChange={e => setInsumos(+e.target.value)} /></div></div>
                  <div className="mb1"><label>Amortización extra por trabajo ($)</label>
                    <div className="input-prefix"><span>$</span><input type="number" placeholder= "0" inputMode="numeric" value={amortExtra || ''} min={0} step={0.01} onChange={e => setAmortExtra(+e.target.value)} /></div></div>
                </div>
                <div className="card">
                  <div className="card-title">Margen y riesgo</div>
                  <div className="mb1 slider-group">
                    <div className="slider-header"><label>Tasa de fallos</label><span style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--accent)' }}>{fallos}%</span></div>
                    <input type="range" min={0} max={60} value={fallos} onChange={e => setFallos(+e.target.value)} /></div>
                 <div className="mb1"><label>Margen de ganancia</label>
                    <div className="input-prefix"><span>x</span><input type="number" inputMode="decimal" min={0} max={30} step={1} value={margen || ''} placeholder="0" onChange={e => setMargen(+e.target.value || 0)} /></div></div>
                    <div className="mb1" style={{display:'flex', gap:'8px', marginTop:'4px'}}>
                    <button type="button" className="btn" onClick={()=>setMargen(3)}>Mayorista 3x</button>
                    <button type="button" className="btn" onClick={()=>setMargen(4)}>Minorista 4x</button>
                    <button type="button" className="btn" onClick={()=>setMargen(5)}>Llavero 5x</button>
                    </div>

                  <div className="mb1"><label>Tarifa mano de obra ($/h)</label>
                    <div className="input-prefix"><span>$</span><input type="number" inputMode="numeric" value={manoobra} min={0} step={0.01} onChange={e => setManoobra(+e.target.value)} /></div></div>
                  <div className="mb1"><label>Horas de trabajo</label>
                    <input type="number" placeholder= "0" inputMode="numeric" value={hsTrab || ''} min={0} step={0.5} onChange={e => setHsTrab(+e.target.value)} /></div>
                </div>
              </div>
              <div>
                <div className="result-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div className="card-title" style={{ marginBottom: '0.5rem' }}>Precio sugerido</div>
                      <div className="result-total">{fmt(precio)}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <div style={{ fontSize: 10, color: 'var(--muted)', fontWeight: 700, letterSpacing: '0.06em', minWidth: 52 }}>{config.desc1 ?? 10}% OFF</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 18, fontWeight: 700, color: 'var(--accent2)' }}>{fmt(precio * (1 - (config.desc1 ?? 10) / 100))}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <div style={{ fontSize: 10, color: 'var(--muted)', fontWeight: 700, letterSpacing: '0.06em', minWidth: 52 }}>{config.desc2 ?? 15}% OFF</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 18, fontWeight: 700, color: 'var(--accent3)' }}>{fmt(precio * (1 - (config.desc2 ?? 15) / 100))}</div>
                      </div>
                    </div>
                  </div>

                  {/* Slider de precio personalizado */}
                {/*   <div style={{ marginTop: 16, paddingTop: 14, borderTop: '0.5px solid var(--border)', paddingLeft: 2, paddingRight: 2}}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>Descuento personalizado</span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 13, color: descSlider > 0 ? 'var(--warn)' : 'var(--muted2)', fontWeight: 700 }}>{descSlider}%</span>
                    </div>
                    <input type="range" min={0} max={50} value={descSlider} onChange={e => setDescSlider(+e.target.value)} style={{ width: '100%' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10 }}>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {descSlider > 0 ? `Precio con ${descSlider}% de descuento` : 'Mové el slider para ver el precio con descuento'}
                      </span>
                      {descSlider > 0 && (
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, color: 'var(--warn)' }}>
                          {fmt(precio * (1 - descSlider / 100))}
                        </span>
                      )}
                    </div>
                  </div> */}

                  <ul className="result-breakdown" style={{ marginTop: 14 }}>
                    {([
                      [`Material + insumos (${totalGramos.toFixed(2)}g)`, fmt(material)],
                      ...(cambiosColor > 0 ? [[`  ↳ Cambios de color (${cambiosColor}×0.62g)`, fmt(filamento * grCambios)]] : []),
                      ['Electricidad', fmt(electrico)],
                      ['Amortización', fmt(amortiz)],
                      ['Mano de obra', fmt(labor)],
                      [`Costo con fallos (${fallos}%)`, fmt(fallosMonto)],
                      [`Margen (${margen*100}%)`, fmt(precio - fallosMonto)]
                    ] as [string, string][]).map(([k, v]) => (
                      <li key={k}><span>{k}</span><span>{v}</span></li>
                    ))}
                  </ul>
                </div>
                <div className="card mt1">
                  <div className="card-title">Desglose</div>
                  <div className="grid-2" style={{ gap: '0.75rem' }}>
                    {[['Material', fmt(material), ''], ['Electricidad', fmt(electrico), ''], ['Amortización', fmt(amortiz), ''], ['Mano de obra', fmt(labor), ''], ['Costo base total', fmt(base), 'accent'], ['Ganancia neta', fmt(ganancia), 'success']].map(([label, val, cls]) => (
                      <div className="stat" key={label}><div className="stat-label">{label}</div><div className={`stat-value${cls ? ' ' + cls : ''}`}>{val}</div></div>
                    ))}
                  </div>
                </div>
                <div className="card mt1" style={{ background: 'rgba(232,255,71,0.03)', borderColor: 'rgba(232,255,71,0.12)' }}>
                  <div className="card-title">¿Cómo usar este precio?</div>
                  <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.7 }}>Anotá el precio y registrá la venta manualmente desde <strong style={{ color: 'var(--text)' }}>Ventas</strong>.</p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══════ VENTAS ══════ */}
        {tab === 'ventas' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Ventas</div><div className="section-sub">Seguí el estado de cada pedido</div></div>
              <button className="btn btn-primary" onClick={() => { setVFecha(new Date().toISOString().split('T')[0]); setModalVenta(true); }}>+ Nueva venta</button>
            </div>

            {/* Filtro de mes */}
            <div className="mes-filter mb1">
              <label style={{ marginBottom: 6 }}>Período</label>
              <div className="filter-row" style={{ marginBottom: 0 }}>
                <div className={`filter-chip${filtroMesVentas === 'todos' ? ' on' : ''}`} onClick={() => setFiltroMesVentas('todos')}>Todos</div>
                {mesesVentas.map(m => (
                  <div key={m} className={`filter-chip${filtroMesVentas === m ? ' on' : ''}`} onClick={() => setFiltroMesVentas(m)}>{labelMes(m)}</div>
                ))}
              </div>
            </div>

            <div className="grid-4 mb1">
              {[['Total ventas', fmt(totalVentas), 'accent'], ['Cobrado', fmt(cobrado), 'success'], ['Por cobrar', fmt(totalVentas - cobrado), 'warn'], ['Pedidos activos', String(activos), '']].map(([label, val, cls]) => (
                <div className="stat" key={label}><div className="stat-label">{label}</div><div className={`stat-value${cls ? ' ' + cls : ''}`}>{val}</div></div>
              ))}
            </div>

            <div className="filter-row">
              {['todos', 'proceso', 'impreso', 'entregado', 'pagado'].map(f => (
                <div key={f} className={`filter-chip${filtro === f ? ' on' : ''}`} onClick={() => setFiltro(f)}>
                  {f === 'todos' ? 'Todos los estados' : estadoInfo[f as EstadoVenta]?.label}
                </div>
              ))}
            </div>

            {loading ? <div className="empty"><div className="spinner" /></div> : (
              <div className="scrollable"><div className="ventas-list">
                {ventasFiltradas.length === 0 ? (
                  <div className="empty"><div className="empty-icon">📦</div>No hay ventas para este período.</div>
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

        {/* ══════ GASTOS ══════ */}
        {tab === 'gastos' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Gastos</div><div className="section-sub">Controlá tus egresos</div></div>
              <button className="btn btn-primary" onClick={() => { setGFecha(new Date().toISOString().split('T')[0]); setModalGasto(true); }}>+ Nuevo gasto</button>
            </div>

            {/* Filtro de mes */}
            <div className="mes-filter mb1">
              <label style={{ marginBottom: 6 }}>Período</label>
              <div className="filter-row" style={{ marginBottom: 0 }}>
                <div className={`filter-chip${filtroMesGastos === 'todos' ? ' on' : ''}`} onClick={() => setFiltroMesGastos('todos')}>Todos</div>
                {mesesGastos.map(m => (
                  <div key={m} className={`filter-chip${filtroMesGastos === m ? ' on' : ''}`} onClick={() => setFiltroMesGastos(m)}>{labelMes(m)}</div>
                ))}
              </div>
            </div>

            <div className="grid-3 mb1">
              {[['Total período', '$' + totalGastos.toFixed(2), 'danger'], ['Registros', String(gastosPorMes.length), ''], ['Total histórico', '$' + gastos.reduce((a,g) => a + Number(g.monto), 0).toFixed(2), 'warn']].map(([label, val, cls]) => (
                <div className="stat" key={label}><div className="stat-label">{label}</div><div className={`stat-value${cls ? ' ' + cls : ''}`}>{val}</div></div>
              ))}
            </div>

            <div className="card">
              <div className="card-title">Historial</div>
              {loading ? <div className="empty"><div className="spinner" /></div> : (
                <div className="scrollable">
                  {gastosPorMes.length === 0 ? <div className="empty"><div className="empty-icon">💸</div>No hay gastos para este período.</div>
                  : [...gastosPorMes].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()).map(g => (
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

        {/* ══════ CONFIG ══════ */}
        {tab === 'config' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Configuración</div><div className="section-sub">Costos fijos de tu impresora</div></div>
            </div>
            <div className="grid-2">
              <div>
                <div className="card">
                  <div className="card-title">Filamento</div>
                  <div className="mb1"><label>Precio del filamento ($ por kg)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={cfgForm.fil_kg} min={0} step={0.01} onChange={e => setCfgForm(f => ({ ...f, fil_kg: +e.target.value }))} /></div></div>
                  <div style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-sm)', padding: '10px 14px' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>$ por gramo</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 18, color: 'var(--accent)' }}>${previewFilG.toFixed(4)}</div>
                  </div>
                </div>
                <div className="card">
                  <div className="card-title">Consumo eléctrico</div>
                  <div className="mb1"><label>Consumo de la impresora (W)</label>
                    <input type="number" value={cfgForm.watts} min={0} step={10} onChange={e => setCfgForm(f => ({ ...f, watts: +e.target.value }))} /></div>
                  <div className="mb1"><label>Precio electricidad ($ por kWh)</label>
                    <div className="input-prefix"><span>$</span><input type="number" value={cfgForm.kwh} min={0} step={0.01} onChange={e => setCfgForm(f => ({ ...f, kwh: +e.target.value }))} /></div></div>
                  <div style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-sm)', padding: '10px 14px' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>Costo eléctrico por hora</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 18, color: 'var(--accent3)' }}>${previewElecH.toFixed(4)}</div>
                  </div>
                </div>
              </div>
              <div>
                <div className="card">
                  <div className="card-title">Amortización</div>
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

        {/* ══════ CATÁLOGO ══════ */}
        {tab === 'catalogo' && (
          <>
            <div className="section-header">
              <div><div className="section-title">Catálogo</div><div className="section-sub">Productos cotizados y listos para vender</div></div>
              <button className="btn btn-primary" onClick={abrirNuevoProducto}>+ Nuevo producto</button>
            </div>

            {/* Buscador */}
            <div className="mb1">
              <input type="text" placeholder="🔍 Buscar producto..." value={busqueda} onChange={e => setBusqueda(e.target.value)}
                style={{ maxWidth: 360 }} />
            </div>

            {/* Filtro categoría */}
            <div className="filter-row mb1">
              {['todos', ...todasCats].map(c => (
                <div key={c} className={`filter-chip${filtroCat === c ? ' on' : ''}`} onClick={() => setFiltroCat(c)}>
                  {c === 'todos' ? 'Todos' : c.charAt(0).toUpperCase() + c.slice(1)}
                </div>
              ))}
            </div>

            {loading ? <div className="empty"><div className="spinner" /></div> : (() => {
              const filtrados = catalogo
                .filter(p => filtroCat === 'todos' || p.categoria === filtroCat)
                .filter(p => !busqueda || p.nombre.toLowerCase().includes(busqueda.toLowerCase()) || p.notas?.toLowerCase().includes(busqueda.toLowerCase()));
              return filtrados.length === 0 ? (
                <div className="empty"><div className="empty-icon">📋</div>No hay productos{busqueda ? ` para "${busqueda}"` : ' en esta categoría'}.</div>
              ) : (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  {/* Header */}
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 60px 60px 90px 90px 72px', gap: 12, padding: '10px 16px', borderBottom: '0.5px solid var(--border)', background: 'var(--surface2)' }}>
                    {['Producto','Categoría','Gramos','Tiempo','Costo','Precio',''].map((h, i) => (
                      <div key={i} style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: i >= 2 ? 'right' : 'left' }}>{h}</div>
                    ))}
                  </div>
                  <div className="scrollable" style={{ maxHeight: 480 }}>
                    {filtrados.map((p, idx) => (
                      <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 60px 60px 90px 90px 72px', gap: 12, padding: '12px 16px', borderBottom: idx < filtrados.length - 1 ? '0.5px solid var(--border)' : 'none', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>{p.nombre}</div>
                          {p.notas && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{p.notas}</div>}
                        </div>
                        <div><span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'var(--surface2)', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{p.categoria}</span></div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 13, textAlign: 'right' }}>{p.gramos}g</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 13, textAlign: 'right' }}>{p.tiempo}h</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 13, textAlign: 'right', color: 'var(--danger)' }}>${Number(p.costo).toFixed(2)}</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 14, textAlign: 'right', color: 'var(--accent)', fontWeight: 700 }}>${Number(p.precio).toFixed(2)}</div>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button className="btn-icon" title="Editar" onClick={() => abrirEditarProducto(p)}>✏️</button>
                          <button className="btn-icon" title="Eliminar" onClick={() => eliminarProducto(p.id)}>✕</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </>
        )}

      </main>

      {/* MODAL NUEVA VENTA */}
      <div className={`modal-overlay${modalVenta ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setModalVenta(false); }}>
        <div className="modal">
          <div className="modal-title">Nueva venta</div>
          <div className="mb1"><label>Cliente</label><input type="text" value={vCliente} placeholder="Nombre del cliente" onChange={e => setVCliente(e.target.value)} /></div>
          <div className="mb1"><label>Detalle</label><textarea value={vDetalle} placeholder="Descripción…" onChange={e => setVDetalle(e.target.value)} /></div>
          <div className="mb1"><label>Precio ($)</label><div className="input-prefix"><span>$</span><input type="number" placeholder="0,00" inputMode="numeric" value={vPrecio || ''} min={0} step={0.01} onChange={e => setVPrecio(+e.target.value)} /></div></div>
          <div className="mb1"><label>Estado</label>
            <select value={vEstado} onChange={e => setVEstado(e.target.value as EstadoVenta)}>
              <option value="proceso">En proceso</option><option value="impreso">Impreso</option>
              <option value="entregado">Entregado</option><option value="pagado">Pagado</option>
            </select></div>
          <div className="mb1"><label>Fecha</label><input type="date" value={vFecha} onChange={e => setVFecha(e.target.value)} /></div>
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalVenta(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={guardarVenta} disabled={savingVenta}>{savingVenta ? 'Guardando...' : 'Guardar'}</button>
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
          <div className="mb1"><label>Monto ($)</label><div className="input-prefix"><span>$</span><input type="number" placeholder="0,00" inputMode="numeric" value={gMonto || ''} min={0} step={0.01} onChange={e => setGMonto(+e.target.value)} /></div></div>
          <div className="mb1"><label>Fecha</label><input type="date" value={gFecha} onChange={e => setGFecha(e.target.value)} /></div>
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalGasto(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={guardarGasto} disabled={savingGasto}>{savingGasto ? 'Guardando...' : 'Guardar'}</button>
          </div>
        </div>
      </div>

      {/* MODAL NUEVO/EDITAR PRODUCTO */}
      <div className={`modal-overlay${modalProducto ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setModalProducto(false); }}>
        <div className="modal">
          <div className="modal-title">{editandoId ? 'Editar producto' : 'Nuevo producto'}</div>
          <div className="mb1"><label>Nombre</label><input type="text" value={pNombre} placeholder="Ej: Soporte para celular" onChange={e => setPNombre(e.target.value)} /></div>
          <div className="mb1"><label>Categoría</label>
            <select value={pCat} onChange={e => setPCat(e.target.value)}>
                {todasCats.map(c => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                ))}
              </select>
          </div>
          {/* Agregar nueva categoría */}
          <div className="mb1">
            <label>Nueva categoría</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" value={nuevaCat} placeholder="Ej: miniaturas" onChange={e => setNuevaCat(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && agregarCategoria()} />
              <button className="btn btn-secondary btn-sm" style={{ whiteSpace: 'nowrap' }} onClick={agregarCategoria}>+ Agregar</button>
            </div>
            {catsExtra.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {catsExtra.map(c => (
                  <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--surface2)', borderRadius: 20, padding: '3px 10px', fontSize: 12 }}>
                    <span>{c.nombre.charAt(0).toUpperCase() + c.nombre.slice(1)}</span>
                    <button onClick={() => eliminarCategoria(c.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: 12, padding: 0, lineHeight: 1 }}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="grid-2" style={{ gap: '0.75rem' }}>
            <div><label>Gramos</label><input type="text" inputMode="decimal" value={pGramos || ''} placeholder="0" onChange={e => setPGramos(+e.target.value)} /></div>
            <div><label>Tiempo (horas)</label><input type="text" inputMode="decimal" value={pTiempo || ''} placeholder="0" onChange={e => setPTiempo(+e.target.value)} /></div>
            <div><label>Costo ($)</label><div className="input-prefix"><span>$</span><input type="text" inputMode="decimal" value={pCosto || ''} placeholder="0" onChange={e => setPCosto(+e.target.value)} /></div></div>
            <div><label>Precio venta ($)</label><div className="input-prefix"><span>$</span><input type="text" inputMode="decimal" value={pPrecio || ''} placeholder="0" onChange={e => setPPrecio(+e.target.value)} /></div></div>
          </div>
          <div className="mb1" style={{ marginTop: '0.75rem' }}><label>Notas (opcional)</label><textarea value={pNotas} placeholder="Descripción, materiales, variantes..." onChange={e => setPNotas(e.target.value)} /></div>
          {prodError && <div style={{ background: 'rgba(255,94,87,0.1)', border: '0.5px solid rgba(255,94,87,0.3)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', fontSize: 13, color: 'var(--danger)', marginBottom: '1rem' }}>{prodError}</div>}
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalProducto(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={guardarProducto} disabled={savingProd}>{savingProd ? 'Guardando...' : 'Guardar producto'}</button>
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
          <div className="mb1"><label>Nueva contraseña</label><input type="password" value={newPwd} placeholder="••••••••" onChange={e => setNewPwd(e.target.value)} /></div>
          <div className="sep" />
          <div className="flex">
            <button className="btn btn-secondary" onClick={() => setModalPwd(false)}>Cancelar</button>
            <button className="btn btn-primary ml-auto" onClick={cambiarPassword} disabled={savingPwd}>{savingPwd ? 'Guardando...' : 'Cambiar'}</button>
          </div>
        </div>
      </div>
    </>
  );
}
