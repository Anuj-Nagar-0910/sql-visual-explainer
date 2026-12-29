/* SQL Visual Studio helpers: pure functions (no DOM) for the flaw auto-fixes, insights and tools panels on the Visualize screen. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('../engine/viz-core.js'), require('../engine/dialect.js')); else root.VizHelpers = factory(root.SQLViz, root.VizDialect); })(this, function (V, D) {
  'use strict';
  const toks = V.toks, isKw = V.isKw;
  function firstOuterRef(sql) {
    const m = /\bFROM\s+([A-Za-z_][\w]*)(?:\s+(?:AS\s+)?([A-Za-z_][\w]*))?/i.exec(sql);
    if (!m) return null;
    const kwStop = /^(WHERE|JOIN|LEFT|RIGHT|FULL|INNER|CROSS|GROUP|HAVING|ORDER|LIMIT|UNION|EXCEPT|INTERSECT)$/i;
    return m[2] && !kwStop.test(m[2]) ? m[2] : m[1];
  }

  function computeAutoFix(finding, sql) {
    if (!finding || !sql) return null;
    const id = finding.id;
    let next = null;
    let beforeLine = '';
    let afterLine = '';

    if (id === 'eq-null') {
      const m1 = /([\w."]+)\s*=\s*NULL\b/i.exec(sql);
      const m2 = /([\w."]+)\s*(?:<>|!=)\s*NULL\b/i.exec(sql);
      const m3 = /\bNULL\s*=\s*([\w."]+)/i.exec(sql);
      if (m1) {
        beforeLine = m1[0];
        afterLine = m1[1] + ' IS NULL';
        next = sql.replace(m1[0], afterLine);
      } else if (m2) {
        beforeLine = m2[0];
        afterLine = m2[1] + ' IS NOT NULL';
        next = sql.replace(m2[0], afterLine);
      } else if (m3) {
        beforeLine = m3[0];
        afterLine = m3[1] + ' IS NULL';
        next = sql.replace(m3[0], afterLine);
      }
    } else if (id === 'notin-null' || id === 'notin-risk') {
      const m = /([\w."]+)\s+NOT\s+IN\s*\(\s*SELECT\s+([\w."]+)\s+FROM\s+([A-Za-z_][\w]*(?:\s+(?:AS\s+)?[A-Za-z_][\w]*)?)(?:\s+WHERE\s+([\s\S]*?))?\s*\)/i.exec(sql);
      if (m) {
        const lhs = m[1];
        const subCol = m[2];
        const subFrom = m[3].trim();
        const subParts = subFrom.split(/\s+/);
        const outerRef = firstOuterRef(sql);
        let subAlias = subParts.length >= 2 ? subParts[subParts.length - 1] : subParts[0];
        let innerFrom = subFrom;
        let subWhere = m[4] ? m[4].trim() : '';
        if (outerRef && subAlias.toLowerCase() === outerRef.toLowerCase() && subParts.length === 1) {
          subAlias = '_sub';
          innerFrom = subFrom + ' ' + subAlias;
          if (subWhere) {
            subWhere = subWhere.replace(new RegExp('\\b' + subFrom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.', 'gi'), subAlias + '.');
          }
        }
        const outerQual = lhs.includes('.') ? '' : (outerRef ? outerRef + '.' : '');
        const subColQual = subCol.includes('.')
          ? (subAlias === '_sub' ? subCol.replace(new RegExp('^' + subParts[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.', 'i'), subAlias + '.') : subCol)
          : (subAlias + '.' + subCol);
        const replacement = 'NOT EXISTS (\n    SELECT 1\n    FROM ' + innerFrom +
          '\n    WHERE ' + subColQual + ' = ' + outerQual + lhs +
          (subWhere ? '\n      AND ' + subWhere : '') + '\n)';
        beforeLine = m[0].replace(/\s+/g, ' ').trim();
        afterLine = 'NOT EXISTS (SELECT 1 FROM ' + innerFrom + ' WHERE ' + subColQual + ' = ' + outerQual + lhs + (subWhere ? ' AND ' + subWhere : '') + ')';
        next = sql.slice(0, m.index) + replacement + sql.slice(m.index + m[0].length);
      }
    } else if (id === 'left-where') {
      const m = /(LEFT\s+(?:OUTER\s+)?JOIN\s+[A-Za-z_][\w]*(?:\s+(?:AS\s+)?([A-Za-z_][\w]*))?\s+ON\s+([^\n;]+?))\s+WHERE\s+([^\n;]+);?/i.exec(sql);
      if (m && m[2]) {
        const alias = m[2];
        const cond = m[4].trim();
        if (new RegExp('^' + alias + '\\.', 'i').test(cond) && !/\bOR\b/i.test(cond)) {
          beforeLine = 'WHERE ' + cond;
          afterLine = m[1] + ' AND ' + cond;
          const replaced = m[1] + '\n    AND ' + cond + (sql.slice(m.index + m[0].length).trim() ? '' : ';');
          next = sql.slice(0, m.index) + replaced + sql.slice(m.index + m[0].length);
        }
      }
    } else if (id === 'limit-no-order') {
      const m = /\bLIMIT\b/i.exec(sql);
      if (m && !/\bORDER\s+BY\b/i.test(sql)) {
        beforeLine = 'LIMIT ...';
        afterLine = 'ORDER BY 1\nLIMIT ...';
        next = sql.slice(0, m.index) + 'ORDER BY 1\n' + sql.slice(m.index);
      }
    } else if (id === 'distinct-group') {
      const m = /\bSELECT\s+DISTINCT\s+/i.exec(sql);
      if (m) {
        beforeLine = 'SELECT DISTINCT';
        afterLine = 'SELECT';
        next = sql.slice(0, m.index) + 'SELECT ' + sql.slice(m.index + m[0].length);
      }
    } else if (id === 'union-dedupe') {
      const m = /\bUNION\b(?!\s+ALL\b)/i.exec(sql);
      if (m) {
        beforeLine = 'UNION';
        afterLine = 'UNION ALL';
        next = sql.slice(0, m.index) + 'UNION ALL' + sql.slice(m.index + m[0].length);
      }
    } else if (id === 'rownum-ties') {
      const m = /\bROW_NUMBER\s*\(\s*\)/i.exec(sql);
      if (m) {
        beforeLine = m[0];
        afterLine = 'RANK()';
        next = sql.slice(0, m.index) + 'RANK()' + sql.slice(m.index + m[0].length);
      }
    } else if (id === 'redundant-case-bool') {
      const m = /\bCASE\s+WHEN\s+([\w."]+)\s+IS\s+NULL\s+THEN\s+([^\n]+?)\s+ELSE\s+\1\s+END\b/i.exec(sql);
      if (m) {
        beforeLine = m[0];
        afterLine = 'COALESCE(' + m[1] + ', ' + m[2].trim() + ')';
        next = sql.slice(0, m.index) + afterLine + sql.slice(m.index + m[0].length);
      }
    } else if (id === 'implicit-type-compare') {
      const m = /(\b[\w."]+)\s*(=|<>|!=|<|>|<=|>=)\s*'(-?\d+(?:\.\d+)?)'/i.exec(sql);
      if (m) {
        beforeLine = m[0];
        afterLine = m[1] + ' ' + m[2] + ' ' + m[3];
        next = sql.slice(0, m.index) + afterLine + sql.slice(m.index + m[0].length);
      }
    }

    if (!next || next === sql) return null;
    return { sql: next, beforeLine, afterLine };
  }

  const KW_SET = new Set([
    'SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET',
    'JOIN', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'OUTER', 'CROSS', 'NATURAL', 'USING', 'ON',
    'AS', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'ILIKE', 'BETWEEN', 'EXISTS',
    'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'DISTINCT', 'UNION', 'ALL', 'INTERSECT', 'EXCEPT',
    'WITH', 'RECURSIVE', 'OVER', 'PARTITION', 'ROWS', 'RANGE', 'PRECEDING', 'FOLLOWING',
    'UNBOUNDED', 'CURRENT', 'ROW', 'ASC', 'DESC', 'UPDATE', 'SET', 'DELETE', 'INSERT',
    'INTO', 'VALUES', 'CREATE', 'TABLE', 'VIEW', 'NULLS', 'FIRST', 'LAST', 'QUALIFY',
    'ROLLUP', 'CUBE', 'GROUPING', 'SETS', 'FILTER', 'TOP', 'FETCH', 'NEXT', 'ONLY', 'DUAL',
    'PIVOT', 'UNPIVOT', 'MERGE', 'LATERAL', 'APPLY', 'CONNECT', 'PRIOR', 'START', 'WINDOW',
    'CAST', 'TRUE', 'FALSE'
  ]);

  /* ================= 1. SQL Formatter ================= */
  function formatSql(sql) {
    const src = String(sql || '').trim();
    if (!src) return '';
    const tokens = V.tokenize(src).filter(t => t.t !== 'ws');
    if (!tokens.length) return src;

    const words = tokens.map(t => (t.t === 'w' && KW_SET.has(t.u)) ? Object.assign({}, t, { v: t.u }) : t);
    let out = '';
    let indent = 0;
    let clauseDepth = 0;
    let inSelect = false;
    let inWhere = false;
    let betweenPending = false;
    const parenStack = [];
    const pad = n => '    '.repeat(Math.max(0, n));

    for (let i = 0; i < words.length; i++) {
      const t = words[i];
      const prev = words[i - 1];
      const next = words[i + 1];
      const two = (t.t === 'w' && next && next.t === 'w') ? t.u + ' ' + next.u : '';

      // Handle comments gracefully on their own flow
      if (t.t === 'cm') {
        if (out && !out.endsWith('\n')) out += ' ';
        out += t.v + '\n' + pad(indent);
        continue;
      }

      if (t.t === ';') {
        out = out.replace(/[ \t]+$/, '') + ';';
        if (next) out += '\n\n';
        parenStack.length = 0;
        indent = 0; clauseDepth = 0;
        inSelect = false; inWhere = false; betweenPending = false;
        continue;
      }

      if (t.t === '(') {
        const noSpaceBefore = prev && prev.t === 'w' && !KW_SET.has(prev.u);
        if (out && !out.endsWith('\n') && !out.endsWith(' ') && !out.endsWith('(') && !noSpaceBefore) out += ' ';
        out += '(';
        const isSubquery = !!(next && next.t === 'w' && (next.u === 'SELECT' || next.u === 'WITH'));
        parenStack.push({
          isSubquery,
          prevIndent: indent,
          prevInSelect: inSelect,
          prevInWhere: inWhere,
          prevClauseDepth: clauseDepth
        });
        if (isSubquery) {
          indent++;
          clauseDepth = t.d + 1;
          inSelect = false;
          inWhere = false;
          betweenPending = false;
          out += '\n' + pad(indent);
        }
        continue;
      }

      if (t.t === ')') {
        out = out.replace(/[ \t]+$/, '');
        const frame = parenStack.pop();
        if (frame) {
          indent = frame.prevIndent;
          inSelect = frame.prevInSelect;
          inWhere = frame.prevInWhere;
          clauseDepth = frame.prevClauseDepth;
          if (frame.isSubquery) {
            out += '\n' + pad(indent);
          }
        }
        out += ')';
        continue;
      }

      if (t.t === ',') {
        out = out.replace(/[ \t]+$/, '') + ',';
        if (inSelect && t.d === clauseDepth) {
          out += '\n' + pad(indent + 1);
        } else if (prev && prev.t === ')' && t.d === clauseDepth) {
          out += '\n' + pad(indent);
        } else {
          out += ' ';
        }
        continue;
      }

      if (t.t === '.') {
        out = out.replace(/[ \t]+$/, '') + '.';
        continue;
      }

      // Clause breaks at current block depth
      if (t.t === 'w' && t.d === clauseDepth) {
        if (two === 'GROUP BY' || two === 'ORDER BY') {
          inSelect = false; inWhere = false; betweenPending = false;
          out = out.replace(/[ \t]+$/, '');
          if (out && !out.endsWith('\n')) out += '\n';
          out += pad(indent) + two;
          i++;
          continue;
        }
        if (two === 'UNION ALL' || two === 'INTERSECT ALL' || two === 'EXCEPT ALL') {
          inSelect = false; inWhere = false; betweenPending = false;
          out = out.replace(/[ \t]+$/, '');
          if (out && !out.endsWith('\n')) out += '\n';
          out += pad(indent) + two + '\n' + pad(indent);
          i++;
          continue;
        }
        if (['LEFT', 'RIGHT', 'FULL', 'INNER', 'CROSS', 'NATURAL'].includes(t.u) && (next && (next.u === 'JOIN' || next.u === 'OUTER'))) {
          inSelect = false; inWhere = false; betweenPending = false;
          let kw = t.u;
          if (next.u === 'OUTER' && words[i + 2] && words[i + 2].u === 'JOIN') {
            kw += ' OUTER JOIN'; i += 2;
          } else {
            kw += ' JOIN'; i += 1;
          }
          out = out.replace(/[ \t]+$/, '');
          if (out && !out.endsWith('\n')) out += '\n';
          out += pad(indent + 1) + kw;
          continue;
        }
        if (t.u === 'JOIN') {
          inSelect = false; inWhere = false; betweenPending = false;
          out = out.replace(/[ \t]+$/, '');
          if (out && !out.endsWith('\n')) out += '\n';
          out += pad(indent + 1) + 'JOIN';
          continue;
        }
        if (t.u === 'ON' && prev && prev.u !== 'DISTINCT') {
          out = out.replace(/[ \t]+$/, '');
          if (out && !out.endsWith('\n')) out += '\n';
          out += pad(indent + 2) + 'ON';
          continue;
        }
        if (t.u === 'SELECT') {
          inSelect = true; inWhere = false; betweenPending = false;
          if (out && !/\n[ \t]*$/.test(out)) {
            out = out.replace(/[ \t]+$/, '') + '\n' + pad(indent);
          }
          out += 'SELECT';
          if (next && next.u === 'DISTINCT') { out += ' DISTINCT'; i++; }
          if (words[i + 1] && words[i + 1].t !== ';') out += '\n' + pad(indent + 1);
          continue;
        }
        if (['FROM', 'WHERE', 'HAVING', 'WINDOW', 'QUALIFY', 'LIMIT', 'OFFSET', 'UNION', 'INTERSECT', 'EXCEPT'].includes(t.u)) {
          inSelect = false;
          inWhere = (t.u === 'WHERE');
          betweenPending = false;
          out = out.replace(/[ \t]+$/, '');
          if (out && !out.endsWith('\n')) out += '\n';
          out += pad(indent) + t.u;
          continue;
        }
        if (inWhere && t.u === 'BETWEEN') {
          betweenPending = true;
        } else if (inWhere && (t.u === 'AND' || t.u === 'OR')) {
          if (t.u === 'AND' && betweenPending) {
            betweenPending = false;
          } else {
            out = out.replace(/[ \t]+$/, '');
            if (out && !out.endsWith('\n')) out += '\n';
            out += pad(indent + 1) + t.u;
            continue;
          }
        }
      }

      if (out && !out.endsWith('\n') && !out.endsWith(' ') && !out.endsWith('(') && !out.endsWith('.')) {
        out += ' ';
      }
      out += t.v;
    }

    return out.replace(/[ \t]+\n/g, '\n').trim();
  }

  /* ================= 2. Markdown walkthrough export ================= */
  function buildMarkdownWalkthrough(model, sql) {
    const lines = ['# SQL Visual Explainer Walkthrough', ''];
    if (model && model.dialect) lines.push('**Dialect:** ' + model.dialect, '');
    lines.push('## Query', '```sql', String(sql || '').trim(), '```', '');
    if (model && model.timeline && model.timeline.length) {
      lines.push('## Step-by-Step Execution (' + model.timeline.length + ' steps)', '');
      lines.push('| # | Clause | Step | Rows | Notes |');
      lines.push('|---:|---|---|---|---|');
      model.timeline.forEach((s, i) => {
        const rowsTxt = s.rowsIn != null && s.rowsIn !== s.rowsOut ? (s.rowsIn + ' → ' + (s.rowsOut ?? '?')) : String(s.rowsOut ?? '—');
        lines.push('| ' + (i + 1) + ' | `' + s.clause + '` | ' + s.title.replace(/\|/g, '\\|') + ' | ' + rowsTxt + ' | ' + String(s.caption || '').replace(/\|/g, '\\|') + ' |');
      });
      lines.push('');
    }
    if (model && model.findings && model.findings.length) {
      lines.push('## Detected Flaws & Tips (' + model.findings.length + ')', '');
      model.findings.forEach(f => {
        lines.push('- **[' + f.sev.toUpperCase() + '] ' + f.title + '**: ' + f.detail + (f.fix ? ' _Fix: ' + f.fix + '_' : ''));
      });
      lines.push('');
    }
    if (model && model.finalResult && model.finalResult.cols) {
      const r = model.finalResult;
      lines.push('## Final Output (' + r.total + ' rows)', '');
      lines.push('| ' + r.cols.join(' | ') + ' |');
      lines.push('| ' + r.cols.map(() => '---').join(' | ') + ' |');
      r.rows.slice(0, 15).forEach(row => {
        lines.push('| ' + row.map(v => v == null ? 'NULL' : String(v).replace(/\|/g, '\\|')).join(' | ') + ' |');
      });
    }
    return lines.join('\n');
  }

  function classifyEqpDetail(detail) {
    const d = String(detail || '');
    if (/AUTOMATIC/i.test(d)) return { kind: 'temp', badgeTag: 'blue', badgeLabel: 'Temporary Index', explain: 'There is no saved index to use, so SQLite builds a small one just for this query, searches it, then throws it away.' };
    if (/USING\s+(?:COVERING\s+)?INDEX|USING\s+INTEGER\s+PRIMARY\s+KEY|SEARCH\b/i.test(d)) {
      if (/\bSCAN\b/i.test(d)) {
        return { kind: 'scan', badgeTag: 'orange', badgeLabel: 'Full Index Scan', explain: 'Still reads every row, but in the order of an index, so no separate sort is needed' + (/COVERING/i.test(d) ? ', and the table itself is not opened.' : '.') };
      }
      return { kind: 'search', badgeTag: 'green', badgeLabel: 'Index Search', explain: 'Jumps straight to the matching rows with ' + (/PRIMARY KEY/i.test(d) ? 'the primary key' : 'an index') + ' and does not read the others.' };
    }
    if (/\bSCAN\b/i.test(d)) {
      return { kind: 'scan', badgeTag: 'orange', badgeLabel: 'Full Table Scan', explain: 'Reads every row in the table one by one and checks each. Quick on a small table, slow on a huge one.' };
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

  function buildPlainEnglishStory(model) {
    const list = (model && model.timeline) || [];
    const lines = [];
    list.forEach(s => {
      if (s.stage === 'error') return;
      const prefix = s.blockKind === 'cte' ? '[' + s.blockTitle.replace(/^Temporary table /, '') + '] ' : '';
      switch (s.stage) {
        case 'from':
          lines.push({ label: 'Load data', text: prefix + s.title + ' — reads ' + (s.rowsOut ?? '?') + ' starting row' + (s.rowsOut === 1 ? '' : 's') + '.' });
          break;
        case 'join':
          lines.push({ label: 'Combine tables', text: prefix + s.title + ' — produces ' + (s.rowsOut ?? '?') + ' combined row' + (s.rowsOut === 1 ? '' : 's') + '.' });
          break;
        case 'where':
          lines.push({ label: 'Filter rows', text: prefix + 'Keep only rows matching ' + s.title.replace(/^WHERE\s+/i, '') + ' (' + (s.rowsOut ?? '?') + ' of ' + (s.rowsIn ?? '?') + ' survive).' });
          break;
        case 'group':
          lines.push({ label: 'Group buckets', text: prefix + 'Bucket rows by ' + s.title.replace(/^GROUP BY\s+/i, '') + '.' });
          break;
        case 'agg':
          lines.push({ label: 'Summarize', text: prefix + 'Collapse ' + (s.rowsIn ?? '?') + ' rows into ' + (s.rowsOut ?? '?') + ' summary row' + (s.rowsOut === 1 ? '' : 's') + '.' });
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
          lines.push({ label: 'Slice rows', text: prefix + s.title + ' — keep ' + (s.rowsOut ?? '?') + ' row' + (s.rowsOut === 1 ? '' : 's') + '.' });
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
  return { computeAutoFix, formatSql, buildMarkdownWalkthrough, explainPlan, measureQueryProfile, runScaledBenchmark, buildPlainEnglishStory, detectToggleableClauses, stripClause, traceRowJourney };
});
