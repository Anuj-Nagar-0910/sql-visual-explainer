/* Structure-only query analyzer + SQL schema inference & synthetic sample data generator. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const V = require('./viz-core.js');
    const D = require('./dialect.js');
    module.exports = factory(V, D);
  } else {
    root.VizStructure = factory(root.SQLViz, root.VizDialect);
  }
})(this, function (V, D) {
  'use strict';

  const toks = V.toks;
  const isKw = V.isKw;
  const unq = V.unq;
  const qid = V.qid;
  const splitTop = V.splitTop;
  const matchParen = V.matchParen;

  const AGG_RE = /\b(COUNT|SUM|AVG|MIN|MAX|TOTAL|GROUP_CONCAT|STRING_AGG|MEDIAN|STDDEV|VARIANCE)\s*\(/i;
  const WIN_RE = /\b(ROW_NUMBER|RANK|DENSE_RANK|NTILE|LAG|LEAD|FIRST_VALUE|LAST_VALUE|NTH_VALUE|PERCENT_RANK|CUME_DIST|SUM|COUNT|AVG|MIN|MAX)\s*\([^)]*\)\s*OVER\b/i;
  const NONCOL = new Set(['AND', 'OR', 'NOT', 'NULL', 'IS', 'IN', 'LIKE', 'ILIKE', 'BETWEEN', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'TRUE', 'FALSE', 'AS', 'DISTINCT', 'EXISTS', 'CURRENT_DATE', 'CURRENT_TIMESTAMP', 'CURRENT_TIME', 'INTERVAL', 'DAY', 'MONTH', 'YEAR', 'HOUR', 'MINUTE', 'SECOND', 'ASC', 'DESC', 'NULLS', 'FIRST', 'LAST', 'OVER', 'PARTITION', 'BY', 'ROWS', 'RANGE', 'PRECEDING', 'FOLLOWING', 'UNBOUNDED', 'CURRENT', 'ROW', 'FILTER', 'WHERE', 'INTEGER', 'TEXT', 'REAL', 'INT', 'VARCHAR', 'DATE', 'NUMERIC', 'DECIMAL', 'FLOAT']);

  function scanExprCalls(text) {
    const T = toks(text);
    const out = [];
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.t === 'w' && T[i + 1] && T[i + 1].t === '(' && !(T[i - 1] && T[i - 1].t === '.')) {
        const j = matchParen(T, i + 1);
        if (j < 0) continue;
        let k = j + 1, end = T[j].e, win = false;
        if (isKw(T[k], 'FILTER') && T[k + 1] && T[k + 1].t === '(') {
          const m = matchParen(T, k + 1);
          if (m > 0) { end = T[m].e; k = m + 1; }
        }
        if (isKw(T[k], 'OVER')) {
          win = true;
          if (T[k + 1] && T[k + 1].t === '(') { const m = matchParen(T, k + 1); if (m > 0) end = T[m].e; }
          else if (T[k + 1]) end = T[k + 1].e;
        }
        out.push({ fn: t.u, text: text.slice(t.s, end), win, args: text.slice(T[i + 1].e, T[j].s) });
      }
    }
    return out;
  }

  function findSubqueriesInText(text, off) {
    const T = toks(text);
    const out = [];
    for (let i = 0; i < T.length; i++) {
      if (T[i].t === '(' && isKw(T[i + 1], 'SELECT', 'WITH', 'VALUES')) {
        const j = matchParen(T, i);
        if (j < 0) break;
        const p1 = T[i - 1], p2 = T[i - 2];
        let kind = 'scalar';
        if (isKw(p1, 'EXISTS')) kind = isKw(p2, 'NOT') ? 'not exists' : 'exists';
        else if (isKw(p1, 'IN')) kind = isKw(p2, 'NOT') ? 'not in' : 'in';
        const raw = text.slice(T[i].e, T[j].s);
        const lead = raw.length - raw.trimStart().length;
        out.push({ kind, inner: raw.trim(), innerOff: off + T[i].e + lead });
        i = j;
      }
    }
    return out;
  }

  function staticLint(node, ctx, S) {
    const text = node.text;
    const T = toks(text);
    const add = f => { if (!S.findings.some(x => x.id === f.id && x.where === f.where)) S.findings.push(f); };
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.t === 'op' && (t.v === '=' || t.v === '<>' || t.v === '!=') && (isKw(T[i + 1], 'NULL') || isKw(T[i - 1], 'NULL'))) {
        add({ id: 'eq-null', sev: 'error', where: 'query', title: 'Comparing with NULL using ' + t.v, detail: '"x ' + t.v + ' NULL" is never TRUE; WHERE drops UNKNOWN rows.', fix: 'Use IS NULL or IS NOT NULL.' });
      }
      if (isKw(t, 'LIKE') && T[i + 1] && T[i + 1].t === 'str' && /^'%/.test(T[i + 1].v)) {
        add({ id: 'like-leading', sev: 'info', where: 'query', title: 'LIKE pattern starting with %', detail: 'A leading wildcard prevents index usage on large tables.', fix: 'Avoid leading % if speed matters.' });
      }
      if (isKw(t, 'UNION') && !isKw(T[i + 1], 'ALL') && t.d === 0) {
        add({ id: 'union-dedupe', sev: 'info', where: 'query', title: 'UNION removes duplicates', detail: 'UNION sorts/hashes all rows to deduplicate; UNION ALL is faster if duplicates are ok.', fix: 'Use UNION ALL when deduplication is not needed.' });
      }
    }
    const visit = n => {
      if (!n) return;
      if (n.kind === 'with') { n.ctes.forEach(c => visit(c.node)); visit(n.main); return; }
      if (n.kind === 'compound') { n.parts.forEach(visit); return; }
      if (n.kind !== 'select') return;
      if (n.where) {
        const wTxt = n.where.text;
        if (AGG_RE.test(wTxt) && !/\(\s*SELECT\b/i.test(wTxt)) {
          add({ id: 'agg-where', sev: 'error', where: 'WHERE', title: 'Aggregate function inside WHERE', detail: 'WHERE runs before GROUP BY, so aggregates do not exist yet.', fix: 'Move the aggregate check to HAVING.' });
        }
        if (WIN_RE.test(wTxt)) {
          add({ id: 'win-where', sev: 'error', where: 'WHERE', title: 'Window function inside WHERE', detail: 'Window functions run after WHERE.', fix: 'Wrap in a CTE/subquery or use QUALIFY.' });
        }
        if (n.from) {
          n.from.sources.filter(s => s.joinType === 'LEFT' && s.qual).forEach(s => {
            const re = new RegExp('\\b' + s.qual.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\.', 'i');
            if (re.test(wTxt) && !/\bIS\s+(NOT\s+)?NULL\b/i.test(wTxt) && !/\bCOALESCE\b|\bIFNULL\b/i.test(wTxt)) {
              add({ id: 'left-where', sev: 'warn', where: 'WHERE', title: 'WHERE on the right table of a LEFT JOIN turns it into an INNER JOIN', detail: 'Filtering the right table in WHERE removes unmatched NULL rows.', fix: 'Move the filter into the LEFT JOIN ... ON clause.' });
            }
          });
        }
      }
      if (n.from && n.from.sources.some(s => s.joinType === 'COMMA')) {
        add({ id: 'comma-join', sev: 'info', where: 'FROM', title: 'Old-style comma join', detail: 'FROM a, b puts join conditions in WHERE.', fix: 'Use explicit JOIN ... ON.' });
      }
      if (n.from && n.from.sources.some(s => s.on && /\bOR\b/i.test(s.on))) {
        add({ id: 'or-in-join', sev: 'warn', where: 'JOIN', title: 'OR inside JOIN ... ON condition', detail: 'OR in a join condition can prevent index use and multiply rows.', fix: 'Split into UNION ALL or normalize the join key.' });
      }
      if (n.limit && !n.orderBy) {
        add({ id: 'limit-no-order', sev: 'warn', where: 'LIMIT', title: 'LIMIT without ORDER BY', detail: 'Without ORDER BY, which rows come first is arbitrary.', fix: 'Add ORDER BY before LIMIT.' });
      }
      if (n.distinct && n.groupBy) {
        add({ id: 'distinct-group', sev: 'info', where: 'SELECT', title: 'DISTINCT together with GROUP BY', detail: 'GROUP BY already produces unique groups.', fix: 'Remove DISTINCT.' });
      }
      if (n.from) n.from.sources.forEach(s => { if (s.node) visit(s.node); });
    };
    visit(node);
  }

  function buildStructQuery(node, ctx, title, kind) {
    if (node.kind === 'with') {
      const B = { id: ctx.uid(), kind: 'with', title, sql: node.text, ctes: [], children: [], steps: [] };
      ctx.used.add('cte');
      node.ctes.forEach((c, i) => {
        const blk = buildStructQuery(c.node, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Temporary table “' + c.name + '”', 'cte');
        blk.cteName = c.name;
        blk.cteCols = c.colsText;
        blk.cteIndex = i + 1;
        B.ctes.push(blk);
      });
      B.main = buildStructQuery(node.main, ctx, 'Main query (uses the temporary tables above)', 'main');
      return B;
    }

    if (node.kind === 'compound') {
      const B = { id: ctx.uid(), kind, title, sql: node.text, steps: [], children: [] };
      ctx.used.add('union');
      node.parts.forEach((p, i) => {
        B.children.push(buildStructQuery(p, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Part ' + (i + 1) + ' of ' + node.ops.join(' / '), 'part'));
      });
      B.steps.push({
        stage: 'combine',
        title: node.ops.join(' / '),
        caption: 'Combines ' + node.parts.length + ' query parts (' + node.ops.join(', ') + ') column-by-column.',
        explain: ['Columns are matched by position across the parts.'],
        view: { type: 'structure', stage: 'combine', ops: node.ops, partsCount: node.parts.length }
      });
      if (node.orderBy) {
        ctx.used.add('order');
        B.steps.push({
          stage: 'order',
          title: 'ORDER BY ' + node.orderBy.map(o => o.text).join(', '),
          caption: 'Sorts the combined rows.',
          explain: ['Sorts the combined result.'],
          view: { type: 'structure', stage: 'order', keys: node.orderBy.map(o => o.expr + ' ' + o.dir) }
        });
      }
      if (node.limit) {
        ctx.used.add('limit');
        B.steps.push({
          stage: 'limit',
          title: node.limit.text || 'LIMIT',
          caption: 'Keeps the first ' + (node.limit.count ?? '?') + ' row(s).',
          explain: ['Runs last after sorting.'],
          view: { type: 'structure', stage: 'limit', from: node.limit.offset || 0, to: node.limit.count }
        });
      }
      return B;
    }

    if (node.kind === 'values') {
      return {
        id: ctx.uid(), kind, title, sql: node.text, children: [],
        steps: [{ stage: 'select', title: 'VALUES', caption: 'Builds literal rows directly.', explain: ['Inline VALUES rows.'], view: { type: 'structure', stage: 'select', columns: ['value'] } }]
      };
    }

    // SELECT node
    const B = { id: ctx.uid(), kind, title, sql: node.text, steps: [], children: [], node };
    const srcs = node.from ? node.from.sources : [];
    const items = node.items || [];

    if (srcs.length) {
      ctx.used.add('from');
      const s0 = srcs[0];
      if (s0.kind === 'sub') {
        const sb = buildStructQuery(s0.node, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Subquery in FROM' + (s0.alias ? ' → becomes table “' + s0.alias + '”' : ''), 'from-sub');
        sb.asName = s0.alias;
        B.children.push(sb);
        ctx.used.add('subquery');
      }
      B.steps.push({
        stage: 'from',
        title: 'FROM ' + (s0.kind === 'sub' ? '(subquery)' : s0.srcText) + (s0.alias ? ' AS ' + s0.alias : ''),
        clause: 'FROM ' + s0.text,
        caption: 'Reads all rows of ' + (s0.name || s0.alias || 'subquery') + ' before any filtering.',
        explain: ['Database starts by reading the base table or derived subquery.'],
        view: { type: 'structure', stage: 'from', table: s0.name || s0.alias || 'subquery', alias: s0.alias }
      });

      for (let k = 1; k < srcs.length; k++) {
        const s = srcs[k];
        ctx.used.add('join');
        if (s.kind === 'sub') {
          const sb = buildStructQuery(s.node, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Subquery in JOIN' + (s.alias ? ' → “' + s.alias + '”' : ''), 'from-sub');
          sb.asName = s.alias;
          B.children.push(sb);
          ctx.used.add('subquery');
        }
        B.steps.push({
          stage: 'join',
          title: (s.joinType === 'COMMA' ? ', ' : (s.joinKw || 'JOIN') + ' ') + (s.kind === 'sub' ? '(subquery)' : s.srcText) + (s.alias ? ' AS ' + s.alias : '') + (s.on ? ' ON ' + s.on : s.using ? ' USING (' + s.using + ')' : ''),
          clause: s.text,
          caption: (s.joinType || 'INNER') + ' JOIN combines rows matching ' + (s.on || s.using || 'every pair') + '.',
          explain: ['Matches rows from left and right using the join rule.'],
          view: { type: 'structure', stage: 'join', joinType: s.joinType || 'INNER', cond: s.on || s.using || '' }
        });
      }
    } else {
      B.steps.push({
        stage: 'from', title: 'No FROM',
        caption: 'Computes a single row without reading any table.',
        explain: ['No base table is read.'],
        view: { type: 'structure', stage: 'from', table: '(none)' }
      });
    }

    if (node.where) {
      ctx.used.add('where');
      const subs = findSubqueriesInText(node.where.text, node.where.s);
      subs.forEach((sq, j) => {
        ctx.used.add('subquery');
        try {
          const sn = V.parseQuery(sq.inner, sq.innerOff);
          const corr = /\b\w+\.\w+/.test(sq.inner) && srcs.some(s => s.qual && new RegExp('\\b' + s.qual + '\\.', 'i').test(sq.inner));
          const sb = buildStructQuery(sn, Object.assign({}, ctx, { depth: ctx.depth + 1 }), (corr ? 'Correlated subquery ' : 'Subquery ') + (j + 1) + ' in WHERE', 'sub');
          sb.usedIn = 'where';
          sb.correlated = corr;
          B.children.push(sb);
        } catch (e) { /* ignore nested parse */ }
      });
      B.steps.push({
        stage: 'where',
        title: 'WHERE ' + node.where.text,
        clause: 'WHERE ' + node.where.text,
        caption: 'Evaluates ' + node.where.text + ' row by row; only TRUE rows stay (FALSE & NULL drop).',
        explain: ['Filters individual rows before grouping.'],
        view: { type: 'structure', stage: 'where', cond: node.where.text }
      });
    }

    const calls = items.flatMap(it => scanExprCalls(it.expr));
    const hasAgg = calls.some(c => !c.win && AGG_RE.test(c.fn + '('));
    if (node.groupBy || hasAgg || node.having) {
      if (node.groupBy) {
        ctx.used.add('group');
        B.steps.push({
          stage: 'group',
          title: 'GROUP BY ' + node.groupC.text,
          clause: 'GROUP BY ' + node.groupC.text,
          caption: 'Organizes rows into buckets sharing the same ' + node.groupC.text + ' values.',
          explain: ['Rows with identical group keys are grouped together before aggregation.'],
          view: { type: 'structure', stage: 'group', keys: node.groupBy.map(g => g.text) }
        });
      }
      ctx.used.add('agg');
      B.steps.push({
        stage: 'agg',
        title: node.groupBy ? 'Squash each group into one row' : 'Whole table as one group',
        caption: 'Collapses each group into 1 summary row and computes aggregate functions.',
        explain: ['COUNT, SUM, AVG, MIN, MAX run once per group.'],
        view: { type: 'structure', stage: 'agg', aggs: calls.filter(c => !c.win && AGG_RE.test(c.fn + '(')).map(c => c.text) }
      });
    }

    if (node.having) {
      ctx.used.add('having');
      B.steps.push({
        stage: 'having',
        title: 'HAVING ' + node.having.text,
        clause: 'HAVING ' + node.having.text,
        caption: 'Filters grouped summary rows where ' + node.having.text + ' is TRUE.',
        explain: ['HAVING runs after GROUP BY and can inspect aggregate values.'],
        view: { type: 'structure', stage: 'having', cond: node.having.text }
      });
    }

    const winCallsList = calls.filter(c => c.win);
    if (node.qualify) scanExprCalls(node.qualify.text).filter(c => c.win).forEach(c => winCallsList.push(c));
    if (winCallsList.length) {
      ctx.used.add('window');
      B.steps.push({
        stage: 'window',
        title: winCallsList.map(w => w.text).join(' ; '),
        clause: winCallsList.map(w => w.text).join('\n'),
        caption: 'Computes window values across related rows WITHOUT collapsing them.',
        explain: ['PARTITION BY defines windows; ORDER BY sets ranking/running order inside each window.'],
        view: { type: 'structure', stage: 'window', winLabels: winCallsList.map(w => w.text) }
      });
    }

    if (node.qualify) {
      ctx.used.add('qualify');
      B.steps.push({
        stage: 'qualify',
        title: 'QUALIFY ' + node.qualify.text,
        clause: 'QUALIFY ' + node.qualify.text,
        caption: 'Filters rows AFTER window functions run (' + node.qualify.text + ').',
        explain: ['QUALIFY removes rows based on window results without needing an outer subquery.'],
        view: { type: 'structure', stage: 'qualify', cond: node.qualify.text }
      });
    }

    ctx.used.add('select');
    B.steps.push({
      stage: 'select',
      title: 'SELECT ' + (items.length > 4 ? items.slice(0, 4).map(i => i.name).join(', ') + ', …' : items.map(i => i.alias || i.expr).join(', ')),
      clause: 'SELECT ' + node.selectC.text,
      caption: 'Projects output columns (' + items.map(i => i.alias || i.name).join(', ') + ') and computes expressions.',
      explain: ['SELECT runs late and creates column aliases.'],
      view: { type: 'structure', stage: 'select', columns: items.map(i => i.alias || i.name) }
    });

    // Expression breakdowns in structure mode (COALESCE, CASE, CAST)
    items.forEach(it => {
      if (/\b(COALESCE|IFNULL|NVL|NULLIF|CASE|CAST)\b/i.test(it.expr)) {
        B.steps.push({
          stage: 'expr',
          title: 'How “' + it.name + '” is calculated',
          clause: it.expr,
          caption: 'Evaluates ' + it.expr + ' row by row.',
          explain: ['Computed per row during SELECT.'],
          view: { type: 'structure', stage: 'expr', expr: it.expr, resultLabel: it.name, mode: /\bCASE\b/i.test(it.expr) ? 'case' : /\b(COALESCE|IFNULL|NVL)\b/i.test(it.expr) ? 'coalesce' : 'fn' }
        });
      }
    });

    if (node.distinct) {
      ctx.used.add('distinct');
      B.steps.push({
        stage: 'distinct',
        title: 'DISTINCT',
        clause: 'SELECT DISTINCT',
        caption: 'Deduplicates identical rows across the selected columns.',
        explain: ['Removes duplicate combinations after SELECT.'],
        view: { type: 'structure', stage: 'distinct' }
      });
    }

    if (node.orderBy) {
      ctx.used.add('order');
      const O = node.orderBy.map(o => o.text).join(', ');
      B.steps.push({
        stage: 'order',
        title: 'ORDER BY ' + O,
        clause: 'ORDER BY ' + O,
        caption: 'Sorts final rows by ' + O + '.',
        explain: ['Runs after SELECT, so aliases are allowed.'],
        view: { type: 'structure', stage: 'order', keys: node.orderBy.map(o => o.expr + ' ' + o.dir) }
      });
    }

    if (node.limit) {
      ctx.used.add('limit');
      B.steps.push({
        stage: 'limit',
        title: node.limit.text || 'LIMIT',
        caption: 'Slices the first ' + (node.limit.count ?? '?') + ' row(s)' + (node.limit.offset ? ' after skipping ' + node.limit.offset : '') + '.',
        explain: ['LIMIT runs last.'],
        view: { type: 'structure', stage: 'limit', from: node.limit.offset || 0, to: node.limit.count }
      });
    }

    return B;
  }

  function analyzeStructure(sql) {
    const tr = D ? D.toSqlite(sql) : { sql, dialect: 'Standard SQL', notes: [], unsupported: [] };
    const workSql = tr.unsupported.length ? sql : tr.sql;
    const out = {
      statements: [],
      used: new Set(),
      findings: [],
      notes: tr.notes || [],
      unsupported: tr.unsupported || [],
      dialect: tr.dialect || 'Standard SQL',
      parseError: null,
      text: sql,
      structural: true
    };

    let stmts;
    try { stmts = V.splitStatements(workSql); } catch (e) {
      out.parseError = { msg: e.message, pos: e.pos };
      return out;
    }
    if (!stmts.length) { out.parseError = { msg: 'Type a query first.', pos: 0 }; return out; }

    let uid = 0;
    stmts.forEach(st => {
      const S = { text: st.text, off: st.off, findings: [], blocks: [] };
      out.statements.push(S);
      let node;
      try {
        node = V.parseQuery(st.text, st.off);
      } catch (e) {
        // Fallback schematic block if unsupported syntax caused parse error (e.g. PIVOT / MERGE)
        if (out.unsupported.length) {
          const u = out.unsupported[0];
          const tblM = /\bFROM\s+([A-Za-z_][A-Za-z0-9_]*)|\bMERGE\s+INTO\s+([A-Za-z_][A-Za-z0-9_]*)/i.exec(st.text);
          const tblName = (tblM && (tblM[1] || tblM[2])) || 'source_table';
          S.root = {
            id: ++uid, kind: 'main', title: 'Schematic plan (' + u.keyword + ')', sql: st.text, children: [],
            steps: [
              { stage: 'from', title: 'FROM ' + tblName, caption: 'Reads input rows from ' + tblName + '.', explain: [u.reason], view: { type: 'structure', stage: 'from', table: tblName } },
              { stage: 'select', title: u.keyword + ' transform', caption: u.reason + ' Shown schematically.', explain: [u.reason], view: { type: 'structure', stage: 'select', columns: ['transformed output'] } }
            ]
          };
          return;
        }
        S.parseError = { msg: e.message, pos: e.pos };
        return;
      }

      S.node = node;
      const ctx = { used: out.used, findings: S.findings, uid: () => ++uid, depth: 0 };
      if (node.kind === 'dml') {
        S.dml = {
          verb: node.verb, text: st.text,
          steps: [{ stage: 'where', title: node.verb + ' statement', caption: 'Modifies rows structurally (' + node.verb + ').', explain: ['DML statement.'], view: { type: 'structure', stage: 'where', cond: node.verb } }]
        };
        return;
      }
      if (node.kind === 'other') {
        S.other = { cols: ['statement'], rows: [[st.text]], total: 1 };
        return;
      }
      S.root = buildStructQuery(node, ctx, 'Your query', 'main');
      staticLint(node, ctx, S);
    });

    out.statements.forEach(s => s.findings.forEach(f => out.findings.push(f)));
    return out;
  }

  /* ================= Schema Inference & Synthetic Data ================= */
  function guessType(colName, hints) {
    const c = colName.toLowerCase();
    if (hints && hints.has(c)) {
      const vals = hints.get(c);
      if (vals.some(v => typeof v === 'number')) return Number.isInteger(vals[0]) ? 'INTEGER' : 'REAL';
      if (vals.some(v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v))) return 'TEXT';
      if (vals.some(v => typeof v === 'string')) return 'TEXT';
    }
    if (/^(id|.*_id|.*_num|qty|quantity|count|cnt|age|year|level|rank|days)$/.test(c)) return 'INTEGER';
    if (/^(salary|price|amount|revenue|cost|total|value|score|rate|avg|balance|tax|budget)$/.test(c)) return 'REAL';
    return 'TEXT';
  }

  function inferSchema(sql) {
    const tr = D ? D.toSqlite(sql) : { sql };
    const workSql = tr.sql || sql;
    const tables = new Map(); // upper -> { name, cols: Map(upper -> { name, type }), hints: Map(lower -> []), joins: [] }
    const cteNames = new Set();

    const ensureTable = name => {
      const up = String(name).toUpperCase();
      if (!tables.has(up)) tables.set(up, { name, cols: new Map(), hints: new Map(), joins: [] });
      return tables.get(up);
    };
    const addCol = (tblName, colName, hintVal) => {
      if (!tblName || !colName || colName === '*') return;
      const t = ensureTable(tblName);
      const cu = String(colName).toUpperCase();
      if (!t.cols.has(cu)) t.cols.set(cu, { name: colName, type: null });
      if (hintVal !== undefined) {
        const cl = colName.toLowerCase();
        if (!t.hints.has(cl)) t.hints.set(cl, []);
        t.hints.get(cl).push(hintVal);
      }
    };

    function walk(node, outerAliasMap) {
      if (!node) return;
      if (node.kind === 'with') {
        node.ctes.forEach(c => { cteNames.add(c.name.toUpperCase()); walk(c.node, outerAliasMap); });
        walk(node.main, outerAliasMap);
        return;
      }
      if (node.kind === 'compound') { node.parts.forEach(p => walk(p, outerAliasMap)); return; }
      if (node.kind !== 'select') return;

      const aliasMap = new Map(outerAliasMap || []);
      const localRealTables = [];
      const selectAliases = new Set((node.items || []).filter(i => i.alias).map(i => i.alias.toUpperCase()));

      if (node.from) {
        node.from.sources.forEach(s => {
          if (s.kind === 'table' && !cteNames.has(String(s.name).toUpperCase())) {
            ensureTable(s.name);
            localRealTables.push(s.name);
            aliasMap.set(String(s.name).toUpperCase(), s.name);
            if (s.alias) aliasMap.set(String(s.alias).toUpperCase(), s.name);
          } else if (s.node) {
            walk(s.node, aliasMap);
          }
        });

        // Parse ON / USING join keys
        node.from.sources.forEach((s, idx) => {
          if (s.using) {
            splitTop(s.using, 0).forEach(u => {
              const col = unq(u.text);
              if (localRealTables[0]) addCol(localRealTables[0], col);
              if (s.kind === 'table' && !cteNames.has(String(s.name).toUpperCase())) addCol(s.name, col);
            });
          }
          if (s.on) {
            const m = /([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)/.exec(s.on);
            if (m) {
              const lt = aliasMap.get(m[1].toUpperCase());
              const rt = aliasMap.get(m[3].toUpperCase());
              if (lt) addCol(lt, m[2]);
              if (rt) addCol(rt, m[4]);
              if (lt && rt) ensureTable(lt).joins.push({ leftCol: m[2], rightTable: rt, rightCol: m[4] });
            }
          }
          void idx;
        });
      }

      const defaultTable = localRealTables[0] || null;
      const scanText = text => {
        if (!text) return;
        const T = toks(text);
        // Literal hints: col = 'val', col IN (...), col BETWEEN a AND b
        for (let i = 0; i < T.length - 2; i++) {
          let colRef = null, opIdx = -1;
          if ((T[i].t === 'w' || T[i].t === 'qid') && T[i + 1] && T[i + 1].t === '.' && (T[i + 2].t === 'w' || T[i + 2].t === 'qid')) {
            colRef = { q: unq(T[i].v), c: unq(T[i + 2].v) };
            opIdx = i + 3;
          } else if ((T[i].t === 'w' || T[i].t === 'qid') && T[i + 1]) {
            colRef = { q: null, c: unq(T[i].v) };
            opIdx = i + 1;
          }
          if (!colRef || !T[opIdx]) continue;
          const tgt = colRef.q ? aliasMap.get(colRef.q.toUpperCase()) : defaultTable;
          if (!tgt || selectAliases.has(colRef.c.toUpperCase())) continue;

          if (T[opIdx].t === 'op' && T[opIdx + 1]) {
            const valTok = T[opIdx + 1];
            if (valTok.t === 'str') addCol(tgt, colRef.c, valTok.v.slice(1, -1));
            else if (valTok.t === 'num') addCol(tgt, colRef.c, Number(valTok.v));
          } else if (isKw(T[opIdx], 'IN') && T[opIdx + 1] && T[opIdx + 1].t === '(' && !isKw(T[opIdx + 2], 'SELECT', 'WITH')) {
            const close = matchParen(T, opIdx + 1);
            if (close > opIdx + 1) {
              for (let k = opIdx + 2; k < close; k++) {
                if (T[k].t === 'str') addCol(tgt, colRef.c, T[k].v.slice(1, -1));
                else if (T[k].t === 'num') addCol(tgt, colRef.c, Number(T[k].v));
              }
            }
          } else if (isKw(T[opIdx], 'BETWEEN') && T[opIdx + 1] && isKw(T[opIdx + 2], 'AND') && T[opIdx + 3]) {
            [T[opIdx + 1], T[opIdx + 3]].forEach(vt => {
              if (vt.t === 'str') addCol(tgt, colRef.c, vt.v.slice(1, -1));
              else if (vt.t === 'num') addCol(tgt, colRef.c, Number(vt.v));
            });
          }
        }

        // All qualified & bare columns
        for (let i = 0; i < T.length; i++) {
          const t = T[i];
          if ((t.t === 'w' || t.t === 'qid') && T[i + 1] && T[i + 1].t === '.' && T[i + 2] && (T[i + 2].t === 'w' || T[i + 2].t === 'qid')) {
            const tbl = aliasMap.get(unq(t.v).toUpperCase());
            if (tbl) addCol(tbl, unq(T[i + 2].v));
            i += 2;
            continue;
          }
          if (t.t === 'w' && !NONCOL.has(t.u) && !(T[i + 1] && T[i + 1].t === '(') && !(T[i - 1] && T[i - 1].t === '.')) {
            if (!selectAliases.has(t.u) && defaultTable) addCol(defaultTable, t.v);
          }
        }
      };

      (node.items || []).forEach(it => scanText(it.expr));
      if (node.from) node.from.sources.forEach(s => { if (s.on) scanText(s.on); });
      if (node.where) {
        scanText(node.where.text);
        findSubqueriesInText(node.where.text, node.where.s).forEach(sq => {
          try { walk(V.parseQuery(sq.inner, sq.innerOff), aliasMap); } catch (e) { /* ignore */ }
        });
      }
      if (node.groupC) scanText(node.groupC.text);
      if (node.having) scanText(node.having.text);
      if (node.qualify) scanText(node.qualify.text);
      if (node.orderC) scanText(node.orderC.text);
    }

    try {
      const stmts = V.splitStatements(workSql);
      stmts.forEach(st => {
        try { walk(V.parseQuery(st.text, st.off), null); } catch (e) { /* ignore */ }
      });
    } catch (e) { /* ignore */ }

    // Finalize column types and ensure >= 2 columns per table
    const out = {};
    tables.forEach(t => {
      if (t.cols.size === 0) {
        addCol(t.name, 'id');
        addCol(t.name, 'name');
      }
      const cols = [];
      t.cols.forEach(c => {
        cols.push({ name: c.name, type: guessType(c.name, t.hints), hints: t.hints.get(c.name.toLowerCase()) || [] });
      });
      out[t.name] = { name: t.name, cols, joins: t.joins };
    });
    return out;
  }

  function synthesizeData(schema) {
    const names = ['Asha', 'Bala', 'Chitra', 'Dev', 'Esha', 'Farhan', 'Gita'];
    const regions = ['India', 'USA', 'Germany', 'Canada', 'UK'];
    const statuses = ['delivered', 'pending', 'cancelled'];
    const q = v => v == null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";

    const ddl = [];
    const summary = [];
    const N = 7;

    Object.keys(schema).forEach(tName => {
      const tbl = schema[tName];
      ddl.push('DROP TABLE IF EXISTS ' + qid(tName) + ';');
      ddl.push('CREATE TABLE ' + qid(tName) + ' (' + tbl.cols.map(c => qid(c.name) + ' ' + c.type).join(', ') + ');');

      const rows = [];
      for (let r = 0; r < N; r++) {
        const row = tbl.cols.map((c, ci) => {
          const low = c.name.toLowerCase();
          // Keep join keys 1..5 matching across tables + 1 unmatched (99) on last row
          if (/^(id|.*_id)$/.test(low)) {
            if (r === N - 1) return 99;
            return (r % 5) + 1;
          }
          // Include a NULL on row 4 for non-id columns so COALESCE/IS NULL have something to show
          if (r === 3 && ci > 0 && !/date|time/.test(low)) return null;

          // Use WHERE literal hints on first 3 rows so filters keep a subset
          if (c.hints && c.hints.length && r < 4) {
            const h = c.hints[r % c.hints.length];
            if (typeof h === 'number' && r === 2) return h + 50;
            return h;
          }

          if (c.type === 'INTEGER') {
            if (r === 1) return 20; // exact tie with r===0
            return r === 0 ? 20 : (r + 1) * 10;
          }
          if (c.type === 'REAL') {
            if (r === 1) return 120; // exact tie with r===0 for RANK()
            return r === 0 ? 120 : 60 + r * 35;
          }
          if (/date|time|_at$/.test(low)) {
            return '2025-0' + ((r % 5) + 1) + '-' + String(10 + r * 2).padStart(2, '0');
          }
          if (/email/.test(low)) return names[r % names.length].toLowerCase() + '@example.com';
          if (/status|stage|state/.test(low)) return statuses[r % statuses.length];
          if (/country|region|city/.test(low)) return regions[r % regions.length];
          if (/url|page/.test(low)) return ['/home', '/product', '/cart', '/checkout'][r % 4];
          return names[r % names.length] + (r >= names.length ? '_' + r : '');
        });
        rows.push('  (' + row.map(q).join(', ') + ')');
      }
      ddl.push('INSERT INTO ' + qid(tName) + ' VALUES\n' + rows.join(',\n') + ';');
      summary.push({ name: tName, cols: tbl.cols.map(c => c.name), rowCount: N });
    });

    return { sql: ddl.join('\n'), tables: summary };
  }

  return { analyzeStructure, inferSchema, synthesizeData };
});
