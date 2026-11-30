/* Gestor-S — app principal */
(() => {
  'use strict';

  // ================= Constantes =================
  const ESTATUS = [
    { id: 'capturado', label: 'Capturado' },
    { id: 'curso', label: 'En curso' },
    { id: 'detenido', label: 'Detenido' },
    { id: 'terminado', label: 'Terminado' },
    { id: 'cancelado', label: 'Cancelado' }
  ];
  const ESTATUS_LABEL = Object.fromEntries(ESTATUS.map(e => [e.id, e.label]));
  const CERRADOS = ['terminado', 'cancelado'];
  const PRIORIDADES = [{ id: 'alta', label: 'Alta' }, { id: 'media', label: 'Media' }, { id: 'baja', label: 'Baja' }];
  const PRIORIDAD_LABEL = Object.fromEntries(PRIORIDADES.map(p => [p.id, p.label]));
  const THEMES = [
    { id: 'azul', label: 'Azul institucional', color: '#1f3a5f' },
    { id: 'guinda', label: 'Guinda', color: '#691c32' },
    { id: 'verde', label: 'Verde', color: '#1e5b4f' },
    { id: 'gris', label: 'Gris neutro', color: '#3f4752' },
    { id: 'oscuro', label: 'Modo oscuro', color: '#11161d' }
  ];
  const PALETTE = ['#2563eb', '#d97706', '#059669', '#db2777', '#7c3aed', '#0891b2', '#65a30d', '#ea580c', '#4f46e5', '#be123c'];
  const GRAY = '#94a3b8';
  const APP_VERSION = '20 · 30/11/2026';
  const DEFAULT_NAME = 'Gestor-S';
  const PREFS_KEY = 'panel.prefs';
  const LOCK_WHEN_HIDDEN_MS = 30 * 1000;
  const BACKUP_REMINDER_DAYS = 7;
  const SCHEMA = 3;
  const GOB = 'Gobierno del Estado';

  const DEPENDENCIAS = [
    'Presidencia Municipal',
    'Coordinación de Comunicación Social',
    'Coordinación de Participación Ciudadana',
    'Coordinación de Medio Ambiente y Protección Animal',
    'Coordinación de Relaciones Públicas',
    'Coordinación de Transparencia, Gobierno Abierto y Archivos',
    'Dirección de Desarrollo Económico y Competitividad',
    'Dirección de Desarrollo Humano y Educación',
    'Dirección de Desarrollo Rural',
    'Dirección de Desarrollo Urbano y Ecología',
    'Dirección de Mantenimiento Urbano',
    'Dirección de Obras Públicas',
    'Dirección de Planeación e Innovación Gubernamental',
    'Dirección de Seguridad Pública Municipal',
    'Dirección de Servicios Públicos Municipales',
    'Dirección del Órgano Interno de Control',
    'Oficialía Mayor',
    'Secretaría del H. Ayuntamiento',
    'Sindicatura',
    'Tesorería Municipal',
    'Consejo de Urbanización Municipal',
    'Desarrollo Integral de la Familia',
    'Instituto de Cultura del Municipio',
    'Instituto de Planeación Integral del Municipio de Chihuahua',
    'Instituto Municipal de Cultura Física y Deporte',
    'Instituto Municipal de las Mujeres',
    'Instituto Municipal de Pensiones',
    'Instituto Municipal de Prevención y Atención a la Salud',
    'Gobierno del Estado'
  ];
  const MEDIOS = ['Recorrido en colonia', 'Redes sociales oficiales', 'Atención directa en oficina', 'Llamada telefónica', 'Evento público'];
  const FUENTES = ['Alcalde', 'Despacho', 'Coordinación de Gobernanzas', 'Regidores', 'Diputados', 'Redes sociales'];
  const TIPOS = ['Servicios públicos', 'Obra pública', 'Seguridad', 'Desarrollo social', 'Apoyo económico', 'Trámite', 'Otro'];
  const MUNICIPIOS = ['Chihuahua', 'Aldama', 'Aquiles Serdán', 'Juárez', 'Cuauhtémoc', 'Delicias', 'Hidalgo del Parral'];

  // Versión anterior (para migrar sin perder lo que hayas agregado)
  const OLD_DEPENDENCIAS = ['Dirección de Obras Públicas', 'Dirección de Mantenimiento Urbano', 'Dirección de Servicios Públicos', 'Dirección de Seguridad Pública', 'Dirección de Desarrollo Humano y Educación', 'Dirección de Desarrollo Urbano y Ecología', 'DIF Municipal', 'Tesorería Municipal', 'Coordinación de Medio Ambiente y Protección Animal', 'Coordinación de Participación Ciudadana', 'Gobierno del Estado', 'Otra'];
  const OLD_FUENTE_A_MEDIO = { 'Recorrido': 'Recorrido en colonia', 'Presencial': 'Atención directa en oficina', 'Teléfono': 'Llamada telefónica', 'WhatsApp': 'Redes sociales oficiales', 'Web': 'Redes sociales oficiales' };

  function newData() {
    return {
      gestiones: [],
      eventos: [],
      directorio: [],
      config: {
        schema: SCHEMA,
        nextId: 1,
        nextEventoId: 1,
        nextContactoId: 1,
        autoLockMin: 5,
        lastBackup: null,
        catalogos: { dependencias: [...DEPENDENCIAS], responsables: [], medios: [...MEDIOS], fuentes: [...FUENTES], tipos: [...TIPOS], municipios: [...MUNICIPIOS] }
      }
    };
  }

  // ================= Estado =================
  let data = null;
  let lastActivity = Date.now();
  let hiddenAt = null;
  let failedAttempts = 0;
  let blockedUntil = 0;
  const ui = {
    section: 'dashboard',
    editingGestion: null,
    editingEvento: null,
    eventoLinks: new Set(),
    mapSelected: null,
    cal: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })(),
    selectedDay: null,
    donuts: {},
    carry: null,
    editingContacto: null
  };
  const cartoCache = {};

  // ================= Utilidades =================
  const $ = id => document.getElementById(id);
  const esc = v => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date()); // fecha local (no UTC)
  const fmtDate = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
  const longDate = s => {
    const [y, m, d] = s.split('-').map(Number);
    const t = new Date(y, m - 1, d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const money = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n) || 0);
  const dash = v => (v === null || v === undefined || v === '') ? '—' : v;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const isGob = d => norm(d) === norm(GOB);
  const isVencida = g => !!g.fechaLimite && g.fechaLimite < today() && !CERRADOS.includes(g.estatus);
  const CURP_RE = /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HMX][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d$/;

  function toast(msg, ms = 2600) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), ms);
  }

  function confirmBox(text, okLabel = 'Aceptar', danger = false) {
    return new Promise(resolve => {
      $('confirmText').textContent = text;
      const yes = $('confirmYes');
      yes.textContent = okLabel;
      yes.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
      openModal('confirmModal');
      const done = v => { closeModal('confirmModal'); yes.onclick = null; $('confirmNo').onclick = null; resolve(v); };
      yes.onclick = () => done(true);
      $('confirmNo').onclick = () => done(false);
    });
  }

  function passwordBox(text) {
    return new Promise(resolve => {
      $('confirmText').innerHTML = `${esc(text)}<input type="password" class="input" id="pwBoxInput" style="margin-top:12px" autocomplete="off">`;
      const yes = $('confirmYes');
      yes.textContent = 'Continuar';
      yes.className = 'btn btn-primary';
      openModal('confirmModal');
      setTimeout(() => $('pwBoxInput').focus(), 50);
      const done = v => { closeModal('confirmModal'); yes.onclick = null; $('confirmNo').onclick = null; resolve(v); };
      yes.onclick = () => done($('pwBoxInput').value);
      $('confirmNo').onclick = () => done(null);
    });
  }

  function textBox(text, value = '') {
    return new Promise(resolve => {
      $('confirmText').innerHTML = `${esc(text)}<input type="text" class="input" id="txtBoxInput" style="margin-top:12px" maxlength="60">`;
      $('txtBoxInput').value = value;
      const yes = $('confirmYes');
      yes.textContent = 'Guardar';
      yes.className = 'btn btn-primary';
      openModal('confirmModal');
      setTimeout(() => $('txtBoxInput').focus(), 50);
      const done = v => { closeModal('confirmModal'); yes.onclick = null; $('confirmNo').onclick = null; resolve(v); };
      yes.onclick = () => done($('txtBoxInput').value.trim());
      $('confirmNo').onclick = () => done(null);
    });
  }

  function openModal(id) { $(id).classList.add('open'); $(id).setAttribute('aria-hidden', 'false'); }
  function closeModal(id) { $(id).classList.remove('open'); $(id).setAttribute('aria-hidden', 'true'); }

  async function persist() {
    try { await Vault.save(data); }
    catch (e) { toast('No se pudo guardar. Revisa el espacio del iPad.', 4000); console.error(e); }
  }

  async function deliverFile(blob, filename) {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 3000);
    return true;
  }

  function readFileText(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsText(file);
    });
  }

  // Opciones de catálogo + valores ya usados que no estén en el catálogo
  function catalogOptions(name, field) {
    const base = data.config.catalogos[name] || [];
    const baseN = new Set(base.map(norm));
    const extra = [];
    if (field) data.gestiones.forEach(g => {
      const v = (g[field] || '').trim();
      if (v && !baseN.has(norm(v))) { baseN.add(norm(v)); extra.push(v); }
    });
    return [...base, ...extra.sort((a, b) => a.localeCompare(b, 'es'))];
  }
  function fillSelect(sel, options, { all, placeholder, value, extraFirst } = {}) {
    const cur = value !== undefined ? value : sel.value;
    let html = '';
    if (all) html += `<option value="">${esc(all)}</option>`;
    if (extraFirst) html += extraFirst.map(o => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');
    if (placeholder !== undefined) html += `<option value="">${esc(placeholder)}</option>`;
    const opts = [...options];
    const has = v => opts.some(o => (o.id || o) === v) || (extraFirst || []).some(o => o.id === v);
    if (cur && !has(cur)) opts.push(cur);
    html += opts.map(o => { const v = o.id || o, l = o.label || o; return `<option value="${esc(v)}">${esc(l)}</option>`; }).join('');
    sel.innerHTML = html;
    sel.value = cur || '';
  }
  function uniqueBy(field, normFn = norm) {
    const map = new Map();
    data.gestiones.forEach(g => {
      const v = (g[field] || '').trim();
      if (!v) return;
      const k = normFn(v);
      if (!map.has(k)) map.set(k, v);
    });
    return map; // clave normalizada → etiqueta
  }
  const uniqueColonias = () => [...uniqueBy('colonia', MapaGeo.normColonia).values()].sort((a, b) => a.localeCompare(b, 'es'));

  // Responsables: catálogo + los escritos en gestiones (agrupados sin importar mayúsculas/acentos)
  function responsablesMap() {
    const map = new Map();
    (data.directorio || []).forEach(c => { if ((c.nombre || '').trim()) map.set(norm(c.nombre), c.nombre.trim()); });
    (data.config.catalogos.responsables || []).forEach(r => { if (r.trim() && !map.has(norm(r))) map.set(norm(r), r.trim()); });
    uniqueBy('responsable').forEach((v, k) => { if (!map.has(k)) map.set(k, v); });
    return map;
  }

  // ================= Preferencias visibles (sin datos sensibles) =================
  function getPrefs() {
    try { return Object.assign({ nombre: DEFAULT_NAME, tema: 'azul' }, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); }
    catch (e) { return { nombre: DEFAULT_NAME, tema: 'azul' }; }
  }
  function setPrefs(p) { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); applyPrefs(); }
  function applyPrefs() {
    const p = getPrefs();
    const name = (p.nombre || '').trim() || DEFAULT_NAME;
    document.documentElement.dataset.theme = p.tema;
    document.querySelectorAll('[data-system-name]').forEach(el => { el.textContent = name; });
    document.title = name;
    const th = THEMES.find(t => t.id === p.tema) || THEMES[0];
    document.querySelector('meta[name="theme-color"]').setAttribute('content', th.color);
  }

  // ================= Bloqueo / acceso =================
  function showLock(mode) {
    $('lockScreen').classList.remove('hidden');
    $('app').classList.add('hidden');
    ['setupForm', 'restoreForm', 'unlockForm'].forEach(f => $(f).classList.add('hidden'));
    $(mode).classList.remove('hidden');
    $('lockError').textContent = '';
    const bio = mode === 'unlockForm' && Vault.bioEnabled();
    $('bioBtn').classList.toggle('hidden', !bio);
    $('bioOr').classList.toggle('hidden', !bio);
    if (!bio) { const first = $(mode).querySelector('input'); if (first) setTimeout(() => first.focus(), 100); }
  }

  function enterApp() {
    $('lockScreen').classList.add('hidden');
    $('app').classList.remove('hidden');
    ['setupPass', 'setupPass2', 'unlockPass', 'restorePass'].forEach(id => { $(id).value = ''; });
    lastActivity = Date.now();
    const migrated = migrate();
    if (migrated) persist();
    switchSection('dashboard');
    checkBackupReminder();
  }

  function lockNow() {
    Vault.lock();
    data = null;
    location.reload(); // borra de la memoria todo lo descifrado
  }

  function migrate() {
    const def = newData();
    data.gestiones = data.gestiones || [];
    data.eventos = data.eventos || [];
    data.directorio = data.directorio || [];
    data.config = Object.assign(def.config, data.config || {}, { schema: (data.config && data.config.schema) || 1 });
    const cat = data.config.catalogos = Object.assign({}, def.config.catalogos, data.config.catalogos || {});
    if (data.config.schema >= SCHEMA) return false;
    if (data.config.schema >= 2) { data.config.schema = SCHEMA; return true; }
    // Esquema 1 → 2
    const extraDeps = (cat.dependencias || []).filter(d => !OLD_DEPENDENCIAS.includes(d) && !DEPENDENCIAS.includes(d));
    cat.dependencias = [...DEPENDENCIAS, ...extraDeps];
    const oldFuentes = cat.fuentes || [];
    cat.medios = cat.medios && cat.medios.length ? cat.medios : [...MEDIOS];
    cat.fuentes = [...FUENTES, ...oldFuentes.filter(f => !(f in OLD_FUENTE_A_MEDIO) && !FUENTES.includes(f))];
    cat.responsables = cat.responsables || [];
    data.gestiones.forEach(g => {
      if (g.estatus === 'revision') g.estatus = 'curso';
      if (!ESTATUS_LABEL[g.estatus]) g.estatus = 'capturado';
      if (g.fuente && OLD_FUENTE_A_MEDIO[g.fuente]) { g.medio = OLD_FUENTE_A_MEDIO[g.fuente]; g.fuente = ''; }
    });
    data.config.schema = SCHEMA;
    return true;
  }

  async function handleSetup(e) {
    e.preventDefault();
    const p1 = $('setupPass').value, p2 = $('setupPass2').value;
    if (p1.length < 8) return ($('lockError').textContent = 'La contraseña debe tener al menos 8 caracteres.');
    if (p1 !== p2) return ($('lockError').textContent = 'Las contraseñas no coinciden.');
    $('lockError').textContent = 'Cifrando…';
    data = newData();
    await Vault.create(p1, data);
    enterApp();
    toast('Listo. Tus datos quedan cifrados en este iPad. Puedes activar la huella en Configuración.', 4500);
  }

  async function handleUnlock(e) {
    e.preventDefault();
    if (Date.now() < blockedUntil) {
      $('lockError').textContent = `Demasiados intentos. Espera ${Math.ceil((blockedUntil - Date.now()) / 1000)} segundos.`;
      return;
    }
    $('lockError').textContent = 'Verificando…';
    try {
      data = await Vault.unlock($('unlockPass').value);
      failedAttempts = 0;
      enterApp();
    } catch (err) {
      failedAttempts++;
      $('unlockPass').value = '';
      if (failedAttempts >= 5) {
        blockedUntil = Date.now() + 30000;
        failedAttempts = 0;
        $('lockError').textContent = 'Demasiados intentos. Espera 30 segundos.';
      } else {
        $('lockError').textContent = err.message === 'contrasena' ? 'Contraseña incorrecta.' : 'No se pudieron leer los datos.';
      }
    }
  }

  async function handleBioUnlock() {
    $('lockError').textContent = '';
    try {
      data = await Vault.unlockBio();
      enterApp();
    } catch (err) {
      $('lockError').textContent = err.name === 'NotAllowedError'
        ? 'No se confirmó la huella. Inténtalo otra vez o usa tu contraseña.'
        : 'No se pudo entrar con la huella. Usa tu contraseña.';
    }
  }

  async function handleRestore(e) {
    e.preventDefault();
    const file = $('restoreFile').files[0];
    const pass = $('restorePass').value;
    if (!file) return ($('lockError').textContent = 'Elige el archivo de respaldo.');
    $('lockError').textContent = 'Descifrando respaldo…';
    try {
      data = await Vault.readBackup(await readFileText(file), pass);
      migrate();
      await Vault.create(pass, data);
      enterApp();
      toast('Respaldo restaurado. Tu contraseña es la del respaldo.', 4000);
    } catch (err) {
      $('lockError').textContent = err.message === 'contrasena' ? 'La contraseña no corresponde a ese respaldo.' : 'Ese archivo no es un respaldo válido.';
    }
  }

  function setupAutoLock() {
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev =>
      document.addEventListener(ev, () => { lastActivity = Date.now(); }, { passive: true, capture: true }));
    setInterval(() => {
      if (!Vault.isOpen() || !data) return;
      const mins = Number(data.config.autoLockMin) || 5;
      if (Date.now() - lastActivity > mins * 60000) lockNow();
    }, 10000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        document.body.classList.add('privacy'); // oculta el contenido en el selector de apps
      } else {
        document.body.classList.remove('privacy');
        if (Vault.isOpen() && hiddenAt && Date.now() - hiddenAt > LOCK_WHEN_HIDDEN_MS) lockNow();
        hiddenAt = null;
      }
    });
  }

  // ================= Navegación =================
  const TITLES = { dashboard: 'Inicio', gestiones: 'Gestiones Ciudadanas', mapa: 'Mapa de Calor', eventos: 'Eventos y Agenda', directorio: 'Directorio de Enlaces', reportes: 'Reportes', config: 'Configuración' };
  const RENDER = () => ({ dashboard: renderDashboard, gestiones: renderGestiones, mapa: renderMapa, eventos: renderEventos, directorio: renderDirectorio, reportes: renderReportes, config: renderConfig });
  function switchSection(section) {
    ui.section = section;
    if (section !== 'config') applyPrefs(); // descarta la vista previa de tema no guardada
    document.querySelectorAll('#sidebarMenu li').forEach(li => li.classList.toggle('active', li.dataset.section === section));
    document.querySelectorAll('.section').forEach(s => s.classList.toggle('active', s.id === section));
    $('pageTitle').textContent = TITLES[section];
    closeSidebar();
    window.scrollTo(0, 0);
    refreshDatalists();
    RENDER()[section]();
  }
  function refreshCurrent() { refreshDatalists(); RENDER()[ui.section](); }
  function closeSidebar() { $('sidebar').classList.remove('open'); $('sidebarBackdrop').classList.remove('open'); }

  function refreshDatalists() {
    const opts = arr => arr.map(c => `<option value="${esc(c)}">`).join('');
    $('coloniasList').innerHTML = opts(uniqueColonias());
    $('seccionesList').innerHTML = opts([...new Set(data.gestiones.map(g => g.seccion).filter(Boolean))].sort((a, b) => Number(a) - Number(b)));
    $('responsablesList').innerHTML = opts([...responsablesMap().values()]);
    $('tiposList').innerHTML = opts(catalogOptions('tipos', 'tipo'));
    $('municipiosList').innerHTML = opts(catalogOptions('municipios', 'municipio'));
    const areas = new Map();
    [...data.gestiones, ...data.directorio].forEach(x => { if (x.area && !areas.has(norm(x.area))) areas.set(norm(x.area), x.area); });
    $('areasList').innerHTML = opts([...areas.values()].sort((a, b) => a.localeCompare(b, 'es')));
  }

  // ================= Inicio =================
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  const estColor = id => cssVar('--st-' + id);

  // ================= Dimensiones para agrupar (tablero, tablas dinámicas) =================
  const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DIM_FILTER = { estatus: 'dEstatus', responsable: 'dResponsable', dependencia: 'dDependencia', prioridad: 'dPrioridad', medio: 'dMedio', fuente: 'dFuente', colonia: 'dColonia' };
  function dimDefs() {
    const rmap = responsablesMap();
    const csm = colSecMap();
    const simple = (field, none) => ({ key: g => (g[field] || '').trim() || '~', label: (k, g) => k === '~' ? none : (g[field] || '').trim() });
    return {
      estatus: { name: 'Estado', key: g => g.estatus, label: k => ESTATUS_LABEL[k] || k, order: ESTATUS.map(e => e.id), color: k => estColor(k) },
      responsable: { name: 'Responsable', key: g => norm(g.responsable) || '~', label: (k, g) => k === '~' ? 'Sin asignar' : (rmap.get(k) || g.responsable) },
      dependencia: Object.assign({ name: 'Dependencia' }, simple('dependencia', 'Sin especificar')),
      prioridad: { name: 'Prioridad', key: g => g.prioridad || '~', label: k => PRIORIDAD_LABEL[k] || 'Sin especificar', order: ['alta', 'media', 'baja', '~'], color: k => ({ alta: '#b91c1c', media: '#d97706', baja: '#64748b' })[k] || GRAY },
      medio: Object.assign({ name: 'Medio de recepción' }, simple('medio', 'Sin especificar')),
      fuente: Object.assign({ name: 'Fuente de ingreso' }, simple('fuente', 'Sin especificar')),
      colonia: { name: 'Colonia', key: g => MapaGeo.normColonia(g.colonia) || '~', label: (k, g) => k === '~' ? 'Sin colonia' : g.colonia },
      zona: { name: 'Zona (código postal)', key: g => cpDe(g) || '~', label: k => k === '~' ? 'Sin zona' : 'CP ' + k },
      seccion: { name: 'Sección', key: g => seccionDe(g, csm).sec || '~', label: k => k === '~' ? 'Sin sección' : 'Sección ' + k, sortKey: true },
      tipo: Object.assign({ name: 'Tipo de apoyo' }, simple('tipo', 'Sin especificar')),
      municipio: { name: 'Municipio', key: g => norm(g.municipio) || '~', label: (k, g) => k === '~' ? 'Sin especificar' : g.municipio },
      mes: { name: 'Mes de ingreso', key: g => (g.fechaIngreso || '').slice(0, 7) || '~', label: k => { if (k === '~') return 'Sin fecha'; const [y, m] = k.split('-'); return `${MESES_CORTOS[Number(m) - 1]} ${y}`; }, sortKey: true },
    };
  }
  // Agrupa una lista por dimensión → [{ key, label, total, vencidas, monto, est, color }]
  function groupByDim(list, dimId, defs = dimDefs()) {
    const d = defs[dimId];
    const map = new Map();
    list.forEach(g => {
      const k = d.key(g);
      let grp = map.get(k);
      if (!grp) { grp = { key: k, label: d.label(k, g), total: 0, vencidas: 0, monto: 0, est: {} }; map.set(k, grp); }
      grp.total++;
      if (isVencida(g)) grp.vencidas++;
      grp.monto += Number(g.monto) || 0;
      grp.est[g.estatus] = (grp.est[g.estatus] || 0) + 1;
    });
    let arr = [...map.values()];
    if (d.order) arr.sort((a, b) => d.order.indexOf(a.key) - d.order.indexOf(b.key));
    else if (d.sortKey) arr.sort((a, b) => (a.key === '~') - (b.key === '~') || a.key.localeCompare(b.key, 'es', { numeric: true }));
    else arr.sort((a, b) => (a.key === '~') - (b.key === '~') || b.total - a.total);
    let ci = 0;
    arr.forEach(g => { g.color = g.key === '~' ? GRAY : d.color ? d.color(g.key) : PALETTE[ci++ % PALETTE.length]; });
    return arr;
  }
  function dimFilterSet(dim, key) {
    const id = DIM_FILTER[dim];
    if (!id || key === '__otros' || (key === '~' && dim !== 'responsable')) return;
    toggleDash(id, key);
  }

  function respGroups(list) {
    const names = responsablesMap();
    const groups = new Map();
    list.forEach(g => {
      const k = norm(g.responsable) || '~';
      const grp = groups.get(k) || { key: k, label: k === '~' ? 'Sin asignar' : (names.get(k) || g.responsable), total: 0, vencidas: 0, est: {} };
      grp.total++;
      if (isVencida(g)) grp.vencidas++;
      grp.est[g.estatus] = (grp.est[g.estatus] || 0) + 1;
      groups.set(k, grp);
    });
    const arr = [...groups.values()].sort((a, b) => (a.key === '~') - (b.key === '~') || b.total - a.total);
    let ci = 0;
    arr.forEach(gp => { gp.color = gp.key === '~' ? GRAY : PALETTE[ci++ % PALETTE.length]; });
    return arr;
  }

  const D_IDS = ['dDesde', 'dHasta', 'dEstatus', 'dResponsable', 'dDependencia', 'dPrioridad', 'dMedio', 'dFuente', 'dColonia'];
  const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ease = t => 1 - Math.pow(1 - t, 3);
  const ANIM_MS = 650;

  function dashFilters() {
    return {
      desde: $('dDesde').value, hasta: $('dHasta').value, estatus: $('dEstatus').value, responsable: $('dResponsable').value,
      dependencia: $('dDependencia').value, prioridad: $('dPrioridad').value, medio: $('dMedio').value, fuente: $('dFuente').value,
      colonia: $('dColonia').value
    };
  }
  function setupDashFilters() {
    fillSelect($('dEstatus'), ESTATUS, { all: 'Todos los estados', extraFirst: ESTADO_FILTER_EXTRA });
    fillSelect($('dResponsable'), respOptions(), { all: 'Todos los responsables' });
    fillSelect($('dDependencia'), catalogOptions('dependencias', 'dependencia'), { all: 'Todas las dependencias' });
    fillSelect($('dPrioridad'), PRIORIDADES, { all: 'Todas las prioridades' });
    fillSelect($('dMedio'), catalogOptions('medios', 'medio'), { all: 'Todos los medios' });
    fillSelect($('dFuente'), catalogOptions('fuentes', 'fuente'), { all: 'Todas las fuentes' });
    const col = [...uniqueBy('colonia', MapaGeo.normColonia)].map(([k, v]) => ({ id: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, 'es'));
    fillSelect($('dColonia'), col, { all: 'Todas las colonias' });
  }

  // Cambia un filtro del Inicio desde las gráficas (tocar otra vez lo quita)
  function toggleDash(id, value) {
    $(id).value = $(id).value === value ? '' : value;
    renderDashboard();
  }

  function animateNumber(el, to) {
    const from = Number(el.dataset.v || 0);
    el.dataset.v = to;
    if (REDUCED || from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = now => {
      if (Number(el.dataset.v) !== to) return;
      const t = Math.min(1, (now - t0) / ANIM_MS);
      el.textContent = Math.round(from + (to - from) * ease(t));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderDashboard() {
    setupDashFilters();
    const df = dashFilters();
    const L = applyFilters(data.gestiones, df);
    // Cada gráfica ignora su propio filtro para poder resaltar la parte elegida
    const Lc = applyFilters(data.gestiones, Object.assign({}, df, { estatus: df.estatus === 'vencidas' ? 'vencidas' : '' }));
    const Lr = applyFilters(data.gestiones, Object.assign({}, df, { responsable: '' }));
    const activos = Object.values(df).filter(Boolean).length;
    setFbarCount('dash', activos);
    $('dClear').classList.toggle('hidden', !activos);
    $('dSummary').textContent = activos
      ? `Mostrando ${L.length} de ${data.gestiones.length} gestiones con ${activos === 1 ? '1 filtro' : activos + ' filtros'}. Toca otra vez una parte de la gráfica para quitar su filtro.`
      : `Mostrando todas las gestiones (${data.gestiones.length}). Filtra aquí arriba o toca cualquier parte de las gráficas.`;

    // Tarjetas
    const Lk = applyFilters(data.gestiones, Object.assign({}, df, { estatus: '' }));
    const cards = [
      { key: '', label: 'Total de gestiones', n: Lk.length, sub: plural(Lk.filter(g => !CERRADOS.includes(g.estatus)).length, 'abierta'), c: 'var(--primary)' },
      { key: 'vencidas', label: 'Tareas vencidas', n: Lk.filter(isVencida).length, sub: 'Pasaron su fecha límite', c: 'var(--st-vencida)' },
      { key: 'curso', label: 'En curso', n: Lk.filter(g => g.estatus === 'curso').length, sub: plural(Lk.filter(g => g.estatus === 'curso' && isVencida(g)).length, 'vencida'), c: 'var(--st-curso)' },
      { key: 'terminado', label: 'Terminadas', n: Lk.filter(g => g.estatus === 'terminado').length, sub: `${Lk.length ? Math.round(Lk.filter(g => g.estatus === 'terminado').length / Lk.length * 100) : 0}% del total`, c: 'var(--st-terminado)' }
    ];
    const box = $('taskCards');
    if (!box.children.length || !box.querySelector('[data-card="terminado"]')) {
      box.innerHTML = cards.map(c => `<div class="card" style="--c:${c.c}" data-card="${c.key}"><div class="card-number" data-v="0">0</div><div class="card-title">${c.label}</div><div class="card-sub"></div></div>`).join('');
    }
    cards.forEach(c => {
      const el = box.querySelector(`[data-card="${c.key}"]`);
      animateNumber(el.querySelector('.card-number'), c.n);
      el.querySelector('.card-sub').textContent = c.sub;
      el.classList.toggle('selected', !!df.estatus && df.estatus === c.key);
    });

    // Dona por estado
    const estSlices = ESTATUS.map(e => ({ key: e.id, label: e.label, value: Lc.filter(g => g.estatus === e.id).length, color: estColor(e.id) }));
    renderChart('estado', estSlices, df.estatus !== 'vencidas' ? df.estatus : '');

    // Dona y barras por la dimensión elegida (responsable, dependencia…)
    const defs = dimDefs();
    const dim = dashDim('dim'), dim2 = dashDim('dim2');
    $('dDim').value = dim; $('dDim2').value = dim2;
    const without = d => applyFilters(data.gestiones, Object.assign({}, df, DIM_FILTER[d] ? { [{ dResponsable: 'responsable', dDependencia: 'dependencia', dPrioridad: 'prioridad', dMedio: 'medio', dFuente: 'fuente', dColonia: 'colonia' }[DIM_FILTER[d]]]: '' } : {}));
    const selOf = d => ({ responsable: df.responsable, dependencia: df.dependencia, prioridad: df.prioridad, medio: df.medio, fuente: df.fuente, colonia: df.colonia })[d] || '';
    const rg = groupByDim(without(dim), dim, defs);
    const named = rg.filter(r => r.key !== '~');
    const respSlices = named.slice(0, 9).map(r => ({ key: r.key, label: r.label, value: r.total, color: r.color }));
    if (named.length > 9) respSlices.push({ key: '__otros', label: `Otros (${named.length - 9})`, value: named.slice(9).reduce((a2, r) => a2 + r.total, 0), color: '#cbd5e1' });
    const sin = rg.find(r => r.key === '~');
    if (sin) respSlices.push({ key: '~', label: sin.label, value: sin.total, color: GRAY });
    ui.dimNow = dim;
    renderChart('resp', respSlices, selOf(dim));

    $('barLegend').innerHTML = ESTATUS.map(e => `<span><i style="background:${estColor(e.id)}"></i>${e.label}</span>`).join('');
    ui.dim2Now = dim2;
    renderRespBars(groupByDim(without(dim2), dim2, defs).slice(0, 20), selOf(dim2));

    // Zonas con más gestiones
    const zonas = new Map();
    L.forEach(g => {
      if (!g.colonia) return;
      const k = MapaGeo.normColonia(g.colonia);
      const z = zonas.get(k) || { key: k, label: g.colonia, count: 0 };
      z.count++;
      zonas.set(k, z);
    });
    renderHotList([...zonas.values()].sort((a, b) => b.count - a.count).slice(0, 8));

    const hoy = today();
    const proximos = data.eventos.filter(ev => ev.fecha && ev.fecha >= hoy)
      .sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))).slice(0, 5);
    $('dashAgenda').innerHTML = proximos.length ? proximos.map(agendaItem).join('') : '<li class="agenda-empty">No hay eventos próximos.</li>';

    const sinUb = L.filter(g => !g.colonia && !g.seccion).length;
    const n = $('noLocationNotice');
    if (sinUb) {
      n.innerHTML = `<span>📍 ${sinUb} ${sinUb === 1 ? 'gestión no tiene' : 'gestiones no tienen'} colonia ni sección, así que no aparecen en el mapa.</span><button class="btn btn-outline btn-sm" data-action="ver-sin-ubicacion">Ver</button>`;
      n.classList.remove('hidden');
    } else n.classList.add('hidden');
  }

  const ICON_BARS = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><rect x="2" y="3" width="11" height="3.2" rx="1.2"/><rect x="2" y="8.4" width="16" height="3.2" rx="1.2"/><rect x="2" y="13.8" width="7" height="3.2" rx="1.2"/></svg>';
  const ICON_DONUT = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3.4" aria-hidden="true"><path d="M10 3.3a6.7 6.7 0 1 1-6.4 4.6"/><path d="M4.6 5.2A6.7 6.7 0 0 1 8.2 3.5" opacity=".45"/></svg>';
  // ---- Exportar el tablero del Inicio a PDF (con los filtros puestos) ----
  function dashFiltersText() {
    const df = dashFilters();
    const lbl = id => { const o = $(id).selectedOptions[0]; return o ? o.textContent.replace('⚠ ', '') : ''; };
    const parts = [];
    if (df.desde || df.hasta) parts.push(`Ingreso: ${df.desde ? fmtDate(df.desde) : 'inicio'} a ${df.hasta ? fmtDate(df.hasta) : 'hoy'}`);
    [['estatus', 'Estado', 'dEstatus'], ['responsable', 'Responsable', 'dResponsable'], ['dependencia', 'Dependencia', 'dDependencia'], ['prioridad', 'Prioridad', 'dPrioridad'],
      ['medio', 'Medio', 'dMedio'], ['fuente', 'Fuente', 'dFuente'], ['colonia', 'Colonia', 'dColonia']].forEach(([k, t, id]) => { if (df[k]) parts.push(`${t}: ${lbl(id)}`); });
    return parts.length ? 'Filtros: ' + parts.join(' · ') : 'Sin filtros (todas las gestiones)';
  }

  async function exportDashboardPdf() {
    const L = applyFilters(data.gestiones, dashFilters());
    if (!L.length) return toast('No hay gestiones con estos filtros.');
    const cfg = { title: 'Tablero de gestiones', orient: 'h', chart: 'donut', parts: ['kpis', 'estado', 'responsable', 'respEstado', 'zonas', 'eventos'], cols: [] };
    const blob = buildReportPdf(L, cfg, { filtersText: dashFiltersText() });
    await deliverFile(blob, `tablero-${today()}.pdf`);
  }

  // Cada gráfica puede verse en círculo o en barras (se recuerda la elección)
  function chartMode(kind) { return ((getPrefs().charts || {})[kind]) || 'donut'; }
  function setChartMode(kind, mode) {
    const p = getPrefs();
    p.charts = Object.assign({}, p.charts, { [kind]: mode });
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    renderDashboard();
  }
  function renderChart(kind, slices, selected) {
    const mode = chartMode(kind);
    const ids = kind === 'estado' ? { wrap: 'wrapEstado', bars: 'barsEstado', canvas: 'donutEstado', legend: 'legendEstado', k: 'estado', attr: 'est' }
      : { wrap: 'wrapResp', bars: 'barsResp', canvas: 'donutResp', legend: 'legendResp', k: 'responsable', attr: 'resp' };
    const tg = document.querySelector(`.icon-toggle[data-chart="${kind}"]`);
    if (tg) {
      const next = mode === 'donut' ? 'bars' : 'donut';
      tg.innerHTML = next === 'bars' ? ICON_BARS : ICON_DONUT;
      tg.title = next === 'bars' ? 'Ver en barras' : 'Ver en círculo';
      tg.setAttribute('aria-label', tg.title);
      tg.dataset.next = next;
    }
    $(ids.wrap).classList.toggle('hidden', mode !== 'donut');
    $(ids.bars).classList.toggle('hidden', mode !== 'bars');
    if (mode === 'donut') drawDonut(ids.canvas, ids.legend, slices, ids.k, selected);
    else { if (ui.donuts[ids.canvas]) ui.donuts[ids.canvas].prev = {}; renderSimpleBars(ids.bars, slices, selected, ids.attr); }
  }
  function renderSimpleBars(id, slices, selected, attr) {
    const box = $(id);
    const total = slices.reduce((a, x) => a + x.value, 0);
    if (!total) { box.innerHTML = '<p class="agenda-empty">Sin datos con estos filtros.</p>'; return; }
    const emp = box.querySelector('.agenda-empty');
    if (emp) emp.remove();
    const max = Math.max(1, ...slices.map(x => x.value));
    const existing = new Map([...box.querySelectorAll('.hb-row')].map(el => [el.dataset.k, el]));
    slices.forEach(sl => {
      let el = existing.get(sl.key);
      if (!el) {
        el = document.createElement('div');
        el.className = 'hb-row';
        el.dataset.k = sl.key;
        el.setAttribute('data-' + attr, sl.key);
        el.innerHTML = '<span class="hb-name"></span><div class="hb-track"><div class="hb-fill"></div></div><span class="hb-val"></span>';
      }
      existing.delete(sl.key);
      box.appendChild(el);
      el.querySelector('.hb-name').textContent = sl.label;
      el.querySelector('.hb-name').title = sl.label;
      el.classList.toggle('selected', !!selected && selected === sl.key);
      el.classList.toggle('faded', !!selected && selected !== sl.key);
      el.querySelector('.hb-val').innerHTML = `${sl.value} <small>${Math.round((sl.value / total) * 100)}%</small>`;
      const fill = el.querySelector('.hb-fill');
      fill.style.background = sl.color;
      void el.offsetWidth;
      fill.style.width = `${(sl.value / max) * 100}%`;
    });
    existing.forEach(el => el.remove());
  }

  // Barras que crecen o se encogen con animación (se reutilizan las filas)
  function dashDim(k) { return (getPrefs().dash || {})[k] || 'responsable'; }
  function setDashPref(k, v) {
    const p = getPrefs();
    p.dash = Object.assign({}, p.dash, { [k]: v });
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  }

  function renderRespBars(rg, selected) {
    const box = $('respBars');
    const empty = box.querySelector('.agenda-empty');
    if (!rg.length) { box.innerHTML = '<p class="agenda-empty">Sin gestiones con estos filtros.</p>'; return; }
    if (empty) empty.remove();
    const maxT = Math.max(1, ...rg.map(r => r.total));
    const existing = new Map([...box.querySelectorAll('.bar-row')].map(el => [el.dataset.resp, el]));
    rg.forEach(r => {
      let el = existing.get(r.key);
      if (!el) {
        el = document.createElement('div');
        el.className = 'bar-row';
        el.dataset.resp = r.key;
        el.innerHTML = `<span class="bar-name"></span><div class="bar-track" style="width:0%">${ESTATUS.map(e => `<div data-e="${e.id}" style="width:0%"></div>`).join('')}</div><span class="bar-total"></span>`;
      }
      existing.delete(r.key);
      box.appendChild(el);
      const nm = el.querySelector('.bar-name');
      nm.textContent = r.label; nm.title = r.label;
      el.classList.toggle('selected', selected === r.key);
      el.classList.toggle('faded', !!selected && selected !== r.key);
      el.querySelector('.bar-total').innerHTML = `${r.total}${r.vencidas ? `<small>${plural(r.vencidas, 'vencida')}</small>` : ''}`;
      void el.offsetWidth; // para que la transición arranque desde el valor anterior
      el.querySelector('.bar-track').style.width = `${Math.max(8, (r.total / maxT) * 100)}%`;
      ESTATUS.forEach(e => {
        const seg = el.querySelector(`[data-e="${e.id}"]`);
        seg.style.background = estColor(e.id);
        seg.style.width = `${((r.est[e.id] || 0) / r.total) * 100}%`;
        seg.title = `${e.label}: ${r.est[e.id] || 0}`;
      });
    });
    existing.forEach(el => el.remove());
  }

  function renderHotList(zt) {
    const box = $('hotList');
    if (!zt.length) { box.innerHTML = '<li class="agenda-empty" style="cursor:default">Sin gestiones con colonia para estos filtros.</li>'; return; }
    const empty = box.querySelector('.agenda-empty');
    if (empty) empty.remove();
    const zmax = zt[0].count;
    const existing = new Map([...box.querySelectorAll('li[data-colonia]')].map(el => [el.dataset.colonia, el]));
    zt.forEach(z => {
      let el = existing.get(z.key);
      if (!el) {
        el = document.createElement('li');
        el.dataset.colonia = z.key;
        el.innerHTML = '<span class="dot"></span><span class="hot-name"><span class="hot-label"></span><div class="hot-bar" style="width:0%"></div></span><span class="hot-count" data-v="0">0</span>';
      }
      existing.delete(z.key);
      box.appendChild(el);
      el.querySelector('.hot-label').textContent = z.label;
      void el.offsetWidth;
      el.querySelector('.hot-bar').style.width = `${Math.max(6, (z.count / zmax) * 100)}%`;
      animateNumber(el.querySelector('.hot-count'), z.count);
    });
    existing.forEach(el => el.remove());
  }

  // Dona animada: las partes giran y cambian de tamaño hacia los nuevos valores
  function drawDonut(canvasId, legendId, slices, kind, selected) {
    const st = ui.donuts[canvasId] || (ui.donuts[canvasId] = { prev: {}, colors: {}, token: 0 });
    const from = st.prev;
    const target = {};
    slices.forEach(s => { target[s.key] = s.value; st.colors[s.key] = s.color; });
    const all = [...slices];
    Object.keys(from).forEach(k => { if (!(k in target) && from[k]) all.push({ key: k, value: 0, color: st.colors[k] || GRAY }); });
    st.prev = target;
    const token = ++st.token;

    const canvas = $(canvasId);
    const dpr = window.devicePixelRatio || 1;
    const size = canvas.clientWidth || 210;
    canvas.width = size * dpr; canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = size / 2, cy = size / 2, R = size / 2 - 10, r = R * 0.6;
    const surface = cssVar('--surface'), surface2 = cssVar('--surface-2'), text = cssVar('--text'), muted = cssVar('--muted');

    const paint = p => {
      const vals = all.map(s => ({ s, v: (from[s.key] || 0) + ((target[s.key] || 0) - (from[s.key] || 0)) * p }));
      const total = vals.reduce((a, x) => a + x.v, 0);
      ctx.clearRect(0, 0, size, size);
      if (total < 0.001) {
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
        ctx.fillStyle = surface2; ctx.fill();
        ctx.fillStyle = muted; ctx.font = '14px -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('Sin datos', cx, cy);
        return [];
      }
      const hits = [];
      let a = -Math.PI / 2;
      vals.forEach(({ s, v }) => {
        if (v <= 0) return;
        const da = (v / total) * Math.PI * 2;
        const isSel = selected && s.key === selected;
        const off = isSel ? 7 * p : 0; // la parte elegida sale un poco
        const mid = a + da / 2;
        const ox = Math.cos(mid) * off, oy = Math.sin(mid) * off;
        ctx.globalAlpha = selected && !isSel ? 0.28 : 1;
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, R, a, a + da); ctx.arc(cx + ox, cy + oy, r, a + da, a, true); ctx.closePath();
        ctx.fillStyle = s.color; ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = surface; ctx.lineWidth = 2; ctx.stroke();
        hits.push({ key: s.key, a0: a, a1: a + da });
        a += da;
      });
      const center = selected ? (target[selected] || 0) : Math.round(total);
      ctx.fillStyle = text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 30px -apple-system, sans-serif'; ctx.fillText(String(Math.round(selected ? (from[selected] || 0) + (center - (from[selected] || 0)) * p : total)), cx, cy - 8);
      ctx.fillStyle = muted; ctx.font = '13px -apple-system, sans-serif'; ctx.fillText(selected ? 'seleccionadas' : 'gestiones', cx, cy + 16);
      return hits;
    };

    const finalize = () => { st.hits = paint(1); };
    if (REDUCED) finalize();
    else {
      const t0 = performance.now();
      const step = now => {
        if (st.token !== token) return;
        const t = Math.min(1, (now - t0) / ANIM_MS);
        st.hits = paint(ease(t));
        if (t < 1) requestAnimationFrame(step);
      };
      st.hits = paint(0);
      requestAnimationFrame(step);
    }
    Object.assign(st, { cx, cy, R: R + 8, r, kind });

    const total = slices.reduce((s, x) => s + x.value, 0);
    $(legendId).innerHTML = slices.map(s => `
      <li data-${kind === 'estado' ? 'est' : 'resp'}="${esc(s.key)}" class="${selected === s.key ? 'selected' : ''}${selected && selected !== s.key ? ' faded' : ''}">
        <span class="sw" style="background:${s.color}"></span><span class="lb">${esc(s.label)}</span>
        <span class="ct">${s.value}</span><span class="pc">${total ? Math.round((s.value / total) * 100) : 0}%</span></li>`).join('');
  }

  function donutClick(canvasId, e) {
    const d = ui.donuts[canvasId];
    if (!d || !d.hits) return;
    const rect = $(canvasId).getBoundingClientRect();
    const x = e.clientX - rect.left - d.cx, y = e.clientY - rect.top - d.cy;
    const dist = Math.hypot(x, y);
    if (dist < d.r || dist > d.R) return;
    let ang = Math.atan2(y, x);
    if (ang < -Math.PI / 2) ang += Math.PI * 2;
    const h = d.hits.find(s => ang >= s.a0 && ang < s.a1);
    if (!h) return;
    if (d.kind === 'estado') toggleDash('dEstatus', h.key);
    else dimFilterSet(ui.dimNow, h.key);
  }

  function goGestiones(f) {
    // Lleva también los filtros que estén puestos en el Inicio
    const df = ui.section === 'dashboard' ? dashFilters() : {};
    setupGestionFilters();
    $('gFilterEstatus').value = f.estatus !== undefined ? f.estatus : (df.estatus || '');
    const resp = f.responsable && f.responsable !== '__otros' ? f.responsable : (df.responsable || '');
    $('gFilterResponsable').value = resp;
    $('gFilterDependencia').value = df.dependencia || '';
    $('gFilterPrioridad').value = df.prioridad || '';
    const carry = {};
    ['desde', 'hasta', 'medio', 'fuente', 'colonia'].forEach(k => { if (df[k]) carry[k] = df[k]; });
    ui.carry = Object.keys(carry).length ? carry : null;
    $('gFilterSinUbicacion').checked = !!f.sinUbicacion;
    $('gSearch').value = '';
    switchSection('gestiones');
  }

  function agendaItem(ev) {
    const n = (ev.gestiones || []).length;
    return `<li data-evento="${ev.id}">
      <div class="ag-date">${esc(longDate(ev.fecha))}${ev.hora ? ' · ' + esc(ev.hora) : ''}</div>
      <div class="ag-title">${esc(ev.titulo || 'Evento sin título')}</div>
      <div class="ag-meta">${[ev.colonia, ev.lugar].filter(Boolean).map(esc).join(' · ')}${n ? ` · ${n} ${n === 1 ? 'gestión vinculada' : 'gestiones vinculadas'}` : ''}</div>
    </li>`;
  }

  // ================= Filtros compartidos =================
  const ESTADO_FILTER_EXTRA = [{ id: 'vencidas', label: '⚠ Vencidas' }];
  function applyFilters(list, f) {
    return list.filter(g => {
      if (f.estatus === 'vencidas') { if (!isVencida(g)) return false; }
      else if (f.estatus && g.estatus !== f.estatus) return false;
      if (f.responsable && (norm(g.responsable) || '~') !== f.responsable) return false;
      if (f.prioridad && g.prioridad !== f.prioridad) return false;
      if (f.medio && g.medio !== f.medio) return false;
      if (f.fuente && g.fuente !== f.fuente) return false;
      if (f.dependencia && g.dependencia !== f.dependencia) return false;
      if (f.municipio && norm(g.municipio) !== f.municipio) return false;
      if (f.colonia && MapaGeo.normColonia(g.colonia) !== f.colonia) return false;
      if (f.desde && (g.fechaIngreso || '') < f.desde) return false;
      if (f.hasta && (g.fechaIngreso || '') > f.hasta) return false;
      return true;
    });
  }
  function respOptions() {
    const opts = [...responsablesMap()].map(([k, v]) => ({ id: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, 'es'));
    opts.push({ id: '~', label: 'Sin asignar' });
    return opts;
  }

  // ================= Gestiones =================
  function setupGestionFilters() {
    fillSelect($('gFilterEstatus'), ESTATUS, { all: 'Todos los estados', extraFirst: ESTADO_FILTER_EXTRA });
    fillSelect($('gFilterResponsable'), respOptions(), { all: 'Todos los responsables' });
    fillSelect($('gFilterDependencia'), catalogOptions('dependencias', 'dependencia'), { all: 'Todas las dependencias' });
    fillSelect($('gFilterPrioridad'), PRIORIDADES, { all: 'Todas las prioridades' });
  }

  function prioridadBadge(p) { return p ? `<span class="badge pr-${esc(p)}">${esc(PRIORIDAD_LABEL[p] || p)}</span>` : '—'; }
  function fechasCell(g) {
    const lim = g.fechaLimite ? `<br><span class="muted">Límite ${fmtDate(g.fechaLimite)}</span>` : '';
    return `${fmtDate(g.fechaIngreso)}${lim}`;
  }
  function estadoCell(g) {
    return `<select class="status-select st-${esc(g.estatus)}" data-status-id="${g.id}" aria-label="Estado de la gestión ${g.id}">
      ${ESTATUS.map(e => `<option value="${e.id}"${e.id === g.estatus ? ' selected' : ''}>${e.label}</option>`).join('')}
    </select>${isVencida(g) ? '<span class="badge badge-vencida">Vencida</span>' : ''}`;
  }

  function renderGestiones() {
    setupGestionFilters();
    const q = norm($('gSearch').value);
    const f = { estatus: $('gFilterEstatus').value, responsable: $('gFilterResponsable').value, dependencia: $('gFilterDependencia').value, prioridad: $('gFilterPrioridad').value };
    const sinUb = $('gFilterSinUbicacion').checked;
    setFbarCount('gestiones', Object.values(f).filter(Boolean).length + (q ? 1 : 0) + (sinUb ? 1 : 0) + (ui.carry ? Object.keys(ui.carry).length : 0));
    if (ui.carry) Object.assign(f, ui.carry);
    const cb = $('gCarry');
    if (ui.carry) {
      const c = ui.carry, parts = [];
      if (c.desde || c.hasta) parts.push(`Ingreso ${c.desde ? fmtDate(c.desde) : '…'} a ${c.hasta ? fmtDate(c.hasta) : '…'}`);
      if (c.medio) parts.push('Medio: ' + c.medio);
      if (c.fuente) parts.push('Fuente: ' + c.fuente);
      if (c.colonia) parts.push('Colonia: ' + (uniqueBy('colonia', MapaGeo.normColonia).get(c.colonia) || c.colonia));
      cb.innerHTML = `<span>Filtros del Inicio: ${esc(parts.join(' · '))}</span><button class="btn btn-outline btn-sm" data-action="clear-carry">✕ Quitar</button>`;
      cb.classList.remove('hidden');
    } else cb.classList.add('hidden');
    const list = applyFilters(data.gestiones, f).filter(g => {
      if (sinUb && (g.colonia || g.seccion)) return false;
      if (q) {
        const hay = norm([g.id, '#' + g.id, g.solicitante, g.curp, g.telefono, g.responsable, g.calle, g.numero, g.cp, g.colonia, g.seccion, g.municipio, g.dependencia, g.area, g.tipo, g.medio, g.fuente, g.descripcion, g.observaciones].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.id - a.id);

    $('gTableBody').innerHTML = list.length ? list.map(g => `
      <tr data-id="${g.id}">
        <td class="folio">#${g.id}</td>
        <td>${esc(dash(g.solicitante))}${g.tipo ? `<br><span class="muted">${esc(g.tipo)}</span>` : ''}</td>
        <td>${esc(dash(g.responsable))}</td>
        <td>${esc(dash(g.dependencia))}${g.area ? `<br><span class="muted">${esc(g.area)}</span>` : ''}</td>
        <td>${prioridadBadge(g.prioridad)}</td>
        <td>${esc(dash(g.colonia))}${g.calle ? `<br><span class="muted">${esc([g.calle, g.numero].filter(Boolean).join(' '))}</span>` : ''}${g.seccion ? `<br><span class="muted">Secc. ${esc(g.seccion)}</span>` : ''}</td>
        <td data-estado-cell>${estadoCell(g)}</td>
        <td class="nowrap">${fechasCell(g)}</td>
      </tr>`).join('') : `<tr><td colspan="8" class="empty">${data.gestiones.length ? 'Ninguna gestión coincide con los filtros.' : 'Aún no hay gestiones. Toca “Nueva gestión” para capturar la primera.'}</td></tr>`;
    $('gCount').textContent = `${list.length} de ${data.gestiones.length} gestiones`;
  }

  async function changeStatus(id, estatus, selectEl) {
    const g = data.gestiones.find(x => x.id === id);
    if (!g) return;
    g.estatus = estatus;
    g.fechaActualizacion = today();
    await persist();
    const cell = selectEl && selectEl.closest('[data-estado-cell]');
    if (cell) cell.innerHTML = estadoCell(g);
    toast(`Folio #${id}: ${ESTATUS_LABEL[estatus]}`);
  }

  async function deleteGestion(id) {
    const ok = await confirmBox(`¿Eliminar la gestión #${id}? Esta acción no se puede deshacer.`, 'Eliminar', true);
    if (!ok) return;
    closeModal('gestionModal');
    ui.editingGestion = null;
    data.gestiones = data.gestiones.filter(g => g.id !== id);
    data.eventos.forEach(ev => { ev.gestiones = (ev.gestiones || []).filter(x => x !== id); });
    await persist();
    refreshCurrent();
    toast(`Gestión #${id} eliminada`);
  }

  function checkCurp() {
    const v = $('fCurp').value.toUpperCase().replace(/\s/g, '');
    $('fCurp').value = v;
    $('curpHint').textContent = v && !CURP_RE.test(v) ? (v.length < 18 ? `Faltan ${18 - v.length} caracteres.` : 'Revisa la CURP, el formato no parece correcto.') : '';
  }

  function openGestionModal(g = null, preset = {}) {
    ui.editingGestion = g;
    const src = g || Object.assign({ estatus: 'capturado', municipio: (data.config.catalogos.municipios || [])[0] || '', fechaIngreso: today() }, preset);
    fillSelect($('fMedio'), catalogOptions('medios', 'medio'), { placeholder: 'Sin especificar', value: src.medio || '' });
    fillSelect($('fPrioridad'), PRIORIDADES, { placeholder: 'Sin especificar', value: src.prioridad || '' });
    fillSelect($('fDependencia'), catalogOptions('dependencias', 'dependencia'), { placeholder: 'Sin especificar', value: src.dependencia || '' });
    fillSelect($('fFuente'), catalogOptions('fuentes', 'fuente'), { placeholder: 'Sin especificar', value: src.fuente || '' });
    fillSelect($('fEstatus'), ESTATUS, { value: src.estatus || 'capturado' });
    const set = (id, v) => { $(id).value = v || ''; };
    set('fResponsable', src.responsable); set('fSolicitante', src.solicitante); set('fCurp', src.curp);
    set('fCalle', src.calle); set('fNumero', src.numero); set('fCp', src.cp);
    $('fCp').dataset.auto = src.cp ? '' : '1';
    set('fColonia', src.colonia); set('fSeccion', src.seccion); set('fMunicipio', src.municipio); set('fTelefono', src.telefono);
    set('fTipo', src.tipo); set('fMonto', src.monto || ''); set('fDescripcion', src.descripcion);
    set('fPrimerContacto', src.primerContacto); set('fFechaLimite', src.fechaLimite); set('fObservaciones', src.observaciones);
    set('fArea', src.area);
    showColHint(src.colonia);
    toggleArea('fDependencia', 'fAreaGroup');
    showRespHint(findContacto(src.responsable), false);
    if (ui.respCombo) ui.respCombo.sync();
    $('fFechaIngreso').value = src.fechaIngreso || today();
    $('fFechaAct').value = g ? fmtDate(g.fechaActualizacion) : 'Se asigna al guardar';
    checkCurp();
    $('gModalTitle').textContent = g ? `Gestión #${g.id}` : `Nueva gestión · Folio #${data.config.nextId}`;
    $('gScheduleBtn').classList.toggle('hidden', !g);
    $('gDeleteBtn').classList.toggle('hidden', !g);

    const linked = g ? data.eventos.filter(ev => (ev.gestiones || []).includes(g.id)) : [];
    const box = $('gLinkedEvents');
    if (linked.length) {
      box.innerHTML = '<h4>Eventos vinculados</h4>' + linked.map(ev => `<span class="chip" data-evento="${ev.id}">📅 ${esc(fmtDate(ev.fecha))} · ${esc(ev.titulo || 'Evento')}</span>`).join('');
      box.classList.remove('hidden');
    } else box.classList.add('hidden');
    openModal('gestionModal');
    $('gestionModal').scrollTop = 0;
  }

  async function saveGestion(e) {
    e.preventDefault();
    const v = id => $(id).value.trim();
    const montoRaw = $('fMonto').value;
    const form = {
      responsable: v('fResponsable'), solicitante: v('fSolicitante'), curp: v('fCurp').toUpperCase(),
      calle: v('fCalle'), numero: v('fNumero'), cp: MapaGeo.normCp(v('fCp')),
      colonia: v('fColonia'), seccion: v('fSeccion'), municipio: v('fMunicipio'), telefono: v('fTelefono'),
      medio: $('fMedio').value, fechaIngreso: $('fFechaIngreso').value || today(),
      tipo: v('fTipo'), monto: montoRaw === '' ? 0 : Math.max(0, parseFloat(montoRaw) || 0), descripcion: v('fDescripcion'),
      prioridad: $('fPrioridad').value, dependencia: $('fDependencia').value, fuente: $('fFuente').value,
      primerContacto: $('fPrimerContacto').value, estatus: $('fEstatus').value || 'capturado',
      fechaLimite: $('fFechaLimite').value, observaciones: v('fObservaciones'),
      area: isGob($('fDependencia').value) ? v('fArea') : ''
    };
    // Unifica cómo se escribe el responsable (mismo nombre que en el catálogo)
    const rn = responsablesMap().get(norm(form.responsable));
    if (rn) form.responsable = rn;
    const llenos = ['responsable', 'solicitante', 'curp', 'calle', 'numero', 'cp', 'colonia', 'seccion', 'telefono', 'medio', 'tipo', 'monto', 'descripcion', 'prioridad', 'dependencia', 'fuente', 'primerContacto', 'fechaLimite', 'observaciones', 'area'].some(k => form[k]);
    if (!llenos && !ui.editingGestion) {
      const ok = await confirmBox('No llenaste ningún dato. ¿Guardar la gestión vacía de todos modos?', 'Guardar vacía');
      if (!ok) return;
    }
    form.fechaActualizacion = today();
    let id;
    if (ui.editingGestion) { Object.assign(ui.editingGestion, form); id = ui.editingGestion.id; }
    else { id = data.config.nextId++; data.gestiones.push(Object.assign({ id }, form)); }
    await persist();
    closeModal('gestionModal');
    ui.editingGestion = null;
    refreshCurrent();
    toast(`Gestión #${id} guardada`);
  }


  // ================= Responsable ↔ Directorio =================
  function findContacto(name) {
    const k = norm(name);
    return k ? (data.directorio || []).find(c => norm(c.nombre) === k) || null : null;
  }
  function ensureOption(sel, value) {
    if (value && ![...sel.options].some(o => o.value === value)) {
      const o = document.createElement('option');
      o.value = value; o.textContent = value;
      sel.appendChild(o);
    }
  }
  function toggleArea(selId, groupId) {
    $(groupId).classList.toggle('hidden', !isGob($(selId).value));
  }
  function showRespHint(c, filled) {
    const h = $('respHint');
    if (!c) { h.textContent = ''; return; }
    const parts = [];
    if (c.telefono) parts.push('📞 ' + c.telefono);
    if (c.extension) parts.push('Ext. ' + c.extension);
    if (filled && c.dependencia) parts.push('dependencia llenada automáticamente');
    else if (c.dependencia) parts.push('Enlace de ' + c.dependencia);
    h.textContent = parts.join(' · ');
  }
  // Al elegir un responsable del directorio se llena su dependencia (y área)
  function applyResponsable(name) {
    const c = findContacto(name);
    if (c) {
      $('fResponsable').value = c.nombre;
      if (c.dependencia) {
        ensureOption($('fDependencia'), c.dependencia);
        $('fDependencia').value = c.dependencia;
      }
      toggleArea('fDependencia', 'fAreaGroup');
      if (c.area && isGob(c.dependencia)) $('fArea').value = c.area;
    }
    showRespHint(c, !!(c && c.dependencia));
  }
  function showColHint(name) {
    const h = $('colHint');
    if (!name || !name.trim()) { h.textContent = ''; h.classList.add('ok'); return; }
    const cp = cpDeColonia(name);
    h.classList.toggle('ok', !!cp);
    h.textContent = cp ? `📍 Se ubicará en el mapa en la zona CP ${cp}` : 'No está en el catálogo de colonias; podrás ubicarla en el mapa una sola vez.';
  }
  function coloniaSuggestions() {
    const out = [], seen = new Set();
    (coloniasCat || []).forEach(c => { if (!seen.has(c.k + c.cp)) { seen.add(c.k + c.cp); out.push({ value: c.n, label: c.n, sub: `CP ${c.cp} · ${c.t}` }); } });
    const names = new Set((coloniasCat || []).map(c => c.k));
    uniqueBy('colonia', MapaGeo.normColonia).forEach((v, k) => { if (!names.has(k)) out.push({ value: v, label: v, sub: 'Usada en tus gestiones' }); });
    return out;
  }

  function responsableSuggestions() {
    const out = [], seen = new Set();
    (data.directorio || []).slice().sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es')).forEach(c => {
      if (!c.nombre || seen.has(norm(c.nombre))) return;
      seen.add(norm(c.nombre));
      out.push({ value: c.nombre, label: c.nombre, sub: [c.dependencia, c.area].filter(Boolean).join(' · ') || c.cargo || '' });
    });
    responsablesMap().forEach((v, k) => { if (!seen.has(k)) { seen.add(k); out.push({ value: v, label: v, sub: 'Nombre agregado a mano' }); } });
    return out;
  }

  // ================= Directorio =================
  function setupDirFilters() {
    const deps = [...new Set([...(data.config.catalogos.dependencias || []), ...data.directorio.map(c => c.dependencia).filter(Boolean)])];
    fillSelect($('dirDependencia'), deps, { all: 'Todas las dependencias' });
  }
  const telHref = t => 'tel:' + String(t || '').replace(/[^\d+]/g, '');
  function waHref(t) {
    let d = String(t || '').replace(/\D/g, '');
    if (d.length === 10) d = '52' + d;
    return d.length >= 12 ? 'https://wa.me/' + d : '';
  }
  function renderDirectorio() {
    setupDirFilters();
    const q = norm($('dirSearch').value);
    const fd = $('dirDependencia').value;
    setFbarCount('dir', (q ? 1 : 0) + (fd ? 1 : 0));
    const counts = {};
    data.gestiones.forEach(g => {
      const k = norm(g.responsable);
      if (!k) return;
      const c = counts[k] || (counts[k] = { total: 0, abiertas: 0 });
      c.total++;
      if (!CERRADOS.includes(g.estatus)) c.abiertas++;
    });
    const list = data.directorio.filter(c => {
      if (fd && c.dependencia !== fd) return false;
      if (q && !norm([c.titulo, c.nombre, c.cargo, c.dependencia, c.area, c.telefono, c.extension, c.correo, c.notas].join(' ')).includes(q)) return false;
      return true;
    }).sort((a, b) => (a.dependencia || '').localeCompare(b.dependencia || '', 'es') || (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    $('dirBody').innerHTML = list.length ? list.map(c => {
      const n = counts[norm(c.nombre)];
      const wa = waHref(c.telefono);
      return `<tr data-contacto="${c.id}">
        <td><strong>${esc([c.titulo, c.nombre].filter(Boolean).join(' ') || '—')}</strong>${c.cargo || c.correo ? `<br><span class="muted">${esc([c.cargo, c.correo].filter(Boolean).join(' · '))}</span>` : ''}</td>
        <td>${esc(dash(c.dependencia))}${c.area ? `<br><span class="muted">${esc(c.area)}</span>` : ''}</td>
        <td>${c.telefono ? `<a class="tel-link" href="${esc(telHref(c.telefono))}">${esc(c.telefono)}</a>` : '—'}</td>
        <td>${esc(dash(c.extension))}</td>
        <td>${n ? `<button class="count-btn" data-dir-gestiones="${esc(norm(c.nombre))}">${n.total} · ${plural(n.abiertas, 'abierta')}</button>` : '<span class="muted">0</span>'}</td>
        <td>${wa ? `<a class="btn btn-sm wa-btn" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</td>
      </tr>`;
    }).join('') : `<tr><td colspan="6" class="empty">${data.directorio.length ? 'Ningún contacto coincide con la búsqueda.' : 'Aún no hay contactos. Toca “Importar Excel” para cargar la lista de enlaces o “Nuevo contacto” para agregar uno.'}</td></tr>`;
    $('dirCount').textContent = `${list.length} de ${data.directorio.length} contactos`;
  }

  function openContactoModal(c = null) {
    ui.editingContacto = c;
    const src = c || {};
    $('cModalTitle').textContent = c ? 'Editar contacto' : 'Nuevo contacto';
    ['Titulo', 'Nombre', 'Cargo', 'Area', 'Telefono', 'Extension', 'Correo', 'Notas'].forEach(k => { $('c' + k).value = src[k.toLowerCase()] || ''; });
    fillSelect($('cDependencia'), [...new Set([...(data.config.catalogos.dependencias || []), ...data.directorio.map(x => x.dependencia).filter(Boolean)])], { placeholder: 'Sin especificar', value: src.dependencia || '' });
    toggleArea('cDependencia', 'cAreaGroup');
    $('cDeleteBtn').classList.toggle('hidden', !c);
    openModal('contactoModal');
  }

  async function saveContacto(e) {
    e.preventDefault();
    const v = id => $(id).value.trim();
    const form = {
      titulo: v('cTitulo'), nombre: v('cNombre'), cargo: v('cCargo'), dependencia: $('cDependencia').value,
      area: isGob($('cDependencia').value) ? v('cArea') : '', telefono: v('cTelefono'), extension: v('cExtension'),
      correo: v('cCorreo'), notas: v('cNotas')
    };
    if (!form.nombre) return toast('Escribe al menos el nombre del contacto.');
    const dup = data.directorio.find(c => norm(c.nombre) === norm(form.nombre) && c !== ui.editingContacto);
    if (dup) return toast('Ya existe un contacto con ese nombre.');
    const old = ui.editingContacto;
    if (old) {
      // Si cambia el nombre, se actualiza también en sus gestiones
      if (norm(old.nombre) !== norm(form.nombre)) data.gestiones.forEach(g => { if (norm(g.responsable) === norm(old.nombre)) g.responsable = form.nombre; });
      Object.assign(old, form);
    } else data.directorio.push(Object.assign({ id: data.config.nextContactoId++ }, form));
    await persist();
    closeModal('contactoModal');
    ui.editingContacto = null;
    refreshCurrent();
    toast('Contacto guardado');
  }

  async function deleteContacto() {
    const c = ui.editingContacto;
    if (!c) return;
    if (!(await confirmBox(`¿Eliminar a ${c.nombre} del directorio? Sus gestiones se conservan.`, 'Eliminar', true))) return;
    data.directorio = data.directorio.filter(x => x !== c);
    await persist();
    closeModal('contactoModal');
    ui.editingContacto = null;
    refreshCurrent();
    toast('Contacto eliminado');
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], cur = '', q = false;
    const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur.trim()); rows.push(row); }
    return rows;
  }

  const DIR_HEADERS = { titulo: ['titulo'], nombre: ['nombre', 'nombre completo', 'enlace', 'contacto', 'responsable'], cargo: ['cargo', 'puesto'], dependencia: ['dependencia'], area: ['area'], telefono: ['telefono', 'celular', 'tel', 'movil'], extension: ['extension', 'ext', 'ext.'], correo: ['correo', 'email', 'e-mail', 'correo electronico'], notas: ['notas', 'observaciones'] };
  async function importDirectorio(file) {
    if (!file) return;
    try {
      const rows = /\.csv$/i.test(file.name) ? parseCsv(await readFileText(file)) : await XLSX.read(file);
      const hi = rows.findIndex(r => r.some(c => DIR_HEADERS.nombre.includes(norm(c))));
      if (hi < 0) return toast('No encontré una columna “Nombre” en el archivo.', 4500);
      const idx = {};
      rows[hi].forEach((h, i) => { const n = norm(h); Object.entries(DIR_HEADERS).forEach(([k, al]) => { if (idx[k] === undefined && al.includes(n)) idx[k] = i; }); });
      let added = 0, updated = 0;
      rows.slice(hi + 1).forEach(r => {
        const get = k => idx[k] === undefined ? '' : String(r[idx[k]] || '').trim();
        const nombre = get('nombre');
        if (!nombre) return;
        const item = { titulo: get('titulo'), nombre, cargo: get('cargo'), dependencia: matchDependencia(get('dependencia')), area: get('area'), telefono: get('telefono'), extension: get('extension'), correo: get('correo'), notas: get('notas') };
        const ex = data.directorio.find(c => norm(c.nombre) === norm(nombre));
        if (ex) { Object.keys(item).forEach(k => { if (item[k]) ex[k] = item[k]; }); updated++; }
        else { data.directorio.push(Object.assign({ id: data.config.nextContactoId++ }, item)); added++; }
      });
      await persist();
      refreshCurrent();
      toast(`Directorio: ${added} contactos agregados, ${updated} actualizados.`, 4500);
    } catch (err) {
      console.error(err);
      toast(err.message || 'No se pudo leer el archivo.', 4500);
    }
  }
  // Une el nombre escrito con el de la lista oficial (sin acentos ni mayúsculas)
  function matchDependencia(name) {
    if (!name) return '';
    const n = norm(name);
    const cat = data.config.catalogos.dependencias || [];
    return cat.find(d => norm(d) === n) || cat.find(d => norm(d).includes(n) || n.includes(norm(d))) || name;
  }

  async function importColSec(file) {
    if (!file) return;
    try {
      const rows = /\.csv$/i.test(file.name) ? parseCsv(await readFileText(file)) : await XLSX.read(file);
      const hi = rows.findIndex(r => r.some(c => norm(c) === 'colonia'));
      if (hi < 0) return toast('No encontré una columna “Colonia”.', 4000);
      const ci = rows[hi].findIndex(c => norm(c) === 'colonia');
      const si = rows[hi].findIndex(c => ['seccion', 'seccion electoral', 'secc'].includes(norm(c)));
      if (si < 0) return toast('No encontré una columna “Sección”.', 4000);
      data.config.colSec = data.config.colSec || {};
      let n = 0;
      rows.slice(hi + 1).forEach(r => {
        const col = String(r[ci] || '').trim(), sec = MapaGeo.normSeccion(r[si]);
        if (col && sec) { data.config.colSec[MapaGeo.normColonia(col)] = { colonia: col, seccion: sec }; n++; }
      });
      await persist();
      refreshCurrent();
      toast(`${n} colonias ligadas a su sección.`, 4000);
    } catch (err) { toast(err.message || 'No se pudo leer el archivo.', 4000); }
  }
  async function exportColSec() {
    const m = colSecMap();
    const labels = uniqueBy('colonia', MapaGeo.normColonia);
    Object.entries(data.config.colSec || {}).forEach(([k, v]) => { if (!labels.has(k)) labels.set(k, v.colonia); });
    const rows = Object.entries(m).map(([k, sec]) => [labels.get(k) || k, Number(sec)]).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'es'));
    if (!rows.length) return toast('Aún no hay colonias ligadas a secciones.');
    await deliverFile(XLSX.build([{ name: 'Colonias', columns: [{ header: 'Colonia', width: 36 }, { header: 'Sección', width: 10, type: 'number' }], rows }]), `colonias-secciones-${today()}.xlsx`);
  }

  async function exportDirectorio() {
    if (!data.directorio.length) return toast('El directorio está vacío.');
    const cols = [['Título', 8, 'titulo'], ['Nombre', 34, 'nombre'], ['Cargo', 14, 'cargo'], ['Dependencia', 52, 'dependencia'], ['Área', 20, 'area'], ['Teléfono', 16, 'telefono'], ['Extensión', 10, 'extension'], ['Correo', 26, 'correo'], ['Notas', 30, 'notas']];
    const rows = data.directorio.slice().sort((a, b) => (a.dependencia || '').localeCompare(b.dependencia || '', 'es')).map(c => cols.map(x => c[x[2]] || ''));
    await deliverFile(XLSX.build([{ name: 'Directorio', columns: cols.map(x => ({ header: x[0], width: x[1] })), rows }]), `directorio-${today()}.xlsx`);
  }

  // ================= Mapa =================
  function mapFilters() {
    return {
      estatus: $('mEstatus').value, responsable: $('mResponsable').value, dependencia: $('mDependencia').value,
      medio: $('mMedio').value, fuente: $('mFuente').value, desde: $('mDesde').value, hasta: $('mHasta').value
    };
  }
  // ---- Colonia → sección: catálogo propio + lo aprendido de tus gestiones ----
  function colSecMap() {
    const learned = {};
    data.gestiones.forEach(g => {
      const k = MapaGeo.normColonia(g.colonia), sec = MapaGeo.normSeccion(g.seccion);
      if (!k || !sec) return;
      const m = learned[k] || (learned[k] = {});
      m[sec] = (m[sec] || 0) + 1;
    });
    const out = {};
    Object.entries(learned).forEach(([k, m]) => { out[k] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; });
    Object.entries(data.config.colSec || {}).forEach(([k, v]) => { if (v && v.seccion) out[k] = MapaGeo.normSeccion(v.seccion); });
    return out;
  }
  // Sección de una gestión: la suya, o la de su colonia
  function seccionDe(g, map) {
    const own = MapaGeo.normSeccion(g.seccion);
    if (own) return { sec: own, viaColonia: false };
    const k = MapaGeo.normColonia(g.colonia);
    return k && map[k] ? { sec: map[k], viaColonia: true } : { sec: '', viaColonia: false };
  }
  async function setColSec(colonia, seccion) {
    const k = MapaGeo.normColonia(colonia);
    const sec = MapaGeo.normSeccion(seccion);
    if (!k) return;
    data.config.colSec = data.config.colSec || {};
    if (sec) data.config.colSec[k] = { colonia: colonia.trim(), seccion: sec };
    else delete data.config.colSec[k];
    await persist();
  }

  function mapGroups(view, list) {
    const groups = {};
    const csm = view === 'seccion' ? colSecMap() : null;
    list.forEach(g => {
      const key = view === 'seccion' ? seccionDe(g, csm).sec : view === 'zona' ? cpDe(g) : MapaGeo.normColonia(g.colonia);
      if (!key) return;
      const grp = groups[key] || (groups[key] = { key, label: view === 'seccion' ? 'Sección ' + key : view === 'zona' ? 'Zona CP ' + key : g.colonia, total: 0, items: [] });
      grp.total++;
      grp.items.push(g);
    });
    return groups;
  }
  // Si no cargaste otra, se usa la cartografía de secciones incluida en la app (INE, municipio de Chihuahua)
  const BUILTIN_CARTO = { seccion: 'data/secciones-chihuahua.geojson', zona: 'data/zonas-cp-chihuahua.geojson' };

  // ---- Catálogo de colonias del municipio (Correos de México): colonia → código postal → zona del mapa ----
  let coloniasCat = null;
  async function loadColonias() {
    if (coloniasCat) return coloniasCat;
    try {
      const arr = await (await fetch('data/colonias-chihuahua.json')).json();
      coloniasCat = arr.map(c => Object.assign(c, { k: MapaGeo.normColonia(c.n) }));
    } catch (e) { coloniasCat = []; }
    return coloniasCat;
  }
  function cpDeColonia(name) {
    const k = MapaGeo.normColonia(name);
    if (!k) return '';
    const manual = (data.config.colCp || {})[k];
    if (manual && manual.cp) return manual.cp;
    const cat = coloniasCat || [];
    let m = cat.filter(c => c.k === k);
    if (!m.length && k.length >= 4) m = cat.filter(c => c.k.startsWith(k + ' ') || c.k.endsWith(' ' + k));
    if (!m.length && k.length >= 5) m = cat.filter(c => c.k.includes(k));
    if (!m.length) return '';
    const cnt = {};
    m.forEach(c => { cnt[c.cp] = (cnt[c.cp] || 0) + 1; });
    return Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
  }
  const cpDe = g => MapaGeo.normCp(g.cp) || cpDeColonia(g.colonia);
  const direccion = g => [[g.calle, g.numero].filter(Boolean).join(' '), g.colonia, g.cp ? 'CP ' + g.cp : ''].filter(Boolean).join(', ');
  function coloniasDeCp(cp) { return (coloniasCat || []).filter(c => c.cp === cp).map(c => c.n); }
  async function setColCp(colonia, cp) {
    const k = MapaGeo.normColonia(colonia);
    if (!k) return;
    data.config.colCp = data.config.colCp || {};
    data.config.colCp[k] = { colonia: colonia.trim(), cp: MapaGeo.normCp(cp) };
    await persist();
  }
  async function getCarto(view) {
    if (!(view in cartoCache)) {
      let geo = await MapaGeo.store.get(view);
      if (!geo && BUILTIN_CARTO[view]) {
        try { geo = await (await fetch(BUILTIN_CARTO[view])).json(); geo._builtin = true; } catch (e) { geo = null; }
      }
      cartoCache[view] = geo;
    }
    return cartoCache[view];
  }

  function heatPalette() { return getPrefs().heat || 'verde'; }
  function legendHtml(extra = '') {
    const cur = heatPalette();
    return `<span>Menos</span><span class="legend-bar" style="background:${MapaGeo.gradient(cur)}"></span><span>Más gestiones</span>${extra}
      <span class="pal-picker"><span class="muted">Colores:</span>${Object.entries(MapaGeo.PALETTES).map(([id, p]) =>
        `<button type="button" class="pal-btn${id === cur ? ' active' : ''}" data-pal="${id}" title="${esc(p.label)}" aria-label="Colores: ${esc(p.label)}" style="background:${MapaGeo.gradient(id)}"></button>`).join('')}</span>`;
  }

  async function renderMapa() {
    MapaGeo.setPalette(heatPalette());
    fillSelect($('mEstatus'), ESTATUS, { all: 'Todos los estados', extraFirst: ESTADO_FILTER_EXTRA });
    fillSelect($('mResponsable'), respOptions(), { all: 'Todos los responsables' });
    fillSelect($('mDependencia'), catalogOptions('dependencias', 'dependencia'), { all: 'Todas las dependencias' });
    fillSelect($('mMedio'), catalogOptions('medios', 'medio'), { all: 'Todos los medios' });
    fillSelect($('mFuente'), catalogOptions('fuentes', 'fuente'), { all: 'Todas las fuentes' });
    await loadColonias();
    const view = $('mView').value;
    setFbarCount('mapa', Object.values(mapFilters()).filter(Boolean).length);
    const groups = mapGroups(view, applyFilters(data.gestiones, mapFilters()));
    const area = $('mapArea');
    const geo = await getCarto(view);
    const onSelect = key => {
      if (ui.assignColonia) { // modo "ubicar colonia": el toque asigna la sección
        const col = ui.assignColonia;
        ui.assignColonia = null;
        (view === 'zona' ? setColCp(col, key) : setColSec(col, key)).then(() => {
          toast(`“${col}” quedó en la ${view === 'zona' ? 'zona CP' : 'sección'} ${key}. Sus gestiones ya aparecen en el mapa.`, 4500);
          ui.mapSelected = key; renderMapa();
        });
        return;
      }
      ui.mapSelected = key; showMapDetail(groups[key], view, key);
    };
    $('assignBanner').classList.toggle('hidden', !ui.assignColonia);
    if (ui.assignColonia) $('assignText').textContent = `📍 Toca en el mapa la ${view === 'zona' ? 'zona' : 'sección'} donde está la colonia “${ui.assignColonia}”.`;
    area.classList.toggle('assigning', !!ui.assignColonia);
    renderUnplaced(view);
    if (geo) {
      const r = MapaGeo.renderChoropleth(area, geo, view, groups, { selected: ui.mapSelected, onSelect, keepView: ui.mapView || (ui.mapView = {}) });
      $('mapLegend').innerHTML = legendHtml(r.unmatched ? `<span>· ${r.unmatched} ${r.unmatched === 1 ? 'zona con gestiones no aparece' : 'zonas con gestiones no aparecen'} en la cartografía.</span>` : '');
    } else {
      const items = Object.values(groups).map(gp => ({ key: gp.key, label: gp.label, count: gp.total })).sort((a, b) => b.count - a.count);
      MapaGeo.renderGrid(area, items, {
        esc, selected: ui.mapSelected, onSelect,
        message: `Vista de calor por ${view === 'seccion' ? 'sección' : 'colonia'}. Para ver el mapa con contornos, carga la cartografía de ${view === 'seccion' ? 'secciones' : 'colonias'} en Configuración.`
      });
      $('mapLegend').innerHTML = legendHtml();
    }
    renderMapTable(view, groups);
    if (ui.mapSelected) showMapDetail(groups[ui.mapSelected] || null, view, ui.mapSelected);
    else $('mapDetail').innerHTML = '<p class="muted">Toca una zona del mapa para ver sus gestiones.</p>';
  }

  // Tabla con la información de cada zona del mapa
  function renderMapTable(view, groups) {
    const box = $('mapTable');
    const rows = Object.values(groups).sort((a, b) => b.total - a.total);
    if (!rows.length) { box.innerHTML = ''; return; }
    const max = rows[0].total;
    const est = (g, id) => g.items.filter(x => x.estatus === id).length;
    const cols = g => {
      const m = new Map();
      g.items.forEach(x => { const k = MapaGeo.normColonia(x.colonia); if (k && !m.has(k)) m.set(k, x.colonia); });
      const a = [...m.values()];
      return a.slice(0, 4).join(', ') + (a.length > 4 ? ` y ${a.length - 4} más` : '');
    };
    const name = view === 'zona' ? 'Zona' : view === 'seccion' ? 'Sección' : 'Colonia';
    box.innerHTML = `<h4>Información por ${name.toLowerCase()} (${rows.length})</h4><div class="table-wrap"><table class="table">
      <thead><tr><th>${name}</th>${view !== 'colonia' ? '<th>Colonias con gestiones</th>' : ''}<th class="num">Total</th><th class="num">Capturado</th><th class="num">En curso</th><th class="num">Detenido</th><th class="num">Terminado</th><th class="num">Vencidas</th></tr></thead>
      <tbody>${rows.map(g => `<tr data-map-key="${esc(g.key)}" class="${g.key === ui.mapSelected ? 'sel' : ''}">
        <td class="nowrap"><span class="sw-dot" style="background:${MapaGeo.heatColor(g.total / max)}"></span>${esc(view === 'zona' ? 'CP ' + g.key : view === 'seccion' ? 'Secc. ' + g.key : g.label)}</td>
        ${view !== 'colonia' ? `<td>${esc(cols(g))}</td>` : ''}
        <td class="num"><strong>${g.total}</strong></td><td class="num">${est(g, 'capturado')}</td><td class="num">${est(g, 'curso')}</td><td class="num">${est(g, 'detenido')}</td><td class="num">${est(g, 'terminado')}</td><td class="num">${g.items.filter(isVencida).length}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // Colonias cuyas gestiones no tienen sección y aún no se sabe dónde van
  function renderUnplaced(view) {
    const box = $('unplaced');
    if (view !== 'seccion' && view !== 'zona') { box.classList.add('hidden'); return; }
    const csm = colSecMap();
    const pend = new Map();
    let sinNada = 0;
    applyFilters(data.gestiones, mapFilters()).forEach(g => {
      if (view === 'seccion' ? seccionDe(g, csm).sec : cpDe(g)) return;
      const k = MapaGeo.normColonia(g.colonia);
      if (!k) { sinNada++; return; }
      const p = pend.get(k) || { label: g.colonia, n: 0 };
      p.n++;
      pend.set(k, p);
    });
    if (!pend.size && !sinNada) { box.classList.add('hidden'); return; }
    const rows = [...pend.values()].sort((a, b) => b.n - a.n);
    box.innerHTML = `<h4>Gestiones que aún no aparecen en el mapa</h4>
      <p class="muted">${view === 'zona' ? 'Estas colonias no están en el catálogo de Correos de México (quizá están escritas distinto). Indica una sola vez su código postal o toca “Ubicar en el mapa”.' : 'Para verlas por sección, indica una sola vez en qué sección está cada colonia: escribe el número o toca “Ubicar en el mapa”. También puedes verlas sin hacer nada en la vista “Por zona de la colonia”.'}</p>
      ${rows.map(r => `<div class="unplaced-row"><span><strong>${esc(r.label)}</strong> <span class="muted">· ${plural(r.n, 'gestión').replace('gestións', 'gestiones')}</span></span>
        <button class="btn btn-outline btn-sm" data-ubicar="${esc(r.label)}">📍 Ubicar en el mapa</button>
        <input class="input" inputmode="numeric" placeholder="${view === 'zona' ? 'Código postal' : 'Sección'}" data-colsec-input="${esc(r.label)}">
        <button class="btn btn-primary btn-sm" data-colsec-save="${esc(r.label)}">Guardar</button></div>`).join('')}
      ${sinNada ? `<p class="muted" style="margin-top:8px">${plural(sinNada, 'gestión').replace('gestións', 'gestiones')} sin colonia ni sección.</p>` : ''}`;
    box.classList.remove('hidden');
  }

  function countBy(items, getter) {
    const m = {};
    items.forEach(g => { const k = getter(g) || 'Sin especificar'; m[k] = (m[k] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="stat"><span>${esc(k)}</span><strong>${v}</strong></div>`).join('');
  }

  function showMapDetail(grp, view, key) {
    const box = $('mapDetail');
    if (!grp) {
      const cols = view === 'zona' ? coloniasDeCp(key) : [];
      box.innerHTML = `<h4>${view === 'seccion' ? 'Sección ' + esc(key) : view === 'zona' ? 'Zona CP ' + esc(key) : 'Zona seleccionada'}</h4><p class="muted">Sin gestiones con estos filtros.</p>${cols.length ? `<h5>Colonias de esta zona</h5><p class="muted">${esc(cols.join(', '))}</p>` : ''}`;
      return;
    }
    const venc = grp.items.filter(isVencida).length;
    box.innerHTML = `
      <h4>${esc(grp.label)}</h4>
      <div class="stat"><span>Gestiones</span><strong>${grp.total}</strong></div>
      <div class="stat"><span>Vencidas</span><strong>${venc}</strong></div>
      <div class="stat"><span>Monto estimado</span><strong>${money(grp.items.reduce((s, g) => s + (Number(g.monto) || 0), 0))}</strong></div>
      ${view === 'zona' ? `<h5>Por colonia</h5>${(() => { const lb = {}; grp.items.forEach(g => { const k = MapaGeo.normColonia(g.colonia); if (!lb[k]) lb[k] = g.colonia; }); return countBy(grp.items, g => lb[MapaGeo.normColonia(g.colonia)]); })()}` : ''}
      <h5>Por estado</h5>${countBy(grp.items, g => ESTATUS_LABEL[g.estatus])}
      <h5>Por responsable</h5>${countBy(grp.items, g => g.responsable || 'Sin asignar')}
      <h5>Por dependencia</h5>${countBy(grp.items, g => g.dependencia)}
      <h5>Por medio de recepción</h5>${countBy(grp.items, g => g.medio)}
      ${view === 'zona' && coloniasDeCp(key).length ? `<h5>Colonias de esta zona</h5><p class="muted">${esc(coloniasDeCp(key).join(', '))}</p>` : ''}
      <h5>Gestiones</h5>
      <ul class="mini-list">${grp.items.sort((a, b) => b.id - a.id).map(g => `<li data-open-gestion="${g.id}"><strong>#${g.id}</strong> ${esc(dash(g.solicitante))}${g.calle ? `<br><span class="muted">${esc(direccion(g))}</span>` : ''}${view === 'seccion' && !g.seccion && g.colonia ? ` <span class="via-col">(por colonia ${esc(g.colonia)})</span>` : ''}<br><span class="muted">${esc(ESTATUS_LABEL[g.estatus] || '')}${isVencida(g) ? ' · Vencida' : ''}${g.responsable ? ' · ' + esc(g.responsable) : ''}</span></li>`).join('')}</ul>
      <div class="actions" style="margin-top:12px">
        ${view === 'colonia' || view === 'zona' ? `<button class="btn btn-outline btn-sm" data-report-colonia="${esc(view === 'zona' ? MapaGeo.normColonia(grp.items[0].colonia) : key)}">Ver reporte</button>
        <button class="btn btn-outline btn-sm" data-event-colonia="${esc(grp.label)}">Agendar evento aquí</button>` : ''}
      </div>`;
  }

  function goToMapColonia(key) {
    const g = data.gestiones.find(x => MapaGeo.normColonia(x.colonia) === key);
    const cp = g ? cpDe(g) : '';
    $('mView').value = cp ? 'zona' : 'colonia';
    ui.mapSelected = cp || key;
    switchSection('mapa');
  }

  // ================= Eventos =================
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function renderEventos() {
    const { y, m } = ui.cal;
    $('calTitle').textContent = `${MESES[m]} ${y}`;
    const first = new Date(y, m, 1);
    const start = new Date(y, m, 1 - first.getDay());
    const hoy = today();
    const byDate = {};
    data.eventos.forEach(ev => { if (ev.fecha) (byDate[ev.fecha] = byDate[ev.fecha] || []).push(ev); });
    Object.values(byDate).forEach(arr => arr.sort((a, b) => (a.hora || '').localeCompare(b.hora || '')));
    let html = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => `<div class="cal-dow">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = ymd(d);
      const evs = byDate[key] || [];
      const cls = ['cal-day', d.getMonth() !== m ? 'other' : '', key === hoy ? 'today' : '', key === ui.selectedDay ? 'selected' : ''].join(' ');
      html += `<div class="${cls}" data-day="${key}"><div class="cal-num">${d.getDate()}</div>
        ${evs.slice(0, 2).map(ev => `<div class="cal-ev">${ev.hora ? esc(ev.hora) + ' ' : ''}${esc(ev.titulo || 'Evento')}</div>`).join('')}
        ${evs.length > 2 ? `<div class="cal-more">+${evs.length - 2} más</div>` : ''}</div>`;
    }
    $('calGrid').innerHTML = html;
    renderDayPanel();
  }

  function renderDayPanel() {
    if (ui.selectedDay) {
      const evs = data.eventos.filter(ev => ev.fecha === ui.selectedDay).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
      $('dayTitle').textContent = longDate(ui.selectedDay);
      $('dayList').innerHTML = (evs.length ? evs.map(agendaItem).join('') : '<li class="agenda-empty">Sin eventos este día.</li>') +
        `<li style="border:none;cursor:default"><button class="btn btn-primary btn-sm" data-new-evento-day="${ui.selectedDay}">＋ Evento este día</button>
         <button class="btn btn-outline btn-sm" data-action="agenda-proximos">Ver próximos</button></li>`;
    } else {
      const hoy = today();
      const evs = data.eventos.filter(ev => ev.fecha && ev.fecha >= hoy)
        .sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))).slice(0, 15);
      $('dayTitle').textContent = 'Próximos eventos';
      $('dayList').innerHTML = evs.length ? evs.map(agendaItem).join('') : '<li class="agenda-empty">No hay eventos próximos. Toca un día del calendario para agendar.</li>';
    }
  }

  function openEventoModal(ev = null, preset = {}) {
    ui.editingEvento = ev;
    const src = ev || preset;
    $('eModalTitle').textContent = ev ? 'Editar evento' : 'Nuevo evento';
    $('eTitulo').value = src.titulo || '';
    $('eFecha').value = src.fecha || ui.selectedDay || today();
    $('eHora').value = src.hora || '';
    $('eColonia').value = src.colonia || '';
    $('eLugar').value = src.lugar || '';
    $('eDescripcion').value = src.descripcion || '';
    $('eLinkSearch').value = '';
    ui.eventoLinks = new Set(src.gestiones || []);
    $('eDeleteBtn').classList.toggle('hidden', !ev);
    renderLinkList();
    openModal('eventoModal');
  }

  function renderLinkList() {
    const q = norm($('eLinkSearch').value);
    const list = data.gestiones.filter(g => !q || norm([g.id, '#' + g.id, g.solicitante, g.responsable, g.colonia, g.dependencia, g.tipo].join(' ')).includes(q))
      .sort((a, b) => (ui.eventoLinks.has(b.id) - ui.eventoLinks.has(a.id)) || b.id - a.id);
    $('eLinkList').innerHTML = list.length ? list.map(g => `
      <label><input type="checkbox" data-link="${g.id}"${ui.eventoLinks.has(g.id) ? ' checked' : ''}>
      <span><strong>#${g.id}</strong> ${esc(dash(g.solicitante))} <span class="muted">· ${esc(dash(g.colonia))}${g.dependencia ? ' · ' + esc(g.dependencia) : ''}</span></span></label>`).join('')
      : '<p class="muted" style="padding:12px">No hay gestiones para vincular.</p>';
  }

  async function saveEvento(e) {
    e.preventDefault();
    const form = {
      titulo: $('eTitulo').value.trim(), fecha: $('eFecha').value || today(), hora: $('eHora').value,
      colonia: $('eColonia').value.trim(), lugar: $('eLugar').value.trim(), descripcion: $('eDescripcion').value.trim(),
      gestiones: [...ui.eventoLinks]
    };
    if (ui.editingEvento) Object.assign(ui.editingEvento, form);
    else data.eventos.push(Object.assign({ id: data.config.nextEventoId++ }, form));
    await persist();
    closeModal('eventoModal');
    ui.editingEvento = null;
    const [y, m] = form.fecha.split('-').map(Number);
    if (ui.section === 'eventos') { ui.cal = { y, m: m - 1 }; ui.selectedDay = form.fecha; }
    refreshCurrent();
    toast('Evento guardado');
  }

  async function deleteEvento() {
    const ev = ui.editingEvento;
    if (!ev) return;
    if (!(await confirmBox('¿Eliminar este evento?', 'Eliminar', true))) return;
    data.eventos = data.eventos.filter(x => x.id !== ev.id);
    await persist();
    closeModal('eventoModal');
    ui.editingEvento = null;
    refreshCurrent();
    toast('Evento eliminado');
  }

  // ================= Reportes =================
  const R_IDS = ['rDesde', 'rHasta', 'rEstatus', 'rResponsable', 'rDependencia', 'rPrioridad', 'rMedio', 'rFuente', 'rColonia', 'rMunicipio'];
  function reportFilters() {
    return {
      desde: $('rDesde').value, hasta: $('rHasta').value, estatus: $('rEstatus').value, responsable: $('rResponsable').value,
      dependencia: $('rDependencia').value, prioridad: $('rPrioridad').value, medio: $('rMedio').value, fuente: $('rFuente').value,
      colonia: $('rColonia').value, municipio: $('rMunicipio').value
    };
  }
  function setupReportFilters() {
    fillSelect($('rEstatus'), ESTATUS, { all: 'Todos', extraFirst: ESTADO_FILTER_EXTRA });
    fillSelect($('rResponsable'), respOptions(), { all: 'Todos' });
    fillSelect($('rDependencia'), catalogOptions('dependencias', 'dependencia'), { all: 'Todas' });
    fillSelect($('rPrioridad'), PRIORIDADES, { all: 'Todas' });
    fillSelect($('rMedio'), catalogOptions('medios', 'medio'), { all: 'Todos' });
    fillSelect($('rFuente'), catalogOptions('fuentes', 'fuente'), { all: 'Todas' });
    const col = [...uniqueBy('colonia', MapaGeo.normColonia)].map(([k, v]) => ({ id: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, 'es'));
    fillSelect($('rColonia'), col, { all: 'Todas' });
    const mun = [...uniqueBy('municipio')].map(([k, v]) => ({ id: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, 'es'));
    fillSelect($('rMunicipio'), mun, { all: 'Todos' });
  }

  const GROUP_LABEL = { estatus: 'Estado', responsable: 'Responsable', dependencia: 'Dependencia', prioridad: 'Prioridad', colonia: 'Colonia', seccion: 'Sección', medio: 'Medio de recepción', fuente: 'Fuente de ingreso', tipo: 'Tipo de apoyo', municipio: 'Municipio' };

  function reportData() {
    const list = applyFilters(data.gestiones, reportFilters()).sort((a, b) => a.id - b.id);
    const by = $('rGroup').value;
    const groups = new Map();
    list.forEach(g => {
      let k, label;
      if (by === 'colonia') { k = MapaGeo.normColonia(g.colonia); label = g.colonia; }
      else if (by === 'estatus') { k = g.estatus; label = ESTATUS_LABEL[g.estatus]; }
      else if (by === 'prioridad') { k = g.prioridad; label = PRIORIDAD_LABEL[g.prioridad]; }
      else { k = norm(g[by]); label = (g[by] || '').trim(); }
      if (!k) { k = '~'; label = by === 'responsable' ? 'Sin asignar' : 'Sin especificar'; }
      const grp = groups.get(k) || { label, total: 0, vencidas: 0, monto: 0, est: Object.fromEntries(ESTATUS.map(e => [e.id, 0])) };
      grp.total++;
      if (isVencida(g)) grp.vencidas++;
      grp.monto += Number(g.monto) || 0;
      grp.est[g.estatus] = (grp.est[g.estatus] || 0) + 1;
      groups.set(k, grp);
    });
    return { list, by, rows: [...groups.values()].sort((a, b) => b.total - a.total) };
  }

  function filtersDescription() {
    const f = reportFilters();
    const lbl = id => $(id).selectedOptions[0] ? $(id).selectedOptions[0].textContent.replace('⚠ ', '') : '';
    const parts = [];
    if (f.desde || f.hasta) parts.push(`Periodo: ${f.desde ? fmtDate(f.desde) : 'inicio'} a ${f.hasta ? fmtDate(f.hasta) : 'hoy'}`);
    [['estatus', 'Estado', 'rEstatus'], ['responsable', 'Responsable', 'rResponsable'], ['dependencia', 'Dependencia', 'rDependencia'], ['prioridad', 'Prioridad', 'rPrioridad'],
      ['medio', 'Medio', 'rMedio'], ['fuente', 'Fuente', 'rFuente'], ['colonia', 'Colonia', 'rColonia'], ['municipio', 'Municipio', 'rMunicipio']]
      .forEach(([k, t, id]) => { if (f[k]) parts.push(`${t}: ${lbl(id)}`); });
    return parts.length ? parts.join(' · ') : 'Sin filtros (todas las gestiones)';
  }

  function summaryTableHtml(rows, by, total) {
    const tot = rows.reduce((a, r) => { a.total += r.total; a.vencidas += r.vencidas; a.monto += r.monto; ESTATUS.forEach(e => { a.est[e.id] += r.est[e.id]; }); return a; },
      { total: 0, vencidas: 0, monto: 0, est: Object.fromEntries(ESTATUS.map(e => [e.id, 0])) });
    const cells = r => `<td class="num">${r.total}</td><td class="num">${total ? Math.round((r.total / total) * 100) : 0}%</td>${ESTATUS.map(e => `<td class="num">${r.est[e.id]}</td>`).join('')}<td class="num">${r.vencidas}</td><td class="num">${money(r.monto)}</td>`;
    return `<thead><tr><th>${GROUP_LABEL[by]}</th><th class="num">Total</th><th class="num">%</th>${ESTATUS.map(e => `<th class="num">${e.label}</th>`).join('')}<th class="num">Vencidas</th><th class="num">Monto</th></tr></thead>
      <tbody>${rows.length ? rows.map(r => `<tr><td>${esc(r.label)}</td>${cells(r)}</tr>`).join('') : `<tr><td colspan="${5 + ESTATUS.length}" class="empty">Sin resultados.</td></tr>`}
      ${rows.length ? `<tr class="total-row"><td>Total</td>${cells(tot)}</tr>` : ''}</tbody>`;
  }

  function renderReportes() {
    setupReportFilters();
    setFbarCount('reportes', R_IDS.filter(id => $(id).value).length);
    if (!document.querySelector('#rbParts input')) renderBuilder(); else updateBuilderSummary();
    const { list, by, rows } = reportData();
    const monto = list.reduce((s, g) => s + (Number(g.monto) || 0), 0);
    $('rSummaryTitle').textContent = `Resumen por ${GROUP_LABEL[by].toLowerCase()}`;
    $('rSummary').innerHTML = summaryTableHtml(rows, by, list.length);
    $('rDetailTitle').textContent = `Detalle: ${list.length} ${list.length === 1 ? 'gestión' : 'gestiones'} · ${money(monto)}`;
    $('rTableBody').innerHTML = list.length ? list.map(g => `<tr data-open-gestion="${g.id}" style="cursor:pointer">
      <td class="folio">#${g.id}</td><td>${esc(dash(g.solicitante))}</td><td>${esc(dash(g.responsable))}</td><td>${esc(dash(g.dependencia))}${g.area ? `<br><span class="muted">${esc(g.area)}</span>` : ''}</td>
      <td>${prioridadBadge(g.prioridad)}</td><td>${esc(dash(g.colonia))}${g.calle ? `<br><span class="muted">${esc([g.calle, g.numero].filter(Boolean).join(' '))}</span>` : ''}</td>
      <td><span class="badge st-${esc(g.estatus)}">${esc(ESTATUS_LABEL[g.estatus] || g.estatus)}</span>${isVencida(g) ? '<span class="badge badge-vencida">Vencida</span>' : ''}</td>
      <td class="nowrap">${fmtDate(g.fechaIngreso)}</td><td class="nowrap">${fmtDate(g.fechaLimite)}</td><td class="num">${g.monto ? money(g.monto) : '—'}</td></tr>`).join('')
      : '<tr><td colspan="10" class="empty">Sin resultados con estos filtros.</td></tr>';
  }

  // ================= Armador de reportes =================
  const REPORT_PARTS = [
    { id: 'kpis', label: 'Indicadores (total, vencidas, en curso…)', def: true },
    { id: 'estado', label: 'Gráfica por estado', def: true },
    { id: 'responsable', label: 'Gráfica por responsable', def: true },
    { id: 'dependencia', label: 'Gráfica por dependencia' },
    { id: 'respEstado', label: 'Barras por responsable y estado' },
    { id: 'zonas', label: 'Colonias con más gestiones' },
    { id: 'mapa', label: 'Mapa de calor con su tabla por zona' },
    { id: 'resumen', label: 'Tabla resumen (según “Agrupar por”)', def: true },
    { id: 'detalle', label: 'Lista de gestiones', def: true },
    { id: 'eventos', label: 'Próximos eventos' }
  ];
  const REPORT_COLS = [
    { id: 'folio', label: 'Folio', w: 5, x: 8, get: g => g.id, basic: true },
    { id: 'solicitante', label: 'Nombre completo', w: 14, x: 28, get: g => g.solicitante, basic: true },
    { id: 'curp', label: 'CURP', w: 12, x: 21, get: g => g.curp },
    { id: 'telefono', label: 'Teléfono', w: 9, x: 14, get: g => g.telefono },
    { id: 'direccion', label: 'Calle y número', w: 14, x: 28, get: g => [g.calle, g.numero].filter(Boolean).join(' ') },
    { id: 'colonia', label: 'Colonia', w: 12, x: 22, get: g => g.colonia, basic: true },
    { id: 'cp', label: 'Código postal', w: 6, x: 12, get: g => g.cp },
    { id: 'seccion', label: 'Sección', w: 6, x: 9, get: g => g.seccion },
    { id: 'municipio', label: 'Municipio', w: 9, x: 15, get: g => g.municipio },
    { id: 'responsable', label: 'Responsable', w: 12, x: 22, get: g => g.responsable, basic: true },
    { id: 'dependencia', label: 'Dependencia', w: 18, x: 40, get: g => g.dependencia ? g.dependencia + (g.area ? ' · ' + g.area : '') : '', basic: true },
    { id: 'tipo', label: 'Tipo de apoyo', w: 12, x: 24, get: g => g.tipo },
    { id: 'prioridad', label: 'Prioridad', w: 7, x: 10, get: g => PRIORIDAD_LABEL[g.prioridad] || '' },
    { id: 'medio', label: 'Medio de recepción', w: 12, x: 24, get: g => g.medio },
    { id: 'fuente', label: 'Fuente de ingreso', w: 11, x: 22, get: g => g.fuente },
    { id: 'estado', label: 'Estado', w: 12, x: 13, get: g => (ESTATUS_LABEL[g.estatus] || '') + (isVencida(g) ? ' · Vencida' : ''), basic: true },
    { id: 'ingreso', label: 'Fecha de ingreso', w: 7, x: 15, get: g => fmtDate(g.fechaIngreso), basic: true },
    { id: 'primer', label: 'Primer contacto', w: 7, x: 15, get: g => g.primerContacto ? fmtDate(g.primerContacto) : '' },
    { id: 'limite', label: 'Fecha límite', w: 7, x: 13, get: g => g.fechaLimite ? fmtDate(g.fechaLimite) : '', basic: true },
    { id: 'actualizacion', label: 'Última actualización', w: 7, x: 18, get: g => fmtDate(g.fechaActualizacion) },
    { id: 'monto', label: 'Monto estimado', w: 8, x: 15, get: g => Number(g.monto) || 0, money: true, basic: true },
    { id: 'descripcion', label: 'Detalle del problema', w: 22, x: 50, get: g => g.descripcion, wrap: true },
    { id: 'observaciones', label: 'Observaciones', w: 18, x: 50, get: g => g.observaciones, wrap: true }
  ];
  const DEFAULT_RCFG = () => ({
    title: 'Reporte de gestiones', orient: 'h', chart: 'donut', mapView: 'zona', pivots: [],
    parts: REPORT_PARTS.filter(p => p.def).map(p => p.id),
    cols: REPORT_COLS.filter(c => c.basic).map(c => c.id)
  });
  function reportCfg() { return Object.assign(DEFAULT_RCFG(), data.config.reportCfg || {}); }
  function readBuilder() {
    return {
      title: $('rbTitle').value.trim() || 'Reporte de gestiones',
      orient: $('rbOrient').value, chart: $('rbChart').value, mapView: $('rbMapView').value,
      pivots: [...document.querySelectorAll('#rbPivots .pv-row')].map(r => ({
        rows: r.querySelector('[data-pv="rows"]').value, cols: r.querySelector('[data-pv="cols"]').value,
        val: r.querySelector('[data-pv="val"]').value, show: r.querySelector('[data-pv="show"]').value
      })),
      parts: [...document.querySelectorAll('#rbParts input:checked')].map(i => i.value),
      cols: [...document.querySelectorAll('#rbCols input:checked')].map(i => i.value)
    };
  }
  function renderBuilder() {
    const cfg = reportCfg();
    $('rbTitle').value = cfg.title;
    $('rbOrient').value = cfg.orient;
    $('rbChart').value = cfg.chart;
    $('rbMapView').value = cfg.mapView || 'zona';
    renderPivotRows(cfg.pivots || []);
    $('rbParts').innerHTML = REPORT_PARTS.map(p => `<label class="chk"><input type="checkbox" value="${p.id}"${cfg.parts.includes(p.id) ? ' checked' : ''}>${esc(p.label)}</label>`).join('');
    $('rbCols').innerHTML = REPORT_COLS.map(c => `<label class="chk"><input type="checkbox" value="${c.id}"${cfg.cols.includes(c.id) ? ' checked' : ''}>${esc(c.label)}</label>`).join('');
    const tpls = data.config.plantillas || [];
    $('rbTpl').innerHTML = `<option value="">— Sin plantilla —</option>` + tpls.map((t, i) => `<option value="${i}"${data.config.reportTpl === i ? ' selected' : ''}>${esc(t.nombre)}</option>`).join('');
    $('rbDelTpl').classList.toggle('hidden', $('rbTpl').value === '');
    updateBuilderSummary();
  }
  // ---- Tablas dinámicas ----
  const PV_DIMS = ['dependencia', 'responsable', 'estatus', 'prioridad', 'colonia', 'zona', 'seccion', 'medio', 'fuente', 'tipo', 'municipio', 'mes'];
  const PV_VALS = { count: 'Número de gestiones', monto: 'Monto estimado', vencidas: 'Vencidas' };
  const PV_SHOW = { tabla: 'Tabla', barras: 'Gráfica de barras', circulo: 'Gráfica de círculo', 'tabla+barras': 'Tabla y barras' };
  function renderPivotRows(pivots) {
    const defs = dimDefs();
    const opt = (sel, list, labels) => list.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(labels[k] || (defs[k] && defs[k].name) || k)}</option>`).join('');
    $('rbPivots').innerHTML = pivots.map((pv, i) => `<div class="pv-row" data-i="${i}">
      <label>Filas<select class="input" data-pv="rows">${opt(pv.rows, PV_DIMS, {})}</select></label>
      <label>Columnas<select class="input" data-pv="cols"><option value="">— ninguna —</option>${opt(pv.cols, PV_DIMS, {})}</select></label>
      <label>Valor<select class="input" data-pv="val">${opt(pv.val, Object.keys(PV_VALS), PV_VALS)}</select></label>
      <label>Mostrar como<select class="input" data-pv="show">${opt(pv.show, Object.keys(PV_SHOW), PV_SHOW)}</select></label>
      <button type="button" class="pv-del" data-pv-del="${i}" aria-label="Quitar esta tabla">✕ Quitar</button></div>`).join('');
    $('rbPivotsHint').classList.toggle('hidden', pivots.length > 0);
    $('rbPivotActions').classList.toggle('hidden', !pivots.length);
  }
  // Calcula una tabla dinámica: filas × columnas con el valor elegido
  function computePivot(list, pv, defs = dimDefs()) {
    const val = g => pv.val === 'monto' ? (Number(g.monto) || 0) : pv.val === 'vencidas' ? (isVencida(g) ? 1 : 0) : 1;
    const rowsG = groupByDim(list, pv.rows, defs);
    let colsG = pv.cols ? groupByDim(list, pv.cols, defs) : [];
    const MAXC = 10;
    let otros = false;
    if (colsG.length > MAXC) { otros = true; colsG = colsG.slice(0, MAXC); }
    const colIdx = new Map(colsG.map((c, i) => [c.key, i]));
    const nC = colsG.length + (otros ? 1 : 0);
    const rows = rowsG.map(r => ({ key: r.key, label: r.label, color: r.color, cells: new Array(nC).fill(0), total: 0 }));
    const rowIdx = new Map(rows.map((r, i) => [r.key, i]));
    const colTot = new Array(nC).fill(0);
    let grand = 0;
    list.forEach(g => {
      const r = rows[rowIdx.get(defs[pv.rows].key(g))];
      const v = val(g);
      r.total += v;
      grand += v;
      if (pv.cols) {
        const ck = defs[pv.cols].key(g);
        const ci = colIdx.has(ck) ? colIdx.get(ck) : nC - 1;
        r.cells[ci] += v;
        colTot[ci] += v;
      }
    });
    if (pv.val !== 'count' && !defs[pv.rows].order && !defs[pv.rows].sortKey) rows.sort((a, b) => b.total - a.total);
    const colLabels = colsG.map(c => c.label).concat(otros ? ['Otros'] : []);
    const fmt = v => pv.val === 'monto' ? money(v) : String(v);
    const title = `${PV_VALS[pv.val]} por ${defs[pv.rows].name.toLowerCase()}${pv.cols ? ' y ' + defs[pv.cols].name.toLowerCase() : ''}`;
    return { title, rowName: defs[pv.rows].name, colLabels, rows, colTot, grand, fmt };
  }
  function renderPivotPreview() {
    const cfg = readBuilder();
    const box = $('rbPreview');
    if (!cfg.pivots.length) { box.classList.add('hidden'); return; }
    const list = applyFilters(data.gestiones, reportFilters());
    const defs = dimDefs();
    $('rbPreviewBody').innerHTML = cfg.pivots.map(pv => {
      const P = computePivot(list, pv, defs);
      const max = Math.max(1, ...P.rows.flatMap(r => P.colLabels.length ? r.cells : [r.total]));
      const shade = v => v ? `background:rgba(37,99,235,${(0.08 + 0.32 * v / max).toFixed(2)})` : '';
      return `<div class="pv-table"><h4>${esc(P.title)} <span class="muted">· ${esc(PV_SHOW[pv.show])} en el PDF</span></h4><div class="table-wrap"><table class="table">
        <thead><tr><th>${esc(P.rowName)}</th>${P.colLabels.map(c => `<th class="num">${esc(c)}</th>`).join('')}<th class="num">Total</th></tr></thead>
        <tbody>${P.rows.slice(0, 60).map(r => `<tr><td><span class="sw-dot" style="background:${r.color}"></span>${esc(r.label)}</td>${r.cells.slice(0, P.colLabels.length).map(v => `<td class="num heat" style="${shade(v)}">${v ? esc(P.fmt(v)) : '—'}</td>`).join('')}<td class="num"><strong>${esc(P.fmt(r.total))}</strong></td></tr>`).join('')}
        <tr class="total-row"><td>Total</td>${P.colTot.slice(0, P.colLabels.length).map(v => `<td class="num">${esc(P.fmt(v))}</td>`).join('')}<td class="num">${esc(P.fmt(P.grand))}</td></tr></tbody></table></div></div>`;
    }).join('');
    box.classList.remove('hidden');
  }

  function updateBuilderSummary() {
    renderPivotPreview();
    const c = readBuilder();
    const n = applyFilters(data.gestiones, reportFilters()).length;
    $('rbSummary').textContent = `${plural(n, 'gestión').replace('gestións', 'gestiones')} con los filtros · ${c.parts.length} ${c.parts.length === 1 ? 'parte' : 'partes'} · ${c.cols.length} columnas`;
  }
  async function saveBuilder() {
    data.config.reportCfg = readBuilder();
    updateBuilderSummary();
    await persist();
  }

  const EST_HEX = { capturado: '#2563eb', curso: '#0e7490', detenido: '#7c3aed', terminado: '#15803d', cancelado: '#b91c1c' };

  // Arma el PDF con las partes elegidas
  function buildReportPdf(list, cfg, opts2 = {}) {
    const { filtersText = '', groupBy = null, groupRows = null } = opts2;
    const name = (getPrefs().nombre || '').trim() || DEFAULT_NAME;
    const brand = getPrefs().tema === 'oscuro' ? '#1f3a5f' : (cssVar('--primary') || '#1f3a5f');
    const vertical = cfg.orient === 'v';
    const doc = PDF.create(vertical ? { width: 612, height: 792 } : {});
    const M = doc.M, TW = doc.contentW;
    const has = id => cfg.parts.includes(id);
    const sub = t => { doc.ensure(50); doc.text(M, doc.y, t, { size: 11, bold: true }); doc.y += 17; };

    doc.rect(M, doc.y, TW, 4, { fill: brand });
    doc.y += 12;
    doc.text(M, doc.y, name, { size: 18, bold: true, color: brand, maxW: TW * 0.55 });
    doc.text(M + TW, doc.y + 4, `Generado el ${longDate(today()).toLowerCase()}`, { size: 9, color: '#6b7280', align: 'right' });
    doc.y += 24;
    doc.text(M, doc.y, cfg.title, { size: 12.5, bold: true, maxW: TW });
    doc.y += 16;
    doc.text(M, doc.y, filtersText, { size: 8.5, color: '#6b7280', maxW: TW });
    doc.y += 20;

    if (has('kpis')) {
      const abiertas = list.filter(g => !CERRADOS.includes(g.estatus)).length;
      const kpis = [
        ['Total de gestiones', String(list.length), brand, plural(abiertas, 'abierta')],
        ['Vencidas', String(list.filter(isVencida).length), '#dc2626', 'Pasaron su fecha límite'],
        ['En curso', String(list.filter(g => g.estatus === 'curso').length), EST_HEX.curso, ''],
        ['Detenido', String(list.filter(g => g.estatus === 'detenido').length), EST_HEX.detenido, ''],
        ['Terminado', String(list.filter(g => g.estatus === 'terminado').length), EST_HEX.terminado, ''],
        ['Monto estimado', money(list.reduce((s2, g) => s2 + (Number(g.monto) || 0), 0)), '#1f2933', '']
      ];
      const perRow = vertical ? 3 : 6;
      const gap = 8, bw = (TW - gap * (perRow - 1)) / perRow, bh = 50;
      kpis.forEach(([lbl, val, col, sb], i) => {
        if (i && i % perRow === 0) doc.y += bh + gap;
        const x = M + (i % perRow) * (bw + gap);
        doc.rect(x, doc.y, bw, bh, { fill: '#f5f7fa', stroke: '#d9dee5' });
        doc.rect(x, doc.y, 3, bh, { fill: col });
        doc.text(x + 10, doc.y + 8, lbl, { size: 8, color: '#6b7280', maxW: bw - 14 });
        doc.text(x + 10, doc.y + 20, val, { size: i === 5 ? 12 : 17, bold: true, color: col, maxW: bw - 14 });
        if (sb) doc.text(x + 10, doc.y + 39, sb, { size: 7.5, color: '#6b7280', maxW: bw - 14 });
      });
      doc.y += bh + 18;
    }

    // Gráficas (estado, responsable, dependencia)
    const charts = [];
    if (has('estado')) charts.push(['Gestiones por estado', ESTATUS.map(e => ({ label: e.label, value: list.filter(g => g.estatus === e.id).length, color: EST_HEX[e.id] }))]);
    if (has('responsable')) {
      const rg = respGroups(list), named = rg.filter(r => r.key !== '~'), sin = rg.find(r => r.key === '~');
      const sl = named.slice(0, 8).map(r => ({ label: r.label, value: r.total, color: r.color }));
      if (named.length > 8) sl.push({ label: `Otros (${named.length - 8})`, value: named.slice(8).reduce((a2, r) => a2 + r.total, 0), color: '#cbd5e1' });
      if (sin) sl.push({ label: 'Sin asignar', value: sin.total, color: GRAY });
      charts.push(['Gestiones por responsable', sl]);
    }
    if (has('dependencia')) {
      const m = {};
      list.forEach(g => { const k = g.dependencia || 'Sin especificar'; m[k] = (m[k] || 0) + 1; });
      const arr = Object.entries(m).sort((a2, b2) => b2[1] - a2[1]);
      const sl = arr.slice(0, 8).map(([k, v], i) => ({ label: k, value: v, color: k === 'Sin especificar' ? GRAY : PALETTE[i % PALETTE.length] }));
      if (arr.length > 8) sl.push({ label: `Otras (${arr.length - 8})`, value: arr.slice(8).reduce((a2, x) => a2 + x[1], 0), color: '#cbd5e1' });
      charts.push(['Gestiones por dependencia', sl]);
    }
    if (charts.length) {
      if (cfg.chart === 'bars') {
        charts.forEach(([t, sl]) => {
          sub(t);
          const tot = sl.reduce((a2, x) => a2 + x.value, 0);
          doc.bars(sl.map(x => ({ label: x.label, value: x.value, color: x.color, suffix: `  (${tot ? Math.round(x.value / tot * 100) : 0}%)` })), { labelW: vertical ? 150 : 210 });
        });
      } else {
        const twoUp = !vertical;
        const bw = twoUp ? (TW - 20) / 2 : TW, bh = 175;
        charts.forEach(([t, sl], i) => {
          const col = twoUp ? i % 2 : 0;
          if (col === 0) doc.ensure(bh + 12);
          const x = M + col * (bw + 20), y = doc.y;
          doc.rect(x, y, bw, bh, { stroke: '#d9dee5' });
          doc.text(x + 12, y + 10, t, { size: 10.5, bold: true });
          doc.donut(x + 82, y + 102, 56, 34, sl, { center: String(list.length), sub: 'gestiones' });
          doc.legend(x + 160, y + 38, bw - 175, sl.slice(0, 9));
          if (!twoUp || col === 1 || i === charts.length - 1) doc.y = y + bh + 14;
        });
      }
    }

    if (has('respEstado')) {
      const rg = respGroups(list);
      doc.ensure(60);
      doc.text(M, doc.y, 'Responsable y estado', { size: 11, bold: true });
      let lx = M + 160;
      ESTATUS.forEach(e => { doc.rect(lx, doc.y + 2, 8, 8, { fill: EST_HEX[e.id] }); lx += 12 + doc.text(lx + 12, doc.y + 1, e.label, { size: 8, color: '#6b7280' }) + 12; });
      doc.y += 18;
      const maxT = Math.max(1, ...rg.map(r => r.total));
      const labelW = vertical ? 130 : 170, trackW = TW - labelW - 75, barH = 13;
      rg.forEach(r => {
        doc.ensure(barH + 6);
        doc.text(M, doc.y + 2, r.label, { size: 8.5, maxW: labelW - 8 });
        let x = M + labelW;
        const full = trackW * r.total / maxT;
        ESTATUS.forEach(e => { const n = r.est[e.id] || 0; if (!n) return; const w = full * n / r.total; doc.rect(x, doc.y, w, barH, { fill: EST_HEX[e.id] }); x += w; });
        doc.text(M + labelW + trackW + 8, doc.y + 2, String(r.total) + (r.vencidas ? `  (${r.vencidas} venc.)` : ''), { size: 8.5, bold: true });
        doc.y += barH + 6;
      });
      doc.y += 10;
    }

    if (has('zonas')) {
      const z = new Map();
      list.forEach(g => { if (!g.colonia) return; const k = MapaGeo.normColonia(g.colonia); const it = z.get(k) || { label: g.colonia, value: 0 }; it.value++; z.set(k, it); });
      const zt = [...z.values()].sort((a2, b2) => b2.value - a2.value).slice(0, 12);
      if (zt.length) { sub('Colonias con más gestiones'); doc.bars(zt.map(x => ({ label: x.label, value: x.value, color: '#dc2626' })), { labelW: vertical ? 150 : 190 }); }
    }

    if (has('mapa') && opts2.mapGeo) drawMapPdf(doc, list, cfg.mapView || 'zona', opts2.mapGeo, { vertical, brand, sub });

    // Tablas dinámicas y gráficas a la medida
    (cfg.pivots || []).forEach(pv => {
      const P = computePivot(list, pv);
      sub(P.title);
      if (pv.show === 'circulo') {
        const named = P.rows.filter(r => r.key !== '~');
        const sl = named.slice(0, 9).map(r => ({ label: r.label, value: r.total, color: r.color }));
        if (named.length > 9) sl.push({ label: `Otros (${named.length - 9})`, value: named.slice(9).reduce((a2, r) => a2 + r.total, 0), color: '#cbd5e1' });
        const sinR = P.rows.find(r => r.key === '~');
        if (sinR) sl.push({ label: sinR.label, value: sinR.total, color: GRAY });
        const bh = 175;
        doc.ensure(bh + 10);
        const y = doc.y;
        doc.rect(M, y, TW, bh, { stroke: '#d9dee5' });
        const centro = P.fmt(P.grand);
        doc.donut(M + 95, y + 88, 62, 38, sl, { center: centro.length > 7 ? '' : centro, sub: ({ monto: 'monto total', vencidas: 'vencidas', count: 'gestiones' })[pv.val] });
        doc.legend(M + 190, y + 20, Math.min(TW - 210, 420), sl);
        doc.y = y + bh + 14;
      }
      if (pv.show === 'barras' || pv.show === 'tabla+barras') {
        doc.bars(P.rows.slice(0, 20).map(r => ({ label: r.label, value: pv.val === 'monto' ? Math.round(r.total) : r.total, color: r.color, suffix: pv.val === 'monto' ? '' : `  (${P.grand ? Math.round(r.total / P.grand * 100) : 0}%)` })), { labelW: vertical ? 150 : 210 });
      }
      if (pv.show === 'tabla' || pv.show === 'tabla+barras') {
        const nC = P.colLabels.length;
        const first = nC ? (vertical ? 0.26 : 0.24) : 0.6;
        const rest = (1 - first) / (nC + 1);
        const cols = [{ header: P.rowName, w: first, wrap: true, maxLines: 2 }, ...P.colLabels.map(c => ({ header: c, w: rest, align: 'right' })), { header: 'Total', w: rest, align: 'right', bold: true }];
        const size = nC > 8 ? 6.5 : nC > 5 ? 7.2 : 8;
        doc.table(cols, P.rows.map(r => [r.label, ...r.cells.slice(0, nC).map(v => v ? P.fmt(v) : '—'), P.fmt(r.total)]),
          { headFill: brand, size, rowH: size + 7, totalRow: ['Total', ...P.colTot.slice(0, nC).map(v => P.fmt(v)), P.fmt(P.grand)] });
      }
    });

    if (has('resumen') && groupBy && groupRows && groupRows.length) {
      sub(`Resumen por ${GROUP_LABEL[groupBy].toLowerCase()}`);
      const cols = [{ header: GROUP_LABEL[groupBy], w: vertical ? 0.26 : 0.30 }, { header: 'Total', w: 0.07, align: 'right' }, { header: '%', w: 0.06, align: 'right' },
        ...ESTATUS.map(e => ({ header: e.label, w: vertical ? 0.085 : 0.08, align: 'right' })), { header: 'Vencidas', w: vertical ? 0.08 : 0.07, align: 'right' }, { header: 'Monto', w: vertical ? 0.105 : 0.10, align: 'right' }];
      const venc = list.filter(isVencida).length, montoT = list.reduce((s2, g) => s2 + (Number(g.monto) || 0), 0);
      doc.table(cols, groupRows.map(r => [r.label, r.total, `${Math.round(r.total / list.length * 100)}%`, ...ESTATUS.map(e => r.est[e.id] || 0), r.vencidas, money(r.monto)]),
        { headFill: brand, size: vertical ? 7.5 : 8, totalRow: ['Total', list.length, '100%', ...ESTATUS.map(e => list.filter(g => g.estatus === e.id).length), venc, money(montoT)] });
    }

    if (has('detalle') && cfg.cols.length) {
      sub(`Lista de gestiones (${list.length})`);
      const sel = REPORT_COLS.filter(c => cfg.cols.includes(c.id));
      // Ancho mínimo (en puntos) para que fechas, folio, estado y montos no se corten
      const MIN = { folio: 30, ingreso: 50, primer: 50, limite: 50, actualizacion: 50, estado: 74, prioridad: 40, cp: 36, seccion: 38, monto: 58, telefono: 56, curp: 92 };
      const totalW = sel.reduce((a2, c) => a2 + c.w, 0);
      let ws = sel.map(c => c.w / totalW * TW);
      for (let k = 0; k < 3; k++) {
        const fixed = sel.map((c, i) => MIN[c.id] && ws[i] < MIN[c.id]);
        if (!fixed.some(Boolean)) break;
        const need = sel.reduce((a2, c, i) => a2 + (fixed[i] ? MIN[c.id] - ws[i] : 0), 0);
        const flex = sel.reduce((a2, c, i) => a2 + (fixed[i] || MIN[c.id] ? 0 : ws[i]), 0) || 1;
        ws = ws.map((w, i) => fixed[i] ? MIN[sel[i].id] : (MIN[sel[i].id] ? w : w - need * w / flex));
      }
      const cols = sel.map((c, i) => ({
        header: ({ solicitante: 'Nombre', ingreso: 'Ingreso', primer: '1er contacto', limite: 'Límite', actualizacion: 'Actualiz.', monto: 'Monto', medio: 'Medio', fuente: 'Fuente', direccion: 'Calle y núm.', descripcion: 'Detalle del problema' })[c.id] || c.label,
        w: ws[i] / TW, wrap: (!MIN[c.id] || c.id === 'estado') && !c.money, maxLines: c.wrap ? 4 : 2, align: c.money ? 'right' : 'left', bold: c.id === 'estado',
        color: c.id === 'estado' ? (r => r._venc ? '#dc2626' : (EST_HEX[r._est] || '#1f2933')) : null
      }));
      const rowsD = list.map(g => {
        const r = sel.map(c => { const v = c.get(g); return c.money ? (v ? money(v) : '—') : (c.id === 'folio' ? '#' + v : (v === '' || v === null || v === undefined ? '—' : v)); });
        r._venc = isVencida(g); r._est = g.estatus;
        return r;
      });
      const size = sel.length > 12 ? 6.5 : sel.length > 9 ? 7 : 8;
      doc.table(cols, rowsD, { headFill: brand, size, rowH: size + 7 });
    }

    if (has('eventos')) {
      const hoy = today();
      const prox = data.eventos.filter(ev => ev.fecha && ev.fecha >= hoy).sort((a2, b2) => (a2.fecha + (a2.hora || '')).localeCompare(b2.fecha + (b2.hora || ''))).slice(0, 15);
      if (prox.length) {
        sub('Próximos eventos');
        doc.table([{ header: 'Fecha', w: 0.13 }, { header: 'Hora', w: 0.08 }, { header: 'Evento', w: 0.34 }, { header: 'Colonia / lugar', w: 0.31 }, { header: 'Gestiones', w: 0.14, align: 'right' }],
          prox.map(ev => [fmtDate(ev.fecha), ev.hora || '—', ev.titulo || 'Evento', [ev.colonia, ev.lugar].filter(Boolean).join(' · ') || '—', (ev.gestiones || []).length]), { headFill: brand });
      }
    }
    return doc.blob({ footer: `${name} · ${cfg.title} · ${fmtDate(today())}` });
  }

  // Mapa de calor dentro del PDF + tabla por zona
  function drawMapPdf(doc, list, view, geo, { vertical, brand, sub }) {
    const M = doc.M, TW = doc.contentW;
    MapaGeo.setPalette(heatPalette());
    const groups = mapGroups(view, list);
    const keys = Object.keys(groups);
    if (!keys.length) return;
    const max = Math.max(1, ...keys.map(k => groups[k].total));
    const cosLat = Math.cos(28.6 * Math.PI / 180);
    const proj = c => [c[0] * cosLat, -c[1]];
    const keyOf = f => {
      const pr = f.properties || {};
      if (view === 'zona') return MapaGeo.normCp(pr.CP || pr.d_codigo || pr.cp);
      return MapaGeo.normSeccion(pr.SECCION || pr.seccion || pr.CVE_SECC);
    };
    const shapes = geo.features.filter(f => f.geometry && /Polygon/.test(f.geometry.type)).map(f => {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      const rings = polys.flatMap(pl => pl.map(r => r.map(proj)));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      rings.forEach(r => r.forEach(([x, y]) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }));
      return { key: keyOf(f), rings, bb: [x0, y0, x1, y1] };
    });
    const withData = shapes.filter(s2 => groups[s2.key]);
    if (!withData.length) return;
    let bx0 = Math.min(...withData.map(s2 => s2.bb[0])), by0 = Math.min(...withData.map(s2 => s2.bb[1]));
    let bx1 = Math.max(...withData.map(s2 => s2.bb[2])), by1 = Math.max(...withData.map(s2 => s2.bb[3]));
    const padX = (bx1 - bx0) * 0.12 || 0.01, padY = (by1 - by0) * 0.12 || 0.01;
    bx0 -= padX; bx1 += padX; by0 -= padY; by1 += padY;
    const boxH = vertical ? 330 : 300;
    sub(`Mapa de calor por ${view === 'zona' ? 'zona de la colonia (código postal)' : 'sección electoral'}`);
    doc.ensure(boxH + 30);
    const top = doc.y;
    const scale = Math.min(TW / (bx1 - bx0), boxH / (by1 - by0));
    const ox = M + (TW - (bx1 - bx0) * scale) / 2, oy = top + (boxH - (by1 - by0) * scale) / 2;
    const P = ([x, y]) => [ox + (x - bx0) * scale, oy + (y - by0) * scale];
    doc.rect(M, top, TW, boxH, { fill: '#f8fafc', stroke: '#d9dee5' });
    doc.clip(M, top, TW, boxH);
    shapes.forEach(s2 => {
      if (s2.bb[2] < bx0 || s2.bb[0] > bx1 || s2.bb[3] < by0 || s2.bb[1] > by1) return;
      const gr = groups[s2.key];
      doc.poly(s2.rings.map(r => r.map(P)), { fill: gr ? MapaGeo.heatColor(gr.total / max) : '#e5e7eb', stroke: '#ffffff', lw: gr ? 0.6 : 0.3 });
    });
    doc.unclip();
    doc.y = top + boxH + 6;
    // Leyenda de colores
    doc.text(M, doc.y + 1, 'Menos', { size: 7.5, color: '#6b7280' });
    for (let i = 0; i < 5; i++) doc.rect(M + 32 + i * 22, doc.y, 22, 9, { fill: MapaGeo.heatColor((i + 1) / 5) });
    doc.text(M + 32 + 5 * 22 + 6, doc.y + 1, 'Más gestiones', { size: 7.5, color: '#6b7280' });
    doc.y += 20;
    // Tabla por zona
    const rows = keys.map(k => groups[k]).sort((a2, b2) => b2.total - a2.total);
    const colLabels = g2 => { const m = new Map(); g2.items.forEach(x => { const k = MapaGeo.normColonia(x.colonia); if (k && !m.has(k)) m.set(k, x.colonia); }); return [...m.values()].join(', '); };
    const est = (g2, id) => g2.items.filter(x => x.estatus === id).length;
    doc.table([{ header: view === 'zona' ? 'Zona' : 'Sección', w: 0.11 }, { header: 'Colonias con gestiones', w: 0.37, wrap: true, maxLines: 2 }, { header: 'Total', w: 0.07, align: 'right', bold: true },
      { header: 'Capturado', w: 0.09, align: 'right' }, { header: 'En curso', w: 0.09, align: 'right' }, { header: 'Detenido', w: 0.09, align: 'right' }, { header: 'Terminado', w: 0.09, align: 'right' }, { header: 'Vencidas', w: 0.09, align: 'right' }],
      rows.map(g2 => [view === 'zona' ? 'CP ' + g2.key : 'Secc. ' + g2.key, colLabels(g2) || '—', g2.total, est(g2, 'capturado'), est(g2, 'curso'), est(g2, 'detenido'), est(g2, 'terminado'), g2.items.filter(isVencida).length]),
      { headFill: brand, size: vertical ? 7.5 : 8 });
  }

  async function exportPdf() {
    const { list, by, rows } = reportData();
    if (!list.length) return toast('No hay gestiones con estos filtros.');
    const cfg = readBuilder();
    if (!cfg.parts.length) return toast('Elige al menos una parte para incluir en el reporte.');
    await saveBuilder();
    let mapGeo = null;
    if (cfg.parts.includes('mapa')) { await loadColonias(); mapGeo = await getCarto(cfg.mapView || 'zona'); }
    const blob = buildReportPdf(list, cfg, { filtersText: filtersDescription(), groupBy: by, groupRows: rows, mapGeo });
    const fname = (cfg.title || 'reporte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'reporte';
    await deliverFile(blob, `${fname}-${today()}.pdf`);
  }

  async function exportExcel() {
    const { list, by, rows } = reportData();
    if (!list.length) return toast('No hay gestiones con estos filtros.');
    const cfg = readBuilder();
    await saveBuilder();
    const sel = REPORT_COLS.filter(c => cfg.cols.includes(c.id));
    const sheets = [];
    if (sel.length) sheets.push({
      name: 'Gestiones',
      columns: sel.map(c => ({ header: c.label, width: c.x, type: c.money ? 'money' : (c.id === 'folio' ? 'number' : 'text') })),
      rows: list.map(g => sel.map(c => { const v = c.get(g); return c.money ? (Number(v) || 0) : v; }))
    });
    if (cfg.parts.includes('resumen') || !sel.length) sheets.push({
      name: 'Resumen por ' + GROUP_LABEL[by].toLowerCase(),
      columns: [{ header: GROUP_LABEL[by], width: 36 }, { header: 'Total', width: 9, type: 'number' },
        ...ESTATUS.map(e => ({ header: e.label, width: 12, type: 'number' })), { header: 'Vencidas', width: 10, type: 'number' }, { header: 'Monto estimado', width: 16, type: 'money' }],
      rows: rows.map(r => [r.label, r.total, ...ESTATUS.map(e => r.est[e.id] || 0), r.vencidas, r.monto])
    });
    const fname = (cfg.title || 'reporte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'reporte';
    (cfg.pivots || []).forEach((pv, i) => {
      const P = computePivot(list, pv);
      const isMoney = pv.val === 'monto';
      sheets.push({
        name: `Dinámica ${i + 1}`,
        columns: [{ header: P.rowName, width: 36 }, ...P.colLabels.map(c => ({ header: c, width: 14, type: isMoney ? 'money' : 'number' })), { header: 'Total', width: 14, type: isMoney ? 'money' : 'number' }],
        rows: [...P.rows.map(r => [r.label, ...r.cells.slice(0, P.colLabels.length), r.total]), ['Total', ...P.colTot.slice(0, P.colLabels.length), P.grand]]
      });
    });
    await deliverFile(XLSX.build(sheets), `${fname}-${today()}.xlsx`);
  }

  // ================= Configuración =================
  async function renderConfig() {
    const p = getPrefs();
    $('cfgName').value = p.nombre || DEFAULT_NAME;
    $('themeOptions').innerHTML = THEMES.map(t => `<button type="button" class="theme-opt${t.id === p.tema ? ' active' : ''}" data-theme-id="${t.id}"><span class="swatch" style="background:${t.color}"></span>${t.label}</button>`).join('');
    $('cfgLock').value = String(data.config.autoLockMin || 5);
    $('cfgLastBackup').textContent = data.config.lastBackup ? `Último respaldo: ${longDate(data.config.lastBackup.slice(0, 10))}` : 'Aún no has hecho ningún respaldo.';
    const c = data.config.catalogos;
    [['catDependencias', 'dependencias'], ['catResponsables', 'responsables'], ['catMedios', 'medios'], ['catFuentes', 'fuentes'], ['catTipos', 'tipos'], ['catMunicipios', 'municipios']]
      .forEach(([id, k]) => { $(id).value = (c[k] || []).join('\n'); });
    renderBioStatus();
    const nManual = Object.keys(data.config.colSec || {}).length, nTotal = Object.keys(colSecMap()).length;
    $('cfgColSecStatus').textContent = nTotal ? `${nTotal} colonias ligadas a una sección (${nManual} indicadas por ti, ${nTotal - nManual} aprendidas de tus gestiones).` : 'Aún no hay colonias ligadas a secciones.';
    const [sec, col] = await Promise.all([getCarto('seccion'), getCarto('colonia')]);
    const zon = await getCarto('zona');
    $('cfgCartoStatus').textContent = `${sec ? `Secciones: ${sec.features.length}${sec._builtin ? ' (incluidas: municipio de Chihuahua, INE)' : ' cargadas'}.` : 'Secciones: sin cargar.'} ${zon ? `Zonas por código postal: ${zon.features.length}${zon._builtin ? ' (incluidas: Correos de México)' : ''}, con ${(coloniasCat || []).length} colonias.` : ''} ${col ? `Colonias: ${col.features.length} zonas cargadas.` : ''}`;
  }

  async function renderBioStatus() {
    const enabled = Vault.bioEnabled();
    const avail = await Vault.bioAvailable();
    $('cfgBioConfirm').classList.add('hidden');
    $('cfgBioEnable').classList.toggle('hidden', enabled || !avail);
    $('cfgBioDisable').classList.toggle('hidden', !enabled);
    $('cfgBioStatus').textContent = enabled
      ? 'Activada. En la pantalla de bloqueo toca “Entrar con huella / Face ID”. Tu contraseña sigue funcionando.'
      : avail ? 'Entra con tu huella o Face ID en lugar de escribir la contraseña. Tus datos siguen cifrados igual.'
        : 'Este dispositivo o navegador no ofrece huella / Face ID para esta app.';
  }

  async function enableBio() {
    try {
      const r = await Vault.enableBio();
      if (r === 'confirmar') {
        $('cfgBioEnable').classList.add('hidden');
        $('cfgBioConfirm').classList.remove('hidden');
        $('cfgBioStatus').textContent = 'Falta un paso: toca “Confirmar con tu huella”.';
        return;
      }
      toast('Huella activada');
      renderBioStatus();
    } catch (err) {
      bioError(err);
    }
  }
  async function confirmBio() {
    try { await Vault.confirmBio(); toast('Huella activada'); }
    catch (err) { bioError(err); }
    renderBioStatus();
  }
  function bioError(err) {
    if (err && err.name === 'NotAllowedError') return toast('Se canceló. Puedes intentarlo de nuevo.');
    if (err && err.message === 'prf') return toast('Tu iPad no permite usar la huella para descifrar en esta app. Actualiza iPadOS a la versión más reciente.', 6000);
    toast('No se pudo activar la huella.', 4000);
    console.error(err);
  }

  async function saveGeneral() {
    const p = getPrefs();
    p.nombre = $('cfgName').value.trim() || DEFAULT_NAME;
    const active = document.querySelector('.theme-opt.active');
    if (active) p.tema = active.dataset.themeId;
    setPrefs(p);
    data.config.autoLockMin = Number($('cfgLock').value) || 5;
    await persist();
    toast('Configuración guardada');
  }

  async function changePassword() {
    const old = $('cfgOldPass').value, n1 = $('cfgNewPass').value, n2 = $('cfgNewPass2').value;
    if (n1.length < 8) return toast('La nueva contraseña debe tener al menos 8 caracteres.');
    if (n1 !== n2) return toast('Las contraseñas nuevas no coinciden.');
    if (!(await Vault.verify(old))) return toast('La contraseña actual no es correcta.');
    await Vault.changePassword(n1);
    ['cfgOldPass', 'cfgNewPass', 'cfgNewPass2'].forEach(id => { $(id).value = ''; });
    toast('Contraseña cambiada. Haz un respaldo nuevo: los anteriores siguen con la contraseña vieja.', 5000);
  }

  async function saveCatalogs() {
    const parse = id => [...new Set($(id).value.split('\n').map(s => s.trim()).filter(Boolean))];
    data.config.catalogos = {
      dependencias: parse('catDependencias'), responsables: parse('catResponsables'), medios: parse('catMedios'),
      fuentes: parse('catFuentes'), tipos: parse('catTipos'), municipios: parse('catMunicipios')
    };
    await persist();
    toast('Catálogos guardados');
  }

  async function exportBackup() {
    const ok = await deliverFile(new Blob([Vault.backupText()], { type: 'application/json' }), `respaldo-${today()}.json`);
    if (ok) {
      data.config.lastBackup = new Date().toISOString();
      await persist();
      checkBackupReminder();
      if (ui.section === 'config') renderConfig();
      toast('Respaldo listo. Guárdalo en Archivos o iCloud.');
    }
  }

  async function importBackup(file) {
    if (!file) return;
    const pass = await passwordBox('Escribe la contraseña con la que se hizo ese respaldo:');
    if (pass === null) return;
    try {
      const restored = await Vault.readBackup(await readFileText(file), pass);
      const n = (restored.gestiones || []).length;
      if (!(await confirmBox(`El respaldo tiene ${n} gestiones. ¿Reemplazar TODOS los datos actuales con él?`, 'Reemplazar', true))) return;
      data = restored;
      migrate();
      await persist(); // se vuelve a cifrar con tu llave actual
      toast('Respaldo restaurado.');
      switchSection('dashboard');
    } catch (err) {
      toast(err.message === 'contrasena' ? 'La contraseña no corresponde a ese respaldo.' : 'Ese archivo no es un respaldo válido.', 4000);
    }
  }

  async function importCarto(view, file) {
    if (!file) return;
    try {
      toast('Leyendo cartografía…');
      const geo = JSON.parse(await readFileText(file));
      MapaGeo.validateGeo(geo);
      await MapaGeo.store.set(view, geo);
      cartoCache[view] = geo;
      renderConfig();
      toast(`Cartografía de ${view === 'seccion' ? 'secciones' : 'colonias'} cargada: ${geo.features.length} zonas.`);
    } catch (err) {
      toast(err instanceof SyntaxError ? 'El archivo no es un GeoJSON válido.' : (err.message || 'No se pudo cargar.'), 4500);
    }
  }

  function checkBackupReminder() {
    const b = $('backupBanner');
    if (!data || !data.gestiones.length) return b.classList.add('hidden');
    const last = data.config.lastBackup ? new Date(data.config.lastBackup) : null;
    const days = last ? Math.floor((Date.now() - last.getTime()) / 86400000) : null;
    if (days === null || days >= BACKUP_REMINDER_DAYS) {
      $('backupBannerText').textContent = days === null
        ? 'Aún no tienes un respaldo. Si borras la app o cambias de iPad, sin respaldo se pierden los datos.'
        : `Tu último respaldo fue hace ${days} días. Te recomendamos hacer uno nuevo.`;
      b.classList.remove('hidden');
    } else b.classList.add('hidden');
  }

  // ================= Eventos de la interfaz =================
  function bind() {
    $('setupForm').addEventListener('submit', handleSetup);
    $('unlockForm').addEventListener('submit', handleUnlock);
    $('restoreForm').addEventListener('submit', handleRestore);
    $('bioBtn').addEventListener('click', handleBioUnlock);
    $('showRestoreBtn').addEventListener('click', () => showLock('restoreForm'));
    $('hideRestoreBtn').addEventListener('click', () => showLock('setupForm'));
    $('lockBtn').addEventListener('click', lockNow);
    $('menuBtn').addEventListener('click', () => { $('sidebar').classList.add('open'); $('sidebarBackdrop').classList.add('open'); });
    $('sidebarBackdrop').addEventListener('click', closeSidebar);
    $('sidebarMenu').addEventListener('click', e => { const li = e.target.closest('li'); if (li) { if (li.dataset.section === 'gestiones') ui.carry = null; switchSection(li.dataset.section); } });

    // Inicio
    $('taskCards').addEventListener('click', e => {
      const c = e.target.closest('[data-card]');
      if (c) toggleDash('dEstatus', c.dataset.card);
    });
    $('donutEstado').addEventListener('click', e => donutClick('donutEstado', e));
    $('donutResp').addEventListener('click', e => donutClick('donutResp', e));
    $('legendEstado').addEventListener('click', e => { const li = e.target.closest('[data-est]'); if (li) toggleDash('dEstatus', li.dataset.est); });
    $('legendResp').addEventListener('click', e => { const li = e.target.closest('[data-resp]'); if (li) dimFilterSet(ui.dimNow, li.dataset.resp); });
    $('respBars').addEventListener('click', e => { const r = e.target.closest('[data-resp]'); if (r) dimFilterSet(ui.dim2Now, r.dataset.resp); });
    $('dDim').addEventListener('change', () => { setDashPref('dim', $('dDim').value); if (ui.donuts.donutResp) ui.donuts.donutResp.prev = {}; $('barsResp').innerHTML = ''; renderDashboard(); });
    $('dDim2').addEventListener('change', () => { setDashPref('dim2', $('dDim2').value); $('respBars').innerHTML = ''; renderDashboard(); });
    $('dViewList').addEventListener('click', () => goGestiones({}));
    $('dExportPdf').addEventListener('click', exportDashboardPdf);
    document.querySelectorAll('.icon-toggle[data-chart]').forEach(b => b.addEventListener('click', () => setChartMode(b.dataset.chart, b.dataset.next || 'bars')));
    $('barsEstado').addEventListener('click', e => { const r = e.target.closest('[data-est]'); if (r) toggleDash('dEstatus', r.dataset.est); });
    $('barsResp').addEventListener('click', e => { const r = e.target.closest('[data-resp]'); if (r) dimFilterSet(ui.dimNow, r.dataset.resp); });

    // Mapa: ubicar colonias
    $('unplaced').addEventListener('click', async e => {
      const u = e.target.closest('[data-ubicar]');
      if (u) { ui.assignColonia = u.dataset.ubicar; ui.mapSelected = null; renderMapa(); $('mapArea').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const sv = e.target.closest('[data-colsec-save]');
      if (sv) {
        const col = sv.dataset.colsecSave;
        const inp = [...document.querySelectorAll('[data-colsec-input]')].find(i => i.dataset.colsecInput === col);
        const zona = $('mView').value === 'zona';
        const sec = zona ? MapaGeo.normCp(inp && inp.value) : MapaGeo.normSeccion(inp && inp.value);
        if (!sec) return toast(zona ? 'Escribe el código postal.' : 'Escribe el número de sección.');
        if (zona) await setColCp(col, sec); else await setColSec(col, sec);
        toast(`“${col}” quedó en la ${zona ? 'zona CP' : 'sección'} ${sec}.`);
        renderMapa();
      }
    });
    $('mapLegend').addEventListener('click', e => {
      const b = e.target.closest('[data-pal]');
      if (!b) return;
      const p = getPrefs();
      p.heat = b.dataset.pal;
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
      renderMapa();
    });
    $('mapTable').addEventListener('click', e => {
      const tr = e.target.closest('[data-map-key]');
      if (!tr) return;
      ui.mapSelected = tr.dataset.mapKey;
      renderMapa();
      $('mapArea').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $('assignCancel').addEventListener('click', () => { ui.assignColonia = null; renderMapa(); });
    $('cfgColSecImport').addEventListener('change', e => { importColSec(e.target.files[0]); e.target.value = ''; });
    $('cfgColSecExport').addEventListener('click', exportColSec);

    // Directorio
    $('dirSearch').addEventListener('input', renderDirectorio);
    $('dirDependencia').addEventListener('change', renderDirectorio);
    $('dirBody').addEventListener('click', e => {
      const gb = e.target.closest('[data-dir-gestiones]');
      if (gb) { ui.carry = null; goGestiones({ responsable: gb.dataset.dirGestiones, estatus: '' }); return; }
      if (e.target.closest('a, button')) return;
      const tr = e.target.closest('tr[data-contacto]');
      if (tr) openContactoModal(data.directorio.find(c => c.id === Number(tr.dataset.contacto)));
    });
    $('contactoForm').addEventListener('submit', saveContacto);
    $('cDeleteBtn').addEventListener('click', deleteContacto);
    $('cDependencia').addEventListener('change', () => toggleArea('cDependencia', 'cAreaGroup'));
    $('dirImport').addEventListener('change', e => { importDirectorio(e.target.files[0]); e.target.value = ''; });
    $('dirExport').addEventListener('click', exportDirectorio);

    // Responsable con sugerencias del directorio
    ui.respCombo = Combo.suggest($('fResponsable'), responsableSuggestions, {
      clearable: true, clearLabel: 'Quitar responsable', emptyLabel: '— Sin responsable —',
      onPick: (it, text) => applyResponsable(it ? it.value : text)
    });
    $('fDependencia').addEventListener('change', () => toggleArea('fDependencia', 'fAreaGroup'));
    D_IDS.forEach(id => $(id).addEventListener('change', renderDashboard));
    $('dClear').addEventListener('click', () => { D_IDS.forEach(id => { $(id).value = ''; }); renderDashboard(); });
    $('hotList').addEventListener('click', e => { const li = e.target.closest('li[data-colonia]'); if (li) goToMapColonia(li.dataset.colonia); });
    let rz;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (data && ui.section === 'dashboard') renderDashboard(); }, 200); });

    // Acciones generales (delegadas)
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-action]');
      if (a) {
        const act = a.dataset.action;
        if (act === 'new-gestion') openGestionModal();
        else if (act === 'new-evento') openEventoModal();
        else if (act === 'new-contacto') openContactoModal();
        else if (act === 'go-backup') { switchSection('config'); $('backupPanel').scrollIntoView({ behavior: 'smooth' }); }
        else if (act === 'ver-sin-ubicacion') goGestiones({ sinUbicacion: true });
        else if (act === 'agenda-proximos') { ui.selectedDay = null; renderEventos(); }
        else if (act === 'clear-carry') { ui.carry = null; renderGestiones(); }
        return;
      }
      const og = e.target.closest('[data-open-gestion]');
      if (og) { const g = data.gestiones.find(x => x.id === Number(og.dataset.openGestion)); if (g) openGestionModal(g); return; }
      const oe = e.target.closest('[data-evento]');
      if (oe) {
        const ev = data.eventos.find(x => x.id === Number(oe.dataset.evento));
        if (ev) { if ($('gestionModal').classList.contains('open')) closeModal('gestionModal'); openEventoModal(ev); }
        return;
      }
      const rc = e.target.closest('[data-report-colonia]');
      if (rc) { switchSection('reportes'); R_IDS.forEach(id => { $(id).value = ''; }); $('rColonia').value = rc.dataset.reportColonia; $('rGroup').value = 'estatus'; renderReportes(); return; }
      const ec = e.target.closest('[data-event-colonia]');
      if (ec) {
        const key = MapaGeo.normColonia(ec.dataset.eventColonia);
        const ids = applyFilters(data.gestiones, mapFilters()).filter(g => MapaGeo.normColonia(g.colonia) === key).map(g => g.id);
        openEventoModal(null, { colonia: ec.dataset.eventColonia, gestiones: ids });
        return;
      }
      const nd = e.target.closest('[data-new-evento-day]');
      if (nd) openEventoModal(null, { fecha: nd.dataset.newEventoDay });
    });

    // Gestiones
    $('gSearch').addEventListener('input', renderGestiones);
    ['gFilterEstatus', 'gFilterResponsable', 'gFilterDependencia', 'gFilterPrioridad', 'gFilterSinUbicacion'].forEach(id => $(id).addEventListener('change', renderGestiones));
    $('gTableBody').addEventListener('change', e => {
      const s = e.target.closest('[data-status-id]');
      if (s) changeStatus(Number(s.dataset.statusId), s.value, s);
    });
    $('gTableBody').addEventListener('click', e => {
      if (e.target.closest('select, button')) return;
      const tr = e.target.closest('tr[data-id]');
      if (tr) openGestionModal(data.gestiones.find(g => g.id === Number(tr.dataset.id)));
    });
    $('gestionForm').addEventListener('submit', saveGestion);
    $('fCurp').addEventListener('input', checkCurp);
    // Colonia: sugerencias del catálogo; muestra su zona y sugiere sección si se conoce
    const coloniaElegida = () => {
      const name = $('fColonia').value;
      showColHint(name);
      const cpc = cpDeColonia(name);
      if (cpc && (!$('fCp').value.trim() || $('fCp').dataset.auto === '1')) { $('fCp').value = cpc; $('fCp').dataset.auto = '1'; }
      if ($('fSeccion').value.trim()) return;
      const k = MapaGeo.normColonia(name);
      if (!k) return;
      const sec = colSecMap()[k];
      if (sec) { $('fSeccion').value = sec; toast(`Sección ${sec} según la colonia (puedes cambiarla).`); }
    };
    Combo.suggest($('fColonia'), coloniaSuggestions, { onPick: (it, text) => { if (it) $('fColonia').value = it.value; coloniaElegida(); } });
    $('fColonia').addEventListener('change', coloniaElegida);
    $('fCp').addEventListener('input', () => { $('fCp').dataset.auto = ''; });
    $('gDeleteBtn').addEventListener('click', () => { if (ui.editingGestion) deleteGestion(ui.editingGestion.id); });
    $('gScheduleBtn').addEventListener('click', () => {
      const g = ui.editingGestion;
      closeModal('gestionModal');
      openEventoModal(null, { colonia: g.colonia, gestiones: [g.id], titulo: g.solicitante ? `Seguimiento: ${g.solicitante}` : `Seguimiento gestión #${g.id}` });
    });

    // Mapa
    ['mView', 'mEstatus', 'mResponsable', 'mDependencia', 'mMedio', 'mFuente', 'mDesde', 'mHasta'].forEach(id => $(id).addEventListener('change', () => {
      if (id === 'mView') ui.mapSelected = null;
      renderMapa();
    }));

    // Eventos
    $('calPrev').addEventListener('click', () => { ui.cal.m--; if (ui.cal.m < 0) { ui.cal.m = 11; ui.cal.y--; } renderEventos(); });
    $('calNext').addEventListener('click', () => { ui.cal.m++; if (ui.cal.m > 11) { ui.cal.m = 0; ui.cal.y++; } renderEventos(); });
    $('calToday').addEventListener('click', () => { const d = new Date(); ui.cal = { y: d.getFullYear(), m: d.getMonth() }; ui.selectedDay = today(); renderEventos(); });
    $('calGrid').addEventListener('click', e => {
      const d = e.target.closest('[data-day]');
      if (!d) return;
      ui.selectedDay = d.dataset.day;
      const [y, m] = ui.selectedDay.split('-').map(Number);
      if (m - 1 !== ui.cal.m) ui.cal = { y, m: m - 1 };
      renderEventos();
    });
    $('eventoForm').addEventListener('submit', saveEvento);
    $('eDeleteBtn').addEventListener('click', deleteEvento);
    $('eLinkSearch').addEventListener('input', renderLinkList);
    $('eLinkList').addEventListener('change', e => {
      const c = e.target.closest('[data-link]');
      if (!c) return;
      const id = Number(c.dataset.link);
      if (c.checked) ui.eventoLinks.add(id); else ui.eventoLinks.delete(id);
    });
    $('eLinkByColonia').addEventListener('click', () => {
      const key = MapaGeo.normColonia($('eColonia').value);
      if (!key) return toast('Escribe primero la colonia del evento.');
      const ids = data.gestiones.filter(g => MapaGeo.normColonia(g.colonia) === key).map(g => g.id);
      ids.forEach(id => ui.eventoLinks.add(id));
      renderLinkList();
      toast(ids.length ? `${ids.length} gestiones de esa colonia vinculadas` : 'No hay gestiones en esa colonia.');
    });

    // Reportes
    [...R_IDS, 'rGroup'].forEach(id => $(id).addEventListener('change', renderReportes));
    $('rClear').addEventListener('click', () => { R_IDS.forEach(id => { $(id).value = ''; }); renderReportes(); });
    $('rExcel').addEventListener('click', exportExcel);
    ['rbParts', 'rbCols'].forEach(id => $(id).addEventListener('change', saveBuilder));
    ['rbTitle', 'rbOrient', 'rbChart', 'rbMapView'].forEach(id => $(id).addEventListener('change', saveBuilder));
    $('rbPivots').addEventListener('change', saveBuilder);
    $('rbPivots').addEventListener('click', e => {
      const d = e.target.closest('[data-pv-del]');
      if (!d) return;
      const cfg = readBuilder();
      cfg.pivots.splice(Number(d.dataset.pvDel), 1);
      renderPivotRows(cfg.pivots);
      saveBuilder();
    });
    $('rbPivotsClear').addEventListener('click', async () => {
      if (!(await confirmBox('¿Borrar todas las tablas dinámicas de este reporte?', 'Borrar', true))) return;
      renderPivotRows([]);
      await saveBuilder();
      toast('Tablas dinámicas borradas');
    });
    $('rbPivotsSave').addEventListener('click', async () => {
      await saveBuilder();
      const cur = $('rbTpl').value;
      if (cur !== '') { // si estás usando una plantilla, también se actualiza
        data.config.plantillas[Number(cur)].cfg = readBuilder();
        await persist();
        toast(`Guardado en la plantilla “${data.config.plantillas[Number(cur)].nombre}”.`);
      } else toast('Tablas dinámicas guardadas');
    });
    $('rbAddPivot').addEventListener('click', () => {
      const cfg = readBuilder();
      cfg.pivots.push({ rows: 'dependencia', cols: 'estatus', val: 'count', show: 'tabla' });
      renderPivotRows(cfg.pivots);
      saveBuilder();
    });
    const setCols = ids => { document.querySelectorAll('#rbCols input').forEach(i => { i.checked = ids.includes(i.value); }); saveBuilder(); };
    $('rbColsAll').addEventListener('click', () => setCols(REPORT_COLS.map(c => c.id)));
    $('rbColsBasic').addEventListener('click', () => setCols(REPORT_COLS.filter(c => c.basic).map(c => c.id)));
    $('rbColsNone').addEventListener('click', () => setCols([]));
    $('rbTpl').addEventListener('change', async () => {
      const v = $('rbTpl').value;
      data.config.reportTpl = v === '' ? null : Number(v);
      if (v !== '') data.config.reportCfg = JSON.parse(JSON.stringify(data.config.plantillas[Number(v)].cfg));
      await persist();
      renderBuilder();
    });
    $('rbSaveTpl').addEventListener('click', async () => {
      const cur = $('rbTpl').value;
      const nombre = await textBox('Nombre de la plantilla:', cur !== '' ? data.config.plantillas[Number(cur)].nombre : $('rbTitle').value);
      if (!nombre) return;
      data.config.plantillas = data.config.plantillas || [];
      const i = data.config.plantillas.findIndex(t => norm(t.nombre) === norm(nombre));
      const tpl = { nombre: nombre.trim(), cfg: readBuilder() };
      if (i >= 0) data.config.plantillas[i] = tpl; else data.config.plantillas.push(tpl);
      data.config.reportTpl = i >= 0 ? i : data.config.plantillas.length - 1;
      await persist();
      renderBuilder();
      toast(`Plantilla “${tpl.nombre}” guardada.`);
    });
    $('rbDelTpl').addEventListener('click', async () => {
      const v = $('rbTpl').value;
      if (v === '') return;
      const t = data.config.plantillas[Number(v)];
      if (!(await confirmBox(`¿Eliminar la plantilla “${t.nombre}”?`, 'Eliminar', true))) return;
      data.config.plantillas.splice(Number(v), 1);
      data.config.reportTpl = null;
      await persist();
      renderBuilder();
    });
    $('rPdf').addEventListener('click', exportPdf);

    // Configuración
    $('themeOptions').addEventListener('click', e => {
      const b = e.target.closest('.theme-opt');
      if (!b) return;
      document.querySelectorAll('.theme-opt').forEach(x => x.classList.toggle('active', x === b));
      document.documentElement.dataset.theme = b.dataset.themeId; // vista previa
    });
    $('cfgSaveGeneral').addEventListener('click', saveGeneral);
    $('cfgChangePass').addEventListener('click', changePassword);
    $('cfgSaveCatalogs').addEventListener('click', saveCatalogs);
    $('cfgBioEnable').addEventListener('click', enableBio);
    $('cfgBioConfirm').addEventListener('click', confirmBio);
    $('cfgBioDisable').addEventListener('click', async () => {
      if (!(await confirmBox('¿Desactivar la entrada con huella? Seguirás entrando con tu contraseña.', 'Desactivar'))) return;
      Vault.disableBio();
      renderBioStatus();
      toast('Huella desactivada');
    });
    $('cfgExport').addEventListener('click', exportBackup);
    $('cfgImport').addEventListener('change', e => { importBackup(e.target.files[0]); e.target.value = ''; });
    $('cfgCartoSeccion').addEventListener('change', e => { importCarto('seccion', e.target.files[0]); e.target.value = ''; });
    $('cfgCartoColonia').addEventListener('change', e => { importCarto('colonia', e.target.files[0]); e.target.value = ''; });
    $('cfgCartoClear').addEventListener('click', async () => {
      if (!(await confirmBox('¿Quitar la cartografía cargada? Tus gestiones no se borran.', 'Quitar', true))) return;
      await MapaGeo.store.clear();
      delete cartoCache.seccion; delete cartoCache.colonia;
      renderConfig();
      toast('Cartografía quitada');
    });

    // Modales
    document.querySelectorAll('.modal').forEach(m => {
      m.addEventListener('click', e => {
        if (m.id === 'confirmModal') return;
        if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id);
      });
    });
  }

  // ================= Inicio de la app =================
  function start() {
    applyPrefs();
    ['fDependencia', 'gFilterDependencia', 'mDependencia', 'rDependencia', 'dDependencia', 'cDependencia', 'dirDependencia',
      'dResponsable', 'gFilterResponsable', 'mResponsable', 'rResponsable'].forEach(id => Combo.enhance($(id)));
    setupCollapsibles();
    setupDashLayout();
    bind();
    loadColonias();
    if (!Vault.supported()) {
      showLock('unlockForm');
      $('unlockForm').classList.add('hidden');
      $('lockError').textContent = 'Este navegador no permite cifrar los datos. Abre la app desde Safari en tu iPad.';
      return;
    }
    setupAutoLock();
    showLock(Vault.exists() ? 'unlockForm' : 'setupForm');
    document.querySelectorAll('[data-app-version]').forEach(el => { el.textContent = 'Versión ' + APP_VERSION; });
    setupUpdates();
  }

  // ================= Tablero acomodable =================
  const DEFAULT_LAYOUT = { order: ['cards', 'estado', 'grupo', 'grupoEstado', 'zonas', 'eventos'], hidden: [], full: ['cards', 'grupoEstado'] };
  function dashLayout() {
    const l = Object.assign({}, DEFAULT_LAYOUT, (getPrefs().dash || {}).layout || {});
    DEFAULT_LAYOUT.order.forEach(id => { if (!l.order.includes(id)) l.order.push(id); });
    return l;
  }
  function saveLayout(l) { setDashPref('layout', l); }
  function applyLayout() {
    const l = dashLayout();
    const grid = $('dashGrid');
    l.order.forEach(id => { const w = grid.querySelector(`[data-widget="${id}"]`); if (w) grid.appendChild(w); });
    grid.querySelectorAll('.widget').forEach(w => {
      const id = w.dataset.widget;
      w.classList.toggle('hidden-w', l.hidden.includes(id));
      w.classList.toggle('w-full', l.full.includes(id));
    });
    $('dHiddenChips').innerHTML = l.hidden.map(id => {
      const w = grid.querySelector(`[data-widget="${id}"]`);
      return `<span class="hidden-chip" data-show-widget="${id}">＋ ${esc(w ? w.dataset.name : id)}</span>`;
    }).join('');
  }
  function currentLayoutFromDom() {
    const grid = $('dashGrid');
    const ws = [...grid.querySelectorAll('.widget')];
    return {
      order: ws.map(w => w.dataset.widget),
      hidden: ws.filter(w => w.classList.contains('hidden-w')).map(w => w.dataset.widget),
      full: ws.filter(w => w.classList.contains('w-full')).map(w => w.dataset.widget)
    };
  }
  function setupDashLayout() {
    const grid = $('dashGrid');
    grid.querySelectorAll('.widget').forEach(w => {
      const tools = document.createElement('div');
      tools.className = 'w-tools';
      tools.innerHTML = '<button type="button" class="w-drag" aria-label="Mover" title="Arrastra para mover">⠿</button><button type="button" data-w-size aria-label="Cambiar ancho" title="Cambiar ancho">↔</button><button type="button" data-w-hide aria-label="Ocultar" title="Ocultar">👁</button>';
      const label = document.createElement('span');
      label.className = 'w-label';
      label.textContent = w.dataset.name;
      w.append(tools, label);
    });
    applyLayout();
    const editing = on => {
      grid.classList.toggle('editing', on);
      $('dEditTools').classList.toggle('hidden', !on);
      $('dEditLayout').classList.toggle('hidden', on);
      if (!on) renderDashboard();
    };
    $('dEditLayout').addEventListener('click', () => editing(true));
    $('dLayoutDone').addEventListener('click', () => { saveLayout(currentLayoutFromDom()); editing(false); toast('Tablero acomodado'); });
    $('dLayoutReset').addEventListener('click', () => { saveLayout(JSON.parse(JSON.stringify(DEFAULT_LAYOUT))); applyLayout(); });
    $('dHiddenChips').addEventListener('click', e => {
      const c = e.target.closest('[data-show-widget]');
      if (!c) return;
      grid.querySelector(`[data-widget="${c.dataset.showWidget}"]`).classList.remove('hidden-w');
      saveLayout(currentLayoutFromDom()); applyLayout();
    });
    grid.addEventListener('click', e => {
      const w = e.target.closest('.widget');
      if (!w || !grid.classList.contains('editing')) return;
      if (e.target.closest('[data-w-size]')) { w.classList.toggle('w-full'); saveLayout(currentLayoutFromDom()); renderDashboard(); }
      else if (e.target.closest('[data-w-hide]')) { w.classList.add('hidden-w'); saveLayout(currentLayoutFromDom()); applyLayout(); }
    });
    // Arrastrar con el dedo o el mouse desde ⠿
    let drag = null;
    grid.addEventListener('pointerdown', e => {
      const h = e.target.closest('.w-drag');
      if (!h || !grid.classList.contains('editing')) return;
      e.preventDefault();
      drag = h.closest('.widget');
      drag.classList.add('dragging');
      h.setPointerCapture(e.pointerId);
    });
    grid.addEventListener('pointermove', e => {
      if (!drag) return;
      const others = [...grid.querySelectorAll('.widget:not(.hidden-w)')].filter(w => w !== drag);
      let target = null, after = false, best = Infinity;
      others.forEach(w => {
        const r = w.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = Math.hypot(e.clientX - cx, e.clientY - cy);
        if (d < best) { best = d; target = w; after = e.clientY > cy + r.height * 0.15 || (Math.abs(e.clientY - cy) < r.height * 0.3 && e.clientX > cx); }
      });
      if (target) {
        const ref = after ? target.nextSibling : target;
        if (ref !== drag && ref !== drag.nextSibling) grid.insertBefore(drag, ref);
      }
      // desplazar la página si se arrastra cerca de los bordes
      if (e.clientY < 60) window.scrollBy(0, -12); else if (e.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
    });
    const end = () => { if (!drag) return; drag.classList.remove('dragging'); drag = null; saveLayout(currentLayoutFromDom()); };
    grid.addEventListener('pointerup', end);
    grid.addEventListener('pointercancel', end);
  }

  // ================= Barras de filtros plegables =================
  function setupCollapsibles() {
    const state = getPrefs().collapsed || {};
    document.querySelectorAll('[data-collapsible]').forEach(body => {
      const key = body.dataset.collapsible;
      const head = document.createElement('div');
      head.className = 'fbar-head';
      head.innerHTML = `<button type="button" class="fbar-toggle" aria-expanded="true"><span class="chev">▼</span><span>${esc(body.dataset.title || 'Filtros')}</span><span class="fbar-count" data-fbar-count="${key}"></span></button><div class="fbar-slot"></div>`;
      body.parentNode.insertBefore(head, body);
      body.classList.add('fbar-body');
      body.querySelectorAll('[data-fbar-action]').forEach(a => head.querySelector('.fbar-slot').appendChild(a));
      const apply = closed => {
        head.classList.toggle('collapsed', closed);
        head.querySelector('.fbar-toggle').setAttribute('aria-expanded', String(!closed));
        if (closed) {
          body.style.maxHeight = body.scrollHeight + 'px';
          void body.offsetHeight;
          body.classList.add('closed');
        } else {
          body.classList.remove('closed');
          body.style.maxHeight = body.scrollHeight + 'px';
          setTimeout(() => { if (!body.classList.contains('closed')) body.style.maxHeight = 'none'; }, 320);
        }
      };
      apply(!!state[key]);
      head.querySelector('.fbar-toggle').addEventListener('click', () => {
        const closed = !head.classList.contains('collapsed');
        apply(closed);
        const p = getPrefs();
        p.collapsed = Object.assign({}, p.collapsed, { [key]: closed });
        localStorage.setItem(PREFS_KEY, JSON.stringify(p));
      });
    });
  }
  // Muestra cuántos filtros hay puestos aunque la barra esté oculta
  function setFbarCount(key, n) {
    const el = document.querySelector(`[data-fbar-count="${key}"]`);
    if (el) el.textContent = n ? `${n} ${n === 1 ? 'filtro' : 'filtros'}` : '';
  }

  // ================= Actualizaciones =================
  function setupUpdates() {
    if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return;
    let reloading = false;
    const hadController = !!navigator.serviceWorker.controller; // la primera instalación no cuenta como actualización
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !hadController) return;
      // Si está bloqueada se recarga sola; si estás trabajando, se avisa
      if (!Vault.isOpen()) { reloading = true; location.reload(); }
      else $('updateBanner').classList.remove('hidden');
    });
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    $('updateNow').addEventListener('click', () => forceUpdate());
    $('cfgUpdate').addEventListener('click', () => forceUpdate());
  }
  // Borra solo los archivos guardados de la app (no tus datos) y recarga la versión más nueva
  async function forceUpdate() {
    toast('Buscando la versión más nueva…');
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    } catch (e) { /* sin service worker */ }
    location.reload();
  }

  start();
})();
