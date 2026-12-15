/* Milestone A: Performance Waterfall, EXPLAIN QUERY PLAN, 5k Benchmark, Plain-English Story, What-If Clause Toggles & Row Tracer. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const V = require('../engine/viz-core.js');
    const D = require('../engine/dialect.js');
    module.exports = factory(V, D, null);
  } else {
    root.VizInsights = factory(root.SQLViz, root.VizDialect, root.VizDOM);
  }
})(this, function (V, D, DOM) {
  'use strict';

  const esc = DOM ? DOM.esc : (s => String(s == null ? '' : s));
  const icon = DOM && DOM.icon ? DOM.icon : (() => '');
  const stageTag = DOM && DOM.stageTag ? DOM.stageTag : (() => 'gray');
  const stageIconName = DOM && DOM.stageIconName ? DOM.stageIconName : (() => 'code');
  const toks = V.toks;
  const isKw = V.isKw;

  /* ================= 1. EXPLAIN QUERY PLAN & Profiling ================= */
  function classifyEqpDetail(detail) {
    const d = String(detail || '');
    if (/USING\s+(?:COVERING\s+)?INDEX|USING\s+INTEGER\s+PRIMARY\s+KEY|SEARCH\b/i.test(d)) {
      if (/\bSCAN\b/i.test(d)) {
        return { kind: 'scan', badgeTag: 'orange', badgeLabel: 'Full Table Scan', explain: 'Reads every row in the table sequentially because no selective index is used.' };
      }
      return { kind: 'search', badgeTag: 'green', badgeLabel: 'Index Search', explain: 'Jumps directly to matching rows using an index or primary key (fast lookup).' };
    }
    if (/\bSCAN\b/i.test(d)) {
      return { kind: 'scan', badgeTag: 'orange', badgeLabel: 'Full Table Scan', explain: 'Reads every row in the table one by one. Fast on small tables, costly on huge tables.' };
    }
    if (/TEMP\s+B-TREE/i.test(d)) {
      return { kind: 'sort', badgeTag: 'purple', badgeLabel: 'Temp B-Tree Sort/Group', explain: 'Builds a temporary B-Tree in memory to sort (ORDER BY), group, or deduplicate rows.' };
    }
    if (/MATERIALIZE|CO-ROUTINE/i.test(d)) {
      return { kind: 'temp', badgeTag: 'blue', badgeLabel: 'Temp Materialization', explain: 'Materializes a CTE or subquery into an internal temporary structure before outer steps read it.' };
    }
    if (/COMPOUND/i.test(d)) {
      return { kind: 'compound', badgeTag: 'pink', badgeLabel: 'Set Operation', explain: 'Combines two or more SELECT branches (UNION / INTERSECT / EXCEPT).' };
    }
    return { kind: 'other', badgeTag: 'gray', badgeLabel: 'Plan Step', explain: 'Internal query planner operation.' };
  }

  function explainPlan(E, sql) {
    if (!E || !sql) return [];
    const tr = D ? D.toSqlite(sql) : { sql, unsupported: [] };
    if (tr.unsupported && tr.unsupported.length) return [];
    const stmts = V.splitStatements(tr.sql || sql);
    const last = stmts[stmts.length - 1];
    if (!last) return [];
    const r = E.run('EXPLAIN QUERY PLAN ' + last.text.replace(/;\s*$/, ''));
    if (r.error || !r.rows) return [];
    return r.rows.map(row => {
      const id = row[0], parent = row[1], detail = row[3] != null ? row[3] : String(row[row.length - 1]);
      return Object.assign({ id, parent, detail }, classifyEqpDetail(detail));
    });
  }

  const STAGE_COST_WEIGHT = {
    from: 1.0,
    join: 2.2,
    where: 1.3,
    group: 1.8,
    agg: 1.7,
    having: 1.1,
    window: 2.4,
    qualify: 1.2,
    select: 0.9,
    expr: 0.8,
    distinct: 1.5,
    combine: 1.8,
    order: 2.0,
    limit: 0.4,
    result: 0.5
  };

  function measureQueryProfile(E, model, sql) {
    const tr = D ? D.toSqlite(sql) : { sql, unsupported: [] };
    const stmts = (!tr.unsupported || !tr.unsupported.length) ? V.splitStatements(tr.sql || sql) : [];
    const last = stmts[stmts.length - 1];
    let totalMs = 0;

    if (E && last && model && !model.structural && !(model.errors && model.errors.length)) {
      const q = last.text.replace(/;\s*$/, '');
      if (/^(SELECT|WITH|VALUES)\b/i.test(q.trim())) {
        // Warm up once, then average 5 timed executions
        E.run(q);
        const passes = 5;
        const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        for (let i = 0; i < passes; i++) E.run(q);
        const t1 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        totalMs = Math.max(0.05, (t1 - t0) / passes);
      }
    }

    const timeline = (model && model.timeline) || [];
    const weights = timeline.map(s => {
      const base = STAGE_COST_WEIGHT[s.stage] || 1;
      const rowFactor = Math.max(1, Math.log2(Math.max(2, (s.rowsIn || s.rowsOut || 1) + 1)));
      return base * rowFactor;
    });
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    const baseMs = totalMs || 0.2;

    const stages = timeline.map((s, i) => {
      const pct = (weights[i] / sumW) * 100;
      const ms = (weights[i] / sumW) * baseMs;
      return {
        id: s.id,
        stage: s.stage,
        clause: s.clause,
        title: s.title,
        rowsIn: s.rowsIn,
        rowsOut: s.rowsOut,
        ms,
        pct
      };
    });

    const slowest = stages.slice().sort((a, b) => b.ms - a.ms)[0] || null;
    const eqp = (E && model && !model.structural) ? explainPlan(E, sql) : [];
    return { totalMs, stages, slowest, eqp };
  }

  function runScaledBenchmark(SQL, E, sql, targetRows) {
    targetRows = targetRows || 5000;
    if (!SQL || !E) return null;
    const tr = D ? D.toSqlite(sql) : { sql, unsupported: [] };
    if (tr.unsupported && tr.unsupported.length) return { error: 'Unsupported syntax in browser SQLite.' };

    const stmts = V.splitStatements(tr.sql || sql);
    const last = stmts[stmts.length - 1];
    if (!last) return { error: 'No query to benchmark.' };
    const cleanQ = last.text.replace(/;\s*$/, '');

    // 1. Time current DB
    let curMs = 0, curRows = 0;
    const t0 = performance.now();
    const curRes = E.run(cleanQ);
    curMs = Math.max(0.02, performance.now() - t0);
    if (curRes.error) return { error: curRes.error };
    curRows = curRes.total || 0;

    // 2. Build isolated 5,000-row sandbox DB cloned from current schema & sample values
    const tables = E.tables();
    const sb = new SQL.Database();
    try {
      const rowCounts = new Map();
      tables.forEach(t => rowCounts.set(t.name.toLowerCase(), Math.max(1, t.count || 1)));

      sb.exec('BEGIN;');
      tables.forEach(t => {
        const sample = E.run('SELECT * FROM ' + V.qid(t.name), 500);
        const origRows = sample.rows || [];
        const colsSql = t.cols.map(c => V.qid(c.name) + ' ' + (c.type || 'TEXT')).join(', ');
        sb.exec('CREATE TABLE ' + V.qid(t.name) + ' (' + colsSql + ');');
        if (!origRows.length) return;

        const stmt = sb.prepare('INSERT INTO ' + V.qid(t.name) + ' VALUES (' + t.cols.map(() => '?').join(', ') + ')');
        const pkIdx = t.cols.findIndex(c => c.pk);
        for (let r = 0; r < targetRows; r++) {
          const base = origRows[r % origRows.length];
          const row = t.cols.map((c, ci) => {
            if (ci === pkIdx && typeof base[ci] === 'number') return r + 1;
            const val = base[ci];
            if (val == null) return null;
            if (/^dept_id|customer_id|user_id|order_id|product_id|manager_id$/i.test(c.name) && typeof val === 'number') {
              return r >= targetRows - Math.floor(targetRows * 0.04) ? 99999 : ((val + r) % Math.max(1, origRows.length)) + 1;
            }
            if (typeof val === 'number' && !/_id$/i.test(c.name)) {
              return Math.round((val + (r % 25) * 1.5) * 100) / 100;
            }
            return val;
          });
          stmt.run(row);
        }
        stmt.free();
      });
      sb.exec('COMMIT;');

      // Warm + 3 passes on 5k rows via makeEngine (preserves custom dialect functions)
      const bytes = sb.export();
      sb.close();
      const sbE = V.makeEngine(SQL);
      sbE.replace(bytes);
      sbE.run(cleanQ, 10000);
      const passes = 3;
      const b0 = performance.now();
      let scaledOut = 0;
      for (let i = 0; i < passes; i++) {
        const r = sbE.run(cleanQ, 10000);
        if (r.error) return { error: r.error };
        scaledOut = r.total || 0;
      }
      const scaledMs = Math.max(0.05, (performance.now() - b0) / passes);
      sbE.db.close();
      return {
        currentRows: tables.reduce((s, t) => s + t.count, 0),
        currentOutRows: curRows,
        currentMs: curMs,
        scaledPerTable: targetRows,
        scaledOutRows: scaledOut,
        scaledMs: scaledMs,
        ratio: scaledMs / Math.max(0.05, curMs)
      };
    } finally {
      try { sb.close(); } catch (e) { /* ignore */ }
    }
  }

  let lastBench = null;
  let lastBenchKey = '';

  function renderPerfTab(pane, opts) {
    if (!pane) return;
    const model = opts.model;
    const sql = opts.sql || '';
    if (!model || !model.timeline || !model.timeline.length) {
      pane.innerHTML = '<div class="empty-state"><h3>Run a query to inspect execution timings</h3><p>Click <b>Visualize</b> to measure stage timings and inspect SQLite\'s query plan.</p></div>';
      return;
    }

    const prof = measureQueryProfile(opts.E, model, sql);
    if (lastBenchKey !== sql) { lastBench = null; lastBenchKey = sql; }

    const kpis =
      '<div class="perf-grid">' +
      '<div class="perf-kpi"><span class="perf-kpi-lbl">Total Query Time</span><span class="perf-kpi-val">' + (model.structural ? 'Schematic' : prof.totalMs.toFixed(2) + ' ms') + '</span></div>' +
      '<div class="perf-kpi"><span class="perf-kpi-lbl">Stages Executed</span><span class="perf-kpi-val">' + prof.stages.length + '</span></div>' +
      '<div class="perf-kpi"><span class="perf-kpi-lbl">Heaviest Stage</span><span class="perf-kpi-val" style="font-size:15px">' + esc(prof.slowest ? prof.slowest.clause : '—') + '</span></div>' +
      '<div class="perf-kpi"><span class="perf-kpi-lbl">Query Plan Ops</span><span class="perf-kpi-val">' + prof.eqp.length + '</span></div>' +
      '</div>';

    const waterfall =
      '<div>' +
      '<div class="sec-row" style="margin-bottom:8px"><span class="sec-label">Stage Execution Waterfall</span><span style="font-size:12px;color:var(--ink-muted)">Estimated stage weight scaled to real browser SQLite runtime</span></div>' +
      '<div class="perf-waterfall">' +
      prof.stages.map(s => {
        const isSlow = prof.slowest && prof.slowest.id === s.id;
        return '<div class="wf-row">' +
          '<div style="display:flex;align-items:center;gap:7px;min-width:0">' +
          '<span class="tag ' + stageTag(s.stage) + '">' + esc(s.clause) + '</span>' +
          (isSlow ? '<span class="tag orange">Heaviest</span>' : '') +
          '</div>' +
          '<div class="wf-track"><div class="wf-bar" style="width:' + Math.max(3, Math.round(s.pct)) + '%"></div></div>' +
          '<div class="wf-meta">' + s.ms.toFixed(2) + ' ms · ' + Math.round(s.pct) + '%</div>' +
          '</div>';
      }).join('') +
      '</div></div>';

    const eqpHtml =
      '<div>' +
      '<div class="sec-row" style="margin-bottom:8px"><span class="sec-label">SQLite EXPLAIN QUERY PLAN</span><span style="font-size:12px;color:var(--ink-muted)">How the engine actually reads tables &amp; indexes</span></div>' +
      (prof.eqp.length ? '<div class="eqp-list">' + prof.eqp.map(op =>
        '<div class="eqp-card">' +
        '<div class="eqp-top">' +
        '<span class="tag ' + esc(op.badgeTag) + '">' + esc(op.badgeLabel) + '</span>' +
        '<code class="mono" style="font-size:12px;color:var(--ink)">' + esc(op.detail) + '</code>' +
        '</div>' +
        '<div style="font-size:12.5px;color:var(--ink-2)">' + esc(op.explain) + '</div>' +
        '</div>'
      ).join('') + '</div>' : '<div class="callout"><span class="callout-ico">' + icon('info', 15) + '</span><div class="callout-body"><p>EXPLAIN QUERY PLAN is available in Run on data mode for valid SELECT/WITH queries.</p></div></div>') +
      '</div>';

    const benchResultHtml = lastBench
      ? (lastBench.error
        ? '<div class="callout red"><span class="callout-ico">' + icon('x-circle', 15) + '</span><div class="callout-body"><h4>Benchmark error</h4><p>' + esc(lastBench.error) + '</p></div></div>'
        : '<div class="compare-mini">' +
          '<div class="compare-pane"><div class="compare-h"><span class="tag blue">Current Dataset (' + lastBench.currentRows + ' total rows)</span></div><div class="compare-rows"><span class="perf-kpi-val">' + lastBench.currentMs.toFixed(2) + ' ms</span><span class="tag gray">' + lastBench.currentOutRows + ' output rows</span></div></div>' +
          '<div class="compare-pane active"><div class="compare-h"><span class="tag orange">Scaled Sandbox (' + lastBench.scaledPerTable + ' rows / table)</span></div><div class="compare-rows"><span class="perf-kpi-val">' + lastBench.scaledMs.toFixed(2) + ' ms</span><span class="tag green">' + lastBench.scaledOutRows + ' output rows</span><span class="tag purple">' + lastBench.ratio.toFixed(1) + '× slower</span></div></div>' +
          '</div>')
      : '<div style="font-size:12.5px;color:var(--ink-muted)">Run this query against an isolated 5,000-row-per-table in-memory sandbox to expose full-scan vs join cost in milliseconds.</div>';

    const benchHtml =
      '<div class="concept-card">' +
      '<div class="sec-row">' +
      '<div style="display:flex;align-items:center;gap:8px">' + icon('gauge', 16) + '<b>5,000-Row Sandbox Stress Benchmark</b></div>' +
      '<button type="button" class="btn sm pri" id="bench5kBtn"' + (model.structural ? ' disabled' : '') + '>' + icon('zap', 13) + ' Benchmark at 5,000 rows</button>' +
      '</div>' +
      '<div id="benchResult">' + benchResultHtml + '</div>' +
      '</div>';

    pane.innerHTML = '<div class="diagram-stage">' + kpis + benchHtml + waterfall + eqpHtml + '</div>';

    const bBtn = pane.querySelector('#bench5kBtn');
    if (bBtn) {
      bBtn.addEventListener('click', () => {
        bBtn.disabled = true;
        bBtn.textContent = 'Running 5,000-row sandbox…';
        setTimeout(() => {
          lastBench = runScaledBenchmark(opts.SQL, opts.E, sql, 5000);
          renderPerfTab(pane, opts);
        }, 16);
      });
    }
  }

  /* ================= 2. Plain-English Query Translator ================= */
  function buildPlainEnglishStory(model) {
    const list = (model && model.timeline) || [];
    const lines = [];
    list.forEach(s => {
      if (s.stage === 'error') return;
      const prefix = s.blockKind === 'cte' ? '[' + s.blockTitle.replace(/^Temporary table /, '') + '] ' : '';
      switch (s.stage) {
        case 'from':
          lines.push({ label: 'Load data', text: prefix + s.title + ' — reads ' + (s.rowsOut ?? '?') + ' starting row(s).' });
          break;
        case 'join':
          lines.push({ label: 'Combine tables', text: prefix + s.title + ' — produces ' + (s.rowsOut ?? '?') + ' combined row(s).' });
          break;
        case 'where':
          lines.push({ label: 'Filter rows', text: prefix + 'Keep only rows matching ' + s.title.replace(/^WHERE\s+/i, '') + ' (' + (s.rowsOut ?? '?') + ' of ' + (s.rowsIn ?? '?') + ' survive).' });
          break;
        case 'group':
          lines.push({ label: 'Group buckets', text: prefix + 'Bucket rows by ' + s.title.replace(/^GROUP BY\s+/i, '') + '.' });
          break;
        case 'agg':
          lines.push({ label: 'Summarize', text: prefix + 'Collapse ' + (s.rowsIn ?? '?') + ' rows into ' + (s.rowsOut ?? '?') + ' summary row(s).' });
          break;
        case 'having':
          lines.push({ label: 'Filter groups', text: prefix + 'Keep groups where ' + s.title.replace(/^HAVING\s+/i, '') + ' (' + (s.rowsOut ?? '?') + ' pass).' });
          break;
        case 'window':
          lines.push({ label: 'Window math', text: prefix + 'Compute ' + s.title + ' across all ' + (s.rowsOut ?? '?') + ' rows without collapsing them.' });
          break;
        case 'qualify':
          lines.push({ label: 'Filter windows', text: prefix + 'Filter windowed rows by ' + s.title.replace(/^QUALIFY\s+/i, '') + ' (' + (s.rowsOut ?? '?') + ' pass).' });
          break;
        case 'select':
          lines.push({ label: 'Project columns', text: prefix + 'Pick final columns (' + s.title.replace(/^SELECT\s+/i, '') + ').' });
          break;
        case 'distinct':
          lines.push({ label: 'Deduplicate', text: prefix + 'Remove duplicate rows (' + (s.rowsIn ?? '?') + ' → ' + (s.rowsOut ?? '?') + ' unique).' });
          break;
        case 'combine':
          lines.push({ label: 'Stack sets', text: 'Combine query parts with ' + s.title + ' (' + (s.rowsOut ?? '?') + ' rows).' });
          break;
        case 'order':
          lines.push({ label: 'Sort output', text: prefix + 'Sort rows by ' + s.title.replace(/^ORDER BY\s+/i, '') + '.' });
          break;
        case 'limit':
          lines.push({ label: 'Slice rows', text: prefix + s.title + ' — keep ' + (s.rowsOut ?? '?') + ' row(s).' });
          break;
        case 'result':
          lines.push({ label: 'Save temp result', text: s.title + ' (' + (s.rowsOut ?? '?') + ' rows).' });
          break;
        default:
          break;
      }
    });
    return lines;
  }

  function renderStoryBox(model, container) {
    if (!container) return;
    const lines = buildPlainEnglishStory(model);
    if (!lines.length) { container.innerHTML = ''; return; }
    container.innerHTML =
      '<details class="story-card">' +
      '<summary>' +
      '<span style="display:inline-flex;align-items:center;gap:8px">' + icon('message-square', 15) + ' Read Query in Plain English <span class="tag blue">' + lines.length + ' steps in run order</span></span>' +
      '<span style="font-size:12px;color:var(--ink-muted)">Expand story</span>' +
      '</summary>' +
      '<ol class="story-list">' +
      lines.map(l => '<li><strong>' + esc(l.label) + ':</strong> ' + esc(l.text) + '</li>').join('') +
      '</ol></details>';
  }

  /* ================= 3. Interactive "What-If" Clause Toggles ================= */
  function findMainClauseRanges(sql) {
    const T = toks(sql);
    const clauses = [];
    // Find the last top-level SELECT (supports WITH ... SELECT)
    let selIdx = -1;
    for (let i = 0; i < T.length; i++) {
      if (T[i].d === 0 && isKw(T[i], 'SELECT')) { selIdx = i; }
    }
    if (selIdx < 0) return clauses;

    const bounds = [];
    for (let i = selIdx; i < T.length; i++) {
      const t = T[i], nx = T[i + 1];
      if (t.d !== 0) continue;
      if (i === selIdx && isKw(nx, 'DISTINCT')) {
        clauses.push({ kind: 'DISTINCT', label: 'DISTINCT', s: nx.s, e: nx.e });
      }
      if (isKw(t, 'WHERE', 'HAVING', 'QUALIFY', 'LIMIT', 'WINDOW')) {
        bounds.push({ kind: t.u, s: t.s, kwE: t.e });
      } else if (isKw(t, 'GROUP') && isKw(nx, 'BY')) {
        bounds.push({ kind: 'GROUP BY', s: t.s, kwE: nx.e });
      } else if (isKw(t, 'ORDER') && isKw(nx, 'BY')) {
        bounds.push({ kind: 'ORDER BY', s: t.s, kwE: nx.e });
      } else if (isKw(t, 'UNION', 'INTERSECT', 'EXCEPT') || t.t === ';') {
        bounds.push({ kind: '__END__', s: t.s, kwE: t.e });
        break;
      }
    }

    for (let i = 0; i < bounds.length; i++) {
      const b = bounds[i];
      if (b.kind === '__END__' || b.kind === 'GROUP BY' || b.kind === 'WINDOW') continue;
      const endPos = i + 1 < bounds.length ? bounds[i + 1].s : sql.replace(/;\s*$/, '').length;
      clauses.push({ kind: b.kind, label: b.kind, s: b.s, e: endPos });
    }
    return clauses;
  }

  function detectToggleableClauses(sql) {
    return findMainClauseRanges(sql).map(c => c.kind);
  }

  function stripClause(sql, disabledKinds) {
    const set = disabledKinds instanceof Set ? disabledKinds : new Set(Array.isArray(disabledKinds) ? disabledKinds : [disabledKinds]);
    const ranges = findMainClauseRanges(sql).filter(c => set.has(c.kind)).sort((a, b) => a.s - b.s);
    if (!ranges.length) return sql;
    let out = '', p = 0;
    ranges.forEach(r => {
      out += sql.slice(p, r.s);
      p = r.e;
    });
    out += sql.slice(p);
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  let disabledWhatIf = new Set();
  let lastWhatIfSql = '';

  function renderWhatIfBar(container, sql, model, handlers) {
    if (!container) return;
    if (lastWhatIfSql !== sql) {
      disabledWhatIf = new Set();
      lastWhatIfSql = sql;
    }
    const available = detectToggleableClauses(sql);
    if (!available.length || !model || model.structural) {
      container.innerHTML = '';
      return;
    }

    const activeOff = [...disabledWhatIf].filter(k => available.includes(k));
    let previewHtml = '';
    let modSql = sql;
    if (activeOff.length && handlers && handlers.analyzeSnapshot) {
      modSql = stripClause(sql, disabledWhatIf);
      const pm = handlers.analyzeSnapshot(modSql);
      const origRows = model.finalResult ? model.finalResult.total : 0;
      const nextRows = pm.finalResult ? pm.finalResult.total : 0;
      const delta = nextRows - origRows;
      const dTxt = delta === 0 ? 'same count' : (delta > 0 ? '+' + delta + ' more' : delta + ' fewer');
      previewHtml =
        '<div class="whatif-res">' +
        '<span class="tag blue">Without ' + esc(activeOff.join(' + ')) + ': <b>' + nextRows + ' rows</b> (' + dTxt + ')</span>' +
        '<button type="button" class="btn sm" id="whatIfApply">Apply to editor</button>' +
        '<button type="button" class="btn sm link" id="whatIfReset">Reset</button>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="whatif-bar">' +
      '<div class="whatif-chips">' +
      '<span class="sec-label" style="margin-right:4px">What-If Toggle</span>' +
      available.map(k => {
        const isOff = disabledWhatIf.has(k);
        return '<button type="button" class="whatif-chip ' + (isOff ? 'off' : 'on') + '" data-whatif="' + esc(k) + '">' +
          icon(isOff ? 'x-circle' : 'check-circle', 12) + ' ' + esc(k) + '</button>';
      }).join('') +
      '</div>' +
      previewHtml +
      '</div>';

    container.querySelectorAll('[data-whatif]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.whatif;
        if (disabledWhatIf.has(k)) disabledWhatIf.delete(k);
        else disabledWhatIf.add(k);
        renderWhatIfBar(container, sql, model, handlers);
      });
    });
    const ap = container.querySelector('#whatIfApply');
    if (ap && handlers && handlers.onApply) ap.addEventListener('click', () => handlers.onApply(modSql));
    const rs = container.querySelector('#whatIfReset');
    if (rs) rs.addEventListener('click', () => { disabledWhatIf.clear(); renderWhatIfBar(container, sql, model, handlers); });
  }

  /* ================= 4. Step-by-Step "Trace One Row's Journey" ================= */
  function pickDisplayRowLabel(cols, row, idx) {
    const vis = cols.map((c, j) => ({ c, j })).filter(x => !/^#|^__/.test(x.c));
    const nameCol = vis.find(x => /name|title|country|page|email/i.test(x.c)) || vis[1] || vis[0];
    const idCol = vis.find(x => /id$/i.test(x.c)) || vis[0];
    const p1 = nameCol ? (row[nameCol.j] == null ? 'NULL' : String(row[nameCol.j])) : ('Row ' + (idx + 1));
    const p2 = idCol && idCol !== nameCol ? ' (' + idCol.c.split('.').pop() + '=' + row[idCol.j] + ')' : '';
    return '#' + (idx + 1) + ' · ' + p1 + p2;
  }

  function traceRowJourney(model, rowIdx) {
    const list = (model && model.timeline) || [];
    const fromStep = list.find(s => s.stage === 'from' && s.view && s.view.data && s.view.data.rows && s.view.data.rows.length);
    if (!fromStep) return null;

    const fd = fromStep.view.data;
    const ri = Math.max(0, Math.min(rowIdx || 0, fd.rows.length - 1));
    const startRow = fd.rows[ri];
    const hashColIdx = fd.cols.findIndex(c => String(c).startsWith('#'));
    const hashName = hashColIdx >= 0 ? fd.cols[hashColIdx] : null;
    const rowHashVal = hashColIdx >= 0 ? startRow[hashColIdx] : (ri + 1);
    const label = pickDisplayRowLabel(fd.cols, startRow, ri);

    // Fingerprint non-internal values for fallback matching
    const basePairs = [];
    fd.cols.forEach((c, j) => {
      if (!/^#|^__/.test(c)) basePairs.push({ short: c.split('.').pop().toLowerCase(), val: startRow[j] });
    });

    const matchesRowInData = (d, preferKeyPairs) => {
      if (!d || !d.cols || !d.rows) return [];
      const hi = hashName ? d.cols.indexOf(hashName) : -1;
      if (hi >= 0) return d.rows.filter(r => r[hi] === rowHashVal);
      // Match by common column short names
      const checks = [];
      d.cols.forEach((c, j) => {
        if (/^#|^__/.test(c)) return;
        const sh = c.split('.').pop().toLowerCase();
        const bp = basePairs.find(b => b.short === sh);
        if (bp && (!preferKeyPairs || preferKeyPairs.has(sh))) checks.push({ j, val: bp.val });
      });
      if (!checks.length) return [];
      return d.rows.filter(r => checks.every(ch => r[ch.j] === ch.val));
    };

    const blockSteps = list.filter(s => s.blockId === fromStep.blockId && s.stage !== 'error');
    const nodes = [];
    let alive = true;
    let groupKeyValues = null;

    blockSteps.forEach(s => {
      const v = s.view;
      const d = v && v.data;
      if (s.stage === 'from') {
        nodes.push({ stage: 'from', clause: 'FROM', status: 'keep', detail: 'Loaded row ' + label + ' from source table.' });
        return;
      }
      if (!alive) {
        nodes.push({ stage: s.stage, clause: s.clause, status: 'drop', detail: 'Already filtered out in an earlier step.' });
        return;
      }

      if (s.stage === 'join' && v && v.leftMatches) {
        const m = v.leftMatches[ri];
        if (m === 0 && (v.joinType === 'INNER' || v.joinType === 'RIGHT')) {
          alive = false;
          nodes.push({ stage: 'join', clause: s.clause, status: 'drop', detail: '0 matches in ' + v.joinType + ' JOIN — row dropped.' });
        } else if (m === 0) {
          nodes.push({ stage: 'join', clause: s.clause, status: 'keep', detail: '0 matches — kept with NULLs on right side (' + v.joinType + ' JOIN).' });
        } else {
          nodes.push({ stage: 'join', clause: s.clause, status: 'keep', detail: 'Matched ' + m + '× partner row(s) on join condition.' });
        }
        return;
      }

      if ((s.stage === 'where' || s.stage === 'qualify') && d && d.cols) {
        const ki = d.cols.indexOf('__keep');
        const hits = matchesRowInData(d);
        if (!hits.length) {
          nodes.push({ stage: s.stage, clause: s.clause, status: 'keep', detail: 'Evaluated in ' + s.clause + '.' });
        } else {
          const kept = hits.some(r => r[ki] === 1);
          if (!kept) {
            alive = false;
            const resVal = hits[0][ki];
            nodes.push({ stage: s.stage, clause: s.clause, status: 'drop', detail: (resVal == null ? 'UNKNOWN (NULL)' : 'FALSE') + ' — row dropped here.' });
          } else {
            nodes.push({ stage: s.stage, clause: s.clause, status: 'keep', detail: 'TRUE — row survived ' + s.clause + '.' });
          }
        }
        return;
      }

      if (s.stage === 'group' && d && d.cols) {
        const hits = matchesRowInData(d);
        if (hits.length) {
          const n = v.nKeys || 0;
          groupKeyValues = hits[0].slice(0, n);
          const gTxt = groupKeyValues.map(x => x == null ? 'NULL' : String(x)).join(', ');
          nodes.push({ stage: 'group', clause: 'GROUP BY', status: 'keep', detail: 'Assigned to group bucket [' + (gTxt || 'All') + '].' });
        } else {
          nodes.push({ stage: 'group', clause: 'GROUP BY', status: 'keep', detail: 'Grouped into bucket.' });
        }
        return;
      }

      if (s.stage === 'agg' && d && d.rows) {
        const n = v.nKeys || 0;
        const gRow = groupKeyValues ? d.rows.find(r => JSON.stringify(r.slice(0, n)) === JSON.stringify(groupKeyValues)) : d.rows[0];
        const cntIdx = d.cols.indexOf('rows in group');
        const cnt = gRow && cntIdx >= 0 ? gRow[cntIdx] : '?';
        nodes.push({ stage: 'agg', clause: 'AGGREGATE', status: 'keep', detail: 'Merged with ' + cnt + ' group row(s) into 1 summary row.' });
        return;
      }

      if (s.stage === 'having' && d && d.rows) {
        const ki = d.cols.indexOf('__keep');
        const n = v.nKeys || 0;
        const gRow = groupKeyValues ? d.rows.find(r => JSON.stringify(r.slice(0, n)) === JSON.stringify(groupKeyValues)) : d.rows[0];
        if (gRow && gRow[ki] !== 1) {
          alive = false;
          nodes.push({ stage: 'having', clause: 'HAVING', status: 'drop', detail: 'Group failed HAVING condition — dropped.' });
        } else {
          nodes.push({ stage: 'having', clause: 'HAVING', status: 'keep', detail: 'Group passed HAVING filter.' });
        }
        return;
      }

      if (s.stage === 'window' && d && d.cols) {
        const hits = matchesRowInData(d);
        const wCol = d.cols.indexOf('__w0');
        const wVal = hits.length && wCol >= 0 ? hits[0][wCol] : null;
        nodes.push({ stage: 'window', clause: 'WINDOW', status: 'keep', detail: wVal != null ? ('Window value computed: ' + wVal) : 'Window value computed across partition.' });
        return;
      }

      if (s.stage === 'select' && d && d.rows) {
        const hits = matchesRowInData(d);
        const sampleOut = hits[0] || (groupKeyValues ? d.rows[0] : null);
        nodes.push({ stage: 'select', clause: 'SELECT', status: 'keep', detail: sampleOut ? ('Output values: ' + sampleOut.slice(0, 3).map(x => x == null ? 'NULL' : x).join(', ')) : 'Projected final columns.' });
        return;
      }

      if (s.stage === 'order' && d && d.rows) {
        const hits = matchesRowInData(d);
        const pos = hits.length ? (d.rows.indexOf(hits[0]) + 1) : null;
        nodes.push({ stage: 'order', clause: 'ORDER BY', status: 'keep', detail: pos ? ('Sorted to position #' + pos + ' of ' + d.rows.length + '.') : 'Sorted in output.' });
        return;
      }

      if (s.stage === 'limit' && d && d.rows) {
        const hits = matchesRowInData(d);
        const pos = hits.length ? d.rows.indexOf(hits[0]) : 0;
        const from = v.from || 0, to = v.to == null ? Infinity : v.to;
        if (pos < from || pos >= to) {
          alive = false;
          nodes.push({ stage: 'limit', clause: 'LIMIT', status: 'drop', detail: 'Row #' + (pos + 1) + ' fell outside LIMIT/OFFSET window — cut.' });
        } else {
          nodes.push({ stage: 'limit', clause: 'LIMIT', status: 'keep', detail: 'Kept inside final LIMIT slice (#' + (pos + 1) + ').' });
        }
      }
    });

    return { label, rowIndex: ri, survived: alive, fromStep, options: fd.rows.map((r, i) => ({ idx: i, label: pickDisplayRowLabel(fd.cols, r, i) })), nodes };
  }

  let selectedTraceIdx = 0;
  let traceOpen = false;

  function renderRowTracer(model, container, forceOpenIdx) {
    if (!container) return;
    if (forceOpenIdx != null) { selectedTraceIdx = forceOpenIdx; traceOpen = true; }
    const trace = (!model || model.structural) ? null : traceRowJourney(model, selectedTraceIdx);
    if (!trace || !trace.nodes.length) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML =
      '<details class="story-card"' + (traceOpen ? ' open' : '') + ' id="traceDetails">' +
      '<summary>' +
      '<span style="display:inline-flex;align-items:center;gap:8px">' + icon('route', 15) + ' Trace One Row\'s Journey <span class="tag ' + (trace.survived ? 'green' : 'red') + '">' + esc(trace.label) + ' → ' + (trace.survived ? 'Survived' : 'Dropped') + '</span></span>' +
      '<span style="font-size:12px;color:var(--ink-muted)">Pick any row</span>' +
      '</summary>' +
      '<div style="padding:10px 14px 14px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:10px">' +
      '<div class="ctrl-group">' +
      '<label for="traceRowSel" style="font-size:12.5px;color:var(--ink-muted);font-weight:600">Inspect row:</label>' +
      '<select id="traceRowSel" class="speed-sel">' +
      trace.options.slice(0, 40).map(o => '<option value="' + o.idx + '"' + (o.idx === trace.rowIndex ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
      '</select>' +
      '</div>' +
      '<div class="trace-timeline">' +
      trace.nodes.map(n =>
        '<div class="trace-node ' + n.status + '">' +
        '<div class="trace-node-title"><span class="tag ' + stageTag(n.stage) + '">' + icon(stageIconName(n.stage), 11) + ' ' + esc(n.clause) + '</span>' +
        '<span class="tag ' + (n.status === 'keep' ? 'green' : 'red') + '">' + (n.status === 'keep' ? 'Kept' : 'Dropped') + '</span></div>' +
        '<div style="color:var(--ink-2)">' + esc(n.detail) + '</div>' +
        '</div>'
      ).join('') +
      '</div></div></details>';

    const det = container.querySelector('#traceDetails');
    if (det) det.addEventListener('toggle', () => { traceOpen = det.open; });
    const sel = container.querySelector('#traceRowSel');
    if (sel) {
      sel.addEventListener('change', () => {
        selectedTraceIdx = +sel.value;
        traceOpen = true;
        renderRowTracer(model, container);
      });
    }
  }

  return {
    explainPlan,
    measureQueryProfile,
    runScaledBenchmark,
    renderPerfTab,
    buildPlainEnglishStory,
    renderStoryBox,
    detectToggleableClauses,
    stripClause,
    renderWhatIfBar,
    traceRowJourney,
    renderRowTracer
  };
});
