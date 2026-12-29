/* Flattens SQLViz.analyze() output into a deterministic run-order timeline and query DAG. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizModel = factory();
})(this, function () {
  'use strict';

  const ORDER_CLAUSES = [
    { k: 'FROM', label: 'FROM', desc: 'Load base table(s)' },
    { k: 'JOIN', label: 'JOIN', desc: 'Match & combine tables' },
    { k: 'WHERE', label: 'WHERE', desc: 'Filter individual rows' },
    { k: 'GROUP BY', label: 'GROUP BY', desc: 'Group & aggregate rows' },
    { k: 'HAVING', label: 'HAVING', desc: 'Filter groups' },
    { k: 'WINDOW', label: 'WINDOW', desc: 'Compute OVER() functions' },
    { k: 'QUALIFY', label: 'QUALIFY', desc: 'Filter after window functions' },
    { k: 'SELECT', label: 'SELECT', desc: 'Pick & compute columns' },
    { k: 'DISTINCT', label: 'DISTINCT', desc: 'Remove duplicate rows' },
    { k: 'SET OP', label: 'UNION / SET', desc: 'Combine query results' },
    { k: 'ORDER BY', label: 'ORDER BY', desc: 'Sort final rows' },
    { k: 'LIMIT', label: 'LIMIT / OFFSET', desc: 'Keep first n rows' }
  ];

  const STAGE_TO_CLAUSE = {
    from: 'FROM',
    join: 'JOIN',
    where: 'WHERE',
    group: 'GROUP BY',
    agg: 'GROUP BY',
    having: 'HAVING',
    window: 'WINDOW',
    qualify: 'QUALIFY',
    select: 'SELECT',
    expr: 'SELECT',
    distinct: 'DISTINCT',
    combine: 'SET OP',
    order: 'ORDER BY',
    limit: 'LIMIT',
    result: 'WITH',
    error: 'ERROR'
  };

  const FINDING_STAGE = {
    'fanout': 'join',
    'cartesian': 'join',
    'join-no-on': 'join',
    'comma-join': 'join',
    'eq-null': 'where',
    'agg-where': 'where',
    'win-where': 'where',
    'left-where': 'where',
    'alias-where': 'where',
    'notin-null': 'where',
    'notin-risk': 'where',
    'like-leading': 'where',
    'sarg': 'where',
    'update-no-where': 'where',
    'delete-no-where': 'where',
    'group-nonagg': 'group',
    'group-star': 'group',
    'ordinal': 'group',
    'having-no-agg': 'having',
    'rownum-ties': 'window',
    'window-no-order': 'window',
    'select-star': 'select',
    'dup-col': 'select',
    'int-div': 'select',
    'scalar-many': 'select',
    'distinct-group': 'distinct',
    'union-dedupe': 'combine',
    'limit-no-order': 'limit',
    'order-in-sub': 'order',
    'derived-alias': 'from',
    'unused-cte': 'from',
    'implicit-type-compare': 'where',
    'or-in-join': 'join',
    'count-col-vs-star': 'agg',
    'avg-of-avg': 'select',
    'between-dates-time': 'where',
    'select-distinct-hides-fanout': 'distinct',
    'redundant-case-bool': 'select',
    'qualify-alternative': 'where'
  };

  function countDistinctRows(data) {
    if (!data || !data.rows) return 0;
    const seen = new Set();
    data.rows.forEach(r => seen.add(JSON.stringify(r)));
    return seen.size;
  }

  function computeCounts(step, prevOut) {
    const v = step.view;
    if (!v) return { rowsIn: prevOut, rowsOut: prevOut };
    if (v.type === 'structure') return { rowsIn: null, rowsOut: null };
    const d = v.data || v.result;
    if (d && d.error) return { rowsIn: prevOut, rowsOut: null };

    switch (step.stage) {
      case 'from': {
        const n = d ? (d.total != null ? d.total : (d.rows ? d.rows.length : 0)) : 0;
        return { rowsIn: n, rowsOut: n };
      }
      case 'join': {
        const s = v.stats;
        if (s) return { rowsIn: s.left, rowsOut: s.out, rightRows: s.right };
        const n = d ? (d.total != null ? d.total : 0) : 0;
        return { rowsIn: prevOut, rowsOut: n };
      }
      case 'where':
      case 'having':
      case 'qualify': {
        if (!d || !d.rows) return { rowsIn: prevOut, rowsOut: prevOut };
        const ki = d.cols ? d.cols.indexOf('__keep') : -1;
        const tot = d.total != null ? d.total : d.rows.length;
        if (ki < 0) return { rowsIn: tot, rowsOut: tot };
        const kept = d.rows.filter(r => r[ki] === 1).length;
        return { rowsIn: tot, rowsOut: kept };
      }
      case 'group': {
        const tot = d ? (d.total != null ? d.total : d.rows.length) : 0;
        return { rowsIn: tot, rowsOut: tot };
      }
      case 'agg': {
        if (!d || !d.rows) return { rowsIn: prevOut, rowsOut: 0 };
        const ri = d.cols ? d.cols.indexOf('rows in group') : -1;
        const sumIn = ri >= 0 ? d.rows.reduce((a, r) => a + (+r[ri] || 0), 0) : prevOut;
        return { rowsIn: sumIn != null ? sumIn : d.total, rowsOut: d.total != null ? d.total : d.rows.length };
      }
      case 'distinct': {
        const tot = d ? (d.total != null ? d.total : d.rows.length) : 0;
        const uniq = countDistinctRows(d);
        return { rowsIn: tot, rowsOut: uniq };
      }
      case 'combine': {
        const partsIn = (v.parts || []).reduce((s, p) => s + (p.total != null ? p.total : (p.rows ? p.rows.length : 0)), 0);
        const out = v.result && v.result.total != null ? v.result.total : (v.result && v.result.rows ? v.result.rows.length : 0);
        return { rowsIn: partsIn, rowsOut: out };
      }
      case 'limit': {
        const tot = d ? (d.total != null ? d.total : d.rows.length) : 0;
        const from = v.from || 0;
        const to = v.to == null ? Infinity : v.to;
        const kept = Math.max(0, Math.min(tot, to) - from);
        return { rowsIn: tot, rowsOut: kept };
      }
      default: {
        const tot = d ? (d.total != null ? d.total : (d.rows ? d.rows.length : 0)) : (prevOut != null ? prevOut : 0);
        return { rowsIn: prevOut != null ? prevOut : tot, rowsOut: tot };
      }
    }
  }

  // "1 row(s) have" reads as "1 row has", "5 row(s)" as "5 rows"
  function plain(t) {
    if (typeof t !== 'string' || t.indexOf('(s)') < 0) return t;
    return t.replace(/(^|[^\d.,])1 ((?:[a-z]+ )?)(row|group)\(s\)( have| tie| are)?/g, (m, a, w, n, v) => a + '1 ' + w + n + (v ? { ' have': ' has', ' tie': ' ties', ' are': ' is' }[v] : ''))
      .replace(/\b(row|group|key)\(s\)/g, '$1s');
  }

  function makeCaption(step, counts) {
    const v = step.view || {};
    switch (step.stage) {
      case 'from':
        return step.view
          ? 'Reads all ' + counts.rowsOut + ' row(s) from the table. Nothing is dropped yet.'
          : 'There is no table here, so this makes one row from the values you typed.';
      case 'join':
        if (v.joinType === 'CROSS' || v.joinType === 'COMMA') {
          return 'Pairs each of the ' + (counts.rowsIn ?? '?') + ' left row(s) with each of the ' + (counts.rightRows ?? '?') + ' right row(s). That makes ' + counts.rowsOut + '.';
        }
        return 'Compares ' + (counts.rowsIn ?? '?') + ' left row(s) with ' + (counts.rightRows ?? '?') + ' right row(s). Each match makes a row. ' + ({ LEFT: 'Left rows without a match stay, with NULL on the right.', RIGHT: 'Right rows without a match stay, with NULL on the left.', FULL: 'Rows without a match stay, with NULL on the other side.' }[v.joinType] || 'Rows without a match are dropped.');
      case 'where':
        return 'Checks the ' + counts.rowsIn + ' row(s) one by one. ' + (counts.rowsOut === counts.rowsIn ? 'All of them pass.' : counts.rowsOut ? counts.rowsOut + ' pass and stay, ' + (counts.rowsIn - counts.rowsOut) + ' do not and are dropped.' : 'None of them pass.');
      case 'group':
        return 'Puts the ' + counts.rowsIn + ' row(s) into piles, one colour for each group. Every row is still here.';
      case 'agg':
        return counts.rowsOut === 1 ? 'Works out one answer from ' + (counts.rowsIn ?? '?') + ' row(s).' : 'Turns each pile into one row: ' + (counts.rowsIn ?? '?') + ' row(s) in, ' + counts.rowsOut + ' out.';
      case 'having':
        return 'Checks each group. ' + counts.rowsOut + ' of ' + counts.rowsIn + ' stay.';
      case 'qualify':
        return 'Checks the window result of each row. ' + counts.rowsOut + ' of ' + counts.rowsIn + ' stay.';
      case 'window':
        return 'Works out a value beside each of the ' + counts.rowsOut + ' row(s). No rows are dropped.';
      case 'select':
        return 'Picks the columns to show, for ' + counts.rowsOut + ' row(s).';
      case 'expr':
        return 'Works out "' + (v.resultLabel || '') + '" for each row, one piece at a time.';
      case 'distinct':
        return counts.rowsIn === counts.rowsOut ? 'Looks for repeated rows. There are none, so all ' + counts.rowsOut + ' stay.' : 'Removes repeated rows: ' + counts.rowsIn + ' in, ' + counts.rowsOut + ' out.';
      case 'combine':
        return 'Puts ' + (v.parts ? v.parts.length : 2) + ' results together with ' + (v.ops || ['UNION']).join(', ') + ': ' + counts.rowsIn + ' row(s) in, ' + counts.rowsOut + ' out.';
      case 'order':
        return 'Sorts the ' + counts.rowsOut + ' row(s). Nothing is dropped.';
      case 'limit':
        return 'Keeps ' + counts.rowsOut + ' of ' + counts.rowsIn + ' row(s)' + (v.from ? ' (after skipping ' + v.from + ' with OFFSET)' : '') + '.';
      case 'result':
        return step.caption || ('Temporary result “' + (v.tableName || 'table') + '” is ready with ' + counts.rowsOut + ' row(s).');
      case 'error':
        return step.caption || 'Execution stopped here because the database returned an error.';
      default:
        return (step.explain && step.explain[0]) || step.title;
    }
  }

  function buildModel(analyzeResult) {
    const timeline = [];
    const nodes = [];
    const edges = [];
    const nodeById = new Map();
    const baseTableNodes = new Map();
    const cteNodeByName = new Map();
    let stepSeq = 0;

    function addNode(n) {
      if (nodeById.has(n.id)) return nodeById.get(n.id);
      const full = Object.assign({ id: n.id, label: n.label, type: n.type, rows: n.rows ?? null, stepIds: [], correlated: !!n.correlated }, n);
      nodes.push(full);
      nodeById.set(full.id, full);
      return full;
    }

    function addEdge(from, to, opts) {
      if (!from || !to || from === to) return;
      if (edges.some(e => e.from === from && e.to === to && !!e.correlated === !!(opts && opts.correlated))) return;
      edges.push(Object.assign({ from, to, correlated: false, label: '' }, opts || {}));
    }

    function getBaseTableNode(name) {
      const key = String(name).toUpperCase();
      if (baseTableNodes.has(key)) return baseTableNodes.get(key);
      const n = addNode({ id: 'tbl:' + key, label: name, type: 'table', rows: null });
      baseTableNodes.set(key, n);
      return n;
    }

    function pushStep(raw, ctx) {
      stepSeq++;
      const id = 'step-' + stepSeq;
      const counts = computeCounts(raw, ctx.prevOut);
      if (counts.rowsOut != null) ctx.prevOut = counts.rowsOut;
      const stage = raw.stage;
      const clause = STAGE_TO_CLAUSE[stage] || stage.toUpperCase();
      const s = {
        id,
        seq: stepSeq,
        blockId: ctx.blockId,
        blockTitle: ctx.blockTitle,
        blockKind: ctx.blockKind,
        nodeId: ctx.nodeId,
        stage,
        clause,
        title: plain(raw.title),
        sqlClause: raw.clause || '',
        caption: plain(raw.caption || makeCaption(raw, counts)),
        detail: (raw.explain || []).map(plain),
        view: raw.view || null,
        rowsIn: counts.rowsIn,
        rowsOut: counts.rowsOut,
        rightRows: counts.rightRows,
        srcSpan: raw.span || null,
        correlated: !!ctx.correlated,
        note: ctx.note || null,
        error: raw.error || null,
        findings: []
      };
      timeline.push(s);
      const n = nodeById.get(ctx.nodeId);
      if (n) n.stepIds.push(id);
      return s;
    }

    function blockNodeId(blk, stmtIdx) {
      if (blk.kind === 'cte') return 'cte:' + stmtIdx + ':' + (blk.cteName || blk.id);
      return 'blk:' + stmtIdx + ':' + blk.id;
    }

    function registerBlockGraph(blk, parentNodeId, stmtIdx, cteMap) {
      if (!blk) return null;
      if (blk.kind === 'with') {
        const localCtes = new Map(cteMap);
        (blk.ctes || []).forEach(c => {
          const cNode = registerBlockGraph(c, null, stmtIdx, localCtes);
          if (c.cteName && cNode) localCtes.set(String(c.cteName).toUpperCase(), cNode.id);
        });
        const mNode = registerBlockGraph(blk.main, parentNodeId, stmtIdx, localCtes);
        return mNode;
      }

      const nid = blockNodeId(blk, stmtIdx);
      let ntype = 'sub';
      let label = blk.title;
      if (blk.kind === 'main') { ntype = blk.steps && blk.steps.some(s => s.stage === 'combine') ? 'combine' : 'main'; label = 'Main Query'; }
      else if (blk.kind === 'cte') { ntype = 'cte'; label = blk.cteName || blk.title; }
      else if (blk.kind === 'from-sub') { ntype = 'sub'; label = blk.asName ? '(' + blk.asName + ')' : 'FROM subquery'; }
      else if (blk.kind === 'part') { ntype = 'sub'; label = blk.title; }
      else if (blk.kind === 'example') { ntype = 'correlated'; label = 'Example run'; }
      else if (blk.correlated) { ntype = 'correlated'; label = blk.title.replace(/^Correlated subquery \d+ in /, 'Correlated: '); }

      const rows = blk.result && blk.result.total != null ? blk.result.total : null;
      const node = addNode({ id: nid, label, type: ntype, rows, correlated: !!blk.correlated });

      if (parentNodeId) {
        addEdge(nid, parentNodeId, {
          correlated: !!blk.correlated,
          label: blk.correlated ? 'repeats per row' : (blk.asName ? blk.asName : '')
        });
      }

      if (blk.node && blk.node.from && blk.node.from.sources) {
        blk.node.from.sources.forEach((src, idx) => {
          if (src.kind === 'table') {
            const up = String(src.name).toUpperCase();
            if (cteMap.has(up)) {
              addEdge(cteMap.get(up), nid, { label: src.alias && src.alias !== src.name ? src.alias : '' });
            } else {
              const tn = getBaseTableNode(src.name);
              if (idx === 0 && blk.steps) {
                const fs = blk.steps.find(s => s.stage === 'from');
                if (fs && fs.view && fs.view.data && fs.view.data.total != null) tn.rows = fs.view.data.total;
              } else if (blk.steps) {
                const js = blk.steps.find(s => s.stage === 'join' && s.view && s.view.right && s.view.k === idx);
                if (js && js.view.right.total != null) tn.rows = js.view.right.total;
              }
              addEdge(tn.id, nid, { label: src.alias && src.alias !== src.name ? src.alias : '' });
            }
          }
        });
      }

      (blk.children || []).forEach(c => registerBlockGraph(c, nid, stmtIdx, cteMap));
      return node;
    }

    function flattenBlock(blk, opts) {
      if (!blk) return;
      const stmtIdx = opts.stmtIdx;
      const correlated = opts.correlated || !!blk.correlated;

      if (blk.kind === 'with') {
        (blk.ctes || []).forEach(c => {
          flattenBlock(c, { stmtIdx, correlated: false });
          if (c.result && !c.result.error) {
            const cnid = blockNodeId(c, stmtIdx);
            pushStep({
              stage: 'result',
              title: 'Temporary table “' + c.cteName + '” is ready',
              caption: 'CTE “' + c.cteName + '” finishes with ' + c.result.total + ' row(s). The query below can read it like a table.',
              explain: ['This temporary table (CTE) now holds ' + c.result.total + ' row(s) and stays available until the end of the statement.'],
              view: { type: 'table', data: c.result, tableName: c.cteName }
            }, { blockId: c.id, blockTitle: c.title, blockKind: 'cte', nodeId: cnid, prevOut: c.result.total, correlated: false });
          }
        });
        flattenBlock(blk.main, { stmtIdx, correlated: false });
        return;
      }

      const nid = blockNodeId(blk, stmtIdx);
      const bctx = {
        blockId: blk.id,
        blockTitle: blk.title,
        blockKind: blk.kind,
        nodeId: nid,
        prevOut: null,
        correlated,
        note: blk.note || null
      };

      const children = blk.children || [];
      const pre = children.filter(c => c.kind === 'from-sub' || c.kind === 'part');
      const done = new Set(pre);

      pre.forEach(c => {
        flattenBlock(c, { stmtIdx, correlated: correlated || !!c.correlated });
        if (c.kind === 'from-sub' && c.result && !c.result.error) {
          pushStep({
            stage: 'result',
            title: 'Derived table “' + (c.asName || 'subquery') + '” is ready',
            caption: 'This FROM subquery produces ' + c.result.total + ' row(s) and feeds the outer query.',
            explain: ['Subqueries in FROM run first and behave like an unnamed (or aliased) temporary table.'],
            view: { type: 'table', data: c.result, tableName: c.asName || 'subquery' }
          }, { blockId: c.id, blockTitle: c.title, blockKind: c.kind, nodeId: blockNodeId(c, stmtIdx), prevOut: c.result.total, correlated });
        }
      });

      (blk.steps || []).forEach(st => {
        const inline = children.filter(c => !done.has(c) && c.usedIn && (c.usedIn === st.stage || (c.usedIn === 'select' && st.stage === 'select')));
        inline.forEach(c => {
          done.add(c);
          flattenBlock(c, { stmtIdx, correlated: correlated || !!c.correlated });
          if (c.result && !c.result.error && c.kind === 'sub') {
            pushStep({
              stage: 'result',
              title: 'Subquery result is ready',
              caption: 'Produces ' + c.result.total + ' row(s) used by the outer ' + (c.usedIn || 'query').toUpperCase() + ' step.',
              explain: [c.note || 'The outer step now uses these subquery values.'],
              view: { type: 'table', data: c.result, tableName: 'subquery' }
            }, { blockId: c.id, blockTitle: c.title, blockKind: c.kind, nodeId: blockNodeId(c, stmtIdx), prevOut: c.result.total, correlated: correlated || !!c.correlated });
          }
        });
        pushStep(st, bctx);
      });

      const rest = children.filter(c => !done.has(c));
      rest.forEach(c => flattenBlock(c, { stmtIdx, correlated: correlated || !!c.correlated }));

      if (blk.error) {
        pushStep({
          stage: 'error',
          title: 'Stopped here: ' + blk.error.title,
          caption: blk.error.detail,
          explain: [blk.error.detail],
          error: blk.error,
          view: null
        }, bctx);
      }
      if (blk.iterError) {
        pushStep({
          stage: 'error',
          title: 'Recursive step stopped: ' + blk.iterError.title,
          caption: blk.iterError.detail,
          explain: [blk.iterError.detail],
          error: blk.iterError,
          view: null
        }, bctx);
      }
    }

    const errors = [];
    if (analyzeResult.parseError) {
      errors.push({ title: 'Could not read the query', detail: analyzeResult.parseError.msg, pos: analyzeResult.parseError.pos });
      pushStep({
        stage: 'error',
        title: 'Syntax error',
        caption: analyzeResult.parseError.msg,
        explain: [analyzeResult.parseError.msg],
        error: { title: 'Could not read the query', detail: analyzeResult.parseError.msg, pos: analyzeResult.parseError.pos },
        view: null
      }, { blockId: 0, blockTitle: 'Query', blockKind: 'main', nodeId: 'err', prevOut: 0, correlated: false });
    }

    (analyzeResult.statements || []).forEach((S, stmtIdx) => {
      if (S.parseError) {
        const errObj = {
          title: S.parseError.msg,
          detail: S.error ? (S.error.title + ': ' + S.error.detail) : 'Reading stopped at the highlighted spot in your SQL.',
          pos: S.parseError.pos
        };
        errors.push(errObj);
        pushStep({
          stage: 'error',
          title: 'Could not read statement ' + (stmtIdx + 1),
          caption: S.parseError.msg,
          explain: [errObj.detail],
          error: errObj,
          view: null
        }, { blockId: stmtIdx, blockTitle: 'Statement ' + (stmtIdx + 1), blockKind: 'main', nodeId: 'stmt-err-' + stmtIdx, prevOut: 0, correlated: false });
        return;
      }

      if (S.error) errors.push(S.error);

      if (S.dml) {
        const D = S.dml;
        const dnid = 'dml:' + stmtIdx;
        addNode({ id: dnid, label: D.verb + ' statement', type: 'dml', rows: D.changes != null ? D.changes : null });
        if (D.block) {
          registerBlockGraph(D.block, dnid, stmtIdx, cteNodeByName);
          flattenBlock(D.block, { stmtIdx, correlated: false });
        }
        const dctx = { blockId: 'dml-' + stmtIdx, blockTitle: D.verb + ' statement', blockKind: 'dml', nodeId: dnid, prevOut: null, correlated: false };
        (D.steps || []).forEach(st => pushStep(st, dctx));
        if (D.error) {
          errors.push(D.error);
          pushStep({ stage: 'error', title: 'Stopped here: ' + D.error.title, caption: D.error.detail, explain: [D.error.detail], error: D.error, view: null }, dctx);
        }
        return;
      }

      if (S.root) {
        registerBlockGraph(S.root, null, stmtIdx, cteNodeByName);
        flattenBlock(S.root, { stmtIdx, correlated: false });
        if (S.error && !timeline.some(t => t.stage === 'error')) {
          pushStep({
            stage: 'error',
            title: 'Stopped here: ' + S.error.title,
            caption: S.error.detail,
            explain: [S.error.detail],
            error: S.error,
            view: null
          }, { blockId: S.root.id || stmtIdx, blockTitle: 'Your query', blockKind: 'main', nodeId: blockNodeId(S.root, stmtIdx), prevOut: null, correlated: false });
        }
        return;
      }

      if (S.other) {
        const onid = 'other:' + stmtIdx;
        addNode({ id: onid, label: 'Statement ' + (stmtIdx + 1), type: 'main', rows: S.other.total || 0 });
        if (S.other.error) {
          const e = { title: 'Database error', detail: S.other.error };
          errors.push(e);
          pushStep({ stage: 'error', title: e.title, caption: e.detail, explain: [e.detail], error: e, view: null }, { blockId: stmtIdx, blockTitle: 'Statement', blockKind: 'main', nodeId: onid, prevOut: 0, correlated: false });
        } else {
          pushStep({ stage: 'select', title: 'Result', caption: 'Returned ' + (S.other.total || 0) + ' row(s).', explain: ['Statement ran directly.'], view: { type: 'table', data: S.other } }, { blockId: stmtIdx, blockTitle: 'Statement', blockKind: 'main', nodeId: onid, prevOut: S.other.total || 0, correlated: false });
        }
      }
    });

    // Attach findings to matching steps
    const findings = analyzeResult.findings || [];
    findings.forEach((f, idx) => {
      f._idx = idx;
      let target = null;
      if (f.id === 'correlated') target = timeline.find(s => s.correlated);
      if (!target && FINDING_STAGE[f.id]) {
        const stg = FINDING_STAGE[f.id];
        target = timeline.find(s => s.stage === stg);
      }
      if (!target) target = timeline[0] || null;
      if (target) {
        target.findings.push(f);
        f.stepId = target.id;
        f.clause = target.clause;
      }
    });

    const usedClauses = new Set(timeline.map(s => s.clause).filter(c => c !== 'WITH' && c !== 'ERROR'));

    // Final result table from the last statement that returned rows
    let finalResult = null;
    const stmts = analyzeResult.statements || [];
    for (let i = stmts.length - 1; i >= 0; i--) {
      if (stmts[i].result && !stmts[i].result.error) { finalResult = stmts[i].result; break; }
      if (stmts[i].other && !stmts[i].other.error) { finalResult = stmts[i].other; break; }
    }

    return {
      timeline,
      graph: { nodes, edges },
      findings,
      errors,
      usedClauses,
      ORDER_CLAUSES,
      finalResult,
      notes: analyzeResult.notes || [],
      parseError: analyzeResult.parseError,
      text: analyzeResult.text,
      statements: stmts,
      structural: !!analyzeResult.structural,
      dialect: analyzeResult.dialect || null,
      unsupported: analyzeResult.unsupported || []
    };
  }

  return { buildModel, ORDER_CLAUSES, STAGE_TO_CLAUSE };
});
