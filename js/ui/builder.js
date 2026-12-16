(function (root, factory) {
  const DOM = root.VizDOM || null;
  const DS = root.VizDatasets || (typeof require === 'function' ? require('../data/datasets.js') : null);
  const V = root.SQLViz || (typeof require === 'function' ? require('../engine/viz-core.js') : null);
  const api = factory(DOM, DS, V);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VizBuilder = api;
})(typeof self !== 'undefined' ? self : this, function (DOM, DS, V) {
  'use strict';

  function esc(s) {
    return DOM ? DOM.esc(s) : String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function ic(name, sz) {
    return DOM ? DOM.icon(name, sz || 14) : '';
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function sanitizeIdent(s, fallback) {
    const clean = String(s == null ? '' : s).trim().replace(/[^a-zA-Z0-9_]/g, '_');
    if (clean) return clean;
    return fallback !== undefined ? fallback : 'col';
  }

  function swapPrefix(col, oldRef, newRef) {
    if (!col || !oldRef || !newRef || oldRef === newRef) return col;
    if (col.startsWith(oldRef + '.')) return newRef + col.slice(oldRef.length);
    return col;
  }

  function renameQualifierInBlock(blk, oldRef, newRef) {
    if (!blk || !oldRef || !newRef || oldRef === newRef) return;
    if (Array.isArray(blk.selectCols)) blk.selectCols = blk.selectCols.map(c => swapPrefix(c, oldRef, newRef));
    if (Array.isArray(blk.groupBy)) blk.groupBy = blk.groupBy.map(c => swapPrefix(c, oldRef, newRef));
    if (Array.isArray(blk.hiddenGroupCols)) blk.hiddenGroupCols = blk.hiddenGroupCols.map(c => swapPrefix(c, oldRef, newRef));
    if (Array.isArray(blk.where)) blk.where.forEach(w => { if (w) w.col = swapPrefix(w.col, oldRef, newRef); });
    if (Array.isArray(blk.subqueries)) blk.subqueries.forEach(sq => { if (sq) sq.col = swapPrefix(sq.col, oldRef, newRef); });
    if (Array.isArray(blk.aggs)) blk.aggs.forEach(a => { if (a) a.col = swapPrefix(a.col, oldRef, newRef); });
    if (Array.isArray(blk.having)) blk.having.forEach(h => { if (h) h.col = swapPrefix(h.col, oldRef, newRef); });
    if (Array.isArray(blk.exprs)) {
      blk.exprs.forEach(ex => {
        if (!ex) return;
        ex.col = swapPrefix(ex.col, oldRef, newRef);
        ex.col2 = swapPrefix(ex.col2, oldRef, newRef);
        ex.rightCol = swapPrefix(ex.rightCol, oldRef, newRef);
      });
    }
    if (Array.isArray(blk.windows)) {
      blk.windows.forEach(w => {
        if (!w) return;
        w.col = swapPrefix(w.col, oldRef, newRef);
        w.partitionBy = swapPrefix(w.partitionBy, oldRef, newRef);
        w.orderByCol = swapPrefix(w.orderByCol, oldRef, newRef);
      });
    }
    if (blk.orderBy && blk.orderBy.col) blk.orderBy.col = swapPrefix(blk.orderBy.col, oldRef, newRef);
    if (Array.isArray(blk.joins)) {
      blk.joins.forEach(j => {
        if (!j) return;
        j.leftCol = swapPrefix(j.leftCol, oldRef, newRef);
        j.rightCol = swapPrefix(j.rightCol, oldRef, newRef);
        if (j.onRaw) j.onRaw = swapPrefixInText(j.onRaw, oldRef, newRef);
        if (j.extraOn) j.extraOn = swapPrefixInText(j.extraOn, oldRef, newRef);
      });
    }
    // Raw SQL pieces kept from an import
    if (Array.isArray(blk.where)) blk.where.forEach(w => { if (w && w.raw) w.raw = swapPrefixInText(w.raw, oldRef, newRef); });
    if (Array.isArray(blk.having)) blk.having.forEach(h => { if (h && h.raw) h.raw = swapPrefixInText(h.raw, oldRef, newRef); });
    if (Array.isArray(blk.exprs)) blk.exprs.forEach(ex => { if (ex && ex.raw) ex.raw = swapPrefixInText(ex.raw, oldRef, newRef); });
    if (blk.orderBy && blk.orderBy.more) blk.orderBy.more = swapPrefixInText(blk.orderBy.more, oldRef, newRef);
  }

  function swapPrefixInText(text, oldRef, newRef) {
    const esc = String(oldRef).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return String(text).replace(new RegExp('(^|[^\\w$.])' + esc + '\\.', 'g'), (m, pre) => pre + newRef + '.');
  }

  function formatLiteral(val) {
    const s = String(val == null ? '' : val).trim();
    if (!s) return "''";
    if (/^-?\d+(\.\d+)?$/.test(s)) return s;
    if (/^'(?:[^']|'')*'$/.test(s)) return s;
    if (/^(TRUE|FALSE|NULL)$/i.test(s)) return s.toUpperCase();
    return "'" + s.replace(/'/g, "''") + "'";
  }

  function qualifyCol(col, tableAliasOrName) {
    if (!col) return '';
    if (col === '*' || col.includes('.')) return col;
    return tableAliasOrName ? tableAliasOrName + '.' + col : col;
  }

  function emptyBlock(tableName) {
    return {
      name: '',
      table: tableName || '',
      tableAlias: '',
      joins: [],
      where: [],
      subqueries: [],
      groupBy: [],
      hiddenGroupCols: [],
      aggs: [],
      having: [],
      exprs: [],
      windows: [],
      qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
      selectCols: [],
      distinct: false,
      orderBy: { col: '', dir: 'DESC' },
      limit: 0
    };
  }

  function normalizeJoinList(blk) {
    const out = [];
    if (blk.join && blk.join.enabled && blk.join.table) {
      out.push({
        type: blk.join.type || 'INNER',
        table: blk.join.table,
        alias: blk.join.alias || '',
        leftCol: blk.join.leftCol || '',
        rightCol: blk.join.rightCol || ''
      });
    }
    if (Array.isArray(blk.joins)) {
      blk.joins.forEach(j => {
        if (j && j.enabled !== false && j.table) out.push(j);
      });
    }
    return out;
  }

  function buildSubqueryClause(sq) {
    if (!sq || !sq.col || !sq.subTable) return '';
    const op = sq.op || 'IN';
    let inner = '';
    if (op === 'EXISTS' || op === 'NOT EXISTS') {
      const matchCol = sq.subCol || 'id';
      const innerRef = sq.subTable;
      const cond = qualifyCol(matchCol, innerRef) + ' = ' + sq.col;
      const extra = (sq.subWhereCol && sq.subWhereOp)
        ? ' AND ' + qualifyCol(sq.subWhereCol, innerRef) + ' ' + sq.subWhereOp + ' ' + formatLiteral(sq.subWhereVal)
        : '';
      return op + ' (SELECT 1 FROM ' + sq.subTable + ' WHERE ' + cond + extra + ')';
    }
    if (sq.mode === 'scalar' || op === '>' || op === '<' || op === '>=' || op === '<=' || op === '=') {
      const fn = sq.aggFn || 'AVG';
      const targetCol = sq.subCol || sq.col;
      const w = (sq.subWhereCol && sq.subWhereOp)
        ? ' WHERE ' + sq.subWhereCol + ' ' + sq.subWhereOp + ' ' + formatLiteral(sq.subWhereVal)
        : '';
      inner = 'SELECT ' + fn + '(' + targetCol + ') FROM ' + sq.subTable + w;
      return sq.col + ' ' + op + ' (' + inner + ')';
    }
    const selCol = sq.subCol || sq.col;
    const w = (sq.subWhereCol && sq.subWhereOp)
      ? ' WHERE ' + sq.subWhereCol + ' ' + sq.subWhereOp + ' ' + formatLiteral(sq.subWhereVal)
      : '';
    inner = 'SELECT ' + selCol + ' FROM ' + sq.subTable + w;
    return sq.col + ' ' + op + ' (' + inner + ')';
  }

  function buildExprSql(ex) {
    if (!ex) return '';
    const kind = ex.kind || 'CASE';
    const alias = sanitizeIdent(
      ex.alias,
      kind === 'COALESCE' ? 'clean_val' : (kind === 'MATH' ? 'calc_val' : (kind === 'DATETIME' ? 'dt_val' : (kind === 'CUSTOM' ? 'expr_val' : 'band')))
    );
    if (kind === 'CUSTOM') {
      const raw = String(ex.raw || '').trim();
      return raw ? raw + ' AS ' + alias : '';
    }
    if (kind === 'MATH') {
      if (!ex.col) return '';
      const leftExpr = ex.leftFn ? String(ex.leftFn).toUpperCase() + '(' + ex.col + ')' : ex.col;
      const op = ex.op || '/';
      const rightExpr = ex.rightMode === 'val'
        ? String(Number(ex.rightVal != null && ex.rightVal !== '' ? ex.rightVal : 1))
        : (ex.rightCol || ex.col);
      if (op === '/') {
        const core = leftExpr + ' * 1.0 / ' + rightExpr;
        return (ex.round2 !== false ? 'ROUND(' + core + ', 2)' : '(' + core + ')') + ' AS ' + alias;
      }
      return '(' + leftExpr + ' ' + op + ' ' + rightExpr + ') AS ' + alias;
    }
    if (kind === 'DATETIME') {
      if (!ex.col) return '';
      const dtFn = ex.dtFn || 'DATE_TRUNC_MONTH';
      if (dtFn === 'DATEDIFF') {
        const endCol = ex.col2 || ex.col;
        return 'DATEDIFF(' + endCol + ', ' + ex.col + ') AS ' + alias;
      }
      if (dtFn === 'DATE_ADD_DAYS') {
        const n = Number.isFinite(Number(ex.dtNum)) ? Math.trunc(Number(ex.dtNum)) : 7;
        return 'DATE_ADD(' + ex.col + ', INTERVAL ' + n + ' DAY) AS ' + alias;
      }
      if (dtFn === 'DATE_TRUNC_MONTH') return "DATE_TRUNC('month', " + ex.col + ') AS ' + alias;
      if (dtFn === 'DATE_TRUNC_WEEK') return "DATE_TRUNC('week', " + ex.col + ') AS ' + alias;
      if (dtFn === 'DATE_FORMAT_YM') return "DATE_FORMAT(" + ex.col + ", '%Y-%m') AS " + alias;
      return dtFn + '(' + ex.col + ') AS ' + alias;
    }
    if (!ex.col) return '';
    if (kind === 'COALESCE') {
      return 'COALESCE(' + ex.col + ', ' + formatLiteral(ex.fallback != null ? ex.fallback : 'N/A') + ') AS ' + alias;
    }
    const op = ex.op || '>=';
    const cmpVal = (op === 'IS NULL' || op === 'IS NOT NULL')
      ? ''
      : ' ' + formatLiteral(ex.thresh != null ? ex.thresh : '0');
    const thenExpr = formatLiteral(ex.thenVal != null ? ex.thenVal : 'High');
    const elseExpr = formatLiteral(ex.elseVal != null ? ex.elseVal : 'Standard');
    return 'CASE WHEN ' + ex.col + ' ' + op + cmpVal + ' THEN ' + thenExpr + ' ELSE ' + elseExpr + ' END AS ' + alias;
  }

  function buildWindowSql(w) {
    if (!w) return '';
    const fn = String(w.fn || 'RANK').toUpperCase();
    const needsArg = fn !== 'RANK' && fn !== 'DENSE_RANK' && fn !== 'ROW_NUMBER';
    const fnCall = needsArg ? fn + '(' + (w.col || '*') + ')' : fn + '()';
    const overParts = [];
    if (w.partitionBy) overParts.push('PARTITION BY ' + w.partitionBy);
    if (w.orderByCol) overParts.push('ORDER BY ' + w.orderByCol + ' ' + (w.orderByDir || 'DESC'));
    if (w.frame) overParts.push(w.frame);
    const alias = sanitizeIdent(w.alias, fn.toLowerCase() + '_val');
    return fnCall + ' OVER (' + overParts.join(' ') + ') AS ' + alias;
  }

  function buildBlockSql(rawBlk, opts) {
    const blk = rawBlk || {};
    const options = opts || {};
    if (!blk.table) return '';

    const baseAlias = sanitizeIdent(blk.tableAlias, '');
    const baseRef = blk.tableAlias && baseAlias ? baseAlias : blk.table;
    const fromClause = blk.tableAlias && baseAlias
      ? blk.table + ' ' + baseAlias
      : blk.table;

    const joins = normalizeJoinList(blk);
    const joinLines = joins.map(j => {
      const t = String(j.type || 'INNER').toUpperCase();
      const jType = t === 'LEFT' ? 'LEFT JOIN' : t === 'RIGHT' ? 'RIGHT JOIN' : t === 'FULL' ? 'FULL JOIN' : 'JOIN';
      const jAlias = sanitizeIdent(j.alias, '');
      const jRef = j.alias && jAlias ? jAlias : j.table;
      const target = j.alias && jAlias ? j.table + ' AS ' + jAlias : j.table;
      if (t === 'CROSS') return '  CROSS JOIN ' + target;
      if (j.onRaw && String(j.onRaw).trim()) return '  ' + jType + ' ' + target + ' ON ' + String(j.onRaw).trim();
      const left = qualifyCol(j.leftCol || 'id', baseRef);
      const right = qualifyCol(j.rightCol || 'id', jRef);
      const extra = j.extraOn && String(j.extraOn).trim() ? ' AND ' + String(j.extraOn).trim() : '';
      return '  ' + jType + ' ' + target + ' ON ' + left + ' = ' + right + extra;
    });

    const groups = Array.isArray(blk.groupBy) ? blk.groupBy : [];
    const hiddenGroups = Array.isArray(blk.hiddenGroupCols) ? blk.hiddenGroupCols : [];
    const visibleGroups = groups.filter(g => !hiddenGroups.includes(g));
    const aggs = Array.isArray(blk.aggs) ? blk.aggs : [];
    const exprs = Array.isArray(blk.exprs) ? blk.exprs : [];
    const windows = Array.isArray(blk.windows) ? blk.windows : [];
    const rawSelect = Array.isArray(blk.selectCols) ? blk.selectCols : [];

    const selectParts = [];
    if (groups.length > 0) {
      visibleGroups.forEach(g => selectParts.push(g));
      rawSelect.forEach(c => {
        if (!groups.includes(c) && !hiddenGroups.includes(c) && !selectParts.includes(c)) {
          // Only include explicitly kept grouped columns; ungrouped columns are skipped unless user removes GROUP BY
        }
      });
    } else {
      rawSelect.forEach(c => {
        if (!selectParts.includes(c)) selectParts.push(c);
      });
    }

    exprs.forEach(ex => {
      const s = buildExprSql(ex);
      if (s) selectParts.push(s);
    });
    aggs.forEach(a => {
      const fn = (a.fn || 'COUNT').toUpperCase();
      const col = a.col || '*';
      const alias = sanitizeIdent(a.alias, fn.toLowerCase() + '_val');
      selectParts.push(fn + '(' + col + ') AS ' + alias);
    });
    windows.forEach(w => {
      const s = buildWindowSql(w);
      if (s) selectParts.push(s);
    });

    // Keep the column order of an imported query; columns added later go to the end.
    if (Array.isArray(blk.colOrder) && blk.colOrder.length && selectParts.length > 1) {
      const rank = p => { const k = blk.colOrder.indexOf(outputName(p)); return k < 0 ? 1e6 : k; };
      const idx = selectParts.map((p, i) => ({ p, i, r: rank(p) }));
      idx.sort((a, b) => (a.r - b.r) || (a.i - b.i));
      selectParts.length = 0;
      idx.forEach(x => selectParts.push(x.p));
    }

    if (!selectParts.length) selectParts.push('*');

    const lines = [];
    lines.push('SELECT ' + (blk.distinct ? 'DISTINCT ' : '') + selectParts.join(', '));
    lines.push('FROM ' + fromClause);
    joinLines.forEach(jl => lines.push(jl));

    const whereParts = [];
    if (Array.isArray(blk.where)) {
      blk.where.forEach((w, idx) => {
        if (w && w.raw != null) {
          const r = String(w.raw).trim();
          if (r) whereParts.push((whereParts.length > 0 ? (w.logic || 'AND') + ' ' : '') + rawCond(r));
          return;
        }
        if (!w || !w.col) return;
        let cond = w.col + ' ' + (w.op || '=');
        if (w.op !== 'IS NULL' && w.op !== 'IS NOT NULL') {
          cond += ' ' + formatLiteral(w.val);
        }
        whereParts.push((whereParts.length > 0 ? (w.logic || 'AND') + ' ' : '') + cond);
      });
    }
    if (Array.isArray(blk.subqueries)) {
      blk.subqueries.forEach(sq => {
        const sub = buildSubqueryClause(sq);
        if (sub) whereParts.push((whereParts.length > 0 ? (sq.logic || 'AND') + ' ' : '') + sub);
      });
    }
    if (whereParts.length) {
      lines.push('WHERE ' + whereParts.join('\n  '));
    }

    if (groups.length) {
      lines.push('GROUP BY ' + groups.join(', '));
    }

    if (Array.isArray(blk.having) && blk.having.length && (groups.length || aggs.length)) {
      const havParts = [];
      blk.having.forEach(h => {
        if (h && h.raw != null) {
          const r = String(h.raw).trim();
          if (r) havParts.push((havParts.length > 0 ? (h.logic || 'AND') + ' ' : '') + rawCond(r));
          return;
        }
        if (!h || !h.fn) return;
        const fnExpr = String(h.fn).toUpperCase() + '(' + (h.col || '*') + ')';
        const cond = fnExpr + ' ' + (h.op || '>=') + ' ' + formatLiteral(h.val != null ? h.val : '1');
        havParts.push((havParts.length > 0 ? (h.logic || 'AND') + ' ' : '') + cond);
      });
      if (havParts.length) lines.push('HAVING ' + havParts.join(' '));
    }

    if (blk.qualify && blk.qualify.enabled && windows.length) {
      const winAlias = sanitizeIdent(blk.qualify.winAlias || windows[0].alias, 'rnk');
      lines.push('QUALIFY ' + winAlias + ' ' + (blk.qualify.op || '<=') + ' ' + formatLiteral(blk.qualify.val != null ? blk.qualify.val : '1'));
    }

    if (!options.omitOrderAndLimit) {
      const ord = orderSql(blk);
      if (ord) lines.push(ord);
      const lim = limitSql(blk);
      if (lim) lines.push(lim);
    }

    return lines.join('\n');
  }

  // A raw condition that contains a top-level OR is bracketed so AND/OR around it keep their meaning.
  function rawCond(r) {
    if (V && typeof V.toks === 'function') {
      const T = V.toks(r);
      if (T.some(t => t.d === 0 && t.t === 'w' && t.u === 'OR')) return '(' + r + ')';
      return r;
    }
    return /\bOR\b/i.test(r) ? '(' + r + ')' : r;
  }

  function orderSql(blk) {
    if (!blk || !blk.orderBy || !blk.orderBy.col) return '';
    const more = blk.orderBy.more && String(blk.orderBy.more).trim() ? ', ' + String(blk.orderBy.more).trim() : '';
    const nulls = blk.orderBy.nulls ? ' NULLS ' + blk.orderBy.nulls : '';
    return 'ORDER BY ' + blk.orderBy.col + ' ' + (blk.orderBy.dir || 'DESC') + nulls + more;
  }

  function limitSql(blk) {
    if (!blk || !blk.limit || !(Number(blk.limit) > 0)) return '';
    const off = Number(blk.offset);
    return 'LIMIT ' + Number(blk.limit) + (off > 0 ? ' OFFSET ' + Math.trunc(off) : '');
  }

  function indentLines(sql, pad) {
    return String(sql || '').split('\n').map(l => pad + l).join('\n');
  }

  function generateSql(state, opts) {
    if (!state) return '';
    // Backward compatibility with legacy flat single-block config objects
    if (!state.main && !Array.isArray(state.ctes)) {
      const single = buildBlockSql(state, opts);
      return single ? single + ';' : '';
    }

    const ctes = Array.isArray(state.ctes) ? state.ctes.filter(c => c && c.table) : [];
    const main = state.main;
    const hasSetOp = state.setOp && state.setOp.enabled && (state.setOp.table || (state.setOp.raw && String(state.setOp.raw).trim()));
    const chunks = [];

    if (ctes.length) {
      const cteDefs = ctes.map((c, idx) => {
        const cname = sanitizeIdent(c.name, 'cte_' + (idx + 1));
        const body = buildBlockSql(c);
        return cname + ' AS (\n' + indentLines(body, '  ') + '\n)';
      });
      chunks.push('WITH ' + cteDefs.join(',\n'));
    }

    const mainSql = buildBlockSql(main, { omitOrderAndLimit: hasSetOp });
    if (mainSql) chunks.push(mainSql);

    if (hasSetOp) {
      const op = state.setOp.op || 'UNION ALL';
      const sCols = Array.isArray(state.setOp.cols) && state.setOp.cols.length
        ? state.setOp.cols.join(', ')
        : '*';
      if (state.setOp.raw && String(state.setOp.raw).trim()) chunks.push(op + '\n' + String(state.setOp.raw).trim());
      else chunks.push(op + '\nSELECT ' + sCols + ' FROM ' + state.setOp.table);
      const ord = orderSql(main);
      if (ord) chunks.push(ord);
      const lim = limitSql(main);
      if (lim) chunks.push(lim);
    }

    const combined = chunks.join('\n');
    return combined ? combined + ';' : '';
  }

  function generateActiveCtePreviewSql(state, cteIdx) {
    if (!state || !Array.isArray(state.ctes) || cteIdx < 0 || cteIdx >= state.ctes.length) {
      return generateSql(state);
    }
    const subCtes = state.ctes.slice(0, cteIdx + 1).filter(c => c && c.table);
    if (!subCtes.length) return '';
    if (subCtes.length === 1) {
      return buildBlockSql(subCtes[0]) + ';';
    }
    const cteDefs = subCtes.map((c, idx) => {
      const cname = sanitizeIdent(c.name, 'cte_' + (idx + 1));
      return cname + ' AS (\n' + indentLines(buildBlockSql(c), '  ') + '\n)';
    });
    const lastName = sanitizeIdent(subCtes[subCtes.length - 1].name, 'cte_' + subCtes.length);
    return 'WITH ' + cteDefs.join(',\n') + '\nSELECT * FROM ' + lastName + ';';
  }

  const BLUEPRINTS = [
    {
      id: 'top_n_cte',
      label: 'Top-N Per Group (CTE + RANK)',
      desc: 'CTE aggregation -> Window RANK() -> QUALIFY top 2 per country',
      dsId: 'web',
      state: {
        dsId: 'web',
        activeBlockIdx: -1,
        ctes: [
          {
            name: 'page_counts',
            table: 'page_views',
            tableAlias: 'p',
            joins: [{ type: 'INNER', table: 'users', alias: 'u', leftCol: 'p.user_id', rightCol: 'u.user_id' }],
            where: [],
            subqueries: [],
            groupBy: ['u.country', 'p.page_url'],
            hiddenGroupCols: [],
            aggs: [{ fn: 'COUNT', col: '*', alias: 'views' }],
            having: [],
            exprs: [],
            windows: [],
            qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
            selectCols: ['u.country', 'p.page_url'],
            distinct: false,
            orderBy: { col: '', dir: 'DESC' },
            limit: 0
          }
        ],
        main: {
          name: '',
          table: 'page_counts',
          tableAlias: '',
          joins: [],
          where: [],
          subqueries: [],
          groupBy: [],
          hiddenGroupCols: [],
          aggs: [],
          having: [],
          exprs: [],
          windows: [{ fn: 'RANK', col: '', partitionBy: 'country', orderByCol: 'views', orderByDir: 'DESC', frame: '', alias: 'rnk' }],
          qualify: { enabled: true, winAlias: 'rnk', op: '<=', val: '2' },
          selectCols: ['country', 'page_url', 'views'],
          distinct: false,
          orderBy: { col: 'country', dir: 'ASC' },
          limit: 0
        },
        setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
      }
    },
    {
      id: 'above_avg_sub',
      label: 'Above Dept Average (Subquery)',
      desc: 'Compare each employee salary against a scalar AVG() subquery',
      dsId: 'hr',
      state: {
        dsId: 'hr',
        activeBlockIdx: -1,
        ctes: [],
        main: {
          name: '',
          table: 'employees',
          tableAlias: '',
          joins: [{ type: 'INNER', table: 'departments', alias: '', leftCol: 'employees.dept_id', rightCol: 'departments.dept_id' }],
          where: [{ col: 'employees.dept_id', op: 'IS NOT NULL', val: '', logic: 'AND' }],
          subqueries: [{ logic: 'AND', mode: 'scalar', col: 'employees.salary', op: '>', aggFn: 'AVG', subTable: 'employees', subCol: 'salary', subWhereCol: '', subWhereOp: '=', subWhereVal: '' }],
          groupBy: [],
          hiddenGroupCols: [],
          aggs: [],
          having: [],
          exprs: [],
          windows: [],
          qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
          selectCols: ['employees.name', 'departments.dept_name', 'employees.salary'],
          distinct: false,
          orderBy: { col: 'employees.salary', dir: 'DESC' },
          limit: 0
        },
        setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
      }
    },
    {
      id: 'high_value_having',
      label: 'High-Value Buyers (JOIN + HAVING)',
      desc: 'Join orders to customers, aggregate spend, filter groups with HAVING',
      dsId: 'shop',
      state: {
        dsId: 'shop',
        activeBlockIdx: -1,
        ctes: [],
        main: {
          name: '',
          table: 'customers',
          tableAlias: '',
          joins: [{ type: 'INNER', table: 'orders', alias: '', leftCol: 'customers.customer_id', rightCol: 'orders.customer_id' }],
          where: [{ col: 'orders.status', op: '=', val: 'delivered', logic: 'AND' }],
          subqueries: [],
          groupBy: ['customers.name', 'customers.country'],
          hiddenGroupCols: [],
          aggs: [
            { fn: 'COUNT', col: 'orders.order_id', alias: 'order_cnt' },
            { fn: 'SUM', col: 'orders.amount', alias: 'total_spent' }
          ],
          having: [{ fn: 'SUM', col: 'orders.amount', op: '>', val: '150', logic: 'AND' }],
          exprs: [],
          windows: [],
          qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
          selectCols: ['customers.name', 'customers.country'],
          distinct: false,
          orderBy: { col: 'total_spent', dir: 'DESC' },
          limit: 0
        },
        setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
      }
    },
    {
      id: 'salary_bands',
      label: 'Salary Bands & NULLs (CASE + COALESCE)',
      desc: 'Compute conditional labels and replace missing emails cleanly',
      dsId: 'hr',
      state: {
        dsId: 'hr',
        activeBlockIdx: -1,
        ctes: [],
        main: {
          name: '',
          table: 'employees',
          tableAlias: '',
          joins: [],
          where: [],
          subqueries: [],
          groupBy: [],
          hiddenGroupCols: [],
          aggs: [],
          having: [],
          exprs: [
            { kind: 'COALESCE', col: 'employees.email', fallback: 'no-email@company.com', alias: 'contact_email' },
            { kind: 'CASE', col: 'employees.salary', op: '>=', thresh: '100000', thenVal: 'Senior', elseVal: 'Core', alias: 'band' }
          ],
          windows: [],
          qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
          selectCols: ['employees.name', 'employees.salary'],
          distinct: false,
          orderBy: { col: 'employees.salary', dir: 'DESC' },
          limit: 0
        },
        setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
      }
    },
    {
      id: 'org_chart',
      label: 'Org Chart (Self-Join)',
      desc: 'LEFT JOIN employees AS mgr onto itself + COALESCE top manager',
      dsId: 'hr',
      state: {
        dsId: 'hr',
        activeBlockIdx: -1,
        ctes: [],
        main: {
          name: '',
          table: 'employees',
          tableAlias: 'e',
          joins: [{ type: 'LEFT', table: 'employees', alias: 'mgr', leftCol: 'e.manager_id', rightCol: 'mgr.emp_id' }],
          where: [],
          subqueries: [],
          groupBy: [],
          hiddenGroupCols: [],
          aggs: [],
          having: [],
          exprs: [
            { kind: 'COALESCE', col: 'mgr.name', fallback: 'CEO / Top', alias: 'manager_name' }
          ],
          windows: [],
          qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
          selectCols: ['e.name', 'e.salary'],
          distinct: false,
          orderBy: { col: 'e.salary', dir: 'DESC' },
          limit: 0
        },
        setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
      }
    },
    {
      id: 'hospital_stay_math',
      label: 'Hospital Stay & Billing (Date + Math)',
      desc: 'DATEDIFF length of stay, DATE_TRUNC month & bill-to-fee math ratio',
      dsId: 'hospital',
      state: {
        dsId: 'hospital',
        activeBlockIdx: -1,
        ctes: [],
        main: {
          name: '',
          table: 'admissions',
          tableAlias: 'a',
          joins: [
            { type: 'INNER', table: 'patients', alias: 'p', leftCol: 'a.patient_id', rightCol: 'p.patient_id' },
            { type: 'INNER', table: 'doctors', alias: 'd', leftCol: 'a.doctor_id', rightCol: 'd.doctor_id' }
          ],
          where: [{ col: 'a.discharge_date', op: 'IS NOT NULL', val: '', logic: 'AND' }],
          subqueries: [],
          groupBy: [],
          hiddenGroupCols: [],
          aggs: [],
          having: [],
          exprs: [
            { kind: 'DATETIME', dtFn: 'DATEDIFF', col: 'a.admit_date', col2: 'a.discharge_date', alias: 'stay_days' },
            { kind: 'DATETIME', dtFn: 'DATE_TRUNC_MONTH', col: 'a.admit_date', alias: 'admit_month' },
            { kind: 'MATH', leftFn: '', col: 'a.total_bill', op: '/', rightMode: 'col', rightCol: 'd.consultation_fee', round2: true, alias: 'bill_to_fee_ratio' }
          ],
          windows: [],
          qualify: { enabled: false, winAlias: '', op: '<=', val: '2' },
          selectCols: ['p.full_name', 'd.full_name', 'a.admit_date', 'a.total_bill'],
          distinct: false,
          orderBy: { col: 'a.admit_date', dir: 'DESC' },
          limit: 0
        },
        setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
      }
    }
  ];

  function getBaseTablesList(dsId, ctx) {
    const raw = (ctx && ctx.getTablesForDataset) ? ctx.getTablesForDataset(dsId) : [];
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') {
      return Object.keys(raw).map(k => Object.assign({ name: k }, raw[k]));
    }
    return [];
  }

  function createBlankState(dsId, ctx) {
    const tbls = getBaseTablesList(dsId, ctx);
    const first = tbls[0];
    const firstTbl = first ? first.name : 'employees';
    const cols = first && Array.isArray(first.cols) ? first.cols.map(c => firstTbl + '.' + c.name) : [];
    const blk = emptyBlock(firstTbl);
    blk.selectCols = cols.slice();
    return {
      dsId: dsId || 'hr',
      activeBlockIdx: -1,
      ctes: [],
      main: blk,
      setOp: { enabled: false, op: 'UNION ALL', table: '', cols: [] }
    };
  }

  function inferBlockOutputCols(blk, state, ctx) {
    const ctes = state.ctes || [];
    const idx = ctes.indexOf(blk);
    if (ctx && ctx.runPreview) {
      const previewSql = idx >= 0
        ? generateActiveCtePreviewSql(state, idx)
        : generateSql(state);
      const res = ctx.runPreview(state.dsId, previewSql);
      if (res && Array.isArray(res.cols) && res.cols.length) {
        return res.cols.slice();
      }
    }
    const cols = [];
    if (blk.groupBy && blk.groupBy.length) {
      const hidden = blk.hiddenGroupCols || [];
      blk.groupBy.forEach(g => {
        if (!hidden.includes(g)) cols.push(g.includes('.') ? g.split('.').pop() : g);
      });
    } else {
      (blk.selectCols || []).forEach(c => cols.push(c.includes('.') ? c.split('.').pop() : c));
    }
    (blk.exprs || []).forEach(ex => cols.push(sanitizeIdent(ex.alias, 'expr_val')));
    (blk.aggs || []).forEach(a => cols.push(sanitizeIdent(a.alias, 'agg_val')));
    (blk.windows || []).forEach(w => cols.push(sanitizeIdent(w.alias, 'win_val')));
    return cols;
  }

  function highlightSqlHtml(sql) {
    if (!V || typeof V.tokenize !== 'function') {
      return esc(sql);
    }
    const KW = new Set([
      'WITH', 'AS', 'SELECT', 'DISTINCT', 'FROM', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'JOIN', 'ON',
      'WHERE', 'AND', 'OR', 'NOT', 'IN', 'EXISTS', 'IS', 'NULL', 'LIKE', 'BETWEEN',
      'GROUP', 'BY', 'HAVING', 'WINDOW', 'OVER', 'PARTITION', 'ROWS', 'UNBOUNDED', 'PRECEDING', 'CURRENT', 'ROW', 'FOLLOWING',
      'QUALIFY', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'COALESCE',
      'UNION', 'ALL', 'INTERSECT', 'EXCEPT', 'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET'
    ]);
    const FN = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'RANK', 'DENSE_RANK', 'ROW_NUMBER', 'LAG', 'LEAD', 'COALESCE']);
    try {
      const toks = V.tokenize(sql);
      return toks.map(tk => {
        const text = esc(tk.v);
        if (tk.t === 'w') {
          const up = tk.u || tk.v.toUpperCase();
          if (KW.has(up)) return '<span class="tok-kw">' + text + '</span>';
          if (FN.has(up)) return '<span class="tok-fn">' + text + '</span>';
          return text;
        }
        if (tk.t === 'str') return '<span class="tok-str">' + text + '</span>';
        if (tk.t === 'num') return '<span class="tok-num">' + text + '</span>';
        if (tk.t === 'cm') return '<span class="tok-cm">' + text + '</span>';
        if (tk.t === 'op') return '<span class="tok-op">' + text + '</span>';
        return text;
      }).join('');
    } catch (_) {
      return esc(sql);
    }
  }

  function unquoteLit(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (/^'(?:[^']|'')*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'");
    if (/^"(?:[^"]|"")*"$/.test(s)) return s.slice(1, -1).replace(/""/g, '"');
    return s;
  }

  function getDatasetTableColsMap(dsId, ctx) {
    const map = {};
    if (ctx && ctx.getTablesForDataset) {
      getBaseTablesList(dsId, ctx).forEach(t => {
        map[t.name.toLowerCase()] = (t.cols || []).map(c => c.name);
      });
      if (Object.keys(map).length) return map;
    }
    const ds = DS && DS.DATASETS ? DS.DATASETS[dsId] : null;
    if (ds && ds.sql) {
      const re = /CREATE\s+TABLE\s+(\w+)\s*\(([^;]+?)\);/gi;
      let m;
      while ((m = re.exec(ds.sql))) {
        const tname = m[1].toLowerCase();
        const cols = m[2].split(',').map(seg => seg.trim().split(/\s+/)[0]).filter(Boolean);
        map[tname] = cols;
      }
    }
    return map;
  }

  function collectTableRefs(node, cteNames, outSet) {
    if (!node) return;
    if (node.kind === 'with') {
      const subNames = new Set(cteNames);
      (node.ctes || []).forEach(c => {
        subNames.add(c.name.toLowerCase());
        collectTableRefs(c.node, subNames, outSet);
      });
      collectTableRefs(node.main, subNames, outSet);
      return;
    }
    if (node.kind === 'compound') {
      (node.parts || []).forEach(p => collectTableRefs(p, cteNames, outSet));
      return;
    }
    if (node.kind === 'select' && node.from && node.from.sources) {
      node.from.sources.forEach(s => {
        if (s.kind === 'sub' && s.node) collectTableRefs(s.node, cteNames, outSet);
        else if (s.name && !cteNames.has(s.name.toLowerCase())) outSet.add(s.name.toLowerCase());
      });
    }
  }

  function detectDatasetForAst(ast, fallbackDsId, ctx) {
    if (!DS || !DS.DATASETS) return fallbackDsId || 'hr';
    const refs = new Set();
    collectTableRefs(ast, new Set(), refs);
    if (!refs.size) return fallbackDsId || 'hr';
    // Tables the visitor uploaded ("Your data") win when the query uses them.
    if (ctx && typeof ctx.getTablesForDataset === 'function') {
      let own = [];
      try { own = (ctx.getTablesForDataset('custom') || []).map(t => String(t.name).toLowerCase()); } catch (_) { own = []; }
      if (own.length && Array.from(refs).some(r => own.indexOf(r) >= 0)) return 'custom';
    }
    let bestId = fallbackDsId || 'hr';
    let bestScore = 0;
    const order = DS.ORDER || Object.keys(DS.DATASETS);
    order.forEach(id => {
      const ds = DS.DATASETS[id];
      if (!ds || !ds.tables) return;
      const tblSet = new Set(ds.tables.map(t => t.toLowerCase()));
      let hits = 0;
      refs.forEach(r => { if (tblSet.has(r)) hits++; });
      if (hits > bestScore) { bestScore = hits; bestId = id; }
    });
    return bestId;
  }

  function splitBoolConds(str) {
    if (!V || typeof V.toks !== 'function') return [{ logic: 'AND', text: String(str || '').trim() }];
    const T = V.toks(str);
    const out = [];
    let start = 0, logic = 'AND', btw = false;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.d !== 0 || t.t !== 'w') continue;
      if (t.u === 'BETWEEN') { btw = true; continue; }
      if (t.u === 'AND' && btw) { btw = false; continue; }
      if (t.u === 'AND' || t.u === 'OR') {
        const seg = str.slice(start, t.s).trim();
        if (seg) out.push({ logic, text: seg });
        logic = t.u;
        start = t.e;
      }
    }
    const tail = str.slice(start).trim();
    if (tail) out.push({ logic, text: tail });
    return out;
  }

  // ---------- SQL -> builder state ----------
  // Anything the visual blocks cannot express is kept as raw SQL on the block
  // (raw WHERE / HAVING rows, raw ON, extra sort keys, raw set-operation part),
  // so an imported query gives the same result as the original.
  const SIMPLE_COL_RE = /^[A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*)?$/;
  const LIT_RE = /^(?:'(?:[^']|'')*'|-?\d+(?:\.\d+)?|NULL|TRUE|FALSE)$/i;
  const CMP_RE = '(<>|!=|>=|<=|=|>|<)';

  // "name", `name` and [name] are plain column names too.
  function unqIdent(s) {
    const t = String(s == null ? '' : s).trim();
    const part = '(?:"([A-Za-z_][\\w$]*)"|`([A-Za-z_][\\w$]*)`|\\[([A-Za-z_][\\w$]*)\\]|([A-Za-z_][\\w$]*))';
    const m = new RegExp('^' + part + '(?:\\.' + part + ')?$').exec(t);
    if (!m) return t;
    const a = m[1] || m[2] || m[3] || m[4], b = m[5] || m[6] || m[7] || m[8];
    return b ? a + '.' + b : a;
  }

  function isSimpleLit(s) {
    const t = String(s == null ? '' : s).trim();
    if (!LIT_RE.test(t)) return false;
    // A quoted string that looks like a number would be written back unquoted: keep such filters as raw SQL.
    if (t.charAt(0) === "'" && /^\s*-?\d+(\.\d+)?\s*$/.test(unquoteLit(t))) return false;
    return true;
  }

  function splitCommas(str) {
    const s = String(str || '');
    if (!V || typeof V.toks !== 'function') return s.split(',').map(x => x.trim()).filter(Boolean);
    const T = V.toks(s), out = [];
    let st = 0;
    T.forEach(t => { if (t.d === 0 && t.t === ',') { out.push(s.slice(st, t.s).trim()); st = t.e; } });
    out.push(s.slice(st).trim());
    return out.filter(Boolean);
  }

  function countWord(str, word) {
    if (!V || typeof V.toks !== 'function') return (String(str).match(new RegExp('\\b' + word + '\\b', 'gi')) || []).length;
    return V.toks(String(str)).filter(t => t.t === 'w' && t.u === word).length;
  }

  function outputName(part) {
    const m = /\sAS\s+([A-Za-z_][\w$]*)\s*$/i.exec(part);
    if (m) return m[1].toLowerCase();
    return String(part).split('.').pop().trim().toLowerCase();
  }

  function parseSqlToBuilderState(sql, fallbackDsId, ctx) {
    if (!V || typeof V.parseQuery !== 'function' || typeof V.splitStatements !== 'function') {
      return { error: 'SQL parser unavailable.' };
    }
    const clean = String(sql || '').trim().replace(/;\s*$/, '');
    if (!clean) return { error: 'Enter a SELECT or WITH SQL query to import.' };
    const warnings = [];
    let ast;
    try {
      const stmts = V.splitStatements(clean).filter(s => s && String(s.text || '').trim());
      if (!stmts.length) return { error: 'Empty SQL statement.' };
      if (stmts.length > 1) {
        return { error: 'This script has ' + stmts.length + ' statements. The builder imports one SELECT (or WITH ... SELECT) at a time: paste just the query you want to build. Visualize can run the whole script step by step.' };
      }
      try {
        ast = V.parseQuery(stmts[0].text, 0);
      } catch (e1) {
        // MySQL / PostgreSQL / SQL Server syntax: translate to SQLite and try once more.
        const g = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : {});
        const D = g.VizDialect;
        const tr = D && typeof D.toSqlite === 'function' ? D.toSqlite(stmts[0].text) : null;
        if (!tr || !tr.notes || !tr.notes.length || (tr.unsupported && tr.unsupported.length)) throw e1;
        ast = V.parseQuery(String(tr.sql).trim().replace(/;\s*$/, ''), 0);
        warnings.push('Translated from ' + (tr.dialect || 'another dialect') + ' to standard SQL: ' + tr.notes.join('; '));
      }
    } catch (e) {
      return { error: e && e.message ? e.message : String(e) };
    }
    if (!ast || (ast.kind !== 'select' && ast.kind !== 'with' && ast.kind !== 'compound')) {
      return { error: 'Only SELECT and WITH queries can be imported into the builder. INSERT, UPDATE, DELETE and CREATE run in Visualize.' };
    }
    if (ast.kind === 'with' && ast.recursive) {
      return { error: 'WITH RECURSIVE repeats a query until it stops producing rows, which the builder\'s blocks cannot express. Open it in Visualize to watch each round step by step.' };
    }

    const dsId = detectDatasetForAst(ast, fallbackDsId, ctx);
    const dsTableCols = getDatasetTableColsMap(dsId, ctx);
    const ctesOut = [];
    const cteColsMap = new Map();
    let fatal = null;

    function parseSelectIntoBlock(selNode, where) {
      if (!selNode || selNode.kind !== 'select') {
        fatal = fatal || ((where || 'A part of this query') + ' is ' + (selNode && selNode.kind === 'compound' ? 'a UNION / INTERSECT / EXCEPT' : selNode && selNode.kind === 'with' ? 'a nested WITH' : 'not a plain SELECT') + ', which the builder cannot hold as one block. Visualize can run it step by step.');
        return emptyBlock((DS && DS.DATASETS && DS.DATASETS[dsId] && DS.DATASETS[dsId].tables[0]) || 'employees');
      }
      const blk = emptyBlock('');
      const refMap = new Map(); // ref/table lower -> actual qualifier
      const blockTbls = []; // { name, ref, alias, isCte, cols }
      const outerRefs = new Set();
      const starSkip = new Set(); // USING / NATURAL columns appear once in SELECT *

      function colsOf(name) {
        const k = String(name || '').toLowerCase();
        return cteColsMap.has(k) ? cteColsMap.get(k) : (dsTableCols[k] || []);
      }
      function refFor(bt, col) { return (bt.isCte && !bt.alias) ? col : bt.ref + '.' + col; }
      function findPrev(col) {
        for (const bt of blockTbls) {
          if (bt.cols.some(c => c.toLowerCase() === col.toLowerCase())) return refFor(bt, col);
        }
        return blockTbls[0] ? refFor(blockTbls[0], col) : col;
      }

      const sources = (selNode.from && selNode.from.sources) || [];
      if (!sources.length) {
        fatal = fatal || 'A SELECT without FROM has no table to build on. Visualize runs it directly.';
      }
      sources.forEach((src, sIdx) => {
        let tblName = src.name || '';
        let tblAlias = src.alias || '';
        if (src.kind === 'sub' && src.node) {
          const synName = sanitizeIdent(tblAlias, 'sub_' + (ctesOut.length + 1));
          const subRes = parseSelectIntoBlock(src.node, 'The subquery in FROM');
          subRes.name = synName;
          ctesOut.push(subRes);
          cteColsMap.set(synName.toLowerCase(), inferStaticCols(subRes));
          tblName = synName;
          tblAlias = '';
          warnings.push('The subquery in FROM became the step "' + synName + '"');
        } else if (src.kind !== 'table') {
          fatal = fatal || 'FROM uses ' + (src.srcText || 'an expression') + ', which is not a table. The builder works with tables and WITH steps.';
        }
        const isCte = cteColsMap.has(tblName.toLowerCase());
        const cols = colsOf(tblName);
        const ref = tblAlias || tblName;
        if (sIdx === 0) {
          blk.table = tblName;
          blk.tableAlias = tblAlias;
        } else {
          const t = src.joinType === 'COMMA' ? 'CROSS' : (['LEFT', 'RIGHT', 'FULL', 'CROSS'].indexOf(src.joinType) >= 0 ? src.joinType : 'INNER');
          const j = { type: t, table: tblName, alias: tblAlias, leftCol: '', rightCol: '' };
          const jRefL = ref.toLowerCase(), jTblL = tblName.toLowerCase();
          const jCol = c => (isCte && !tblAlias) ? c : ref + '.' + c;
          const usingCols = src.using ? splitCommas(src.using) : (src.natural ? cols.filter(c => blockTbls.some(bt => bt.cols.some(x => x.toLowerCase() === c.toLowerCase()))) : null);
          if (t === 'CROSS') {
            // nothing to match on
          } else if (usingCols && usingCols.length) {
            usingCols.forEach(c => starSkip.add(jCol(c).toLowerCase()));
            j.leftCol = findPrev(usingCols[0]);
            j.rightCol = jCol(usingCols[0]);
            if (usingCols.length > 1) j.extraOn = usingCols.slice(1).map(c => findPrev(c) + ' = ' + jCol(c)).join(' AND ');
          } else if (src.on) {
            const conds = splitBoolConds(src.on);
            let picked = -1;
            if (!conds.some(c => c.logic === 'OR')) {
              conds.some((c, ci) => {
                const m = new RegExp('^(\\S+)\\s*=\\s*(\\S+)$').exec(c.text);
                if (!m || !SIMPLE_COL_RE.test(m[1]) || !SIMPLE_COL_RE.test(m[2])) return false;
                const pa = m[1].includes('.') ? m[1].split('.')[0].toLowerCase() : '';
                const pb = m[2].includes('.') ? m[2].split('.')[0].toLowerCase() : '';
                const isJ = p => p === jRefL || p === jTblL;
                if (isJ(pb) && !isJ(pa)) { j.leftCol = m[1]; j.rightCol = m[2]; }
                else if (isJ(pa) && !isJ(pb)) { j.leftCol = m[2]; j.rightCol = m[1]; }
                else return false;
                picked = ci;
                return true;
              });
            }
            if (picked < 0) j.onRaw = src.on.trim();
            else if (conds.length > 1) j.extraOn = conds.filter((c, ci) => ci !== picked).map(c => c.text).join(' AND ');
          } else {
            j.type = 'CROSS';
          }
          blk.joins.push(j);
        }
        refMap.set(tblName.toLowerCase(), ref);
        if (tblAlias) refMap.set(tblAlias.toLowerCase(), tblAlias);
        outerRefs.add(tblName.toLowerCase());
        outerRefs.add(ref.toLowerCase());
        blockTbls.push({ name: tblName, ref, alias: tblAlias, isCte, cols });
      });

      function qualifyColForBlk(expr) {
        const s = unqIdent(expr);
        if (!s || s === '*' || !SIMPLE_COL_RE.test(s)) return s;
        if (s.includes('.')) {
          const [p, c] = s.split('.');
          const mapped = refMap.get(p.toLowerCase());
          return (mapped || p) + '.' + c;
        }
        for (const bt of blockTbls) {
          if (bt.cols.some(c => c.toLowerCase() === s.toLowerCase())) return refFor(bt, s);
        }
        return s;
      }

      blk.joins.forEach(j => {
        if (j.leftCol) j.leftCol = qualifyColForBlk(j.leftCol);
        if (j.rightCol) j.rightCol = qualifyColForBlk(j.rightCol);
      });

      // ----- WHERE -----
      function subSource(subAst) {
        if (!subAst || subAst.kind !== 'select' || !subAst.from || subAst.from.sources.length !== 1) return null;
        const s = subAst.from.sources[0];
        if (s.kind !== 'table' || subAst.groupBy || subAst.having || subAst.orderBy || subAst.limit || subAst.qualify) return null;
        return { name: s.name, ref: (s.alias || s.name).toLowerCase(), tbl: s.name.toLowerCase() };
      }
      function innerCol(c, src) {
        const s = String(c || '').trim();
        if (!SIMPLE_COL_RE.test(s)) return null;
        if (!s.includes('.')) return s;
        const [p, col] = s.split('.');
        return (p.toLowerCase() === src.ref || p.toLowerCase() === src.tbl) ? col : null;
      }
      function innerFilter(text, src) {
        const m = new RegExp('^(\\S+)\\s*' + CMP_RE + '\\s*([\\s\\S]+)$', 'i').exec(text.trim()) || /^(\S+)\s+(LIKE)\s+([\s\S]+)$/i.exec(text.trim());
        if (!m) return null;
        const col = innerCol(m[1], src);
        if (!col || !isSimpleLit(m[3]) || /^NULL$/i.test(m[3].trim())) return null;
        return { subWhereCol: col, subWhereOp: m[2] === '<>' ? '!=' : m[2].toUpperCase(), subWhereVal: unquoteLit(m[3]) };
      }
      function parseSubquery(txt, logic) {
        let m;
        if ((m = /^((?:NOT\s+)?EXISTS)\s*\(\s*(SELECT[\s\S]+)\)\s*$/i.exec(txt))) {
          const subAst = V.parseQuery(m[2], 0), src = subSource(subAst);
          if (!src || outerRefs.has(src.tbl) || !subAst.where) return null;
          const conds = splitBoolConds(subAst.where.text);
          if (conds.some(c => c.logic === 'OR') || conds.length > 2) return null;
          let corr = null, filt = null;
          for (const c of conds) {
            const em = /^(\S+)\s*=\s*(\S+)$/.exec(c.text);
            if (!corr && em && SIMPLE_COL_RE.test(em[1]) && SIMPLE_COL_RE.test(em[2])) {
              const isOuter = x => x.includes('.') && outerRefs.has(x.split('.')[0].toLowerCase()) && x.split('.')[0].toLowerCase() !== src.ref;
              if (isOuter(em[2]) && innerCol(em[1], src)) { corr = { sub: innerCol(em[1], src), outer: em[2] }; continue; }
              if (isOuter(em[1]) && innerCol(em[2], src)) { corr = { sub: innerCol(em[2], src), outer: em[1] }; continue; }
            }
            if (filt) return null;
            filt = innerFilter(c.text, src);
            if (!filt) return null;
          }
          if (!corr) return null;
          return Object.assign({ logic, mode: 'exists', op: m[1].toUpperCase().replace(/\s+/, ' '), col: qualifyColForBlk(corr.outer), subTable: src.name, subCol: corr.sub }, filt || {});
        }
        if ((m = /^(\S+)\s+(NOT\s+IN|IN)\s*\(\s*(SELECT[\s\S]+)\)\s*$/i.exec(txt))) {
          if (!SIMPLE_COL_RE.test(m[1])) return null;
          const subAst = V.parseQuery(m[3], 0), src = subSource(subAst);
          if (!src || !subAst.items || subAst.items.length !== 1) return null;
          const sc = innerCol(subAst.items[0].expr, src);
          if (!sc) return null;
          let filt = null;
          if (subAst.where) {
            const conds = splitBoolConds(subAst.where.text);
            if (conds.length !== 1 || !(filt = innerFilter(conds[0].text, src))) return null;
          }
          return Object.assign({ logic, mode: 'in', op: m[2].toUpperCase().replace(/\s+/, ' '), col: qualifyColForBlk(m[1]), subTable: src.name, subCol: sc }, filt || {});
        }
        if ((m = new RegExp('^(\\S+)\\s*' + CMP_RE + '\\s*\\(\\s*(SELECT[\\s\\S]+)\\)\\s*$', 'i').exec(txt))) {
          if (!SIMPLE_COL_RE.test(m[1])) return null;
          const subAst = V.parseQuery(m[3], 0), src = subSource(subAst);
          if (!src || !subAst.items || subAst.items.length !== 1 || subAst.distinct) return null;
          const fnM = /^(AVG|MAX|MIN|COUNT|SUM)\s*\(\s*([^()]+?)\s*\)$/i.exec(subAst.items[0].expr);
          const sc = fnM ? innerCol(fnM[2], src) : null;
          if (!sc) return null;
          let filt = null;
          if (subAst.where) {
            const conds = splitBoolConds(subAst.where.text);
            if (conds.length !== 1 || !(filt = innerFilter(conds[0].text, src))) return null;
          }
          return Object.assign({ logic, mode: 'scalar', col: qualifyColForBlk(m[1]), op: m[2] === '<>' ? '!=' : m[2], aggFn: fnM[1].toUpperCase(), subTable: src.name, subCol: sc }, filt || {});
        }
        return null;
      }

      if (selNode.where && selNode.where.text) {
        const conds = splitBoolConds(selNode.where.text);
        const hasOr = conds.some(c => c.logic === 'OR');
        conds.forEach(cond => {
          const txt = cond.text;
          let m;
          if (/\(\s*SELECT\b/i.test(txt)) {
            let sq = null;
            if (!hasOr) { try { sq = parseSubquery(txt, cond.logic); } catch (_) { sq = null; } }
            if (sq) blk.subqueries.push(sq);
            else blk.where.push({ raw: txt, logic: cond.logic });
            return;
          }
          if ((m = /^(\S+)\s+IS\s+(NOT\s+)?NULL\s*$/i.exec(txt)) && SIMPLE_COL_RE.test(m[1])) {
            blk.where.push({ col: qualifyColForBlk(m[1]), op: m[2] ? 'IS NOT NULL' : 'IS NULL', val: '', logic: cond.logic });
            return;
          }
          m = new RegExp('^(\\S+)\\s*' + CMP_RE + '\\s*([\\s\\S]+)$', 'i').exec(txt) || /^(\S+)\s+(LIKE)\s+([\s\S]+)$/i.exec(txt);
          if (m && SIMPLE_COL_RE.test(m[1]) && isSimpleLit(m[3]) && !/^NULL$/i.test(m[3].trim())) {
            blk.where.push({ col: qualifyColForBlk(m[1]), op: m[2] === '<>' ? '!=' : m[2].toUpperCase(), val: unquoteLit(m[3]), logic: cond.logic });
            return;
          }
          blk.where.push({ raw: txt, logic: cond.logic });
        });
      }

      if (Array.isArray(selNode.groupBy)) {
        selNode.groupBy.forEach(g => blk.groupBy.push(qualifyColForBlk(g.text)));
      }

      if (selNode.having && selNode.having.text) {
        splitBoolConds(selNode.having.text).forEach(cond => {
          const hm = new RegExp('^(COUNT|SUM|AVG|MIN|MAX)\\s*\\(\\s*(\\*|[A-Za-z_][\\w$]*(?:\\.[A-Za-z_][\\w$]*)?)\\s*\\)\\s*' + CMP_RE + '\\s*(-?\\d+(?:\\.\\d+)?)$', 'i').exec(cond.text);
          if (hm) blk.having.push({ fn: hm[1].toUpperCase(), col: qualifyColForBlk(hm[2]), op: hm[3] === '<>' ? '!=' : hm[3], val: hm[4], logic: cond.logic });
          else blk.having.push({ raw: cond.text, logic: cond.logic });
        });
      }

      // ----- SELECT list -----
      blk.distinct = !!selNode.distinct;
      const grouped = blk.groupBy.length > 0;
      const colOrder = [];
      const custom = (raw, alias, fb) => {
        const a = sanitizeIdent(alias, fb || 'expr_' + (blk.exprs.length + 1));
        blk.exprs.push({ kind: 'CUSTOM', raw, alias: a });
        colOrder.push(a.toLowerCase());
      };
      const LIT = "('(?:[^']|'')*'|-?\\d+(?:\\.\\d+)?)";
      const SC = '([A-Za-z_][\\w$]*(?:\\.[A-Za-z_][\\w$]*)?)';
      (selNode.items || []).forEach(it => {
        const expr = unqIdent(it.expr);
        const alias = it.alias || '';
        let m;
        if (it.star) {
          const dotIdx = expr.indexOf('.');
          const targetRef = dotIdx > 0 ? expr.slice(0, dotIdx).toLowerCase() : null;
          blockTbls.forEach(bt => {
            if (!targetRef || bt.ref.toLowerCase() === targetRef || bt.name.toLowerCase() === targetRef) {
              bt.cols.forEach(c => {
                const fq = refFor(bt, c);
                if (!targetRef && starSkip.has(fq.toLowerCase())) return;
                if (grouped && !blk.groupBy.includes(fq)) { custom(fq, c); return; }
                if (!blk.selectCols.includes(fq)) blk.selectCols.push(fq);
                colOrder.push(c.toLowerCase());
              });
            }
          });
          return;
        }
        if (SIMPLE_COL_RE.test(expr)) {
          const fq = qualifyColForBlk(expr);
          const bare = fq.split('.').pop();
          if (alias && alias.toLowerCase() !== bare.toLowerCase()) { custom(fq, alias); return; }
          if (grouped && !blk.groupBy.includes(fq)) { custom(fq, bare); return; }
          if (!blk.selectCols.includes(fq)) blk.selectCols.push(fq);
          colOrder.push(bare.toLowerCase());
          return;
        }
        if ((m = new RegExp('^(\\w+)\\s*\\(\\s*([^()]*?)\\s*\\)\\s+OVER\\s*\\(([^()]*)\\)$', 'i').exec(expr))) {
          const fn = m[1].toUpperCase(), arg = m[2].trim(), body = m[3].trim();
          const noArg = fn === 'RANK' || fn === 'DENSE_RANK' || fn === 'ROW_NUMBER';
          const okFn = ['RANK', 'DENSE_RANK', 'ROW_NUMBER', 'SUM', 'AVG', 'COUNT', 'MIN', 'MAX', 'LAG', 'LEAD'].indexOf(fn) >= 0;
          const okArg = noArg ? arg === '' : (arg === '*' ? fn === 'COUNT' : SIMPLE_COL_RE.test(arg));
          const bm = /^(?:PARTITION\s+BY\s+(\S+)\s*)?(?:ORDER\s+BY\s+(\S+)(?:\s+(ASC|DESC))?\s*)?((?:ROWS|RANGE|GROUPS)\s+[\s\S]+)?$/i.exec(body);
          const okBody = bm && (!bm[1] || SIMPLE_COL_RE.test(bm[1])) && (!bm[2] || SIMPLE_COL_RE.test(bm[2]));
          if (okFn && okArg && okBody) {
            const a = sanitizeIdent(alias, fn.toLowerCase() + '_val');
            blk.windows.push({
              fn,
              col: noArg ? '' : qualifyColForBlk(arg),
              partitionBy: bm[1] ? qualifyColForBlk(bm[1]) : '',
              orderByCol: bm[2] ? qualifyColForBlk(bm[2]) : '',
              orderByDir: bm[3] ? bm[3].toUpperCase() : 'ASC',
              frame: bm[4] ? bm[4].trim() : '',
              alias: a
            });
            colOrder.push(a.toLowerCase());
            return;
          }
          custom(expr, alias, fn.toLowerCase() + '_val');
          return;
        }
        if ((m = /^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(DISTINCT\s+)?([^()]+?)\s*\)$/i.exec(expr)) && (m[3] === '*' ? !m[2] && m[1].toUpperCase() === 'COUNT' : SIMPLE_COL_RE.test(m[3]))) {
          const a = sanitizeIdent(alias, m[1].toLowerCase() + '_val');
          blk.aggs.push({ fn: m[1].toUpperCase(), col: (m[2] ? 'DISTINCT ' : '') + qualifyColForBlk(m[3]), alias: a });
          colOrder.push(a.toLowerCase());
          return;
        }
        const pushEx = (ex, fb) => { ex.alias = sanitizeIdent(alias, fb); blk.exprs.push(ex); colOrder.push(ex.alias.toLowerCase()); };
        if ((m = new RegExp('^COALESCE\\s*\\(\\s*' + SC + '\\s*,\\s*' + LIT + '\\s*\\)$', 'i').exec(expr)) && isSimpleLit(m[2])) {
          pushEx({ kind: 'COALESCE', col: qualifyColForBlk(m[1]), fallback: unquoteLit(m[2]) }, 'clean_val');
          return;
        }
        if (countWord(expr, 'WHEN') === 1 && (m = new RegExp('^CASE\\s+WHEN\\s+' + SC + '\\s*(>=|<=|!=|<>|=|>|<)\\s*' + LIT + '\\s+THEN\\s+' + LIT + '\\s+ELSE\\s+' + LIT + '\\s+END$', 'i').exec(expr))
          && isSimpleLit(m[3]) && isSimpleLit(m[4]) && isSimpleLit(m[5])) {
          pushEx({ kind: 'CASE', col: qualifyColForBlk(m[1]), op: m[2] === '<>' ? '!=' : m[2], thresh: unquoteLit(m[3]), thenVal: unquoteLit(m[4]), elseVal: unquoteLit(m[5]) }, 'band');
          return;
        }
        if (countWord(expr, 'WHEN') === 1 && (m = new RegExp('^CASE\\s+WHEN\\s+' + SC + '\\s+IS\\s+(NOT\\s+)?NULL\\s+THEN\\s+' + LIT + '\\s+ELSE\\s+' + LIT + '\\s+END$', 'i').exec(expr))
          && isSimpleLit(m[3]) && isSimpleLit(m[4])) {
          pushEx({ kind: 'CASE', col: qualifyColForBlk(m[1]), op: m[2] ? 'IS NOT NULL' : 'IS NULL', thresh: '', thenVal: unquoteLit(m[3]), elseVal: unquoteLit(m[4]) }, 'band');
          return;
        }
        if ((m = new RegExp('^DATEDIFF\\s*\\(\\s*' + SC + '\\s*,\\s*' + SC + '\\s*\\)$', 'i').exec(expr))) {
          pushEx({ kind: 'DATETIME', dtFn: 'DATEDIFF', col: qualifyColForBlk(m[2]), col2: qualifyColForBlk(m[1]) }, 'diff_days');
          return;
        }
        if ((m = new RegExp("^DATE_TRUNC\\s*\\(\\s*'(month|week)'\\s*,\\s*" + SC + '\\s*\\)$', 'i').exec(expr))) {
          pushEx({ kind: 'DATETIME', dtFn: m[1].toLowerCase() === 'week' ? 'DATE_TRUNC_WEEK' : 'DATE_TRUNC_MONTH', col: qualifyColForBlk(m[2]) }, 'bucket_date');
          return;
        }
        if ((m = new RegExp('^DATE_FORMAT\\s*\\(\\s*' + SC + "\\s*,\\s*'%Y-%m'\\s*\\)$", 'i').exec(expr))) {
          pushEx({ kind: 'DATETIME', dtFn: 'DATE_FORMAT_YM', col: qualifyColForBlk(m[1]) }, 'ym');
          return;
        }
        if ((m = new RegExp('^(YEAR|MONTH|MONTHNAME|DAYNAME|QUARTER|HOUR)\\s*\\(\\s*' + SC + '\\s*\\)$', 'i').exec(expr))) {
          pushEx({ kind: 'DATETIME', dtFn: m[1].toUpperCase(), col: qualifyColForBlk(m[2]) }, m[1].toLowerCase() + '_val');
          return;
        }
        custom(expr, alias);
      });
      blk.colOrder = colOrder;

      if (grouped) {
        blk.hiddenGroupCols = blk.groupBy.filter(g => !blk.selectCols.includes(g));
      }

      if (selNode.qualify && selNode.qualify.text) {
        const qm = /^([\w.]+)\s*(<=|<|=|>=|>)\s*([\s\S]+)$/.exec(selNode.qualify.text.trim());
        if (qm && isSimpleLit(qm[3])) blk.qualify = { enabled: true, winAlias: qm[1], op: qm[2], val: unquoteLit(qm[3]) };
        else warnings.push('QUALIFY ' + selNode.qualify.text.trim() + ' was left out: the builder\'s QUALIFY compares one window column with a value');
      }
      if (selNode.windowC) {
        fatal = fatal || 'A named WINDOW clause (WINDOW w AS ...) cannot be held by the builder. Write the window inside OVER (...) instead, or use Visualize.';
      }

      applyOrderLimit(blk, selNode.orderBy, selNode.limit, true, qualifyColForBlk);
      return blk;
    }

    function applyOrderLimit(blk, orderBy, limit, qualify, qualifyFn) {
      if (Array.isArray(orderBy) && orderBy.length) {
        const ord = orderBy[0];
        const aliasSet = new Set([].concat(
          (blk.exprs || []).map(e => String(e.alias).toLowerCase()),
          (blk.aggs || []).map(a => String(a.alias).toLowerCase()),
          (blk.windows || []).map(w => String(w.alias).toLowerCase())
        ));
        const e = String(ord.expr || '').trim();
        const col = (!qualify || aliasSet.has(e.toLowerCase()) || !SIMPLE_COL_RE.test(e)) ? e : qualifyFn(e);
        blk.orderBy = { col, dir: ord.dir || 'ASC' };
        if (ord.nulls) blk.orderBy.nulls = ord.nulls;
        if (orderBy.length > 1) blk.orderBy.more = orderBy.slice(1).map(o => o.text.trim()).join(', ');
      }
      if (limit) {
        if (limit.count != null && limit.count > 0) blk.limit = limit.count;
        if (limit.offset) {
          if (blk.limit) blk.offset = limit.offset;
          else warnings.push('OFFSET without LIMIT was left out');
        }
      }
    }

    function inferStaticCols(blk) {
      const cols = [];
      if (blk.groupBy && blk.groupBy.length) {
        const hid = blk.hiddenGroupCols || [];
        blk.groupBy.forEach(g => { if (!hid.includes(g)) cols.push(g.split('.').pop()); });
      } else {
        (blk.selectCols || []).forEach(c => cols.push(c.split('.').pop()));
      }
      (blk.exprs || []).forEach(e => cols.push(sanitizeIdent(e.alias, 'expr_val')));
      (blk.aggs || []).forEach(a => cols.push(sanitizeIdent(a.alias, 'agg_val')));
      (blk.windows || []).forEach(w => cols.push(sanitizeIdent(w.alias, 'win_val')));
      return cols;
    }

    function parseTop(node) {
      const setOp = { enabled: false, op: 'UNION ALL', table: '', cols: [] };
      if (node.kind !== 'compound') return { main: parseSelectIntoBlock(node, 'The main query'), setOp };
      const main = parseSelectIntoBlock(node.parts[0], 'The first part of the set operation');
      const p2 = node.parts[1];
      setOp.enabled = true;
      setOp.op = (node.ops && node.ops[0]) || 'UNION';
      const simple = node.parts.length === 2 && p2 && p2.kind === 'select' && p2.from && p2.from.sources.length === 1
        && p2.from.sources[0].kind === 'table' && !p2.from.sources[0].alias && !p2.where && !p2.groupBy && !p2.having
        && !p2.distinct && !p2.orderBy && !p2.limit && !p2.qualify;
      if (simple) {
        setOp.table = p2.from.sources[0].name;
        setOp.cols = (p2.items || []).map(it => it.text.trim());
      } else {
        const refs = new Set();
        node.parts.slice(1).forEach(p => collectTableRefs(p, new Set(ctesOut.map(c => String(c.name).toLowerCase())), refs));
        setOp.table = refs.size ? Array.from(refs)[0] : main.table;
        const core = String(node.coreText || node.text);
        setOp.raw = core.slice(node.opSpans[0].e - (node.off || 0)).trim();
      }
      applyOrderLimit(main, node.orderBy, node.limit, false);
      return { main, setOp };
    }

    let top;
    if (ast.kind === 'with') {
      (ast.ctes || []).forEach(c => {
        const blk = parseSelectIntoBlock(c.node, 'The WITH step "' + c.name + '"');
        blk.name = c.name;
        ctesOut.push(blk);
        cteColsMap.set(c.name.toLowerCase(), inferStaticCols(blk));
      });
      top = parseTop(ast.main);
    } else {
      top = parseTop(ast);
    }
    if (fatal) return { error: fatal };

    return {
      state: {
        dsId,
        activeBlockIdx: -1,
        ctes: ctesOut,
        main: top.main,
        setOp: top.setOp
      },
      warnings
    };
  }

  let builderState = null;
  let importOpen = false;
  let importDraft = '';
  let importMsg = null;

  function renderBuilderPage(container, ctx) {
    if (!container) return;
    if (ctx && ctx.pendingImportSql) {
      const pending = ctx.pendingImportSql;
      ctx.pendingImportSql = '';
      const parsed = parseSqlToBuilderState(pending, builderState ? builderState.dsId : 'hr', ctx);
      if (parsed && parsed.state) {
        builderState = parsed.state;
        importDraft = pending;
        importOpen = false;
        importMsg = parsed.warnings && parsed.warnings.length
          ? { ok: true, text: 'Imported into Visual Builder (' + parsed.warnings[0] + ')' }
          : null;
      } else {
        importDraft = pending;
        importOpen = true;
        importMsg = { ok: false, text: (parsed && parsed.error) || 'Could not import query.' };
      }
    }
    if (!builderState) {
      builderState = createBlankState('hr', ctx);
    }

    const state = builderState;
    let previewScope = 'full'; // 'full' | 'cte'

    function getActiveBlock() {
      if (state.activeBlockIdx >= 0 && state.ctes[state.activeBlockIdx]) {
        return state.ctes[state.activeBlockIdx];
      }
      state.activeBlockIdx = -1;
      return state.main;
    }

    function getUpstreamCtesForIndex(idx) {
      if (idx < 0) return state.ctes;
      return state.ctes.slice(0, idx);
    }

    function getTableChoices(idx) {
      const tables = getBaseTablesList(state.dsId, ctx);
      const out = [];
      getUpstreamCtesForIndex(idx).forEach((cte, cIdx) => {
        const cname = sanitizeIdent(cte.name, 'cte_' + (cIdx + 1));
        const cols = inferBlockOutputCols(cte, state, ctx);
        out.push({ name: cname, isCte: true, rows: null, cols: cols.map(c => ({ name: c, type: 'CTE' })) });
      });
      tables.forEach(t => {
        const rowCnt = t.count != null ? t.count : (Array.isArray(t.rows) ? t.rows.length : 0);
        out.push({ name: t.name, isCte: false, rows: rowCnt, cols: t.cols || [] });
      });
      return out;
    }

    function getAvailableColsForBlock(blk, idx) {
      const choices = getTableChoices(idx);
      const byName = {};
      choices.forEach(c => { byName[c.name] = c; });

      const avail = [];
      const seen = new Set();
      function addCol(fullCol, label) {
        if (!seen.has(fullCol)) {
          seen.add(fullCol);
          avail.push({ col: fullCol, label: label || fullCol });
        }
      }

      const baseInfo = byName[blk.table];
      const baseRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
      if (baseInfo) {
        baseInfo.cols.forEach(c => {
          const fq = baseInfo.isCte && !blk.tableAlias ? c.name : (baseRef + '.' + c.name);
          addCol(fq, fq);
        });
      }

      normalizeJoinList(blk).forEach(j => {
        const jInfo = byName[j.table];
        const jRef = sanitizeIdent(j.alias, '') || j.table;
        if (jInfo) {
          jInfo.cols.forEach(c => {
            const fq = jInfo.isCte && !j.alias ? c.name : (jRef + '.' + c.name);
            addCol(fq, fq);
          });
        }
      });

      return { avail, byName, choices };
    }

    function findRelation(leftTable, rightTable) {
      const ds = DS && DS.DATASETS ? DS.DATASETS[state.dsId] : null;
      if (!ds || !ds.relations) return null;
      for (const rel of ds.relations) {
        const [fTbl, fCol] = rel.from.split('.');
        const [tTbl, tCol] = rel.to.split('.');
        if (fTbl === leftTable && tTbl === rightTable) return { leftCol: fCol, rightCol: tCol };
        if (tTbl === leftTable && fTbl === rightTable) return { leftCol: tCol, rightCol: fCol };
      }
      return null;
    }

    function resetBlockTable(blk, newTable, idx) {
      blk.table = newTable;
      blk.tableAlias = '';
      const info = getTableChoices(idx).find(c => c.name === newTable);
      if (info) {
        blk.selectCols = info.cols.map(c => info.isCte ? c.name : (newTable + '.' + c.name));
      } else {
        blk.selectCols = [];
      }
      blk.joins = [];
      blk.where = [];
      blk.subqueries = [];
      blk.groupBy = [];
      blk.hiddenGroupCols = [];
      blk.aggs = [];
      blk.having = [];
      blk.exprs = [];
      blk.windows = [];
      blk.qualify = { enabled: false, winAlias: '', op: '<=', val: '2' };
      blk.orderBy = { col: '', dir: 'DESC' };
    }

    function renderLiveOutputs() {
      const activeIdx = state.activeBlockIdx;
      const showCte = activeIdx >= 0 && previewScope === 'cte';
      const sql = showCte ? generateActiveCtePreviewSql(state, activeIdx) : generateSql(state);
      const sqlEl = container.querySelector('#builderSqlPreview');
      if (sqlEl) sqlEl.innerHTML = highlightSqlHtml(sql);

      const resEl = container.querySelector('#builderLiveResult');
      if (resEl) {
        const res = ctx.runPreview(state.dsId, sql);
        if (res.error) {
          resEl.innerHTML = '<div class="msg-err">' + esc(res.error) + '</div>';
        } else {
          resEl.innerHTML =
            '<div class="builder-res-head">' +
            '<span class="kicker">' + (showCte ? 'CTE PREVIEW' : 'LIVE RESULT PREVIEW') + '</span>' +
            '<span class="badge ok">' + res.total + ' row' + (res.total === 1 ? '' : 's') + '</span>' +
            '</div>' +
            '<div class="tbl-scroll"><table class="dt"><thead><tr>' +
            res.cols.map(c => '<th>' + esc(c) + '</th>').join('') +
            '</tr></thead><tbody>' +
            res.rows.slice(0, 12).map(r => '<tr>' + r.map(v => '<td>' + (DOM ? DOM.valHtml(v) : esc(v)) + '</td>').join('') + '</tr>').join('') +
            '</tbody></table></div>';
        }
      }

      // Refresh pipeline row-count badges cleanly
      state.ctes.forEach((cte, idx) => {
        const node = container.querySelector('[data-bnode="' + idx + '"]');
        if (!node) return;
        const nameEl = node.querySelector('.bp-node-name');
        if (nameEl) nameEl.textContent = sanitizeIdent(cte.name, 'cte_' + (idx + 1));
        const badgeEl = node.querySelector('.bp-node-rows');
        if (badgeEl) {
          const r = ctx.runPreview(state.dsId, generateActiveCtePreviewSql(state, idx));
          badgeEl.textContent = r.error ? 'err' : (r.total + 'r');
        }
      });
      const mainNode = container.querySelector('[data-bnode="-1"]');
      if (mainNode) {
        const r = ctx.runPreview(state.dsId, generateSql(state));
        const badgeEl = mainNode.querySelector('.bp-node-rows');
        if (badgeEl) badgeEl.textContent = r.error ? 'err' : (r.total + 'r');
      }
    }

    function render() {
      const blk = getActiveBlock();
      const activeIdx = state.activeBlockIdx;
      const { avail, byName, choices } = getAvailableColsForBlock(blk, activeIdx);
      const dsList = DS && DS.DATASETS ? Object.values(DS.DATASETS) : [];

      const outputAliases = [];
      (blk.exprs || []).forEach(ex => outputAliases.push(sanitizeIdent(ex.alias, 'expr_val')));
      (blk.aggs || []).forEach(a => outputAliases.push(sanitizeIdent(a.alias, 'agg_val')));
      (blk.windows || []).forEach(w => outputAliases.push(sanitizeIdent(w.alias, 'win_val')));

      const hasJoins = blk.joins.length > 0;
      const hasSubs = blk.subqueries.length > 0;
      const hasHaving = blk.having.length > 0;
      const hasExprs = blk.exprs.length > 0;
      const hasWindows = blk.windows.length > 0;
      const hasQualify = !!(blk.qualify && blk.qualify.enabled);
      const hasSetOp = !!(state.setOp && state.setOp.enabled);

      // Compute preview SQL & result
      const showCteOnly = activeIdx >= 0 && previewScope === 'cte';
      const sql = showCteOnly ? generateActiveCtePreviewSql(state, activeIdx) : generateSql(state);
      const fullSql = generateSql(state);
      const preview = ctx.runPreview(state.dsId, sql);

      // Row counts for pipeline nodes
      const cteCounts = state.ctes.map((c, idx) => {
        const r = ctx.runPreview(state.dsId, generateActiveCtePreviewSql(state, idx));
        return r.error ? 'err' : (r.total + 'r');
      });
      const mainRes = showCteOnly ? ctx.runPreview(state.dsId, fullSql) : preview;
      const mainCount = mainRes.error ? 'err' : (mainRes.total + 'r');

      const editingLabel = activeIdx >= 0
        ? ('Editing CTE: ' + sanitizeIdent(blk.name, 'cte_' + (activeIdx + 1)))
        : 'Editing Main Query';

      container.innerHTML =
        '<div class="page-header">' +
          '<div class="page-title-row">' +
            '<span class="page-hero-ic">' + ic('sliders', 20) + '</span>' +
            '<div>' +
              '<h1 class="page-title">Visual Query Builder</h1>' +
              '<div class="page-sub">Compose CTEs, multi-JOINs, subqueries, windows, expressions &amp; set ops in SQL execution order</div>' +
            '</div>' +
          '</div>' +
          '<div class="builder-ds-pills">' +
            dsList.map(d =>
              '<button class="btn sm ' + (d.id === state.dsId ? 'pri' : '') + '" data-bds="' + esc(d.id) + '">' +
              ic(d.icon, 13) + ' ' + esc(d.label) + '</button>'
            ).join('') +
          '</div>' +
        '</div>' +

        // Blueprints Bar
        '<div class="bp-blueprints">' +
          '<span class="kicker">' + ic('sparkles', 12) + ' BLUEPRINTS</span>' +
          BLUEPRINTS.map(bp =>
            '<button class="btn sm bp-blueprint-btn" data-bp="' + esc(bp.id) + '" title="' + esc(bp.desc) + '">' +
              esc(bp.label) +
            '</button>'
          ).join('') +
          '<button class="btn sm ' + (importOpen ? 'active' : '') + '" id="bImportSqlBtn">' + ic('code', 12) + ' Import SQL</button>' +
          '<button class="btn sm bp-reset-btn" data-bblank="1">' + ic('rotate-ccw', 12) + ' Reset Blank</button>' +
        '</div>' +

        // Import SQL Reverse-Builder Drawer
        (importOpen
          ? '<div class="bp-import-box">' +
              '<div class="builder-card-head">' +
                '<span class="kicker">' + ic('terminal', 12) + ' IMPORT EXISTING SQL INTO VISUAL BUILDER</span>' +
                '<div class="bp-btn-pair">' +
                  (ctx.getVisualizerSql
                    ? '<button class="btn sm" id="bPullVizBtn">Pull from Visualizer</button>'
                    : '') +
                  '<button class="btn pri sm" id="bDoImportBtn">Build Visually</button>' +
                '</div>' +
              '</div>' +
              '<textarea id="bImportTa" class="inp" rows="4" spellcheck="false" placeholder="Paste SELECT or WITH SQL here to populate visual controls...">' + esc(importDraft) + '</textarea>' +
              (importMsg
                ? '<div class="' + (importMsg.ok ? 'callout blue' : 'msg-err') + '" id="bImportMsg">' + esc(importMsg.text) + '</div>'
                : '') +
            '</div>'
          : '') +

        // Pipeline Bar (CTEs -> Main Query)
        '<div class="bp-flow">' +
          '<span class="kicker">' + ic('layers', 12) + ' PIPELINE</span>' +
          '<div class="bp-flow-track">' +
            state.ctes.map((cte, idx) =>
              '<div class="bp-node ' + (activeIdx === idx ? 'active' : '') + '" data-bnode="' + idx + '">' +
                '<span class="bp-node-tag">CTE ' + (idx + 1) + '</span>' +
                '<span class="bp-node-name">' + esc(sanitizeIdent(cte.name, 'cte_' + (idx + 1))) + '</span>' +
                '<span class="bp-node-rows">' + esc(cteCounts[idx]) + '</span>' +
                '<button class="bp-node-del" data-bdelcte="' + idx + '" title="Delete CTE">' + ic('x-circle', 12) + '</button>' +
              '</div>' +
              '<span class="bp-arrow">&rarr;</span>'
            ).join('') +
            '<div class="bp-node is-main ' + (activeIdx === -1 ? 'active' : '') + '" data-bnode="-1">' +
              '<span class="bp-node-tag">MAIN</span>' +
              '<span class="bp-node-name">' + esc(state.main.table || 'Query') + '</span>' +
              '<span class="bp-node-rows">' + esc(mainCount) + '</span>' +
            '</div>' +
            '<button class="btn sm" id="bAddCte" title="Add an upstream WITH Common Table Expression">+ Add CTE</button>' +
          '</div>' +
        '</div>' +

        // Quick-Add Advanced Stage Bar
        '<div class="bp-add-bar">' +
          '<span class="kicker">' + esc(editingLabel) + '</span>' +
          '<div class="bp-add-pills">' +
            '<button class="btn sm ' + (hasJoins ? 'active' : '') + '" id="bQuickJoin">' + ic('git-merge', 12) + ' + JOIN</button>' +
            '<button class="btn sm ' + (hasSubs ? 'active' : '') + '" id="bQuickSub">' + ic('filter', 12) + ' + Subquery</button>' +
            '<button class="btn sm ' + (hasHaving ? 'active' : '') + '" id="bQuickHaving">' + ic('sigma', 12) + ' + HAVING</button>' +
            '<button class="btn sm ' + (hasWindows ? 'active' : '') + '" id="bQuickWin">' + ic('grid', 12) + ' + Window OVER()</button>' +
            '<button class="btn sm ' + (hasExprs ? 'active' : '') + '" id="bQuickExpr">' + ic('zap', 12) + ' + Expr / Math / CASE</button>' +
            '<button class="btn sm" id="bQuickDate">' + ic('activity', 12) + ' + Date / Time</button>' +
            '<button class="btn sm ' + (hasQualify ? 'active' : '') + '" id="bQuickQualify">' + ic('scissors', 12) + ' + QUALIFY</button>' +
            (activeIdx === -1
              ? '<button class="btn sm ' + (hasSetOp ? 'active' : '') + '" id="bQuickSetOp">' + ic('code', 12) + ' + UNION / Set Op</button>'
              : '') +
          '</div>' +
        '</div>' +

        '<div class="builder-layout">' +
          '<div class="builder-steps">' +

            // 1. FROM Source (+ optional CTE name / alias)
            '<div class="builder-card">' +
              '<div class="builder-card-head">' +
                '<span class="clause-tag" style="--c:#60a5fa">1 &middot; FROM (Source)</span>' +
                (activeIdx >= 0
                  ? '<div class="bp-inline-field"><span class="muted">CTE Name:</span><input type="text" id="bCteName" class="inp sm" value="' + esc(blk.name) + '" placeholder="cte_name" /></div>'
                  : '<span class="muted">Base table or upstream CTE</span>') +
              '</div>' +
              '<div class="builder-row-2">' +
                '<select id="bTable" class="sel">' +
                  choices.map(ch =>
                    '<option value="' + esc(ch.name) + '"' + (ch.name === blk.table ? ' selected' : '') + '>' +
                      (ch.isCte ? '[CTE] ' : '') + esc(ch.name) + (ch.rows != null ? ' (' + ch.rows + ' rows)' : ' (upstream)') +
                    '</option>'
                  ).join('') +
                '</select>' +
                '<div class="bp-inline-field">' +
                  '<input type="text" id="bTableAlias" class="inp sm" value="' + esc(blk.tableAlias) + '" placeholder="Optional alias (e.g. e, p)" />' +
                  (blk.tableAlias ? '<button type="button" class="btn link sm" id="bClearTableAlias" title="Clear table alias">Clear</button>' : '') +
                '</div>' +
              '</div>' +
            '</div>' +

            // 2. JOINs (multi-join + self-join)
            '<div class="builder-card">' +
              '<div class="builder-card-head">' +
                '<span class="clause-tag" style="--c:#fb923c">2 &middot; JOIN (Combine Tables)</span>' +
                '<button class="btn sm" id="bAddJoin">+ Add JOIN</button>' +
              '</div>' +
              (blk.joins.length
                ? blk.joins.map((j, jIdx) => {
                    const jInfo = byName[j.table] || choices[0];
                    const jCols = jInfo ? jInfo.cols : [];
                    return '<div class="bp-subcard" data-bjoin="' + jIdx + '">' +
                      '<div class="builder-where-row">' +
                        '<select class="sel sm" data-jtype="' + jIdx + '">' +
                          '<option value="INNER"' + (j.type !== 'LEFT' ? ' selected' : '') + '>INNER JOIN</option>' +
                          '<option value="LEFT"' + (j.type === 'LEFT' ? ' selected' : '') + '>LEFT JOIN</option>' +
                        '</select>' +
                        '<select class="sel sm" data-jtable="' + jIdx + '">' +
                          choices.map(ch =>
                            '<option value="' + esc(ch.name) + '"' + (ch.name === j.table ? ' selected' : '') + '>' +
                              (ch.isCte ? '[CTE] ' : '') + esc(ch.name) +
                            '</option>'
                          ).join('') +
                        '</select>' +
                        '<input type="text" class="inp sm bp-alias-inp" data-jalias="' + jIdx + '" value="' + esc(j.alias || '') + '" placeholder="AS alias" />' +
                        '<span class="muted">ON</span>' +
                        '<select class="sel sm" data-jlcol="' + jIdx + '">' +
                          avail.map(a => {
                            const rawName = a.col.includes('.') ? a.col.split('.').pop() : a.col;
                            const sel = (j.leftCol === a.col || j.leftCol === rawName);
                            return '<option value="' + esc(a.col) + '"' + (sel ? ' selected' : '') + '>' + esc(a.col) + '</option>';
                          }).join('') +
                        '</select>' +
                        '<span>=</span>' +
                        '<select class="sel sm" data-jrcol="' + jIdx + '">' +
                          jCols.map(c => {
                            const jRef = sanitizeIdent(j.alias, '') || j.table;
                            const fq = jRef + '.' + c.name;
                            const sel = (j.rightCol === fq || j.rightCol === c.name);
                            return '<option value="' + esc(fq) + '"' + (sel ? ' selected' : '') + '>' + esc(fq) + '</option>';
                          }).join('') +
                        '</select>' +
                        '<button class="btn link sm" data-bdeljoin="' + jIdx + '">Remove</button>' +
                      '</div>' +
                    '</div>';
                  }).join('')
                : '<div class="muted">Click <b>+ Add JOIN</b> above to combine another table or create a self-join.</div>') +
            '</div>' +

            // 3. WHERE & Subquery Filters
            '<div class="builder-card">' +
              '<div class="builder-card-head">' +
                '<span class="clause-tag" style="--c:#f87171">3 &middot; WHERE &amp; Subqueries</span>' +
                '<div class="bp-btn-pair">' +
                  '<button class="btn sm" id="bAddWhere">+ Filter</button>' +
                  '<button class="btn sm" id="bAddSub">+ Subquery</button>' +
                '</div>' +
              '</div>' +
              (!blk.where.length && !blk.subqueries.length
                ? '<div class="muted">All rows pass through. Add a column filter or a nested Subquery filter.</div>'
                : '') +
              blk.where.map((w, idx) =>
                '<div class="builder-where-row">' +
                  (idx > 0
                    ? '<select class="sel sm" data-wlogic="' + idx + '"><option value="AND"' + (w.logic !== 'OR' ? ' selected' : '') + '>AND</option><option value="OR"' + (w.logic === 'OR' ? ' selected' : '') + '>OR</option></select>'
                    : '') +
                  '<select class="sel sm" data-wcol="' + idx + '">' +
                    avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === w.col ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('') +
                  '</select>' +
                  '<select class="sel sm" data-wop="' + idx + '">' +
                    ['=', '!=', '>', '<', '>=', '<=', 'LIKE', 'IS NULL', 'IS NOT NULL'].map(op =>
                      '<option value="' + op + '"' + (op === w.op ? ' selected' : '') + '>' + op + '</option>'
                    ).join('') +
                  '</select>' +
                  (w.op !== 'IS NULL' && w.op !== 'IS NOT NULL'
                    ? '<input type="text" class="inp sm" data-wval="' + idx + '" value="' + esc(w.val) + '" placeholder="value" />'
                    : '') +
                  '<button class="btn link sm" data-wdel="' + idx + '">Remove</button>' +
                '</div>'
              ).join('') +
              blk.subqueries.map((sq, idx) => {
                const subInfo = byName[sq.subTable] || choices[0];
                const subCols = subInfo ? subInfo.cols : [];
                return '<div class="bp-subcard">' +
                  '<div class="builder-where-row">' +
                    '<span class="kicker">SUBQUERY</span>' +
                    '<select class="sel sm" data-sqcol="' + idx + '">' +
                      avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === sq.col ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('') +
                    '</select>' +
                    '<select class="sel sm" data-sqop="' + idx + '">' +
                      ['>', '<', '>=', '<=', '=', 'IN', 'NOT IN', 'EXISTS', 'NOT EXISTS'].map(op =>
                        '<option value="' + op + '"' + (op === sq.op ? ' selected' : '') + '>' + op + '</option>'
                      ).join('') +
                    '</select>' +
                    ((sq.op !== 'IN' && sq.op !== 'NOT IN' && sq.op !== 'EXISTS' && sq.op !== 'NOT EXISTS')
                      ? '<select class="sel sm" data-sqagg="' + idx + '">' +
                          ['AVG', 'MAX', 'MIN', 'COUNT'].map(fn => '<option value="' + fn + '"' + (fn === (sq.aggFn || 'AVG') ? ' selected' : '') + '>' + fn + '</option>').join('') +
                        '</select>'
                      : '') +
                    '<span class="muted">FROM</span>' +
                    '<select class="sel sm" data-sqtbl="' + idx + '">' +
                      choices.map(ch => '<option value="' + esc(ch.name) + '"' + (ch.name === sq.subTable ? ' selected' : '') + '>' + esc(ch.name) + '</option>').join('') +
                    '</select>' +
                    '<select class="sel sm" data-sqscol="' + idx + '">' +
                      subCols.map(c => '<option value="' + esc(c.name) + '"' + (c.name === sq.subCol ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') +
                    '</select>' +
                    '<button class="btn link sm" data-sqdel="' + idx + '">Remove</button>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>' +

            // 4. GROUP BY, Aggregates & HAVING
            '<div class="builder-card">' +
              '<div class="builder-card-head">' +
                '<span class="clause-tag" style="--c:#c084fc">4 &middot; GROUP BY, Aggregates &amp; HAVING</span>' +
                '<div class="bp-btn-pair">' +
                  '<button class="btn sm" id="bAddAgg">+ Aggregate</button>' +
                  '<button class="btn sm" id="bAddHaving">+ HAVING</button>' +
                '</div>' +
              '</div>' +
              '<div class="builder-chips">' +
                '<span class="muted">Group by:</span>' +
                avail.map(a =>
                  '<button class="btn sm ' + (blk.groupBy.includes(a.col) ? 'active' : '') + '" data-bgrp="' + esc(a.col) + '">' + esc(a.col.split('.').pop()) + '</button>'
                ).join('') +
              '</div>' +
              blk.aggs.map((a, idx) =>
                '<div class="builder-where-row">' +
                  '<select class="sel sm" data-afn="' + idx + '">' +
                    ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'].map(fn => '<option value="' + fn + '"' + (fn === a.fn ? ' selected' : '') + '>' + fn + '</option>').join('') +
                  '</select>' +
                  '<select class="sel sm" data-acol="' + idx + '">' +
                    '<option value="*"' + (a.col === '*' ? ' selected' : '') + '>* (all rows)</option>' +
                    avail.map(av => '<option value="' + esc(av.col) + '"' + (av.col === a.col ? ' selected' : '') + '>' + esc(av.col) + '</option>').join('') +
                  '</select>' +
                  '<span class="muted">AS</span>' +
                  '<input type="text" class="inp sm" data-aalias="' + idx + '" value="' + esc(a.alias) + '" />' +
                  '<button class="btn link sm" data-adel="' + idx + '">Remove</button>' +
                '</div>'
              ).join('') +
              blk.having.map((h, idx) =>
                '<div class="bp-subcard">' +
                  '<div class="builder-where-row">' +
                    '<span class="kicker">HAVING</span>' +
                    '<select class="sel sm" data-hfn="' + idx + '">' +
                      ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'].map(fn => '<option value="' + fn + '"' + (fn === h.fn ? ' selected' : '') + '>' + fn + '</option>').join('') +
                    '</select>' +
                    '<select class="sel sm" data-hcol="' + idx + '">' +
                      '<option value="*"' + (h.col === '*' ? ' selected' : '') + '>*</option>' +
                      avail.map(av => '<option value="' + esc(av.col) + '"' + (av.col === h.col ? ' selected' : '') + '>' + esc(av.col) + '</option>').join('') +
                    '</select>' +
                    '<select class="sel sm" data-hop="' + idx + '">' +
                      ['>', '>=', '=', '<', '<=', '!='].map(op => '<option value="' + op + '"' + (op === h.op ? ' selected' : '') + '>' + op + '</option>').join('') +
                    '</select>' +
                    '<input type="text" class="inp sm" data-hval="' + idx + '" value="' + esc(h.val) + '" placeholder="threshold" />' +
                    '<button class="btn link sm" data-hdel="' + idx + '">Remove</button>' +
                  '</div>' +
                '</div>'
              ).join('') +
            '</div>' +

            // 5. Window Functions OVER() & QUALIFY (shown when active)
            (hasWindows || hasQualify
              ? '<div class="builder-card">' +
                  '<div class="builder-card-head">' +
                    '<span class="clause-tag" style="--c:#2dd4bf">WINDOW OVER() &amp; QUALIFY</span>' +
                    '<div class="bp-btn-pair">' +
                      '<button class="btn sm" id="bAddWin">+ Window</button>' +
                      '<button class="btn sm ' + (hasQualify ? 'active' : '') + '" id="bToggleQualify">' + (hasQualify ? 'QUALIFY: ON' : '+ QUALIFY') + '</button>' +
                    '</div>' +
                  '</div>' +
                  blk.windows.map((w, idx) =>
                    '<div class="bp-subcard">' +
                      '<div class="builder-where-row">' +
                        '<select class="sel sm" data-wfn="' + idx + '">' +
                          ['RANK', 'DENSE_RANK', 'ROW_NUMBER', 'SUM', 'AVG', 'COUNT', 'LAG', 'LEAD'].map(fn =>
                            '<option value="' + fn + '"' + (fn === w.fn ? ' selected' : '') + '>' + fn + '</option>'
                          ).join('') +
                        '</select>' +
                        ((w.fn !== 'RANK' && w.fn !== 'DENSE_RANK' && w.fn !== 'ROW_NUMBER')
                          ? '<select class="sel sm" data-wmcol="' + idx + '">' +
                              avail.concat(outputAliases.map(al => ({ col: al }))).map(a =>
                                '<option value="' + esc(a.col) + '"' + (a.col === w.col ? ' selected' : '') + '>' + esc(a.col) + '</option>'
                              ).join('') +
                            '</select>'
                          : '') +
                        '<span class="muted">PARTITION</span>' +
                        '<select class="sel sm" data-wpart="' + idx + '">' +
                          '<option value="">(Entire Result)</option>' +
                          avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === w.partitionBy ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('') +
                        '</select>' +
                        '<span class="muted">ORDER</span>' +
                        '<select class="sel sm" data-wocol="' + idx + '">' +
                          '<option value="">(None)</option>' +
                          avail.concat(outputAliases.map(al => ({ col: al }))).map(a =>
                            '<option value="' + esc(a.col) + '"' + (a.col === w.orderByCol ? ' selected' : '') + '>' + esc(a.col) + '</option>'
                          ).join('') +
                        '</select>' +
                        '<select class="sel sm" data-wodir="' + idx + '">' +
                          '<option value="DESC"' + (w.orderByDir !== 'ASC' ? ' selected' : '') + '>DESC</option>' +
                          '<option value="ASC"' + (w.orderByDir === 'ASC' ? ' selected' : '') + '>ASC</option>' +
                        '</select>' +
                        '<span class="muted">AS</span>' +
                        '<input type="text" class="inp sm bp-alias-inp" data-walias="' + idx + '" value="' + esc(w.alias) + '" />' +
                        '<button class="btn link sm" data-windel="' + idx + '">Remove</button>' +
                      '</div>' +
                    '</div>'
                  ).join('') +
                  (hasQualify && blk.windows.length
                    ? '<div class="bp-subcard">' +
                        '<div class="builder-where-row">' +
                          '<span class="kicker">QUALIFY</span>' +
                          '<select class="sel sm" id="bQualAlias">' +
                            blk.windows.map(w => {
                              const al = sanitizeIdent(w.alias, 'rnk');
                              return '<option value="' + esc(al) + '"' + (al === blk.qualify.winAlias ? ' selected' : '') + '>' + esc(al) + '</option>';
                            }).join('') +
                          '</select>' +
                          '<select class="sel sm" id="bQualOp">' +
                            ['<=', '<', '=', '>=', '>'].map(op => '<option value="' + op + '"' + (op === blk.qualify.op ? ' selected' : '') + '>' + op + '</option>').join('') +
                          '</select>' +
                          '<input type="text" class="inp sm" id="bQualVal" value="' + esc(blk.qualify.val) + '" placeholder="1" />' +
                        '</div>' +
                      '</div>'
                    : '') +
                '</div>'
              : '') +

            // 6. Computed Expressions (CASE / COALESCE / MATH / DATETIME / CUSTOM)
            (hasExprs
              ? '<div class="builder-card">' +
                  '<div class="builder-card-head">' +
                    '<span class="clause-tag" style="--c:#fbbf24">EXPRESSIONS (CASE, MATH &amp; DATE/TIME)</span>' +
                    '<div class="bp-btn-pair">' +
                      '<button class="btn sm" id="bAddExpr">+ Expression</button>' +
                      '<button class="btn sm" id="bAddDateExpr">+ Date/Time</button>' +
                    '</div>' +
                  '</div>' +
                  blk.exprs.map((ex, idx) => {
                    const kind = ex.kind || 'CASE';
                    const colOpts = avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === ex.col ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('');
                    let bodyHtml = '';
                    if (kind === 'COALESCE') {
                      bodyHtml = '<select class="sel sm" data-excol="' + idx + '">' + colOpts + '</select>' +
                        '<span class="muted">fallback &rarr;</span><input type="text" class="inp sm" data-exfb="' + idx + '" value="' + esc(ex.fallback || '') + '" placeholder="N/A" />';
                    } else if (kind === 'MATH') {
                      bodyHtml =
                        '<select class="sel sm" data-exlfn="' + idx + '">' +
                          [['', '(raw)'], ['SUM', 'SUM'], ['AVG', 'AVG'], ['COUNT', 'COUNT'], ['MIN', 'MIN'], ['MAX', 'MAX']].map(([v, lbl]) =>
                            '<option value="' + v + '"' + (v === (ex.leftFn || '') ? ' selected' : '') + '>' + lbl + '</option>'
                          ).join('') +
                        '</select>' +
                        '<select class="sel sm" data-excol="' + idx + '">' + colOpts + '</select>' +
                        '<select class="sel sm" data-exmop="' + idx + '">' +
                          ['/', '*', '+', '-'].map(op => '<option value="' + op + '"' + (op === (ex.op || '/') ? ' selected' : '') + '>' + op + '</option>').join('') +
                        '</select>' +
                        '<select class="sel sm" data-exrmode="' + idx + '">' +
                          '<option value="col"' + (ex.rightMode !== 'val' ? ' selected' : '') + '>Column</option>' +
                          '<option value="val"' + (ex.rightMode === 'val' ? ' selected' : '') + '>Number</option>' +
                        '</select>' +
                        (ex.rightMode === 'val'
                          ? '<input type="text" class="inp sm bp-alias-inp" data-exrval="' + idx + '" value="' + esc(ex.rightVal != null ? ex.rightVal : '1') + '" placeholder="100" />'
                          : '<select class="sel sm" data-exrcol="' + idx + '">' +
                              avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === (ex.rightCol || ex.col) ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('') +
                            '</select>');
                    } else if (kind === 'DATETIME') {
                      const dtFn = ex.dtFn || 'DATE_TRUNC_MONTH';
                      const dtFns = [
                        ['DATE_TRUNC_MONTH', "DATE_TRUNC('month')"],
                        ['DATE_TRUNC_WEEK', "DATE_TRUNC('week')"],
                        ['DATE_FORMAT_YM', "DATE_FORMAT('%Y-%m')"],
                        ['YEAR', 'YEAR()'],
                        ['MONTH', 'MONTH()'],
                        ['MONTHNAME', 'MONTHNAME()'],
                        ['DAYNAME', 'DAYNAME()'],
                        ['QUARTER', 'QUARTER()'],
                        ['HOUR', 'HOUR()'],
                        ['DATEDIFF', 'DATEDIFF(end, start)'],
                        ['DATE_ADD_DAYS', 'DATE_ADD(+N days)']
                      ];
                      bodyHtml =
                        '<select class="sel sm" data-exdtfn="' + idx + '">' +
                          dtFns.map(([v, lbl]) => '<option value="' + v + '"' + (v === dtFn ? ' selected' : '') + '>' + lbl + '</option>').join('') +
                        '</select>' +
                        '<select class="sel sm" data-excol="' + idx + '">' + colOpts + '</select>' +
                        (dtFn === 'DATEDIFF'
                          ? '<span class="muted">to</span><select class="sel sm" data-excol2="' + idx + '">' +
                              avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === (ex.col2 || ex.col) ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('') +
                            '</select>'
                          : (dtFn === 'DATE_ADD_DAYS'
                              ? '<span class="muted">+days</span><input type="number" class="inp sm bp-alias-inp" data-exdtnum="' + idx + '" value="' + esc(ex.dtNum != null ? ex.dtNum : 7) + '" />'
                              : ''));
                    } else if (kind === 'CUSTOM') {
                      bodyHtml = '<input type="text" class="inp sm bp-custom-expr" data-exraw="' + idx + '" value="' + esc(ex.raw || '') + '" placeholder="e.g. SUM(a.total_bill) * 1.0 / d.consultation_fee" />';
                    } else {
                      bodyHtml = '<select class="sel sm" data-excol="' + idx + '">' + colOpts + '</select>' +
                        '<select class="sel sm" data-exop="' + idx + '">' +
                          ['>=', '>', '=', '<', '<=', 'IS NULL'].map(op => '<option value="' + op + '"' + (op === ex.op ? ' selected' : '') + '>' + op + '</option>').join('') +
                        '</select>' +
                        '<input type="text" class="inp sm bp-alias-inp" data-exth="' + idx + '" value="' + esc(ex.thresh || '') + '" placeholder="100" />' +
                        '<span class="muted">THEN</span>' +
                        '<input type="text" class="inp sm bp-alias-inp" data-exthen="' + idx + '" value="' + esc(ex.thenVal || '') + '" placeholder="High" />' +
                        '<span class="muted">ELSE</span>' +
                        '<input type="text" class="inp sm bp-alias-inp" data-exelse="' + idx + '" value="' + esc(ex.elseVal || '') + '" placeholder="Low" />';
                    }

                    return '<div class="bp-subcard">' +
                      '<div class="builder-where-row">' +
                        '<select class="sel sm" data-exkind="' + idx + '">' +
                          '<option value="CASE"' + (kind === 'CASE' ? ' selected' : '') + '>CASE WHEN</option>' +
                          '<option value="COALESCE"' + (kind === 'COALESCE' ? ' selected' : '') + '>COALESCE</option>' +
                          '<option value="MATH"' + (kind === 'MATH' ? ' selected' : '') + '>Math / Ratio</option>' +
                          '<option value="DATETIME"' + (kind === 'DATETIME' ? ' selected' : '') + '>Date / Time</option>' +
                          '<option value="CUSTOM"' + (kind === 'CUSTOM' ? ' selected' : '') + '>Custom SQL</option>' +
                        '</select>' +
                        bodyHtml +
                        '<span class="muted">AS</span>' +
                        '<input type="text" class="inp sm bp-alias-inp" data-exalias="' + idx + '" value="' + esc(ex.alias || '') + '" />' +
                        '<button class="btn link sm" data-exdel="' + idx + '">Remove</button>' +
                      '</div>' +
                    '</div>';
                  }).join('') +
                '</div>'
              : '') +

            // 7. SELECT Columns (preserving grouped [data-bgsel] + dimmed [data-bunlock] chips)
            '<div class="builder-card">' +
              '<div class="builder-card-head">' +
                '<span class="clause-tag" style="--c:#4ade80">5 &middot; SELECT Columns</span>' +
                '<button class="btn sm ' + (blk.distinct ? 'active' : '') + '" id="bDistinctBtn">' + (blk.distinct ? 'DISTINCT: ON' : 'DISTINCT') + '</button>' +
              '</div>' +
              (blk.groupBy.length
                ? '<div class="builder-chips">' +
                    avail.map(a => {
                      const colShort = a.col.split('.').pop();
                      if (blk.groupBy.includes(a.col)) {
                        const visible = !blk.hiddenGroupCols.includes(a.col);
                        return '<button class="btn sm ' + (visible ? 'active' : '') + '" data-bgsel="' + esc(a.col) + '">' + esc(colShort) + '</button>';
                      }
                      return '<button class="btn sm dimmed" data-bunlock="' + esc(a.col) + '" title="Not in GROUP BY - click to add to GROUP BY so it can be selected">' + esc(colShort) + '</button>';
                    }).join('') +
                    outputAliases.map(al => '<span class="badge ok">' + esc(al) + '</span>').join('') +
                  '</div>' +
                  '<div class="muted" style="margin-top:6px;font-size:11.5px;">Solid chips are in <b>GROUP BY</b> (toggle to show/hide in <b>SELECT</b>). Dashed chips are ungrouped - click one to add it to <b>GROUP BY</b>.</div>'
                : '<div class="builder-chips">' +
                    avail.map(a =>
                      '<button class="btn sm ' + (blk.selectCols.includes(a.col) ? 'active' : '') + '" data-bsel="' + esc(a.col) + '">' + esc(a.col.split('.').pop()) + '</button>'
                    ).join('') +
                    outputAliases.map(al => '<span class="badge ok">' + esc(al) + '</span>').join('') +
                  '</div>') +
            '</div>' +

            // 8. Set Operation (UNION / INTERSECT / EXCEPT) on Main Query
            (activeIdx === -1 && hasSetOp
              ? '<div class="builder-card">' +
                  '<div class="builder-card-head">' +
                    '<span class="clause-tag" style="--c:#a78bfa">SET OPERATION (UNION / INTERSECT / EXCEPT)</span>' +
                    '<button class="btn link sm" id="bRemoveSetOp">Remove</button>' +
                  '</div>' +
                  '<div class="builder-where-row">' +
                    '<select class="sel sm" id="bSetOpType">' +
                      ['UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT'].map(op =>
                        '<option value="' + op + '"' + (op === state.setOp.op ? ' selected' : '') + '>' + op + '</option>'
                      ).join('') +
                    '</select>' +
                    '<span class="muted">SELECT * FROM</span>' +
                    '<select class="sel sm" id="bSetOpTable">' +
                      choices.map(ch => '<option value="' + esc(ch.name) + '"' + (ch.name === state.setOp.table ? ' selected' : '') + '>' + esc(ch.name) + '</option>').join('') +
                    '</select>' +
                  '</div>' +
                '</div>'
              : '') +

            // 9. ORDER BY & LIMIT
            '<div class="builder-card">' +
              '<div class="builder-card-head"><span class="clause-tag" style="--c:#f59e0b">6 &middot; ORDER BY &amp; LIMIT</span></div>' +
              '<div class="builder-where-row">' +
                '<select id="bOrderCol" class="sel sm">' +
                  '<option value="">No sort</option>' +
                  avail.map(a => '<option value="' + esc(a.col) + '"' + (a.col === blk.orderBy.col ? ' selected' : '') + '>' + esc(a.col) + '</option>').join('') +
                  outputAliases.map(al => '<option value="' + esc(al) + '"' + (al === blk.orderBy.col ? ' selected' : '') + '>' + esc(al) + '</option>').join('') +
                '</select>' +
                '<select id="bOrderDir" class="sel sm">' +
                  '<option value="DESC"' + (blk.orderBy.dir !== 'ASC' ? ' selected' : '') + '>DESC</option>' +
                  '<option value="ASC"' + (blk.orderBy.dir === 'ASC' ? ' selected' : '') + '>ASC</option>' +
                '</select>' +
                '<span class="muted">LIMIT</span>' +
                '<input type="number" id="bLimit" class="inp sm" min="0" max="100" value="' + (blk.limit || 0) + '" />' +
              '</div>' +
            '</div>' +

          '</div>' +

          // Right Sticky Preview
          '<div class="builder-preview">' +
            '<div class="builder-card">' +
              '<div class="builder-card-head">' +
                '<span class="kicker">GENERATED SQL</span>' +
                '<div class="bp-btn-pair">' +
                  (activeIdx >= 0
                    ? '<button class="btn sm ' + (previewScope === 'cte' ? 'active' : '') + '" id="bToggleScope">' +
                        (previewScope === 'cte' ? 'Viewing Active CTE' : 'Viewing Full Query') +
                      '</button>'
                    : '') +
                  '<button class="btn sm" id="bCopySqlBtn">' + ic('code', 13) + ' Copy SQL</button>' +
                  '<button class="btn pri sm" id="bVizBtn">' + ic('play', 14) + ' Visualize Step-by-Step</button>' +
                '</div>' +
              '</div>' +
              '<pre class="code-box" id="builderSqlPreview">' + highlightSqlHtml(sql) + '</pre>' +
            '</div>' +
            '<div class="builder-card" id="builderLiveResult">' +
              (preview.error
                ? '<div class="msg-err">' + esc(preview.error) + '</div>'
                : '<div class="builder-res-head"><span class="kicker">' + (showCteOnly ? 'CTE PREVIEW' : 'LIVE RESULT PREVIEW') + '</span><span class="badge ok">' + preview.total + ' row' + (preview.total === 1 ? '' : 's') + '</span></div>' +
                  '<div class="tbl-scroll"><table class="dt"><thead><tr>' +
                    preview.cols.map(c => '<th>' + esc(c) + '</th>').join('') +
                  '</tr></thead><tbody>' +
                    preview.rows.slice(0, 12).map(r => '<tr>' + r.map(v => '<td>' + (DOM ? DOM.valHtml(v) : esc(v)) + '</td>').join('') + '</tr>').join('') +
                  '</tbody></table></div>') +
            '</div>' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function addJoinToActive() {
      const blk = getActiveBlock();
      const idx = state.activeBlockIdx;
      const choices = getTableChoices(idx);
      const target = choices.find(c => c.name !== blk.table) || choices[0];
      const rel = findRelation(blk.table, target.name);
      const isSelf = target.name === blk.table;
      const baseRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
      const jAlias = isSelf ? 't' + (blk.joins.length + 2) : '';
      const jRef = jAlias || target.name;
      const leftCol = rel ? (baseRef + '.' + rel.leftCol) : (baseRef + '.' + (choices.find(c => c.name === blk.table)?.cols[0]?.name || 'id'));
      const rightCol = rel ? (jRef + '.' + rel.rightCol) : (jRef + '.' + (target.cols[0]?.name || 'id'));
      blk.joins.push({
        type: isSelf ? 'LEFT' : 'INNER',
        table: target.name,
        alias: jAlias,
        leftCol,
        rightCol
      });
      render();
    }

    function addSubqueryToActive() {
      const blk = getActiveBlock();
      const idx = state.activeBlockIdx;
      const { avail, choices } = getAvailableColsForBlock(blk, idx);
      const numChoice = avail.find(a => /salary|amount|price|quantity|cnt|views/i.test(a.col)) || avail[0];
      const tblInfo = choices[0];
      const subCol = tblInfo && numChoice ? (numChoice.col.split('.').pop()) : (tblInfo?.cols[0]?.name || 'id');
      blk.subqueries.push({
        logic: 'AND',
        mode: 'scalar',
        col: numChoice ? numChoice.col : '',
        op: '>',
        aggFn: 'AVG',
        subTable: blk.table || (tblInfo && tblInfo.name) || '',
        subCol,
        subWhereCol: '',
        subWhereOp: '=',
        subWhereVal: ''
      });
      render();
    }

    function addHavingToActive() {
      const blk = getActiveBlock();
      if (!blk.groupBy.length && !blk.aggs.length) {
        const { avail } = getAvailableColsForBlock(blk, state.activeBlockIdx);
        if (avail.length) blk.groupBy.push(avail[0].col);
        blk.aggs.push({ fn: 'COUNT', col: '*', alias: 'cnt' });
      }
      blk.having.push({ fn: 'COUNT', col: '*', op: '>=', val: '2', logic: 'AND' });
      render();
    }

    function addWindowToActive() {
      const blk = getActiveBlock();
      const { avail } = getAvailableColsForBlock(blk, state.activeBlockIdx);
      const partCol = avail[0] ? avail[0].col : '';
      const ordCol = avail[1] ? avail[1].col : (blk.aggs[0] ? sanitizeIdent(blk.aggs[0].alias, 'cnt') : partCol);
      const n = blk.windows.length + 1;
      blk.windows.push({
        fn: 'RANK',
        col: '',
        partitionBy: partCol,
        orderByCol: ordCol,
        orderByDir: 'DESC',
        frame: '',
        alias: n === 1 ? 'rnk' : 'rnk_' + n
      });
      render();
    }

    function addExprToActive() {
      const blk = getActiveBlock();
      const { avail } = getAvailableColsForBlock(blk, state.activeBlockIdx);
      const firstCol = avail[0] ? avail[0].col : '';
      const numCols = avail.filter(a => /salary|amount|price|quantity|balance|bill|fee|score/i.test(a.col));
      const slot = blk.exprs.length % 3;
      if (numCols.length >= 2 && slot === 2) {
        blk.exprs.push({ kind: 'MATH', leftFn: '', col: numCols[0].col, op: '/', rightMode: 'col', rightCol: numCols[1].col, round2: true, alias: 'ratio_' + (blk.exprs.length + 1) });
      } else if (numCols.length && slot === 0) {
        blk.exprs.push({ kind: 'CASE', col: numCols[0].col, op: '>=', thresh: '100', thenVal: 'High', elseVal: 'Standard', alias: 'tier_' + (blk.exprs.length + 1) });
      } else {
        blk.exprs.push({ kind: 'COALESCE', col: firstCol, fallback: 'N/A', alias: 'clean_' + (blk.exprs.length + 1) });
      }
      render();
    }

    function addDateExprToActive() {
      const blk = getActiveBlock();
      const { avail } = getAvailableColsForBlock(blk, state.activeBlockIdx);
      const admit = avail.find(a => /admit_date$/i.test(a.col));
      const disch = avail.find(a => /discharge_date$/i.test(a.col));
      const timeCol = avail.find(a => /view_time|tx_time/i.test(a.col));
      const dateCol = avail.find(a => /date|time/i.test(a.col)) || avail[0];
      if (admit && disch) {
        blk.exprs.push({ kind: 'DATETIME', dtFn: 'DATEDIFF', col: admit.col, col2: disch.col, alias: 'stay_days' });
      } else if (timeCol) {
        blk.exprs.push({ kind: 'DATETIME', dtFn: 'HOUR', col: timeCol.col, alias: 'hour_of_day' });
      } else if (dateCol) {
        blk.exprs.push({ kind: 'DATETIME', dtFn: 'DATE_TRUNC_MONTH', col: dateCol.col, alias: 'month_bucket' });
      }
      render();
    }

    function toggleQualifyOnActive() {
      const blk = getActiveBlock();
      if (!blk.windows.length) addWindowToActive();
      blk.qualify.enabled = !blk.qualify.enabled;
      if (!blk.qualify.winAlias && blk.windows.length) {
        blk.qualify.winAlias = sanitizeIdent(blk.windows[0].alias, 'rnk');
      }
      render();
    }

    function bindEvents() {
      const blk = getActiveBlock();
      const activeIdx = state.activeBlockIdx;

      // Dataset switch
      container.querySelectorAll('[data-bds]').forEach(el => {
        el.onclick = () => {
          builderState = createBlankState(el.dataset.bds, ctx);
          renderBuilderPage(container, ctx);
        };
      });

      // Blueprint load
      container.querySelectorAll('[data-bp]').forEach(el => {
        el.onclick = () => {
          const bp = BLUEPRINTS.find(b => b.id === el.dataset.bp);
          if (!bp) return;
          builderState = clone(bp.state);
          importMsg = null;
          renderBuilderPage(container, ctx);
        };
      });

      // Import SQL Drawer
      const impToggle = container.querySelector('#bImportSqlBtn');
      if (impToggle) {
        impToggle.onclick = () => {
          importOpen = !importOpen;
          if (importOpen && !importDraft) {
            importDraft = generateSql(state);
          }
          render();
        };
      }
      const impTa = container.querySelector('#bImportTa');
      if (impTa) {
        impTa.oninput = () => { importDraft = impTa.value; };
      }
      const pullVizBtn = container.querySelector('#bPullVizBtn');
      if (pullVizBtn && ctx.getVisualizerSql) {
        pullVizBtn.onclick = () => {
          importDraft = ctx.getVisualizerSql() || '';
          if (impTa) impTa.value = importDraft;
          importMsg = null;
        };
      }
      const doImpBtn = container.querySelector('#bDoImportBtn');
      if (doImpBtn) {
        doImpBtn.onclick = () => {
          const rawSql = impTa ? impTa.value : importDraft;
          importDraft = rawSql;
          const parsed = parseSqlToBuilderState(rawSql, state.dsId, ctx);
          if (parsed && parsed.state) {
            builderState = parsed.state;
            importOpen = false;
            importMsg = null;
            if (DOM && DOM.toast) DOM.toast('SQL imported into Visual Builder');
            renderBuilderPage(container, ctx);
          } else {
            importMsg = { ok: false, text: (parsed && parsed.error) || 'Could not parse SQL.' };
            render();
          }
        };
      }

      // Reset blank
      const blankBtn = container.querySelector('[data-bblank]');
      if (blankBtn) {
        blankBtn.onclick = () => {
          builderState = createBlankState(state.dsId, ctx);
          importMsg = null;
          renderBuilderPage(container, ctx);
        };
      }

      // Pipeline nodes & CTE management
      container.querySelectorAll('[data-bnode]').forEach(el => {
        el.onclick = (ev) => {
          if (ev.target.closest('[data-bdelcte]')) return;
          state.activeBlockIdx = Number(el.dataset.bnode);
          render();
        };
      });

      container.querySelectorAll('[data-bdelcte]').forEach(el => {
        el.onclick = (ev) => {
          ev.stopPropagation();
          const idx = Number(el.dataset.bdelcte);
          const removedName = sanitizeIdent(state.ctes[idx].name, 'cte_' + (idx + 1));
          state.ctes.splice(idx, 1);
          if (state.main.table === removedName) {
            const tbls = getBaseTablesList(state.dsId, ctx);
            const fallbackTbl = tbls[0] ? tbls[0].name : '';
            resetBlockTable(state.main, fallbackTbl, -1);
          }
          state.activeBlockIdx = -1;
          render();
        };
      });

      const addCteBtn = container.querySelector('#bAddCte');
      if (addCteBtn) {
        addCteBtn.onclick = () => {
          const tbls = getBaseTablesList(state.dsId, ctx);
          const matchMain = tbls.find(t => t.name === state.main.table);
          const chosen = matchMain || tbls[0];
          const firstTbl = chosen ? chosen.name : '';
          const cols = chosen && Array.isArray(chosen.cols) ? chosen.cols.map(c => firstTbl + '.' + c.name) : [];
          const newName = 'step_' + (state.ctes.length + 1);
          const cteBlk = emptyBlock(firstTbl);
          cteBlk.name = newName;
          cteBlk.selectCols = cols.slice();
          state.ctes.push(cteBlk);
          state.activeBlockIdx = state.ctes.length - 1;
          previewScope = 'full';
          render();
        };
      }

      // Quick-add stage bar
      const qJoin = container.querySelector('#bQuickJoin');
      if (qJoin) qJoin.onclick = addJoinToActive;
      const qSub = container.querySelector('#bQuickSub');
      if (qSub) qSub.onclick = addSubqueryToActive;
      const qHav = container.querySelector('#bQuickHaving');
      if (qHav) qHav.onclick = addHavingToActive;
      const qWin = container.querySelector('#bQuickWin');
      if (qWin) qWin.onclick = addWindowToActive;
      const qExpr = container.querySelector('#bQuickExpr');
      if (qExpr) qExpr.onclick = addExprToActive;
      const qDate = container.querySelector('#bQuickDate');
      if (qDate) qDate.onclick = addDateExprToActive;
      const qQual = container.querySelector('#bQuickQualify');
      if (qQual) qQual.onclick = toggleQualifyOnActive;
      const qSetOp = container.querySelector('#bQuickSetOp');
      if (qSetOp) {
        qSetOp.onclick = () => {
          state.setOp.enabled = !state.setOp.enabled;
          if (state.setOp.enabled && !state.setOp.table) {
            state.setOp.table = blk.table;
          }
          render();
        };
      }

      // CTE name & FROM
      const cteNameEl = container.querySelector('#bCteName');
      if (cteNameEl) {
        cteNameEl.oninput = () => {
          blk.name = cteNameEl.value;
          renderLiveOutputs();
        };
      }
      const tblEl = container.querySelector('#bTable');
      if (tblEl) {
        tblEl.onchange = () => {
          resetBlockTable(blk, tblEl.value, activeIdx);
          render();
        };
      }
      const aliasEl = container.querySelector('#bTableAlias');
      if (aliasEl) {
        aliasEl.oninput = () => {
          const oldRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
          blk.tableAlias = aliasEl.value;
          const newRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
          renameQualifierInBlock(blk, oldRef, newRef);
          renderLiveOutputs();
        };
        aliasEl.onchange = () => {
          const oldRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
          blk.tableAlias = aliasEl.value.trim();
          const newRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
          renameQualifierInBlock(blk, oldRef, newRef);
          render();
        };
      }
      const clearAliasBtn = container.querySelector('#bClearTableAlias');
      if (clearAliasBtn) {
        clearAliasBtn.onclick = () => {
          const oldRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
          blk.tableAlias = '';
          renameQualifierInBlock(blk, oldRef, blk.table);
          render();
        };
      }

      // JOINs
      const addJoinBtn = container.querySelector('#bAddJoin');
      if (addJoinBtn) addJoinBtn.onclick = addJoinToActive;
      container.querySelectorAll('[data-jtype]').forEach(el => {
        el.onchange = () => { blk.joins[Number(el.dataset.jtype)].type = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-jtable]').forEach(el => {
        el.onchange = () => {
          const i = Number(el.dataset.jtable);
          const j = blk.joins[i];
          j.table = el.value;
          const rel = findRelation(blk.table, j.table);
          const choices = getTableChoices(activeIdx);
          const baseRef = sanitizeIdent(blk.tableAlias, '') || blk.table;
          const jAlias = j.table === blk.table ? (j.alias || 't' + (i + 2)) : '';
          j.alias = jAlias;
          const jRef = jAlias || j.table;
          if (rel) {
            j.leftCol = baseRef + '.' + rel.leftCol;
            j.rightCol = jRef + '.' + rel.rightCol;
          } else {
            const jInfo = choices.find(c => c.name === j.table);
            j.rightCol = jRef + '.' + (jInfo?.cols[0]?.name || 'id');
          }
          render();
        };
      });
      container.querySelectorAll('[data-jalias]').forEach(el => {
        el.oninput = () => {
          const i = Number(el.dataset.jalias);
          const j = blk.joins[i];
          const oldRef = sanitizeIdent(j.alias, '') || j.table;
          j.alias = el.value;
          const newRef = sanitizeIdent(j.alias, '') || j.table;
          renameQualifierInBlock(blk, oldRef, newRef);
          renderLiveOutputs();
        };
        el.onchange = () => {
          const i = Number(el.dataset.jalias);
          const j = blk.joins[i];
          const oldRef = sanitizeIdent(j.alias, '') || j.table;
          j.alias = el.value.trim();
          const newRef = sanitizeIdent(j.alias, '') || j.table;
          renameQualifierInBlock(blk, oldRef, newRef);
          render();
        };
      });
      container.querySelectorAll('[data-jlcol]').forEach(el => {
        el.onchange = () => { blk.joins[Number(el.dataset.jlcol)].leftCol = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-jrcol]').forEach(el => {
        el.onchange = () => { blk.joins[Number(el.dataset.jrcol)].rightCol = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-bdeljoin]').forEach(el => {
        el.onclick = () => { blk.joins.splice(Number(el.dataset.bdeljoin), 1); render(); };
      });

      // WHERE
      const addWhereBtn = container.querySelector('#bAddWhere');
      if (addWhereBtn) {
        addWhereBtn.onclick = () => {
          const { avail } = getAvailableColsForBlock(blk, activeIdx);
          blk.where.push({ col: avail[0]?.col || '', op: '=', val: '', logic: 'AND' });
          render();
        };
      }
      container.querySelectorAll('[data-wlogic]').forEach(el => {
        el.onchange = () => { blk.where[Number(el.dataset.wlogic)].logic = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-wcol]').forEach(el => {
        el.onchange = () => { blk.where[Number(el.dataset.wcol)].col = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-wop]').forEach(el => {
        el.onchange = () => { blk.where[Number(el.dataset.wop)].op = el.value; render(); };
      });
      container.querySelectorAll('[data-wval]').forEach(el => {
        el.oninput = () => { blk.where[Number(el.dataset.wval)].val = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-wdel]').forEach(el => {
        el.onclick = () => { blk.where.splice(Number(el.dataset.wdel), 1); render(); };
      });

      // Subqueries
      const addSubBtn = container.querySelector('#bAddSub');
      if (addSubBtn) addSubBtn.onclick = addSubqueryToActive;
      container.querySelectorAll('[data-sqcol]').forEach(el => {
        el.onchange = () => { blk.subqueries[Number(el.dataset.sqcol)].col = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-sqop]').forEach(el => {
        el.onchange = () => {
          const sq = blk.subqueries[Number(el.dataset.sqop)];
          sq.op = el.value;
          sq.mode = (el.value === 'IN' || el.value === 'NOT IN') ? 'in' : (el.value === 'EXISTS' || el.value === 'NOT EXISTS' ? 'exists' : 'scalar');
          render();
        };
      });
      container.querySelectorAll('[data-sqagg]').forEach(el => {
        el.onchange = () => { blk.subqueries[Number(el.dataset.sqagg)].aggFn = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-sqtbl]').forEach(el => {
        el.onchange = () => {
          const sq = blk.subqueries[Number(el.dataset.sqtbl)];
          sq.subTable = el.value;
          const info = getTableChoices(activeIdx).find(c => c.name === sq.subTable);
          if (info && info.cols.length) sq.subCol = info.cols[0].name;
          render();
        };
      });
      container.querySelectorAll('[data-sqscol]').forEach(el => {
        el.onchange = () => { blk.subqueries[Number(el.dataset.sqscol)].subCol = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-sqdel]').forEach(el => {
        el.onclick = () => { blk.subqueries.splice(Number(el.dataset.sqdel), 1); render(); };
      });

      // GROUP BY, Aggregates & HAVING
      container.querySelectorAll('[data-bgrp]').forEach(el => {
        el.onclick = () => {
          const col = el.dataset.bgrp;
          if (blk.groupBy.includes(col)) {
            blk.groupBy = blk.groupBy.filter(x => x !== col);
            blk.hiddenGroupCols = blk.hiddenGroupCols.filter(x => x !== col);
          } else {
            blk.groupBy.push(col);
          }
          render();
        };
      });
      const addAggBtn = container.querySelector('#bAddAgg');
      if (addAggBtn) {
        addAggBtn.onclick = () => {
          blk.aggs.push({ fn: 'COUNT', col: '*', alias: 'cnt_' + (blk.aggs.length + 1) });
          render();
        };
      }
      container.querySelectorAll('[data-afn]').forEach(el => {
        el.onchange = () => { blk.aggs[Number(el.dataset.afn)].fn = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-acol]').forEach(el => {
        el.onchange = () => { blk.aggs[Number(el.dataset.acol)].col = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-aalias]').forEach(el => {
        el.oninput = () => { blk.aggs[Number(el.dataset.aalias)].alias = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-adel]').forEach(el => {
        el.onclick = () => { blk.aggs.splice(Number(el.dataset.adel), 1); render(); };
      });

      const addHavBtn = container.querySelector('#bAddHaving');
      if (addHavBtn) addHavBtn.onclick = addHavingToActive;
      container.querySelectorAll('[data-hfn]').forEach(el => {
        el.onchange = () => { blk.having[Number(el.dataset.hfn)].fn = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-hcol]').forEach(el => {
        el.onchange = () => { blk.having[Number(el.dataset.hcol)].col = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-hop]').forEach(el => {
        el.onchange = () => { blk.having[Number(el.dataset.hop)].op = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-hval]').forEach(el => {
        el.oninput = () => { blk.having[Number(el.dataset.hval)].val = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-hdel]').forEach(el => {
        el.onclick = () => { blk.having.splice(Number(el.dataset.hdel), 1); render(); };
      });

      // Windows & QUALIFY
      const addWinBtn = container.querySelector('#bAddWin');
      if (addWinBtn) addWinBtn.onclick = addWindowToActive;
      const togQualBtn = container.querySelector('#bToggleQualify');
      if (togQualBtn) togQualBtn.onclick = toggleQualifyOnActive;
      container.querySelectorAll('[data-wfn]').forEach(el => {
        el.onchange = () => {
          const w = blk.windows[Number(el.dataset.wfn)];
          w.fn = el.value;
          if (!w.col) w.col = '*';
          render();
        };
      });
      container.querySelectorAll('[data-wmcol]').forEach(el => {
        el.onchange = () => { blk.windows[Number(el.dataset.wmcol)].col = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-wpart]').forEach(el => {
        el.onchange = () => { blk.windows[Number(el.dataset.wpart)].partitionBy = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-wocol]').forEach(el => {
        el.onchange = () => { blk.windows[Number(el.dataset.wocol)].orderByCol = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-wodir]').forEach(el => {
        el.onchange = () => { blk.windows[Number(el.dataset.wodir)].orderByDir = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-walias]').forEach(el => {
        el.oninput = () => { blk.windows[Number(el.dataset.walias)].alias = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-windel]').forEach(el => {
        el.onclick = () => {
          blk.windows.splice(Number(el.dataset.windel), 1);
          if (!blk.windows.length) blk.qualify.enabled = false;
          render();
        };
      });

      const qualAl = container.querySelector('#bQualAlias');
      if (qualAl) qualAl.onchange = () => { blk.qualify.winAlias = qualAl.value; renderLiveOutputs(); };
      const qualOp = container.querySelector('#bQualOp');
      if (qualOp) qualOp.onchange = () => { blk.qualify.op = qualOp.value; renderLiveOutputs(); };
      const qualVal = container.querySelector('#bQualVal');
      if (qualVal) qualVal.oninput = () => { blk.qualify.val = qualVal.value; renderLiveOutputs(); };

      // Expressions (CASE, COALESCE, MATH, DATETIME, CUSTOM)
      const addExprBtn = container.querySelector('#bAddExpr');
      if (addExprBtn) addExprBtn.onclick = addExprToActive;
      const addDateBtn = container.querySelector('#bAddDateExpr');
      if (addDateBtn) addDateBtn.onclick = addDateExprToActive;
      container.querySelectorAll('[data-exkind]').forEach(el => {
        el.onchange = () => {
          const ex = blk.exprs[Number(el.dataset.exkind)];
          ex.kind = el.value;
          const { avail } = getAvailableColsForBlock(blk, activeIdx);
          if (!ex.col && avail[0]) ex.col = avail[0].col;
          if (ex.kind === 'MATH' && !ex.op) { ex.op = '/'; ex.rightMode = 'col'; ex.rightCol = ex.col; ex.round2 = true; }
          if (ex.kind === 'DATETIME' && !ex.dtFn) {
            const dCol = avail.find(a => /date|time/i.test(a.col));
            if (dCol) ex.col = dCol.col;
            ex.dtFn = 'DATE_TRUNC_MONTH';
            ex.col2 = ex.col;
            ex.dtNum = 7;
          }
          if (ex.kind === 'CUSTOM' && !ex.raw) ex.raw = ex.col || '*';
          render();
        };
      });
      container.querySelectorAll('[data-excol]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.excol)].col = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-excol2]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.excol2)].col2 = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exlfn]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.exlfn)].leftFn = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exmop]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.exmop)].op = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exrmode]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.exrmode)].rightMode = el.value; render(); };
      });
      container.querySelectorAll('[data-exrcol]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.exrcol)].rightCol = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exrval]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exrval)].rightVal = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exdtfn]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.exdtfn)].dtFn = el.value; render(); };
      });
      container.querySelectorAll('[data-exdtnum]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exdtnum)].dtNum = Number(el.value || 0); renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exraw]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exraw)].raw = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exfb]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exfb)].fallback = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exop]').forEach(el => {
        el.onchange = () => { blk.exprs[Number(el.dataset.exop)].op = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exth]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exth)].thresh = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exthen]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exthen)].thenVal = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exelse]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exelse)].elseVal = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exalias]').forEach(el => {
        el.oninput = () => { blk.exprs[Number(el.dataset.exalias)].alias = el.value; renderLiveOutputs(); };
      });
      container.querySelectorAll('[data-exdel]').forEach(el => {
        el.onclick = () => { blk.exprs.splice(Number(el.dataset.exdel), 1); render(); };
      });

      // SELECT & DISTINCT
      const distBtn = container.querySelector('#bDistinctBtn');
      if (distBtn) distBtn.onclick = () => { blk.distinct = !blk.distinct; render(); };

      container.querySelectorAll('[data-bsel]').forEach(el => {
        el.onclick = () => {
          const col = el.dataset.bsel;
          if (blk.selectCols.includes(col)) {
            if (blk.selectCols.length > 1 || blk.aggs.length || blk.exprs.length || blk.windows.length) {
              blk.selectCols = blk.selectCols.filter(x => x !== col);
            }
          } else {
            blk.selectCols.push(col);
          }
          render();
        };
      });
      container.querySelectorAll('[data-bgsel]').forEach(el => {
        el.onclick = () => {
          const col = el.dataset.bgsel;
          if (blk.hiddenGroupCols.includes(col)) {
            blk.hiddenGroupCols = blk.hiddenGroupCols.filter(x => x !== col);
          } else {
            blk.hiddenGroupCols.push(col);
          }
          render();
        };
      });
      container.querySelectorAll('[data-bunlock]').forEach(el => {
        el.onclick = () => {
          const col = el.dataset.bunlock;
          if (!blk.groupBy.includes(col)) blk.groupBy.push(col);
          render();
        };
      });

      // Set Operation
      const remSet = container.querySelector('#bRemoveSetOp');
      if (remSet) remSet.onclick = () => { state.setOp.enabled = false; render(); };
      const setType = container.querySelector('#bSetOpType');
      if (setType) setType.onchange = () => { state.setOp.op = setType.value; renderLiveOutputs(); };
      const setTbl = container.querySelector('#bSetOpTable');
      if (setTbl) setTbl.onchange = () => { state.setOp.table = setTbl.value; renderLiveOutputs(); };

      // ORDER BY & LIMIT
      const ordCol = container.querySelector('#bOrderCol');
      if (ordCol) ordCol.onchange = () => { blk.orderBy.col = ordCol.value; renderLiveOutputs(); };
      const ordDir = container.querySelector('#bOrderDir');
      if (ordDir) ordDir.onchange = () => { blk.orderBy.dir = ordDir.value; renderLiveOutputs(); };
      const limEl = container.querySelector('#bLimit');
      if (limEl) limEl.oninput = () => { blk.limit = Math.max(0, Number(limEl.value || 0)); renderLiveOutputs(); };

      // Right preview controls
      const scopeBtn = container.querySelector('#bToggleScope');
      if (scopeBtn) {
        scopeBtn.onclick = () => {
          previewScope = previewScope === 'cte' ? 'full' : 'cte';
          render();
        };
      }
      const copyBtn = container.querySelector('#bCopySqlBtn');
      if (copyBtn) {
        copyBtn.onclick = () => {
          const txt = generateSql(state);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(() => {});
          }
          if (DOM && DOM.toast) DOM.toast('Copied SQL to clipboard');
        };
      }
      const vizBtn = container.querySelector('#bVizBtn');
      if (vizBtn) {
        vizBtn.onclick = () => ctx.onVisualize(generateSql(state), state.dsId);
      }
    }

    render();
  }

  return {
    BLUEPRINTS,
    emptyBlock,
    createBlankState,
    renameQualifierInBlock,
    parseSqlToBuilderState,
    generateSql,
    generateActiveCtePreviewSql,
    renderBuilderPage
  };
});
