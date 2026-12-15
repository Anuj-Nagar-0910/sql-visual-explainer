/* SQL editor with live highlight overlay, flaw squiggles, error caret, and auto-sizing (single scroll). */
(function (root) {
  'use strict';
  const V = root.SQLViz;
  const { esc } = root.VizDOM;

  const KW = /^(SELECT|FROM|WHERE|GROUP|BY|HAVING|ORDER|LIMIT|OFFSET|JOIN|LEFT|RIGHT|FULL|INNER|OUTER|CROSS|NATURAL|USING|ON|AS|AND|OR|NOT|IN|IS|NULL|LIKE|ILIKE|BETWEEN|EXISTS|CASE|WHEN|THEN|ELSE|END|DISTINCT|UNION|ALL|INTERSECT|EXCEPT|WITH|RECURSIVE|OVER|PARTITION|ROWS|RANGE|PRECEDING|FOLLOWING|UNBOUNDED|CURRENT|ROW|ASC|DESC|UPDATE|SET|DELETE|INSERT|INTO|VALUES|CREATE|TABLE|VIEW|NULLS|FIRST|LAST|QUALIFY|ROLLUP|CUBE|GROUPING|SETS|FILTER|TOP|FETCH|NEXT|ONLY|DUAL|PIVOT|UNPIVOT|MERGE|LATERAL|APPLY|CONNECT|PRIOR|START|WINDOW)$/i;

  function findFlawSpans(text, findings) {
    const spans = [];
    if (!findings || !findings.length) return spans;
    findings.forEach(f => {
      let pat = null;
      if (f.id === 'eq-null') pat = /\b\w+(?:\.\w+)?\s*(=|<>|!=)\s*NULL\b|\bNULL\s*(=|<>|!=)\s*\w+/i;
      else if (f.id === 'notin-null' || f.id === 'notin-risk') pat = /\bNOT\s+IN\b/i;
      else if (f.id === 'left-where') pat = /\bWHERE\b/i;
      else if (f.id === 'limit-no-order') pat = /\bLIMIT\b/i;
      else if (f.id === 'select-star' || f.id === 'group-star') pat = /SELECT\s+\*/i;
      else if (f.id === 'rownum-ties') pat = /\bROW_NUMBER\s*\(/i;
      else if (f.id === 'cartesian' || f.id === 'join-no-on') pat = /\b(CROSS\s+JOIN|JOIN)\b/i;
      else if (f.id === 'having-no-agg') pat = /\bHAVING\b/i;
      else if (f.id === 'agg-where' || f.id === 'win-where' || f.id === 'alias-where') pat = /\bWHERE\b/i;
      else if (f.id === 'distinct-group') pat = /\bDISTINCT\b/i;
      else if (f.id === 'union-dedupe') pat = /\bUNION\b/i;
      else if (f.id === 'unused-cte' && f.where) pat = new RegExp('\\b' + f.where.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
      else if (f.id === 'implicit-type-compare') pat = /\b[\w."]+\s*(=|<>|!=|<|>|<=|>=)\s*'-?\d+(?:\.\d+)?'/i;
      else if (f.id === 'or-in-join') pat = /\bON\b[\s\S]{0,80}\bOR\b/i;
      else if (f.id === 'count-col-vs-star') pat = /\bCOUNT\s*\(\s*(?!\*)[\w."]+\s*\)/i;
      else if (f.id === 'avg-of-avg') pat = /\bAVG\s*\(\s*[\w."]+\s*\)/i;
      else if (f.id === 'between-dates-time') pat = /\b[\w.]*(?:time|datetime|timestamp|[a-z0-9_]+_at)\b\s+BETWEEN\s+'[^']+'\s+AND\s+'[^']+'/i;
      else if (f.id === 'select-distinct-hides-fanout') pat = /\bSELECT\s+DISTINCT\b/i;
      else if (f.id === 'redundant-case-bool') pat = /\bCASE\s+WHEN\b[\s\S]{1,90}?\bEND\b/i;
      else if (f.id === 'qualify-alternative') pat = /\bWHERE\b/i;

      if (pat) {
        const m = pat.exec(text);
        if (m) spans.push({ id: f.id, s: m.index, e: m.index + m[0].length, sev: f.sev, title: f.title });
      }
    });
    return spans;
  }

  function resolveStepSpan(step, sql) {
    if (!step || !sql) return null;
    if (step.srcSpan && step.srcSpan.s >= 0 && step.srcSpan.e <= sql.length && step.srcSpan.e > step.srcSpan.s) {
      const slice = sql.slice(step.srcSpan.s, step.srcSpan.e);
      if (slice.trim()) {
        const kwHead = step.clause && step.clause !== 'SELECT' ? step.clause.split(/\s+/)[0] : '';
        if (!kwHead || new RegExp('^\\s*' + kwHead + '|\\b' + kwHead + '\\b', 'i').test(slice) || step.stage === 'join' || step.stage === 'expr' || step.stage === 'window') {
          return step.srcSpan;
        }
      }
    }
    const raw = (step.sqlClause || step.title || '').trim();
    if (!raw) return null;
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const frag = raw.slice(0, 90);
    const pat = new RegExp(frag.split(/\s+/).map(escRe).join('\\s+'), 'i');
    const m = pat.exec(sql);
    if (m) return { s: m.index, e: m.index + m[0].length };
    if (step.clause && !['WITH', 'ERROR'].includes(step.clause)) {
      const cm = new RegExp('\\b' + escRe(step.clause) + '\\b', 'i').exec(sql);
      if (cm) return { s: cm.index, e: cm.index + cm[0].length };
    }
    return null;
  }

  function autosize() {
    const ta = document.getElementById('sql');
    const hl = document.getElementById('sqlHl');
    const gut = document.getElementById('sqlGutter');
    if (!ta) return;
    ta.style.height = 'auto';
    const h = Math.max(104, ta.scrollHeight);
    ta.style.height = h + 'px';
    if (hl) hl.style.minHeight = h + 'px';
    if (gut) {
      const lines = Math.max(1, (ta.value || '').split('\n').length);
      let nums = '';
      for (let i = 1; i <= lines; i++) nums += (i > 1 ? '\n' : '') + i;
      gut.textContent = nums;
      gut.style.minHeight = h + 'px';
    }
  }

  function renderHighlight(text, findings, errPos, activeSpan) {
    const hl = document.getElementById('sqlHl');
    if (!hl) return;
    if (!text) { hl.innerHTML = ' '; autosize(); return; }
    const tokens = V.tokenize(text);
    const spans = findFlawSpans(text, findings);

    let out = '';
    tokens.forEach((t, i) => {
      let cls = '';
      if (t.t === 'w') {
        if (KW.test(t.v)) cls = 'tok-kw';
        else if (tokens[i + 1] && tokens[i + 1].t === '(') cls = 'tok-fn';
      } else if (t.t === 'str') cls = 'tok-str';
      else if (t.t === 'num') cls = 'tok-num';
      else if (t.t === 'cm') cls = 'tok-cm';

      const inActive = activeSpan && t.t !== 'ws' && t.e > activeSpan.s && t.s < activeSpan.e;
      const inFlaw = spans.find(sp => t.t !== 'ws' && t.e > sp.s && t.s < sp.e);
      const isErr = errPos != null && t.t !== 'ws' && t.s <= errPos && errPos <= t.e;

      let txt = esc(t.v);
      if (cls) txt = '<span class="' + cls + '">' + txt + '</span>';
      if (inActive) txt = '<span class="tok-active">' + txt + '</span>';
      if (inFlaw) txt = '<span class="tok-squig" title="' + esc(inFlaw.title) + '">' + txt + '</span>';
      if (isErr) txt = '<span class="tok-errcaret" title="Problem here">' + txt + '</span>';
      out += txt;
    });
    if (text.endsWith('\n')) out += ' ';
    hl.innerHTML = out;
    autosize();
  }

  function syncScroll() { /* No-op: .editor-wrap is the single scroll container */ }

  root.VizEditor = { renderHighlight, autosize, syncScroll, findFlawSpans, resolveStepSpan };
})(this);
