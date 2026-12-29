/*
 * SQL Visual Studio (also known as SQL Visual Explainer) — app shell.
 * Routes between screens, starts the SQLite engine once, keeps visitors' saved
 * progress from the previous version of the site, and wires global keys.
 */
(function (root) {
  'use strict';
  const SVS = root.SVS;

  /* ---------------- storage helpers ---------------- */
  function rawGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function rawSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function jsonGet(k) { const v = rawGet(k); if (v == null) return null; try { return JSON.parse(v); } catch (e) { return null; } }

  /* ---------------- SQLite engine: WebAssembly first, asm.js fallback (works from file:// too) ---------------- */
  const wasmInit = root.initSqlJs;
  let sqlPromise = null;
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }
  async function startSql() {
    if (location.protocol !== 'file:' && typeof wasmInit === 'function') {
      try { return await wasmInit({ locateFile: f => 'vendor/' + f }); } catch (e) { /* fall through to asm.js */ }
    }
    await loadScript('vendor/sql-asm.js');
    const asmInit = root.initSqlJs;
    root.initSqlJs = initOnce;
    return asmInit({});
  }
  function initOnce() {
    if (!sqlPromise) {
      sqlPromise = startSql().then(SQL => { migrateCustomDb(SQL); return SQL; });
      sqlPromise.catch(err => showEngineError(err));
    }
    return sqlPromise;
  }
  root.initSqlJs = initOnce;

  function showEngineError(err) {
    const el = document.getElementById('engine-error');
    if (!el) return;
    el.hidden = false;
    el.textContent = 'The SQL engine could not start in this browser (' + ((err && err.message) || err) + '). Try a current version of Chrome, Edge, Firefox or Safari.';
  }

  /* ---------------- .db file -> plain SQL, so it lives next to the sample tables ---------------- */
  function builtInTables() {
    const D = root.VizDatasets, set = new Set();
    if (D) D.ORDER.forEach(id => (D.DATASETS[id].tables || []).forEach(t => set.add(t)));
    return set;
  }
  function ident(s) { const c = String(s == null ? '' : s).replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1'); return c || 'col'; }
  function literal(v) {
    if (v == null) return 'NULL';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
    if (v instanceof Uint8Array) return "X'" + Array.from(v, b => b.toString(16).padStart(2, '0')).join('') + "'";
    return "'" + String(v).replace(/'/g, "''") + "'";
  }
  function dbToSql(SQL, bytes, builtIn) {
    const db = new SQL.Database(bytes);
    const taken = new Set(builtIn || builtInTables());
    const tables = [], renamed = [], parts = [];
    try {
      const r = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
      const names = r.length ? r[0].values.map(x => x[0]) : [];
      names.forEach(name => {
        let nn = ident(name);
        if (taken.has(nn)) { nn = nn + '_db'; renamed.push(name + ' → ' + nn); }
        taken.add(nn);
        const info = db.exec('PRAGMA table_info("' + String(name).replace(/"/g, '""') + '")');
        const cols = info.length ? info[0].values : [];
        if (!cols.length) return;
        const pks = cols.filter(c => c[5]).sort((a, b) => a[5] - b[5]);
        const defs = cols.map(c => ident(c[1]) + (c[2] ? ' ' + String(c[2]).replace(/[^\w() ,]/g, '') : '') + (pks.length === 1 && c[5] ? ' PRIMARY KEY' : ''));
        if (pks.length > 1) defs.push('PRIMARY KEY (' + pks.map(c => ident(c[1])).join(', ') + ')');
        parts.push('DROP TABLE IF EXISTS ' + nn + ';\nCREATE TABLE ' + nn + ' (' + defs.join(', ') + ');');
        const st = db.prepare('SELECT * FROM "' + String(name).replace(/"/g, '""') + '"');
        let batch = [];
        const flush = () => { if (batch.length) parts.push('INSERT INTO ' + nn + ' VALUES\n' + batch.join(',\n') + ';'); batch = []; };
        while (st.step()) { batch.push('(' + st.get().map(literal).join(', ') + ')'); if (batch.length >= 200) flush(); }
        st.free(); flush();
        tables.push(nn);
      });
    } finally { db.close(); }
    return { sql: parts.join('\n'), tables, renamed };
  }

  /* ---------------- carry over progress from the previous version of the site ---------------- */
  function migrate() {
    if (rawGet('svs-migrated-v1')) return;
    const q = jsonGet('sqlve.query'), ds = jsonGet('sqlve.ds');
    if (q && !rawGet('svs-last')) rawSet('svs-last', JSON.stringify({ sql: q, ds: Array.isArray(ds) ? (ds[0] || 'web') : (ds || 'web') }));
    const m = jsonGet('sqlve.mastered');
    const C = root.VizConcepts && root.VizConcepts.CONCEPTS;
    if (Array.isArray(m) && m.length && C && !rawGet('svs-learned')) {
      const done = {};
      m.forEach(id => { const i = C.findIndex(c => c.id === id); if (i >= 0) done[i] = true; });
      rawSet('svs-learned', JSON.stringify(done));
    }
    rawSet('svs-migrated-v1', '1');
  }
  function migrateCustomDb(SQL) {
    const b64 = jsonGet('sqlve.customDb');
    if (!b64) return;
    try {
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const d = dbToSql(SQL, bytes);
      if (d.tables.length) rawSet('svs-user-sql', (rawGet('svs-user-sql') || '') + '\n' + d.sql);
    } catch (e) { /* unreadable old upload: drop it */ }
    try { localStorage.removeItem('sqlve.customDb'); } catch (e) { /* ignore */ }
  }

  /* ---------------- routing ---------------- */
  const ROUTES = { '': 'Main', visualize: 'Main', visualizer: 'Main', learn: 'Learn', practice: 'Practice', challenges: 'Practice', build: 'Build', builder: 'Build', data: 'Data', tables: 'Data' };
  const TITLES = {
    Main: 'SQL Visual Studio · SQL Visual Explainer: See How SQL Runs',
    Learn: 'Learn SQL in 51 Lessons · SQL Visual Studio · SQL Visual Explainer',
    Practice: '260 SQL Challenges · SQL Visual Studio · SQL Visual Explainer',
    Build: 'SQL Query Builder · SQL Visual Studio · SQL Visual Explainer',
    Data: 'Sample SQL Databases · SQL Visual Studio · SQL Visual Explainer'
  };
  // <html data-page="explainer"> is /sql-explainer: the Visualize screen with its own heading and text.
  const PAGE = root.SVSPage = document.documentElement.getAttribute('data-page') || '';
  let current = null;
  const appEl = () => document.getElementById('app');
  function route() {
    const key = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || '').toLowerCase();
    if (PAGE && key) { location.replace('./' + location.hash); return; }   // the menu on /sql-explainer leads to the main app
    const name = ROUTES[key] || 'Main';
    if (name === current) { const L = SVS.activeLogic(); if (L && typeof L.openLink === 'function') L.openLink(); return; }
    const first = current === null;
    current = name;
    if (!PAGE) document.title = TITLES[name];
    const seo = document.getElementById('seo');
    if (seo) seo.remove();
    const copy = document.getElementById('svs-copy');   // the text under the tool stays, but only under Visualize
    if (copy) copy.hidden = name !== 'Main';
    SVS.mount(name, appEl());
    window.scrollTo(0, 0);   // every screen opens at its top, the first one too
  }
  // Tips on Learn, Practice, Build and Data: when a new one opens out of view, scroll to it (Visualize does this itself).
  let tipText = '';
  function showTip() {
    const tip = current === 'Main' ? null : appEl().querySelector('.tour-tip'), text = tip ? tip.textContent : '';
    if (text === tipText) return;
    tipText = text;
    if (tip) requestAnimationFrame(() => {
      const r = tip.getBoundingClientRect(), panel = tip.closest('.tour-on');
      if (getComputedStyle(tip).position === 'fixed') {   // phones: the tip sits at the bottom, so bring its panel to the top
        const p = panel && panel.getBoundingClientRect();
        if (p && (p.top < 0 || p.top > r.top - 120)) window.scrollBy(0, p.top - 12);
      } else if (r.top < 8 || r.bottom > window.innerHeight - 8) tip.scrollIntoView({ block: 'center' });
    });
  }
  // Do not let the browser put a reloaded page back where it was: it would land mid-page,
  // because the screens are drawn after load and are a different height at first.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  let movedByVisitor = false;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => window.addEventListener(t, () => { movedByVisitor = true; }, { once: true, passive: true, capture: true }));
  window.addEventListener('load', () => { if (!movedByVisitor) window.scrollTo(0, 0); });

  /* ---------------- global keys: arrows step through Visualize ---------------- */
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable)) return;
    const L = SVS.activeLogic();
    if (L && typeof L.onGlobalKey === 'function' && L.onGlobalKey(e)) e.preventDefault();
  });

  root.SVSApp = { dbToSql, builtInTables };

  function boot() {
    const saved = jsonGet('sqlve.theme');
    SVS.setTheme(saved === 'light' ? 'light' : 'dark', true);
    migrate();
    window.addEventListener('hashchange', route);
    route();
    new MutationObserver(showTip).observe(appEl(), { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : this);
