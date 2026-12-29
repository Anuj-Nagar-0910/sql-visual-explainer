/* SQL step-by-step visualizer: core engine.
   Parses a query into clauses, re-runs each logical stage as its own small query on SQLite (sql.js),
   and returns a model (blocks -> steps -> tables) plus a list of findings about the query.
   Works in the browser (window.SQLViz) and in Node (module.exports) for testing. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SQLViz = factory();
})(this, function () {
  'use strict';

  /* ================= tokenizer ================= */
  const W0 = /[A-Za-z_\u00C0-\uFFFF]/, W1 = /[A-Za-z0-9_$\u00C0-\uFFFF]/;
  function tokenize(src) {
    const T = []; let i = 0, d = 0; const n = src.length;
    const push = (t, s) => { const k = { t, v: src.slice(s, i), s, e: i, d }; if (t === 'w') k.u = k.v.toUpperCase(); T.push(k); return k; };
    while (i < n) {
      const c = src[i], s = i;
      if (/\s/.test(c)) { while (i < n && /\s/.test(src[i])) i++; push('ws', s); continue; }
      if ((c === '-' && src[i + 1] === '-') || c === '#') { while (i < n && src[i] !== '\n') i++; push('cm', s); continue; }
      if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; push('cm', s); continue; }
      if (c === "'") { i++; while (i < n) { if (src[i] === '\\') { i += 2; continue; } if (src[i] === "'") { if (src[i + 1] === "'") { i += 2; continue; } i++; break; } i++; } push('str', s); continue; }
      if (c === '"' || c === '`') { i++; while (i < n && src[i] !== c) i++; i = Math.min(n, i + 1); push('qid', s); continue; }
      if (c === '[') { i++; while (i < n && src[i] !== ']') i++; i = Math.min(n, i + 1); push('qid', s); continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        i++; while (i < n && /[0-9.]/.test(src[i])) i++;
        if (/[eE]/.test(src[i] || '') && /[0-9+-]/.test(src[i + 1] || '')) { i += 2; while (i < n && /[0-9]/.test(src[i])) i++; }
        push('num', s); continue;
      }
      if (W0.test(c)) { while (i < n && W1.test(src[i])) i++; push('w', s); continue; }
      if (c === '(') { i++; push('(', s); d++; continue; }
      if (c === ')') { d = Math.max(0, d - 1); i++; push(')', s); continue; }
      if (c === ',' || c === ';' || c === '.') { i++; push(c, s); continue; }
      const three = src.substr(i, 3), two = src.substr(i, 2);
      if (three === '<=>') i += 3; else if (['<=', '>=', '<>', '!=', '||', '::', '=='].includes(two)) i += 2; else i++;
      push('op', s);
    }
    return T;
  }
  const sig = T => T.filter(t => t.t !== 'ws' && t.t !== 'cm');
  const toks = text => sig(tokenize(text));
  const isKw = (t, ...w) => !!t && t.t === 'w' && w.includes(t.u);
  function matchParen(T, i) { const d = T[i].d; for (let j = i + 1; j < T.length; j++) if (T[j].t === ')' && T[j].d === d) return j; return -1; }
  const unq = v => { v = String(v || ''); const f = v[0]; if ((f === '"' || f === '`') && v.length > 1) return v.slice(1, -1); if (f === '[') return v.slice(1, -1); return v; };
  const qid = v => '"' + String(v).replace(/"/g, '""') + '"';
  const norm = text => toks(text).map(t => t.t === 'w' ? t.u : t.t === 'qid' ? unq(t.v).toUpperCase() : t.v).join(' ');
  const lastIdent = text => { const T = toks(text); const l = T[T.length - 1]; return l && (l.t === 'w' || l.t === 'qid') ? unq(l.v).toUpperCase() : null; };
  const isSimpleCol = text => { const T = toks(text); if (T.length === 1) return T[0].t === 'w' || T[0].t === 'qid'; return T.length === 3 && T[1].t === '.' && (T[2].t === 'w' || T[2].t === 'qid'); };
  function stripSemis(text) { return text.replace(/^[\s;]+|[\s;]+$/g, ''); }

  class SqlSyntaxError extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }

  // split by top-level commas -> [{text, s, e}] (s/e absolute using off)
  function splitTop(text, off, sepFn) {
    const T = toks(text), out = []; let st = 0;
    const pushSeg = (a, b) => { const raw = text.slice(a, b); const lead = raw.length - raw.trimStart().length; const t = raw.trim(); if (t) out.push({ text: t, s: off + a + lead, e: off + a + lead + t.length }); };
    for (const t of T) if (t.d === 0 && (sepFn ? sepFn(t) : t.t === ',')) { pushSeg(st, t.s); st = t.e; }
    pushSeg(st, text.length);
    return out;
  }

  /* ================= parser ================= */
  function splitStatements(text) {
    const T = tokenize(text), out = []; let st = 0;
    for (const t of T) if (t.t === ';' && t.d === 0) { const s = text.slice(st, t.s); if (s.trim()) out.push({ text: s, off: st }); st = t.e; }
    const s = text.slice(st); if (toks(s).length) out.push({ text: s, off: st });
    return out.map(x => { const lead = x.text.length - x.text.trimStart().length; return { text: x.text.trim(), off: x.off + lead }; });
  }

  function parseQuery(text, off) {
    off = off || 0;
    const T = toks(text);
    if (!T.length) throw new SqlSyntaxError('The query is empty.', off);
    const f = T[0];
    if (isKw(f, 'WITH')) return parseWith(text, off);
    if (isKw(f, 'SELECT', 'VALUES') || f.t === '(') return parseCompound(text, off);
    if (isKw(f, 'INSERT', 'UPDATE', 'DELETE', 'REPLACE', 'CREATE', 'DROP', 'ALTER')) return { kind: 'dml', verb: f.u, text, off };
    if (isKw(f, 'EXPLAIN', 'PRAGMA', 'BEGIN', 'COMMIT', 'ROLLBACK')) return { kind: 'other', verb: f.u, text, off };
    throw new SqlSyntaxError('A query should start with SELECT or WITH (or INSERT / UPDATE / DELETE / CREATE). It starts with "' + f.v + '".', off + f.s);
  }

  function parseWith(text, off) {
    const T = toks(text); let i = 1, recursive = false;
    if (isKw(T[i], 'RECURSIVE')) { recursive = true; i++; }
    const ctes = [];
    while (i < T.length) {
      const nt = T[i];
      if (!nt || !(nt.t === 'w' || nt.t === 'qid')) throw new SqlSyntaxError('Expected a name for the CTE after WITH (e.g. WITH my_table AS (...)).', off + (nt ? nt.s : text.length));
      i++; let colsText = null;
      if (T[i] && T[i].t === '(') { const j = matchParen(T, i); if (j < 0) throw new SqlSyntaxError('Missing ) after the column list of ' + nt.v, off + T[i].s); colsText = text.slice(T[i].e, T[j].s).trim(); i = j + 1; }
      if (!isKw(T[i], 'AS')) throw new SqlSyntaxError('Expected AS after the CTE name ' + nt.v + ' (WITH ' + nt.v + ' AS ( ... )).', off + (T[i] ? T[i].s : text.length));
      i++;
      if (isKw(T[i], 'NOT')) i++;
      if (isKw(T[i], 'MATERIALIZED')) i++;
      if (!T[i] || T[i].t !== '(') throw new SqlSyntaxError('Expected ( after ' + nt.v + ' AS. The CTE body must be in brackets.', off + (T[i] ? T[i].s : text.length));
      const j = matchParen(T, i); if (j < 0) throw new SqlSyntaxError('The bracket opened for CTE ' + nt.v + ' is never closed.', off + T[i].s);
      ctes.push({ name: unq(nt.v), nameRaw: nt.v, colsText, bodyText: text.slice(T[i].e, T[j].s), bodyOff: off + T[i].e, defText: text.slice(nt.s, T[j].e), s: off + nt.s, e: off + T[j].e });
      i = j + 1;
      if (T[i] && T[i].t === ',') { i++; continue; }
      break;
    }
    if (!T[i]) throw new SqlSyntaxError('After the WITH block you need a final SELECT that uses the CTEs.', off + text.length);
    if (!isKw(T[i], 'SELECT', 'WITH', 'INSERT', 'UPDATE', 'DELETE', 'VALUES') && T[i].t !== '(') throw new SqlSyntaxError('Unexpected "' + T[i].v + '" after the CTE definitions. Did you forget a comma between CTEs?', off + T[i].s);
    ctes.forEach(c => { c.node = parseQuery(c.bodyText.trim(), c.bodyOff + (c.bodyText.length - c.bodyText.trimStart().length)); });
    const mainText = text.slice(T[i].s);
    return { kind: 'with', recursive, ctes, main: parseQuery(mainText, off + T[i].s), text, off };
  }

  function unwrapParens(text, off) {
    let T = toks(text);
    while (T.length && T[0].t === '(' && matchParen(T, 0) === T.length - 1) { off += T[0].e; text = text.slice(T[0].e, T[T.length - 1].s); const lead = text.length - text.trimStart().length; off += lead; text = text.trim(); T = toks(text); }
    return { text, off };
  }

  function parseCompound(text, off) {
    const T = toks(text), cuts = [];
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.d === 0 && isKw(t, 'UNION', 'INTERSECT', 'EXCEPT', 'MINUS')) {
        let op = t.u === 'MINUS' ? 'EXCEPT' : t.u, e = t.e;
        if (isKw(T[i + 1], 'ALL', 'DISTINCT')) { if (T[i + 1].u === 'ALL') op += ' ALL'; e = T[i + 1].e; i++; }
        cuts.push({ op, s: t.s, e });
      }
    }
    if (!cuts.length) { const u = unwrapParens(text, off); return parseSelect(u.text, u.off); }
    const segs = []; let st = 0;
    cuts.forEach(c => { segs.push({ a: st, b: c.s }); st = c.e; });
    segs.push({ a: st, b: text.length });
    // trailing ORDER BY / LIMIT on the last part belong to the whole compound
    let tail = null; const last = segs[segs.length - 1], lastText = text.slice(last.a, last.b);
    const LT = toks(lastText);
    if (LT.length && LT[0].t !== '(' || true) {
      const k = LT.findIndex((t, i) => t.d === 0 && ((isKw(t, 'ORDER') && isKw(LT[i + 1], 'BY')) || isKw(t, 'LIMIT')));
      if (k > 0) { tail = { text: lastText.slice(LT[k].s).trim(), off: off + last.a + LT[k].s }; last.b = last.a + LT[k].s; }
    }
    const parts = segs.map(sg => { const raw = text.slice(sg.a, sg.b); const lead = raw.length - raw.trimStart().length; const u = unwrapParens(raw.trim(), off + sg.a + lead); return parseQuery(u.text, u.off); });
    const node = { kind: 'compound', parts, ops: cuts.map(c => c.op), opSpans: cuts.map(c => ({ s: off + c.s, e: off + c.e })), text, off, orderBy: null, limit: null };
    if (tail) {
      const TT = toks(tail.text); const lk = TT.findIndex(t => t.d === 0 && isKw(t, 'LIMIT'));
      const ordText = lk >= 0 ? tail.text.slice(0, TT[lk].s) : tail.text, limText = lk >= 0 ? tail.text.slice(TT[lk].s) : '';
      if (/^\s*ORDER/i.test(ordText) && ordText.trim()) { const ot = toks(ordText); node.orderBy = parseOrder(ordText.slice(ot[1].e), tail.off + ot[1].e); node.orderSpan = { s: tail.off, e: tail.off + ordText.trimEnd().length }; }
      if (limText.trim()) { const lt = toks(limText); node.limit = parseLimit(limText.slice(lt[0].e), ''); node.limitSpan = { s: tail.off + lt[0].s, e: tail.off + limText.trimEnd().length }; }
      node.coreText = text.slice(0, last.b).trim();
    } else node.coreText = text;
    return node;
  }

  const CLAUSE_ORDER = ['select', 'from', 'where', 'group', 'having', 'window', 'qualify', 'order', 'limit', 'offset'];
  const CLAUSE_NAME = { select: 'SELECT', from: 'FROM', where: 'WHERE', group: 'GROUP BY', having: 'HAVING', window: 'WINDOW', qualify: 'QUALIFY', order: 'ORDER BY', limit: 'LIMIT', offset: 'OFFSET' };

  function parseSelect(text, off) {
    const T = toks(text);
    if (isKw(T[0], 'VALUES')) return { kind: 'values', text, off };
    if (!isKw(T[0], 'SELECT')) throw new SqlSyntaxError('Expected SELECT here but found "' + (T[0] ? T[0].v : '') + '".', off + (T[0] ? T[0].s : 0));
    const marks = [];
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; if (t.d !== 0 || t.t !== 'w') continue;
      if (i === 0) { marks.push({ k: 'select', s: t.s, cs: t.e }); continue; }
      if (t.u === 'SELECT') throw new SqlSyntaxError('A second SELECT appeared at the top level. Put subqueries in brackets, or join queries with UNION.', off + t.s);
      if ((t.u === 'GROUP' || t.u === 'ORDER') && isKw(T[i + 1], 'BY')) { marks.push({ k: t.u === 'GROUP' ? 'group' : 'order', s: t.s, cs: T[i + 1].e }); i++; continue; }
      if (t.u === 'FETCH' && isKw(T[i + 1], 'FIRST', 'NEXT')) { marks.push({ k: 'limit', s: t.s, cs: t.s, fetch: true }); continue; }
      const k = { FROM: 'from', WHERE: 'where', HAVING: 'having', WINDOW: 'window', QUALIFY: 'qualify', LIMIT: 'limit', OFFSET: 'offset' }[t.u];
      if (k) marks.push({ k, s: t.s, cs: t.e });
    }
    // order check
    for (let i = 1; i < marks.length; i++) {
      const a = CLAUSE_ORDER.indexOf(marks[i - 1].k), b = CLAUSE_ORDER.indexOf(marks[i].k);
      if (b <= a) throw new SqlSyntaxError(CLAUSE_NAME[marks[i].k] + ' is written after ' + CLAUSE_NAME[marks[i - 1].k] + '. The written order must be SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.', off + marks[i].s);
    }
    const node = { kind: 'select', text, off, spans: [] };
    marks.forEach((m, i) => {
      const end = i + 1 < marks.length ? marks[i + 1].s : text.length;
      const raw = text.slice(m.cs, end); const lead = raw.length - raw.trimStart().length;
      const c = { text: raw.trim(), s: off + m.cs + lead, kwS: off + m.s, e: off + m.cs + lead + raw.trim().length };
      node[m.k + 'C'] = c; node.spans.push({ k: m.k, s: off + m.s, e: c.e > off + m.s ? c.e : off + m.cs });
      if (!c.text && m.k !== 'limit') throw new SqlSyntaxError(CLAUSE_NAME[m.k] + ' has nothing after it.', off + m.s);
    });
    // SELECT list
    let st = node.selectC.text, sOff = node.selectC.s; const ST = toks(st);
    node.distinct = false;
    let k = 0;
    if (isKw(ST[0], 'DISTINCT')) { node.distinct = true; k = 1; if (isKw(ST[1], 'ON')) k = 1; }
    else if (isKw(ST[0], 'ALL')) k = 1;
    if (isKw(ST[k], 'TOP') && ST[k + 1]) { node.top = ST[k + 1].v.replace(/[()]/g, ''); k += ST[k + 1].t === '(' ? 4 : 2; }
    if (k) { const cut = ST[k] ? ST[k].s : st.length; sOff += cut; st = st.slice(cut); }
    if (!st.trim()) throw new SqlSyntaxError('SELECT needs at least one column or expression.', node.selectC.s);
    node.items = splitTop(st, sOff).map(parseItem);
    node.items.forEach((it, i) => { if (!it.expr) throw new SqlSyntaxError('Empty item in the SELECT list. Check for a stray comma.', it.s); it.i = i; });
    const sl = toks(node.selectC.text); const lastTok = sl[sl.length - 1];
    if (lastTok && lastTok.t === ',') throw new SqlSyntaxError('The SELECT list ends with a comma. Remove the comma before FROM.', node.selectC.s + lastTok.s);
    if (node.fromC) node.from = parseFrom(node.fromC.text, node.fromC.s);
    if (node.whereC) node.where = node.whereC;
    if (node.groupC) node.groupBy = splitTop(node.groupC.text, node.groupC.s);
    if (node.havingC) node.having = node.havingC;
    if (node.qualifyC) node.qualify = node.qualifyC;
    if (node.orderC) node.orderBy = parseOrder(node.orderC.text, node.orderC.s);
    if (node.limitC || node.offsetC || node.top) node.limit = parseLimit(node.limitC ? node.limitC.text : '', node.offsetC ? node.offsetC.text : '', node.top, node.limitC && marks.find(m => m.k === 'limit').fetch);
    node.windowDefs = node.windowC ? parseWindowDefs(node.windowC.text) : {};
    return node;
  }

  const NOALIAS = new Set(['END', 'NULL', 'TRUE', 'FALSE', 'CURRENT_DATE', 'CURRENT_TIME', 'CURRENT_TIMESTAMP', 'ASC', 'DESC']);
  const OPWORDS = new Set(['AND', 'OR', 'NOT', 'IS', 'IN', 'LIKE', 'BETWEEN', 'THEN', 'ELSE', 'WHEN', 'CASE', 'DISTINCT', 'AS', 'GLOB', 'REGEXP', 'ESCAPE', 'COLLATE', 'INTERVAL', 'DIV', 'MOD', 'ALL', 'ANY', 'SOME', 'EXISTS']);
  function parseItem(seg) {
    const T = toks(seg.text); let expr = seg.text, alias = null, aliasRaw = null;
    const n = T.length, last = T[n - 1], prev = T[n - 2];
    if (n >= 3 && isKw(prev, 'AS') && (last.t === 'w' || last.t === 'qid' || last.t === 'str')) { aliasRaw = last.v; alias = last.t === 'str' ? last.v.slice(1, -1) : unq(last.v); expr = seg.text.slice(0, prev.s).trim(); }
    else if (n >= 2 && (last.t === 'w' || last.t === 'qid') && !(last.t === 'w' && NOALIAS.has(last.u)) && prev.t !== '.' && prev.t !== 'op' && prev.t !== ',' && prev.t !== '(' && !(prev.t === 'w' && OPWORDS.has(prev.u))) { aliasRaw = last.v; alias = unq(last.v); expr = seg.text.slice(0, last.s).trim(); }
    const ns = expr.replace(/\s/g, '');
    const star = ns === '*' || /^[^()]+\.\*$/.test(ns);
    let name = alias;
    if (!name) { if (isSimpleCol(expr)) name = unq(toks(expr).pop().v); else name = expr; }
    return { text: seg.text, expr, alias, aliasRaw, star, s: seg.s, e: seg.e, name };
  }

  function parseOrder(text, off) {
    return splitTop(text, off).map(seg => {
      const T = toks(seg.text); let expr = seg.text, dir = 'ASC', nulls = null; let cut = T.length;
      if (isKw(T[cut - 2], 'NULLS') && isKw(T[cut - 1], 'FIRST', 'LAST')) { nulls = T[cut - 1].u; cut -= 2; }
      if (isKw(T[cut - 1], 'ASC', 'DESC')) { dir = T[cut - 1].u; cut -= 1; }
      if (cut < T.length) expr = seg.text.slice(0, T[cut].s).trim();
      return { expr, dir, nulls, text: seg.text, s: seg.s, e: seg.e, explicit: cut < T.length };
    });
  }
  function parseLimit(limText, offText, top, fetch) {
    const r = { count: null, offset: 0, text: '' };
    if (top) { r.count = +top; r.text = 'TOP ' + top; return r; }
    if (fetch) { const m = /(\d+)/.exec(limText); r.count = m ? +m[1] : null; }
    else if (limText.trim()) {
      const parts = splitTop(limText, 0);
      if (parts.length === 2) { r.offset = +parts[0].text; r.count = +parts[1].text; r.mysqlComma = true; }
      else r.count = +parts[0].text;
    }
    if (offText && offText.trim()) r.offset = +offText.trim();
    if (r.count < 0) r.count = null;     // SQLite: a negative LIMIT means no limit
    if (r.offset < 0) r.offset = 0;
    r.text = (limText.trim() ? 'LIMIT ' + limText.trim() : '') + (offText && offText.trim() ? ' OFFSET ' + offText.trim() : '');
    return r;
  }
  function parseWindowDefs(text) {
    const out = {}; splitTop(text, 0).forEach(seg => { const T = toks(seg.text); if (T.length >= 3 && isKw(T[1], 'AS') && T[2].t === '(') { const j = matchParen(T, 2); out[unq(T[0].v).toUpperCase()] = seg.text.slice(T[2].e, T[j].s); } });
    return out;
  }

  function parseFrom(text, off) {
    const T = toks(text), bounds = [];
    const JW = new Set(['NATURAL', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'CROSS', 'OUTER']);
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; if (t.d !== 0) continue;
      if (t.t === ',') { bounds.push({ i, j: i, type: 'COMMA', kw: ',' }); continue; }
      if (t.t !== 'w') continue;
      if (t.u === 'JOIN' || JW.has(t.u)) {
        let j = i; const words = [];
        while (T[j] && T[j].t === 'w' && JW.has(T[j].u)) { words.push(T[j].u); j++; }
        if (!isKw(T[j], 'JOIN')) continue;
        const type = words.includes('LEFT') ? 'LEFT' : words.includes('RIGHT') ? 'RIGHT' : words.includes('FULL') ? 'FULL' : words.includes('CROSS') ? 'CROSS' : 'INNER';
        bounds.push({ i, j, type, natural: words.includes('NATURAL'), kw: text.slice(t.s, T[j].e) });
        i = j;
      }
    }
    const sources = []; let start = 0, join = { type: 'FROM', kw: 'FROM' };
    const take = (a, b, jn) => {
      if (a >= b) throw new SqlSyntaxError('A table name is missing ' + (jn.type === 'FROM' ? 'after FROM' : 'after ' + jn.kw) + '.', off + (T[a] ? T[a].s : text.length));
      const segText = text.slice(T[a].s, T[b - 1].e);
      sources.push(parseSource(segText, off + T[a].s, jn));
    };
    bounds.forEach(b => { take(start, b.i, join); join = b; start = b.j + 1; });
    take(start, T.length, join);
    return { text, off, sources };
  }
  function parseSource(text, off, join) {
    const T = toks(text);
    const onI = T.findIndex(t => t.d === 0 && isKw(t, 'ON')), usI = T.findIndex(t => t.d === 0 && isKw(t, 'USING'));
    const endI = onI >= 0 ? onI : usI >= 0 ? usI : T.length;
    const src = { joinType: join.type, joinKw: join.kw, natural: !!join.natural, s: off, e: off + text.length, text };
    let rest;
    if (T[0].t === '(') {
      const j = matchParen(T, 0); if (j < 0) throw new SqlSyntaxError('A bracket in FROM is never closed.', off + T[0].s);
      const inner = text.slice(T[0].e, T[j].s), innerT = toks(inner);
      src.kind = isKw(innerT[0], 'SELECT', 'WITH', 'VALUES') ? 'sub' : 'paren';
      const lead = inner.length - inner.trimStart().length;
      src.innerText = inner.trim(); src.innerOff = off + T[0].e + lead;
      src.srcText = text.slice(T[0].s, T[j].e);
      rest = T.slice(j + 1, endI);
      if (src.kind === 'sub') src.node = parseQuery(src.innerText, src.innerOff);
    } else {
      let k = 1, name = T[0].v;
      if (T[1] && T[1].t === '.' && T[2]) { name = T[0].v + '.' + T[2].v; k = 3; }
      if (T[k] && T[k].t === '(') { const j = matchParen(T, k); src.kind = 'func'; src.srcText = text.slice(T[0].s, T[j].e); k = j + 1; }
      else { src.kind = 'table'; src.srcText = name; }
      src.name = unq(name.split('.').pop());
      rest = T.slice(k, endI);
    }
    rest = rest.filter(t => !(t.d === 0 && isKw(t, 'INDEXED', 'NOT')));
    if (rest.length) {
      const a = isKw(rest[0], 'AS') ? rest[1] : rest[0];
      if (a && (a.t === 'w' || a.t === 'qid')) { src.aliasRaw = a.v; src.alias = unq(a.v); }
    }
    if (onI >= 0) { const raw = text.slice(T[onI].e); src.on = raw.trim(); src.onS = off + T[onI].e + (raw.length - raw.trimStart().length); }
    if (usI >= 0 && T[usI + 1] && T[usI + 1].t === '(') { const j = matchParen(T, usI + 1); src.using = text.slice(T[usI + 1].e, T[j].s).trim(); }
    if (onI >= 0 && !src.on) throw new SqlSyntaxError('ON has no condition after it.', off + T[onI].s);
    src.qual = src.alias || src.name || null;
    src.qualSql = src.aliasRaw || (src.kind === 'table' ? src.srcText.split('.').pop() : null);
    return src;
  }

  /* ================= expression analysis ================= */
  const AGG = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'TOTAL', 'GROUP_CONCAT', 'STRING_AGG', 'STDDEV', 'STD', 'STDDEV_SAMP', 'STDDEV_POP', 'VARIANCE', 'VAR_SAMP', 'VAR_POP', 'MEDIAN', 'BIT_AND', 'BIT_OR', 'BOOL_AND', 'BOOL_OR', 'ARRAY_AGG', 'JSON_GROUP_ARRAY', 'ANY_VALUE']);
  const WINONLY = new Set(['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE', 'NTH_VALUE', 'PERCENT_RANK', 'CUME_DIST']);

  function subqueryRanges(T) { const r = []; for (let i = 0; i < T.length; i++) if (T[i].t === '(' && isKw(T[i + 1], 'SELECT', 'WITH', 'VALUES')) { const j = matchParen(T, i); if (j < 0) break; r.push([i, j]); i = j; } return r; }
  // all calls not inside subqueries
  function scanCalls(text) {
    const T = toks(text), subs = subqueryRanges(T), out = [];
    const inSub = k => subs.some(([a, b]) => k > a && k < b);
    for (let i = 0; i < T.length; i++) {
      if (inSub(i)) continue;
      const t = T[i];
      if (t.t === 'w' && T[i + 1] && T[i + 1].t === '(' && !(T[i - 1] && T[i - 1].t === '.')) {
        const j = matchParen(T, i + 1); if (j < 0) continue;
        const argsText = text.slice(T[i + 1].e, T[j].s);
        let k = j + 1, filter = null, end = T[j].e;
        if (isKw(T[k], 'FILTER') && T[k + 1] && T[k + 1].t === '(') { const m = matchParen(T, k + 1); filter = text.slice(T[k + 1].e, T[m].s); end = T[m].e; k = m + 1; }
        const call = { fn: t.u, name: t.v, args: argsText.trim(), s: t.s, e: end, open: i + 1, close: j, depth: t.d };
        if (isKw(T[k], 'OVER')) {
          if (T[k + 1] && T[k + 1].t === '(') { const m = matchParen(T, k + 1); call.specText = text.slice(T[k + 1].e, T[m].s).trim(); call.e = T[m].e; }
          else if (T[k + 1]) { call.namedWindow = unq(T[k + 1].v).toUpperCase(); call.e = T[k + 1].e; }
          call.window = true;
        }
        call.text = text.slice(call.s, call.e);
        const argTop = splitTop(argsText, 0);
        call.argList = argTop.map(a => a.text);
        call.agg = !call.window && AGG.has(t.u) && !((t.u === 'MIN' || t.u === 'MAX') && argTop.length > 1);
        if (filter) call.filter = filter;
        out.push(call);
      }
    }
    // mark calls nested inside a window spec / aggregate
    out.forEach(c => { c.inside = out.filter(o => o !== c && o.s <= c.s && o.e >= c.e && (o.agg || o.window)).length > 0; });
    return out;
  }
  const aggCalls = text => scanCalls(text).filter(c => c.agg && !c.inside);
  const winCalls = text => scanCalls(text).filter(c => c.window);
  const hasAgg = text => aggCalls(text).length > 0;

  function parseSpec(text, defs) {
    const spec = { partition: [], order: [], frame: null, text: text || '' };
    if (!text) return spec;
    let T = toks(text); let base = null;
    if (T[0] && (T[0].t === 'w' || T[0].t === 'qid') && !isKw(T[0], 'PARTITION', 'ORDER', 'ROWS', 'RANGE', 'GROUPS')) { base = unq(T[0].v).toUpperCase(); }
    if (base && defs && defs[base]) { const b = parseSpec(defs[base], defs); Object.assign(spec, { partition: b.partition, order: b.order, frame: b.frame }); text = text.slice(T[0].e); T = toks(text); }
    const marks = [];
    T.forEach((t, i) => { if (t.d !== 0) return; if (isKw(t, 'PARTITION') && isKw(T[i + 1], 'BY')) marks.push({ k: 'p', s: t.s, cs: T[i + 1].e }); else if (isKw(t, 'ORDER') && isKw(T[i + 1], 'BY')) marks.push({ k: 'o', s: t.s, cs: T[i + 1].e }); else if (isKw(t, 'ROWS', 'RANGE', 'GROUPS')) marks.push({ k: 'f', s: t.s, cs: t.s }); });
    marks.forEach((m, i) => {
      const seg = text.slice(m.cs, i + 1 < marks.length ? marks[i + 1].s : text.length).trim();
      if (m.k === 'p') spec.partition = splitTop(seg, 0).map(x => x.text);
      if (m.k === 'o') spec.order = parseOrder(seg, 0).map(o => ({ expr: o.expr, dir: o.dir }));
      if (m.k === 'f') spec.frame = seg;
    });
    return spec;
  }

  function findSubqueries(text, off) {
    const T = toks(text), out = [];
    for (let i = 0; i < T.length; i++) {
      if (T[i].t === '(' && isKw(T[i + 1], 'SELECT', 'WITH', 'VALUES')) {
        const j = matchParen(T, i); if (j < 0) break;
        const p1 = T[i - 1], p2 = T[i - 2];
        let kind = 'scalar';
        if (isKw(p1, 'EXISTS')) kind = isKw(p2, 'NOT') ? 'not exists' : 'exists';
        else if (isKw(p1, 'IN')) kind = isKw(p2, 'NOT') ? 'not in' : 'in';
        else if (isKw(p1, 'ANY', 'ALL', 'SOME')) kind = p1.u.toLowerCase();
        const raw = text.slice(T[i].e, T[j].s); const lead = raw.length - raw.trimStart().length;
        out.push({ kind, inner: raw.trim(), innerOff: off + T[i].e + lead, s: off + T[i].s, e: off + T[j].e, full: text.slice(T[i].s, T[j].e) });
        i = j;
      }
    }
    return out;
  }

  // split a boolean expression at top-level AND (or OR if there is no top-level AND)
  function splitBool(text) {
    const T = toks(text); let caseD = 0, between = 0; const ands = [], ors = [];
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; if (t.d !== 0 || t.t !== 'w') continue;
      if (t.u === 'CASE') caseD++; else if (t.u === 'END' && caseD) caseD--;
      else if (caseD) continue;
      else if (t.u === 'BETWEEN') between++;
      else if (t.u === 'AND') { if (between) { between--; continue; } ands.push(t); }
      else if (t.u === 'OR') ors.push(t);
    }
    const cut = (arr, op) => { const parts = []; let st = 0; arr.forEach(t => { parts.push(text.slice(st, t.s).trim()); st = t.e; }); parts.push(text.slice(st).trim()); return { op, parts: parts.filter(Boolean) }; };
    if (ors.length) return cut(ors, 'OR');
    if (ands.length) return cut(ands, 'AND');
    return { op: null, parts: [text.trim()] };
  }

  // bare column references (outside aggregates/windows/subqueries)
  const NONCOL = new Set(['AND', 'OR', 'NOT', 'NULL', 'IS', 'IN', 'LIKE', 'BETWEEN', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'TRUE', 'FALSE', 'AS', 'DISTINCT', 'EXISTS', 'CURRENT_DATE', 'CURRENT_TIMESTAMP', 'CURRENT_TIME', 'INTERVAL', 'DAY', 'MONTH', 'YEAR', 'HOUR', 'MINUTE', 'SECOND', 'WEEK', 'QUARTER', 'ESCAPE', 'COLLATE', 'NOCASE', 'INTEGER', 'INT', 'TEXT', 'REAL', 'NUMERIC', 'DECIMAL', 'SIGNED', 'UNSIGNED', 'CHAR', 'VARCHAR', 'DATE', 'DATETIME', 'FLOAT', 'DOUBLE', 'BOOLEAN', 'GLOB', 'REGEXP', 'ALL', 'ANY', 'SOME', 'OVER', 'PARTITION', 'ORDER', 'BY', 'ASC', 'DESC', 'ROWS', 'RANGE', 'UNBOUNDED', 'PRECEDING', 'FOLLOWING', 'CURRENT', 'ROW', 'FILTER', 'WHERE', 'SEPARATOR', 'FROM', 'DIV', 'MOD', 'NULLS', 'FIRST', 'LAST']);
  function bareColumns(text) {
    const T = toks(text), calls = scanCalls(text).filter(c => c.agg || c.window), subs = subqueryRanges(T);
    const out = [];
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (calls.some(c => t.s >= c.s && t.e <= c.e)) continue;
      if (subs.some(([a, b]) => i > a && i < b)) continue;
      if (!(t.t === 'w' || t.t === 'qid')) continue;
      if (t.t === 'w' && NONCOL.has(t.u)) continue;
      if (T[i + 1] && T[i + 1].t === '(') continue; // function name
      if (T[i + 1] && T[i + 1].t === '.') { // qualifier
        const c = T[i + 2]; if (c && (c.t === 'w' || c.t === 'qid')) { out.push({ q: unq(t.v), col: unq(c.v), text: t.v + '.' + c.v }); i += 2; }
        continue;
      }
      if (T[i - 1] && T[i - 1].t === '.') continue;
      out.push({ q: null, col: unq(t.v), text: t.v });
    }
    return out;
  }

  function substituteAliases(text, items) {
    const map = new Map(); items.forEach(it => { if (it.alias && !it.star) map.set(it.alias.toUpperCase(), it.expr); });
    if (!map.size) return text;
    const T = toks(text); let out = '', p = 0;
    T.forEach((t, i) => {
      if (!(t.t === 'w' || t.t === 'qid')) return;
      if ((T[i - 1] && T[i - 1].t === '.') || (T[i + 1] && (T[i + 1].t === '.' || T[i + 1].t === '('))) return;
      const ex = map.get(unq(t.v).toUpperCase()); if (!ex) return;
      if (norm(ex) === norm(t.v)) return;
      out += text.slice(p, t.s) + '(' + ex + ')'; p = t.e;
    });
    return out + text.slice(p);
  }

  /* ================= MySQL / Postgres / SQL Server -> SQLite translation ================= */
  function translate(sql, notes) {
    const T = toks(sql), reps = [];
    const args = open => { const close = matchParen(T, open); if (close < 0) return null; const parts = splitTop(sql.slice(T[open].e, T[close].s), 0).map(p => p.text); return { close, parts }; };
    const tr = s => translate(s, notes);
    const note = (k) => notes && notes.add(k);
    const intervalParts = s => { const t = toks(s); if (!isKw(t[0], 'INTERVAL')) return null; const unit = t[t.length - 1]; return { n: s.slice(t[0].e, unit.s).trim().replace(/^'|'$/g, ''), unit: unit.v.toUpperCase() }; };
    const push = (s, e, text, n) => { reps.push({ s, e, text }); if (n) note(n); };
    for (let i = 0; i < T.length; i++) {
      const t = T[i], nx = T[i + 1];
      if (t.t === 'w' && nx && nx.t === '(' && !(T[i - 1] && T[i - 1].t === '.')) {
        const u = t.u; let A;
        const done = close => { i = close; };
        if ((u === 'LEFT' || u === 'RIGHT') && (A = args(i + 1))) { push(t.s, T[A.close].e, 'mysql_' + u.toLowerCase() + '(' + A.parts.map(tr).join(', ') + ')', u + '(text, n)'); done(A.close); continue; }
        if (u === 'IF' && (A = args(i + 1)) && A.parts.length === 3) { push(t.s, T[A.close].e, 'iif(' + A.parts.map(tr).join(', ') + ')', 'IF(cond, a, b) runs as iif()'); done(A.close); continue; }
        if ((u === 'DATE_ADD' || u === 'DATE_SUB' || u === 'ADDDATE' || u === 'SUBDATE') && (A = args(i + 1)) && A.parts.length === 2) {
          const iv = intervalParts(A.parts[1]) || { n: A.parts[1], unit: 'DAY' }; const neg = u === 'DATE_SUB' || u === 'SUBDATE';
          push(t.s, T[A.close].e, 'date_add_fn(' + tr(A.parts[0]) + ', ' + (neg ? '-' : '') + '(' + tr(iv.n) + "), '" + iv.unit + "')", u + '(date, INTERVAL n unit)'); done(A.close); continue;
        }
        if (u === 'TIMESTAMPDIFF' && (A = args(i + 1)) && A.parts.length === 3) { push(t.s, T[A.close].e, "timestampdiff_fn('" + A.parts[0].toUpperCase() + "', " + tr(A.parts[1]) + ', ' + tr(A.parts[2]) + ')', 'TIMESTAMPDIFF(unit, a, b)'); done(A.close); continue; }
        if (u === 'DATEADD' && (A = args(i + 1)) && A.parts.length === 3) { push(t.s, T[A.close].e, "date_add_fn(" + tr(A.parts[2]) + ', (' + tr(A.parts[1]) + "), '" + A.parts[0].replace(/'/g, '').toUpperCase() + "')", 'DATEADD(unit, n, date)'); done(A.close); continue; }
        if (u === 'DATEDIFF' && (A = args(i + 1)) && A.parts.length === 3) { push(t.s, T[A.close].e, "timestampdiff_fn('" + A.parts[0].replace(/'/g, '').toUpperCase() + "', " + tr(A.parts[1]) + ', ' + tr(A.parts[2]) + ')', 'DATEDIFF(unit, a, b) (SQL Server)'); done(A.close); continue; }
        if (u === 'DATEPART' && (A = args(i + 1)) && A.parts.length === 2) { push(t.s, T[A.close].e, "extract_fn('" + A.parts[0].replace(/'/g, '').toUpperCase() + "', " + tr(A.parts[1]) + ')', 'DATEPART(unit, date)'); done(A.close); continue; }
        if (u === 'EXTRACT' && (A = args(i + 1))) {
          const inner = sql.slice(T[i + 1].e, T[A.close].s), it = toks(inner), fi = it.findIndex(x => isKw(x, 'FROM'));
          if (fi > 0) { push(t.s, T[A.close].e, "extract_fn('" + it[0].v.toUpperCase() + "', " + tr(inner.slice(it[fi].e)) + ')', 'EXTRACT(unit FROM date)'); done(A.close); continue; }
        }
        if (u === 'POSITION' && (A = args(i + 1))) {
          const inner = sql.slice(T[i + 1].e, T[A.close].s), it = toks(inner), fi = it.findIndex(x => x.d === 0 && isKw(x, 'IN'));
          if (fi > 0) { push(t.s, T[A.close].e, 'instr(' + tr(inner.slice(it[fi].e)) + ', ' + tr(inner.slice(0, it[fi].s)) + ')', 'POSITION(x IN y)'); done(A.close); continue; }
        }
        if (u === 'GROUP_CONCAT' && (A = args(i + 1))) {
          const inner = sql.slice(T[i + 1].e, T[A.close].s), it = toks(inner), si = it.findIndex(x => x.d === 0 && isKw(x, 'SEPARATOR'));
          if (si > 0) { push(t.s, T[A.close].e, 'group_concat(' + tr(inner.slice(0, it[si].s)) + ', ' + inner.slice(it[si].e).trim() + ')', 'GROUP_CONCAT(... SEPARATOR x)'); done(A.close); continue; }
        }
        if (u === 'CAST' && (A = args(i + 1))) {
          const inner = sql.slice(T[i + 1].e, T[A.close].s), it = toks(inner), ai = it.findIndex(x => x.d === 0 && isKw(x, 'AS'));
          if (ai > 0 && isKw(it[ai + 1], 'SIGNED', 'UNSIGNED')) { push(t.s, T[A.close].e, 'CAST(' + tr(inner.slice(0, it[ai].s)) + ' AS INTEGER)', 'CAST(x AS SIGNED)'); done(A.close); continue; }
        }
        if ((u === 'CURRENT_DATE' || u === 'CURRENT_TIMESTAMP' || u === 'CURRENT_TIME') && T[i + 2] && T[i + 2].t === ')') { push(t.s, T[i + 2].e, u === 'CURRENT_DATE' ? 'curdate()' : u === 'CURRENT_TIME' ? 'curtime()' : 'now()'); i += 2; continue; }
        continue;
      }
      if (t.t === 'w' && t.u === 'INTERVAL' && T[i - 1] && T[i - 1].t === 'op' && (T[i - 1].v === '+' || T[i - 1].v === '-') && T[i + 2]) {
        // left operand
        let k = i - 2; if (k < 0) continue;
        if (T[k].t === ')') { let depth = 0, m = k; for (; m >= 0; m--) { if (T[m].t === ')') depth++; else if (T[m].t === '(') { depth--; if (!depth) break; } } k = m; if (T[k - 1] && T[k - 1].t === 'w') k--; }
        else { while (T[k - 1] && T[k - 1].t === '.' && T[k - 2]) k -= 2; }
        let ue = i + 2; if (T[i + 1].t === '(') { ue = matchParen(T, i + 1) + 1; }
        const unitT = T[ue]; if (!unitT || unitT.t !== 'w') continue;
        const leftText = sql.slice(T[k].s, T[i - 2].e), nText = sql.slice(T[i + 1].s, T[ue - 1].e).replace(/^'|'$/g, '');
        for (let r = reps.length - 1; r >= 0; r--) if (reps[r].s >= T[k].s) reps.splice(r, 1);
        push(T[k].s, unitT.e, 'date_add_fn(' + tr(leftText) + ', ' + (T[i - 1].v === '-' ? '-' : '') + '(' + nText + "), '" + unitT.u + "')", 'date ± INTERVAL n unit');
        i = ue; continue;
      }
      if (t.t === 'op' && t.v === '<=>') { push(t.s, t.e, ' IS ', 'a <=> b (null-safe equal) runs as IS'); continue; }
      if (t.t === 'op' && t.v === '::' && T[i + 1]) { let e = T[i + 1].e; if (T[i + 2] && T[i + 2].t === '(') e = T[matchParen(T, i + 2)].e; push(t.s, e, '', 'Postgres ::type casts are ignored'); continue; }
      if (t.t === 'w' && t.u === 'ILIKE') { push(t.s, t.e, 'LIKE', 'ILIKE runs as LIKE (already case-insensitive here)'); continue; }
      if (t.t === 'w' && t.u === 'RLIKE') { push(t.s, t.e, 'REGEXP'); continue; }
      if (t.t === 'w' && t.u === 'DIV' && T[i - 1] && T[i + 1]) { push(t.s, t.e, '/', 'DIV (integer division) runs as /'); continue; }
      if (t.t === 'w' && t.u === 'TOP' && isKw(T[i - 1], 'SELECT', 'DISTINCT') && T[i + 1]) {
        // SELECT TOP n ... -> move to LIMIT n at the end of this statement level
        let nEnd = i + 1, nText = T[i + 1].v; if (T[i + 1].t === '(') { nEnd = matchParen(T, i + 1); nText = sql.slice(T[i + 1].e, T[nEnd].s); }
        if (t.d === 0) { push(t.s, T[nEnd].e, '', 'TOP n runs as LIMIT n'); reps.push({ s: sql.length, e: sql.length, text: ' LIMIT ' + nText }); i = nEnd; continue; }
      }
      if (t.t === 'w' && t.u === 'FETCH' && isKw(T[i + 1], 'FIRST', 'NEXT') && T[i + 2] && T[i + 2].t === 'num') {
        let e = i + 3; while (T[e] && isKw(T[e], 'ROW', 'ROWS', 'ONLY')) e++;
        push(t.s, T[e - 1].e, 'LIMIT ' + T[i + 2].v, 'FETCH FIRST n ROWS ONLY runs as LIMIT n'); i = e - 1; continue;
      }
    }
    reps.sort((a, b) => a.s - b.s);
    let out = '', p = 0; for (const r of reps) { if (r.s < p) continue; out += sql.slice(p, r.s) + r.text; p = r.e; }
    return out + sql.slice(p);
  }

  /* ================= engine (sql.js wrapper + extra functions) ================= */
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }
  function parseDT(v) {
    if (v == null) return null;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v));
    if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
    d.hasTime = !!m[4]; return d;
  }
  const fDate = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  const fDT = d => fDate(d) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function localNow() { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate(), n.getHours(), n.getMinutes(), n.getSeconds())); }
  function addUnit(d, n, unit) {
    const r = new Date(d.getTime()); unit = String(unit).toUpperCase().replace(/S$/, '');
    if (unit === 'DAY' || unit === 'DD' || unit === 'D') r.setUTCDate(r.getUTCDate() + n);
    else if (unit === 'WEEK' || unit === 'WK') r.setUTCDate(r.getUTCDate() + 7 * n);
    else if (unit === 'MONTH' || unit === 'MM' || unit === 'M') { const day = r.getUTCDate(); r.setUTCDate(1); r.setUTCMonth(r.getUTCMonth() + n); const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate(); r.setUTCDate(Math.min(day, last)); }
    else if (unit === 'QUARTER' || unit === 'QQ') return addUnit(d, 3 * n, 'MONTH');
    else if (unit === 'YEAR' || unit === 'YY' || unit === 'YYYY') return addUnit(d, 12 * n, 'MONTH');
    else if (unit === 'HOUR' || unit === 'HH') r.setUTCHours(r.getUTCHours() + n);
    else if (unit === 'MINUTE' || unit === 'MI') r.setUTCMinutes(r.getUTCMinutes() + n);
    else if (unit === 'SECOND' || unit === 'SS') r.setUTCSeconds(r.getUTCSeconds() + n);
    return r;
  }
  function extract(unit, d) {
    unit = String(unit).toUpperCase().replace(/S$/, '');
    switch (unit) {
      case 'YEAR': case 'YY': case 'YYYY': return d.getUTCFullYear();
      case 'MONTH': case 'MM': return d.getUTCMonth() + 1;
      case 'DAY': case 'DD': return d.getUTCDate();
      case 'HOUR': return d.getUTCHours(); case 'MINUTE': return d.getUTCMinutes(); case 'SECOND': return d.getUTCSeconds();
      case 'QUARTER': return Math.floor(d.getUTCMonth() / 3) + 1;
      case 'WEEK': return isoWeek(d);
      case 'DOW': case 'DAYOFWEEK': case 'WEEKDAY': return d.getUTCDay();
      case 'DOY': case 'DAYOFYEAR': return Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
      case 'EPOCH': return d.getTime() / 1000;
      default: return null;
    }
  }
  function isoWeek(d) { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }
  function mysqlFormat(d, f) {
    const map = { Y: d.getUTCFullYear(), y: pad(d.getUTCFullYear() % 100), m: pad(d.getUTCMonth() + 1), c: d.getUTCMonth() + 1, d: pad(d.getUTCDate()), e: d.getUTCDate(), H: pad(d.getUTCHours()), h: pad((d.getUTCHours() % 12) || 12), I: pad((d.getUTCHours() % 12) || 12), i: pad(d.getUTCMinutes()), s: pad(d.getUTCSeconds()), S: pad(d.getUTCSeconds()), p: d.getUTCHours() < 12 ? 'AM' : 'PM', M: MONTHS[d.getUTCMonth()], b: MONTHS[d.getUTCMonth()].slice(0, 3), W: DAYS[d.getUTCDay()], a: DAYS[d.getUTCDay()].slice(0, 3), j: pad(extract('DOY', d), 3), T: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()), u: pad(isoWeek(d)), v: pad(isoWeek(d)), '%': '%' };
    return String(f).replace(/%(.)/g, (m, k) => k in map ? map[k] : m);
  }
  function registerFunctions(db) {
    // sql.js registers fn.length as the argument count; -1 means "any number of arguments"
    const VARIADIC = new Set(['concat', 'greatest', 'least', 'field', 'locate', 'mid', 'lpad', 'rpad', 'truncate']);
    const f = (name, fn) => { try { if (VARIADIC.has(name)) Object.defineProperty(fn, 'length', { value: -1 }); db.create_function(name, fn); } catch (e) { /* ignore */ } };
    const D = fn => v => { const d = parseDT(v); return d ? fn(d) : null; };
    f('year', D(d => d.getUTCFullYear())); f('month', D(d => d.getUTCMonth() + 1)); f('day', D(d => d.getUTCDate())); f('dayofmonth', D(d => d.getUTCDate()));
    f('hour', D(d => d.getUTCHours())); f('minute', D(d => d.getUTCMinutes())); f('second', D(d => d.getUTCSeconds()));
    f('quarter', D(d => Math.floor(d.getUTCMonth() / 3) + 1)); f('dayofweek', D(d => d.getUTCDay() + 1)); f('weekday', D(d => (d.getUTCDay() + 6) % 7));
    f('dayname', D(d => DAYS[d.getUTCDay()])); f('monthname', D(d => MONTHS[d.getUTCMonth()])); f('dayofyear', D(d => extract('DOY', d)));
    f('week', D(d => isoWeek(d))); f('weekofyear', D(d => isoWeek(d)));
    f('last_day', D(d => fDate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)))));
    f('now', () => fDT(localNow())); f('sysdate', () => fDT(localNow())); f('getdate', () => fDT(localNow())); f('localtime', () => fDT(localNow()));
    f('curdate', () => fDate(localNow())); f('curtime', () => fDT(localNow()).slice(11)); f('today', () => fDate(localNow()));
    f('datediff', (a, b) => { const x = parseDT(a), y = parseDT(b); if (!x || !y) return null; return Math.round((Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()) - Date.UTC(y.getUTCFullYear(), y.getUTCMonth(), y.getUTCDate())) / 864e5); });
    f('date_add_fn', (v, n, unit) => { const d = parseDT(v); if (!d || n == null) return null; const r = addUnit(d, Number(n), unit); return d.hasTime || /HOUR|MINUTE|SECOND/i.test(unit) ? fDT(r) : fDate(r); });
    f('timestampdiff_fn', (unit, a, b) => { const x = parseDT(a), y = parseDT(b); if (!x || !y) return null; unit = String(unit).toUpperCase().replace(/S$/, ''); const ms = y - x;
      if (unit === 'DAY' || unit === 'DD') return Math.trunc(ms / 864e5); if (unit === 'WEEK') return Math.trunc(ms / 6048e5); if (unit === 'HOUR') return Math.trunc(ms / 36e5); if (unit === 'MINUTE') return Math.trunc(ms / 6e4); if (unit === 'SECOND') return Math.trunc(ms / 1e3);
      let months = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth()); if (months > 0 && y.getUTCDate() < x.getUTCDate()) months--; if (months < 0 && y.getUTCDate() > x.getUTCDate()) months++;
      if (unit === 'MONTH' || unit === 'MM') return months; if (unit === 'QUARTER') return Math.trunc(months / 3); if (unit === 'YEAR' || unit === 'YY') return Math.trunc(months / 12); return null; });
    f('extract_fn', (unit, v) => { const d = parseDT(v); return d ? extract(unit, d) : null; });
    f('date_format', (v, fmt) => { const d = parseDT(v); return d ? mysqlFormat(d, fmt) : null; });
    f('date_trunc', (unit, v) => { const d = parseDT(v); if (!d) return null; unit = String(unit).toLowerCase(); const y = d.getUTCFullYear(), m = d.getUTCMonth();
      if (unit === 'year') return y + '-01-01'; if (unit === 'quarter') return y + '-' + pad(m - m % 3 + 1) + '-01'; if (unit === 'month') return y + '-' + pad(m + 1) + '-01';
      if (unit === 'week') { const r = new Date(d.getTime()); r.setUTCDate(r.getUTCDate() - ((r.getUTCDay() + 6) % 7)); return fDate(r); } if (unit === 'day') return fDate(d); return fDT(d); });
    f('str_to_date', (s, fmt) => { if (s == null) return null; const parts = {}; const re = String(fmt).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%([YmdHisce])/g, (m, k) => { parts[k] = Object.keys(parts).length + 1; return k === 'Y' ? '(\\d{4})' : '(\\d{1,2})'; });
      const m = new RegExp('^' + re).exec(String(s)); if (!m) return null; const g = k => parts[k] ? +m[parts[k]] : 0;
      const d = new Date(Date.UTC(g('Y'), (g('m') || g('c') || 1) - 1, g('d') || g('e') || 1, g('H'), g('i'), g('s'))); return parts.H ? fDT(d) : fDate(d); });
    f('mysql_left', (s, n) => s == null || n == null ? null : String(s).slice(0, Math.max(0, n)));
    f('mysql_right', (s, n) => s == null || n == null ? null : (n <= 0 ? '' : String(s).slice(-n)));
    f('mid', (s, p, n) => s == null ? null : String(s).substr(p - 1, n == null ? undefined : n));
    f('locate', (sub, s, pos) => s == null || sub == null ? null : String(s).indexOf(String(sub), (pos || 1) - 1) + 1);
    f('char_length', s => s == null ? null : [...String(s)].length); f('character_length', s => s == null ? null : [...String(s)].length);
    f('len', s => s == null ? null : String(s).replace(/\s+$/, '').length);
    f('lpad', (s, n, p) => { if (s == null || n == null) return null; s = String(s); p = p == null ? ' ' : String(p); if (s.length >= n) return s.slice(0, n); if (!p) return null; return s.padStart(n, p); });
    f('rpad', (s, n, p) => { if (s == null || n == null) return null; s = String(s); p = p == null ? ' ' : String(p); if (s.length >= n) return s.slice(0, n); if (!p) return null; return s.padEnd(n, p); });
    f('reverse', s => s == null ? null : [...String(s)].reverse().join(''));
    f('repeat', (s, n) => s == null ? null : String(s).repeat(Math.max(0, n | 0))); f('space', n => ' '.repeat(Math.max(0, n | 0)));
    f('substring_index', (s, delim, count) => { if (s == null || delim == null) return null; const p = String(s).split(String(delim)); return count >= 0 ? p.slice(0, count).join(delim) : p.slice(count).join(delim); });
    f('split_part', (s, delim, n) => { if (s == null) return null; const p = String(s).split(String(delim)); return p[n - 1] == null ? '' : p[n - 1]; });
    f('lcase', s => s == null ? null : String(s).toLowerCase()); f('ucase', s => s == null ? null : String(s).toUpperCase());
    f('truncate', (x, dgt) => { if (x == null) return null; const p = Math.pow(10, dgt || 0); return Math.trunc(x * p) / p; });
    f('rand', () => Math.random());
    f('isnull', x => x == null ? 1 : 0);
    f('regexp', (pattern, s) => { if (pattern == null || s == null) return null; try { return new RegExp(pattern, 'i').test(String(s)) ? 1 : 0; } catch (e) { return null; } });
    f('regexp_like', (s, pattern) => { if (pattern == null || s == null) return null; try { return new RegExp(pattern, 'i').test(String(s)) ? 1 : 0; } catch (e) { return null; } });
    f('field', (x, ...list) => { if (x == null) return 0; const i = list.findIndex(v => v != null && String(v) === String(x)); return i + 1; });
    f('greatest', (...a) => a.some(v => v == null) ? null : a.reduce((m, v) => (v > m ? v : m)));
    f('least', (...a) => a.some(v => v == null) ? null : a.reduce((m, v) => (v < m ? v : m)));
    f('concat', (...a) => a.some(v => v == null) ? null : a.map(String).join(''));
    const aggf = (name, fn) => { try { db.create_aggregate(name, { init: () => [], step: (st, v) => { if (v != null) st.push(Number(v)); return st; }, finalize: st => fn(st) }); } catch (e) { /* ignore */ } };
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const vr = (a, samp) => { if (a.length < (samp ? 2 : 1)) return null; const m = mean(a); return a.reduce((s, v) => s + (v - m) * (v - m), 0) / (a.length - (samp ? 1 : 0)); };
    aggf('stddev', a => { const v = vr(a, false); return v == null ? null : Math.sqrt(v); }); aggf('std', a => { const v = vr(a, false); return v == null ? null : Math.sqrt(v); });
    aggf('stddev_pop', a => { const v = vr(a, false); return v == null ? null : Math.sqrt(v); }); aggf('stddev_samp', a => { const v = vr(a, true); return v == null ? null : Math.sqrt(v); });
    aggf('variance', a => vr(a, false)); aggf('var_pop', a => vr(a, false)); aggf('var_samp', a => vr(a, true));
    aggf('median', a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; });
  }

  function makeEngine(SQL, dbBytes) {
    const OPT = { useOldExtensionFunctions: false };
    let db = new SQL.Database(dbBytes || undefined, OPT);
    registerFunctions(db);
    const E = {
      notes: new Set(),
      get db() { return db; },
      replace(bytes) { try { db.close(); } catch (e) { /* ignore */ } db = new SQL.Database(bytes || undefined, OPT); registerFunctions(db); },
      exec(script) { db.exec(translate(script, E.notes)); },
      run(sql, cap) {
        cap = cap || 2000; let st;
        const t0 = Date.now();
        try {
          st = db.prepare(translate(sql, E.notes));
          const cols = st.getColumnNames(), rows = []; let total = 0;
          while (st.step()) { total++; if (rows.length < cap) rows.push(st.get()); if (Date.now() - t0 > 4000) { return { cols, rows, total, truncated: true, timeout: true }; } }
          return { cols, rows, total, truncated: total > rows.length };
        } catch (e) { return { error: String(e.message || e) }; }
        finally { if (st) try { st.free(); } catch (e) { /* ignore */ } }
      },
      columns(sql) { let st; try { st = db.prepare(translate(sql, E.notes)); return st.getColumnNames(); } catch (e) { return null; } finally { if (st) try { st.free(); } catch (e) { /* ignore */ } } },
      write(sql) { try { db.run(translate(sql, E.notes)); return { changes: db.getRowsModified() }; } catch (e) { return { error: String(e.message || e) }; } },
      tables() {
        const r = E.run("SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__viz%' ORDER BY name");
        return (r.rows || []).map(([name, type]) => { const info = E.run('PRAGMA table_info(' + qid(name) + ')'); const cnt = E.run('SELECT COUNT(*) FROM ' + qid(name)); return { name, type, cols: (info.rows || []).map(x => ({ name: x[1], type: x[2], pk: x[5] })), count: cnt.rows ? cnt.rows[0][0] : 0 }; });
      },
      pkCols(table) { const info = E.run('PRAGMA table_info(' + qid(table) + ')'); return (info.rows || []).filter(x => x[5]).map(x => String(x[1]).toUpperCase()); },
      tableNames() { const r = E.run("SELECT name FROM sqlite_master WHERE type IN ('table','view')"); return new Set((r.rows || []).map(x => String(x[0]).toUpperCase())); },
      export() { return db.export(); }
    };
    return E;
  }

  /* ================= error explanations ================= */
  function explainError(msg, ctx) {
    const m = String(msg || '');
    let r;
    if ((r = /no such column: (.+)$/i.exec(m))) {
      const col = r[1];
      const baseCol = col.includes('.') ? col.split('.').pop() : col;
      const escaped = baseCol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (ctx && ctx.sql && new RegExp('\\bAS\\s+["`\\[]?' + escaped + '["`\\]]?\\b', 'i').test(ctx.sql)) {
        return {
          title: 'SELECT alias "' + col + '" cannot be reused in the same SELECT / WHERE',
          detail: '"' + col + '" is defined as a column alias in SELECT, so sibling expressions in the same SELECT (like SUM(total_bill) / ' + col + ') or WHERE cannot reference it. Repeat the original column/expression directly, or compute "' + col + '" inside a CTE first.'
        };
      }
      return { title: 'Column ' + col + ' does not exist here', detail: 'At this point of the query no table has a column called ' + col + '. Check the spelling and the table alias in front of it (o.amount vs orders.amount). A SELECT alias cannot be used in WHERE: WHERE runs before SELECT creates the alias. A column of an inner subquery is not visible outside it.' };
    }
    if ((r = /no such table: (.+)$/i.exec(m))) return { title: 'Table ' + r[1] + ' does not exist', detail: 'There is no table, view or CTE named ' + r[1] + '. Open the Data tab to see the tables you have. A CTE is only visible inside the same statement, after its WITH definition.' };
    if ((r = /ambiguous column name: (.+)$/i.exec(m))) return { title: 'Ambiguous column ' + r[1], detail: 'More than one table in FROM/JOIN has a column called ' + r[1] + '. Prefix it with the table alias, e.g. u.' + r[1].split('.').pop() + '.' };
    if ((r = /misuse of aggregate(?: function)? (.+)$/i.exec(m))) return { title: 'Aggregate ' + r[1].replace(/\(\)$/, '') + ' used where it is not allowed', detail: 'Aggregates such as COUNT, SUM, MAX are calculated per group, after WHERE has already run. So they cannot appear in WHERE or GROUP BY. Filter on aggregates with HAVING, or compute them in a CTE/subquery first.' };
    if (/misuse of window function/i.test(m)) return { title: 'Window function used where it is not allowed', detail: 'Window functions (ROW_NUMBER, RANK, SUM() OVER ...) are calculated at the SELECT step, after WHERE, GROUP BY and HAVING. To filter on them (e.g. rnk = 1), compute them in a CTE or subquery and filter in the outer query.' };
    if (/a GROUP BY clause is required before HAVING/i.test(m)) return { title: 'HAVING without GROUP BY', detail: 'HAVING filters groups, so it needs GROUP BY. For row-level conditions use WHERE.' };
    if ((r = /sub-select returns (\d+) columns - expected 1/i.exec(m))) return { title: 'Subquery returns ' + r[1] + ' columns', detail: 'A subquery used as a value, or with IN, must return exactly one column.' };
    if (/do not have the same number of result columns/i.test(m)) return { title: 'UNION parts have different column counts', detail: 'Every SELECT joined by UNION / INTERSECT / EXCEPT must return the same number of columns, in the same order.' };
    if ((r = /no such function: (.+)$/i.exec(m))) return { title: 'Function ' + r[1] + ' is not available', detail: 'This visualizer runs on SQLite with many MySQL, PostgreSQL and SQL Server functions added. ' + r[1] + ' is not one of them. Check the spelling, or see the function list in the Help panel.' };
    if ((r = /wrong number of arguments to function (.+)$/i.exec(m))) return { title: 'Wrong number of arguments to ' + r[1], detail: 'The function was called with too many or too few values. Check the commas inside its brackets.' };
    if (/incomplete input/i.test(m)) return { title: 'The query is incomplete', detail: 'Something is not closed: a bracket, a quote or a CASE without END.' };
    if ((r = /near "(.+)": syntax error/i.exec(m))) return { title: 'Syntax error near "' + r[1] + '"', detail: 'The database could not read the query at "' + r[1] + '". Common causes: a missing or extra comma, a missing bracket, a keyword spelled wrong, or clauses in the wrong order (the written order is SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT).', near: r[1] };
    if (/no tables specified/i.test(m)) return { title: 'SELECT * without FROM', detail: 'SELECT * needs a table to read from.' };
    if ((r = /(\d+) values for (\d+) columns/i.exec(m))) return { title: 'Column count mismatch', detail: 'The statement gives ' + r[1] + ' values for ' + r[2] + ' columns.' };
    if (/UNIQUE constraint failed/i.test(m)) return { title: 'Duplicate key', detail: m };
    if (/NOT NULL constraint failed/i.test(m)) return { title: 'Missing required value', detail: m };
    return { title: 'The database returned an error', detail: m };
  }

  /* ================= analysis ================= */
  const STAGES = [
    { k: 'from', n: 'FROM', d: 'pick the tables' },
    { k: 'join', n: 'JOIN … ON', d: 'combine tables' },
    { k: 'where', n: 'WHERE', d: 'filter rows' },
    { k: 'group', n: 'GROUP BY', d: 'make groups' },
    { k: 'agg', n: 'Aggregates', d: 'COUNT, SUM, … per group' },
    { k: 'having', n: 'HAVING', d: 'filter groups' },
    { k: 'window', n: 'Window (OVER)', d: 'rank / running totals' },
    { k: 'qualify', n: 'QUALIFY', d: 'filter after window' },
    { k: 'select', n: 'SELECT', d: 'pick & compute columns' },
    { k: 'distinct', n: 'DISTINCT', d: 'remove duplicates' },
    { k: 'order', n: 'ORDER BY', d: 'sort' },
    { k: 'limit', n: 'LIMIT / OFFSET', d: 'keep first n rows' }
  ];

  function rewriteQualifyNode(node, engine, ctePrefix) {
    if (!node) return null;
    if (node.kind === 'with') {
      const ctes = node.ctes.map(c => {
        const sub = rewriteQualifyNode(c.node, engine, ctePrefix);
        return sub ? (qid(c.name) + (c.colsText ? ' (' + c.colsText + ')' : '') + ' AS (' + sub + ')') : c.defText;
      });
      const pre = 'WITH ' + (node.recursive ? 'RECURSIVE ' : '') + ctes.join(', ') + ' ';
      const mainSql = rewriteQualifyNode(node.main, engine, pre) || node.main.text;
      return pre + mainSql;
    }
    if (node.kind === 'compound') {
      const parts = node.parts.map((p, i) => {
        const r = rewriteQualifyNode(p, engine, ctePrefix);
        return r ? '(' + r + ')' : p.text;
      });
      if (node.parts.every((p, i) => parts[i] === p.text)) return null;
      let s = parts[0];
      for (let i = 0; i < node.ops.length; i++) s += ' ' + node.ops[i] + ' ' + parts[i + 1];
      if (node.orderBy) s += ' ORDER BY ' + node.orderBy.map(o => o.text).join(', ');
      if (node.limit) s += ' ' + node.limit.text;
      return s;
    }
    if (node.kind !== 'select' || !node.qualify) return null;
    const qWins = winCalls(node.qualify.text);
    let qExpr = node.qualify.text;
    qWins.forEach((w, i) => { qExpr = qExpr.replace(w.text, '"__qw' + i + '"'); });
    const innerFrom = (node.from ? ' FROM ' + node.from.text : '') +
      (node.where ? ' WHERE ' + node.where.text : '') +
      (node.groupC ? ' GROUP BY ' + node.groupC.text : '') +
      (node.having ? ' HAVING ' + node.having.text : '') +
      (node.windowC ? ' WINDOW ' + node.windowC.text : '');
    const innerProj = node.items.map(it => it.text).concat(qWins.map((w, i) => w.text + ' AS "__qw' + i + '"')).join(', ');
    let outerProj = '*';
    if (qWins.length) {
      if (node.items.some(i => i.star)) {
        const cols = engine.columns((ctePrefix || '') + 'SELECT ' + node.items.map(it => it.text).join(', ') + innerFrom);
        outerProj = cols && cols.length ? cols.map(qid).join(', ') : '*';
      } else {
        outerProj = node.items.map(it => qid(it.alias || it.name)).join(', ');
      }
    }
    return 'SELECT ' + (node.distinct ? 'DISTINCT ' : '') + outerProj +
      ' FROM (SELECT ' + innerProj + innerFrom + ') AS __qbase WHERE (' + qExpr + ')' +
      (node.orderBy ? ' ORDER BY ' + node.orderBy.map(o => o.text).join(', ') : '') +
      (node.limit ? ' ' + node.limit.text : '');
  }

  function analyze(text, engine, opts) {
    opts = opts || {};
    engine.notes = new Set();
    const out = { statements: [], used: new Set(), findings: [], parseError: null, text };
    let stmts;
    try { stmts = splitStatements(text); } catch (e) { out.parseError = { msg: e.message, pos: e.pos }; return out; }
    if (!stmts.length) { out.parseError = { msg: 'Type a query first.', pos: 0 }; return out; }
    if (stmts.length > 12) stmts = stmts.slice(0, 12);
    let uid = 0;
    stmts.forEach(st => {
      const S = { text: st.text, off: st.off, findings: [], blocks: [] };
      out.statements.push(S);
      let node;
      try { node = parseQuery(st.text, st.off); } catch (e) {
        S.parseError = { msg: e.message, pos: e.pos };
        const r = engine.run(st.text); if (r.error) S.error = explainError(r.error); return;
      }
      S.node = node;
      const ctx = { engine, ctes: [], recursive: false, used: out.used, findings: S.findings, uid: () => ++uid, depth: 0, tableNames: engine.tableNames() };
      if (node.kind === 'dml') { S.dml = buildDML(node, ctx); return; }
      if (node.kind === 'other') { const r = engine.run(st.text); S.other = r; if (r.error) S.error = explainError(r.error); return; }
      const execSql = rewriteQualifyNode(node, engine, '') || st.text;
      const full = engine.run(execSql);
      S.result = full;
      if (full.error) S.error = explainError(full.error, { sql: st.text });
      S.root = buildQuery(node, ctx, 'Your query', 'main');
      lintStatement(node, ctx, S);
    });
    out.notes = [...engine.notes];
    out.statements.forEach(s => s.findings.forEach(f => out.findings.push(f)));
    return out;
  }

  const prefixOf = ctx => ctx.ctes.length ? 'WITH ' + (ctx.recursive ? 'RECURSIVE ' : '') + ctx.ctes.join(', ') + ' ' : '';
  function addFinding(ctx, f) { if (!ctx.findings.some(x => x.id === f.id && x.where === f.where)) ctx.findings.push(f); }

  function buildQuery(node, ctx, title, kind) {
    if (node.kind === 'with') return buildWith(node, ctx, title, kind);
    if (node.kind === 'compound') return buildCompound(node, ctx, title, kind);
    if (node.kind === 'values') { const r = ctx.engine.run(prefixOf(ctx) + node.text); return { id: ctx.uid(), kind, title, sql: node.text, steps: [{ stage: 'select', title: 'VALUES', explain: ['VALUES builds rows directly from the values you typed.'], view: { type: 'table', data: r } }], result: r, children: [] }; }
    return buildSelect(node, ctx, title, kind);
  }

  function selfReferences(node, name) { return toks(node.text).some(t => (t.t === 'w' || t.t === 'qid') && unq(t.v).toUpperCase() === name.toUpperCase()); }

  function buildWith(node, ctx, title, kind) {
    const B = { id: ctx.uid(), kind: 'with', title, sql: node.text, ctes: [], children: [], steps: [] };
    const base = ctx.ctes.slice(), rec = ctx.recursive || node.recursive;
    const defs = [];
    node.ctes.forEach((c, i) => {
      const c2 = Object.assign({}, ctx, { ctes: base.concat(defs), recursive: rec, depth: ctx.depth + 1 });
      let blk;
      if (selfReferences(c.node, c.name) && c.node.kind === 'compound') blk = buildRecursive(c, c2);
      else blk = buildQuery(c.node, c2, 'Temporary table “' + c.name + '”', 'cte');
      blk.cteName = c.name; blk.cteCols = c.colsText; blk.cteSpan = { s: c.s, e: c.e }; blk.cteIndex = i + 1;
      ctx.used.add('cte');
      B.ctes.push(blk);
      defs.push(c.defText);
    });
    // unused CTE check
    node.ctes.forEach((c, i) => {
      const later = node.ctes.slice(i + 1).map(x => x.bodyText).join(' ') + ' ' + node.main.text;
      if (!toks(later).some(t => (t.t === 'w' || t.t === 'qid') && unq(t.v).toUpperCase() === c.name.toUpperCase()))
        addFinding(ctx, { id: 'unused-cte', sev: 'info', where: c.name, title: 'CTE “' + c.name + '” is never used', detail: 'It is defined but nothing after it reads from it, so it only adds noise.', fix: 'Remove it, or use it in the main query.' });
    });
    const cm = Object.assign({}, ctx, { ctes: base.concat(defs), recursive: rec });
    B.main = buildQuery(node.main, cm, 'Main query (uses the temporary tables above)', 'main');
    B.result = B.main.result;
    return B;
  }

  function buildRecursive(c, ctx) {
    const E = ctx.engine, P = prefixOf(ctx), node = c.node;
    const B = { id: ctx.uid(), kind: 'cte', recursive: true, title: 'Recursive temporary table “' + c.name + '”', sql: c.bodyText, steps: [], children: [] };
    ctx.used.add('recursive');
    const anchor = node.parts[0], recPart = node.parts.slice(1);
    const iters = [];
    const a = E.run(P + anchor.text);
    if (a.error) { B.error = explainError(a.error); return B; }
    iters.push(a);
    const tmp = '__viz_rec_prev';
    const names = c.colsText ? splitTop(c.colsText, 0).map(x => unq(x.text)) : a.cols.slice();
    let prevRows = a;
    for (let k = 1; k <= 12; k++) {
      E.write('DROP TABLE IF EXISTS temp.' + tmp);
      const cols = names.map(qid).join(', ');
      if (!prevRows.rows.length) break;
      E.write('CREATE TEMP TABLE ' + tmp + ' (' + cols + ')');
      prevRows.rows.forEach(r => E.write('INSERT INTO temp.' + tmp + ' VALUES (' + r.map(v => v == null ? 'NULL' : typeof v === 'number' ? v : "'" + String(v).replace(/'/g, "''") + "'").join(', ') + ')'));
      const selfDef = qid(c.name) + (c.colsText ? ' (' + c.colsText + ')' : '') + ' AS (SELECT * FROM temp.' + tmp + ')';
      const pre = 'WITH ' + ctx.ctes.concat([selfDef]).join(', ') + ' ';
      const r = E.run(pre + recPart.map(p => p.text).join(' UNION ALL '));
      if (r.error) { B.iterError = explainError(r.error); break; }
      r.cols = names.slice(0, r.cols.length);
      if (!r.rows.length) { iters.push(r); break; }
      iters.push(r); prevRows = r;
    }
    E.write('DROP TABLE IF EXISTS temp.' + tmp);
    const full = E.run('WITH RECURSIVE ' + ctx.ctes.concat([c.defText]).join(', ') + ' SELECT * FROM ' + qid(c.name));
    B.steps.push({ stage: 'from', title: 'Seed rows (anchor part)', clause: anchor.text, explain: ['A recursive CTE starts from the first SELECT (the anchor). It runs once and gives the starting rows.'], view: { type: 'table', data: iters[0] } });
    iters.slice(1).forEach((r, i) => B.steps.push({ stage: 'join', title: 'Round ' + (i + 1) + (r.rows.length ? '' : ' (no new rows, so it stops)'), clause: recPart.map(p => p.text).join(' UNION ALL '), explain: [r.rows.length ? 'The recursive part runs again, reading only the rows produced in the previous round, and produces ' + r.total + ' new row(s).' : 'The recursive part produced no new rows, so the recursion stops.'], view: { type: 'table', data: r } }));
    B.steps.push({ stage: 'select', title: 'All rounds stacked together', explain: ['The final temporary table is every round stacked (UNION ALL), seed rows first.'], view: { type: 'table', data: full } });
    B.result = full;
    return B;
  }

  function buildCompound(node, ctx, title, kind) {
    const E = ctx.engine, P = prefixOf(ctx);
    const B = { id: ctx.uid(), kind, title, sql: node.text, steps: [], children: [] };
    ctx.used.add('union');
    node.parts.forEach((p, i) => { const blk = buildQuery(p, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Part ' + (i + 1) + ' of ' + node.ops.map(o => o).join(' / '), 'part'); B.children.push(blk); });
    const core = E.run(P + node.coreText);
    const parts = B.children.map(b => b.result || { cols: [], rows: [] });
    const op = node.ops[0], same = node.ops.every(o => o === op);
    const explain = [];
    const opExplain = { 'UNION': 'UNION stacks the rows of both parts, then removes duplicate rows.', 'UNION ALL': 'UNION ALL stacks the rows of both parts and keeps every row, duplicates included. It is faster than UNION.', 'INTERSECT': 'INTERSECT keeps only rows that appear in both parts.', 'EXCEPT': 'EXCEPT keeps rows of the first part that do not appear in the second part (MINUS in Oracle).', 'INTERSECT ALL': 'INTERSECT ALL keeps common rows including duplicates.', 'EXCEPT ALL': 'EXCEPT ALL is like EXCEPT but counts duplicates.' };
    node.ops.forEach(o => explain.push(opExplain[o] || o));
    explain.push('Columns are matched by position, not by name. The column names come from the first part.');
    B.steps.push({ stage: 'combine', title: node.ops.join(' / '), explain, view: { type: 'combine', parts, ops: node.ops, result: core, same } });
    if (node.orderBy) {
      ctx.used.add('order');
      const ord = E.run(P + node.coreText + ' ORDER BY ' + node.orderBy.map(o => o.text).join(', '));
      B.steps.push({ stage: 'order', title: 'ORDER BY ' + node.orderBy.map(o => o.text).join(', '), explain: ['Sorts the combined result.'], view: { type: 'order', data: ord, keys: node.orderBy.map(o => ({ col: colIndexFor(o.expr, ord.cols || [], []), dir: o.dir })) } });
    }
    if (node.limit) {
      ctx.used.add('limit');
      const base = E.run(P + node.coreText + (node.orderBy ? ' ORDER BY ' + node.orderBy.map(o => o.text).join(', ') : ''));
      B.steps.push(limitStep(node.limit, base, !!node.orderBy));
    }
    B.result = E.run(P + node.text);
    return B;
  }

  function colIndexFor(expr, cols, items) {
    const t = toks(expr);
    if (t.length === 1 && t[0].t === 'num') return (+t[0].v) - 1;
    const li = lastIdent(expr);
    const it = items.findIndex(x => x.alias && x.alias.toUpperCase() === unq(expr).toUpperCase());
    if (it >= 0) return it;
    const n = norm(expr); const it2 = items.findIndex(x => norm(x.expr) === n);
    if (it2 >= 0) return it2;
    if (isSimpleCol(expr)) return cols.findIndex(c => String(c).toUpperCase() === li);
    return -1;
  }

  function limitStep(lim, base, ordered) {
    const off = lim.offset || 0, cnt = lim.count;
    const ex = [cnt == null ? 'OFFSET skips the first ' + off + ' row(s) and keeps the rest. It runs last, after sorting.' : 'LIMIT keeps only the first ' + cnt + ' row(s)' + (off ? ', after skipping ' + off + ' row(s) because of OFFSET' : '') + '. It runs last, after sorting.'];
    if (lim.mysqlComma) ex.push('MySQL form LIMIT ' + off + ', ' + cnt + ' means: skip ' + off + ', then take ' + cnt + '.');
    if (!ordered) ex.push('There is no ORDER BY, so which rows count as "first" is not guaranteed. The database may return a different set next time.');
    return { stage: 'limit', title: lim.text || 'LIMIT', explain: ex, view: { type: 'limit', data: base, from: off, to: cnt == null ? Infinity : off + cnt } };
  }

  function buildSelect(node, ctx, title, kind) {
    const E = ctx.engine, P = prefixOf(ctx), R = sql => E.run(P + sql);
    const B = { id: ctx.uid(), kind, title, sql: node.text, steps: [], children: [], node };
    const items = node.items;
    const result = R(node.qualify ? (rewriteQualifyNode(node, E, P) || node.text) : node.text);
    B.result = result;
    if (result.error) B.error = explainError(result.error, { sql: node.text });
    const F = node.from, srcs = F ? F.sources : [];
    const cteNames = new Set(ctx.ctes.map(d => unq(toks(d)[0].v).toUpperCase()));
    // ---- sources
    srcs.forEach((s, i) => {
      if (s.kind === 'sub') {
        const blk = buildQuery(s.node, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Subquery in FROM' + (s.alias ? ' → becomes table “' + s.alias + '”' : ''), 'from-sub');
        blk.asName = s.alias; s.block = blk; B.children.push(blk); ctx.used.add('subquery');
        if (!s.alias) addFinding(ctx, { id: 'derived-alias', sev: 'warn', where: B.title, title: 'Subquery in FROM has no alias', detail: 'MySQL and PostgreSQL require a name for every subquery in FROM, for example (SELECT ...) AS t. Without it MySQL fails with error 1248 "Every derived table must have its own alias".', fix: 'Add a name after the closing bracket: ) AS t' });
      }
      s.isCte = s.kind === 'table' && cteNames.has(String(s.name).toUpperCase());
      s.cols = E.columns(P + 'SELECT * FROM ' + s.srcText) || [];
      s.qualSql = s.qualSql || (s.kind === 'sub' ? null : s.srcText);
    });
    const colsOf = (upto) => { const L = []; srcs.slice(0, upto + 1).forEach(s => s.cols.forEach(c => L.push({ sql: (s.qualSql ? s.qualSql + '.' : '') + qid(c), label: (s.qual ? s.qual + '.' : '') + c, src: s }))); return L; };
    const allCols = srcs.length ? colsOf(srcs.length - 1) : [];
    const qualSel = cols => cols.map(c => c.sql + ' AS ' + qid(c.label)).join(', ');
    const wrap = (s, i) => '(SELECT *, row_number() OVER () AS "__r' + i + '" FROM ' + s.srcText + (s.kind === 'sub' ? ' AS __x' : '') + ') AS ' + (s.qualSql || '__s' + i);
    const fromUpTo = k => srcs.slice(0, k + 1).map((s, i) => (i ? (s.joinType === 'COMMA' ? ', ' : ' ' + s.joinKw + ' ') : '') + wrap(s, i) + (s.on ? ' ON ' + s.on : '') + (s.using ? ' USING (' + s.using + ')' : '')).join('');
    const rnSel = k => srcs.slice(0, k + 1).map((s, i) => (s.qualSql || '__s' + i) + '."__r' + i + '" AS ' + qid('#' + (s.qual || 'sub' + i))).join(', ');
    const FROM = F ? ' FROM ' + F.text : '';
    const WHERE = node.where ? ' WHERE ' + node.where.text : '';
    const GROUP = node.groupBy ? ' GROUP BY ' + node.groupC.text : '';
    const HAVING = node.having ? ' HAVING ' + node.having.text : '';
    const WIN = node.windowC ? ' WINDOW ' + node.windowC.text : '';

    // FROM step
    if (srcs.length) {
      ctx.used.add('from');
      const s0 = srcs[0];
      const d0 = R('SELECT ' + rnSel(0) + (s0.cols.length ? ', ' + qualSel(colsOf(0)) : '') + ' FROM ' + fromUpTo(0));
      const ex = [];
      if (s0.kind === 'sub') ex.push('Start from the result of the subquery' + (s0.alias ? ', named “' + s0.alias + '”' : '') + ' (built above). It behaves like a temporary table.');
      else if (s0.isCte) ex.push('Start from the temporary table “' + s0.name + '” that the WITH block built above.');
      else ex.push('Start with every row of the table “' + s0.name + '”' + (s0.alias && s0.alias !== s0.name ? ', nicknamed “' + s0.alias + '” (alias)' : '') + '.');
      ex.push('Nothing is filtered yet: the database reads the whole table first, then each following step reduces or reshapes it.');
      B.steps.push({ stage: 'from', title: 'FROM ' + (s0.kind === 'sub' ? '(subquery)' : s0.srcText) + (s0.alias ? ' AS ' + s0.alias : ''), clause: 'FROM ' + s0.text, span: { s: node.fromC.kwS, e: s0.e }, explain: ex, view: { type: 'table', data: d0, hideHash: false } });
      let prev = d0;
      for (let k = 1; k < srcs.length; k++) {
        const s = srcs[k];
        ctx.used.add('join');
        const res = R('SELECT ' + rnSel(k) + ', ' + qualSel(colsOf(k)) + ' FROM ' + fromUpTo(k));
        const right = R('SELECT ' + '"__r' + k + '" AS ' + qid('#' + (s.qual || 'sub' + k)) + (s.cols.length ? ', ' + s.cols.map(c => qid(c) + ' AS ' + qid((s.qual ? s.qual + '.' : '') + c)).join(', ') : '') + ' FROM ' + wrap(s, k));
        const step = joinStep(s, k, prev, right, res, srcs);
        step.span = { s: s.s, e: s.e };
        B.steps.push(step);
        if (!res.error) {
          const maxFan = step.view.stats ? step.view.stats.maxFan : 1;
          if (maxFan > 1 && items.some(it => /\b(SUM|COUNT|AVG)\s*\(/i.test(it.expr))) addFinding(ctx, { id: 'fanout', sev: 'warn', where: B.title, title: 'The join repeats rows, which can inflate SUM / COUNT / AVG', detail: 'One row on the left matched up to ' + maxFan + ' rows of “' + (s.qual || s.name) + '”, so it appears ' + maxFan + ' times after the join. Aggregates then count it ' + maxFan + ' times.', fix: 'Aggregate the right table first (in a CTE or subquery), or use COUNT(DISTINCT ...) where that is what you mean.' });
          if (s.joinType === 'CROSS' || (s.joinType === 'COMMA' && !(node.where && srcs.slice(0, k).some(p => p.qual && new RegExp('\\b' + escRe(p.qual) + '\\.', 'i').test(node.where.text)) && s.qual && new RegExp('\\b' + escRe(s.qual) + '\\.', 'i').test(node.where.text))))
            addFinding(ctx, { id: 'cartesian', sev: s.joinType === 'CROSS' ? 'info' : 'warn', where: B.title, title: 'Every row is paired with every row (cartesian product)', detail: 'Joining “' + (s.qual || s.name) + '” without a matching condition gives left rows × right rows = ' + res.total + ' rows.', fix: 'If that was not intended, add JOIN ... ON with the matching columns.' });
          if (!s.on && !s.using && !s.natural && s.joinType !== 'CROSS' && s.joinType !== 'COMMA') addFinding(ctx, { id: 'join-no-on', sev: 'warn', where: B.title, title: 'JOIN without ON', detail: 'JOIN “' + (s.qual || s.name) + '” has no ON condition, so every row is paired with every row. MySQL accepts this, PostgreSQL rejects it.', fix: 'Add ON left.key = right.key.' });
        }
        prev = res;
      }
    } else {
      B.steps.push({ stage: 'from', title: 'No FROM', explain: ['There is no table: the SELECT computes one row from the values in the query.'], view: null });
    }

    // WHERE
    let whereRows = null;
    if (node.where) {
      ctx.used.add('where');
      const W = node.where.text;
      const parts = splitBool(W);
      const subs = findSubqueries(W, node.where.s);
      const subCols = [];
      subs.forEach((sq, j) => {
        const sb = subqueryBlock(sq, ctx, B, 'WHERE', j, allCols);
        if (sb.correlated && sq.kind === 'scalar') subCols.push({ sql: '(' + sq.inner + ')', label: 'subquery ' + (j + 1) + ' value (per row)' });
      });
      const condCols = parts.parts.length > 1 ? parts.parts.map(c => ({ label: c })) : [];
      const caseOf = c => 'CASE WHEN (' + c + ') THEN 1 WHEN NOT (' + c + ') THEN 0 END';
      const mk = rs => { const fx = c => rs ? substituteAliases(c, items) : c; return 'SELECT ' + [qualSel(allCols), ...condCols.map((c, j) => caseOf(fx(c.label)) + ' AS "__c' + j + '"'), ...subCols.map((c, j) => c.sql + ' AS "__q' + j + '"'), caseOf(fx(W)) + ' AS "__keep"'].filter(Boolean).join(', ') + FROM; };
      let d = R(mk(false)); let aliasNote = false;
      if (d.error && /no such column/i.test(d.error)) { const d2 = R(mk(true)); if (!d2.error) { d = d2; aliasNote = true; } }
      whereRows = d;
      const ex = ['WHERE checks the condition on every row, one row at a time, and keeps only the rows where it is TRUE.', 'Rows where the condition is FALSE are removed. Rows where it is UNKNOWN (because a value is NULL) are also removed.'];
      if (parts.op) ex.push('The condition has ' + parts.parts.length + ' parts joined by ' + parts.op + '. Each part is shown as its own column: ✓ true, ✗ false, ? unknown (NULL). ' + (parts.op === 'AND' ? 'With AND, a row needs ✓ in every part.' : 'With OR, one ✓ is enough.'));
      if (aliasNote) { ex.push('This WHERE uses a SELECT alias. SQLite allows that, but MySQL, PostgreSQL and SQL Server do not: WHERE runs before SELECT creates the alias.'); addFinding(ctx, { id: 'alias-where', sev: 'warn', where: B.title, title: 'WHERE uses a column alias from SELECT', detail: 'WHERE runs before SELECT, so in MySQL / PostgreSQL / SQL Server the alias does not exist yet (MySQL error 1054 "Unknown column").', fix: 'Repeat the expression in WHERE, or compute it in a CTE/subquery and filter outside.' }); }
      B.steps.push({ stage: 'where', title: 'WHERE ' + W, clause: 'WHERE ' + W, span: { s: node.whereC.kwS, e: node.whereC.e }, explain: ex, view: { type: 'where', data: d, nCond: condCols.length, nSub: subCols.length, condLabels: condCols.map(c => c.label), subLabels: subCols.map(c => c.label) } });
    }

    // GROUPING
    const aggItems = [];
    const addAggs = text => aggCalls(text).forEach(c => { if (!aggItems.some(a => norm(a.text) === norm(c.text))) aggItems.push(c); });
    items.forEach(it => addAggs(it.expr)); if (node.having) addAggs(node.having.text); if (node.orderBy) node.orderBy.forEach(o => addAggs(o.expr));
    const grouped = !!node.groupBy || !!node.having || aggItems.length > 0;
    let keyExprs = [];
    if (node.groupBy) {
      keyExprs = node.groupBy.map(g => { const t = toks(g.text); if (t.length === 1 && t[0].t === 'num' && items[+t[0].v - 1]) return items[+t[0].v - 1].expr; return g.text; });
    }
    const keySel = (resolve) => keyExprs.map((k, i) => (resolve ? substituteAliases(k, items) : k) + ' AS ' + qid('group key: ' + node.groupBy[i].text)).join(', ');
    const tryBoth = (fn) => { let d = R(fn(false)); if (d.error && /no such column/i.test(d.error)) { const d2 = R(fn(true)); if (!d2.error) return d2; } return d; };
    if (node.groupBy) {
      ctx.used.add('group');
      const d = tryBoth(rs => 'SELECT ' + keySel(rs) + (allCols.length ? ', ' + qualSel(allCols) : '') + FROM + WHERE + ' ORDER BY ' + keyExprs.map(k => rs ? substituteAliases(k, items) : k).join(', '));
      const ex = ['GROUP BY ' + node.groupC.text + ' sorts the rows into piles: rows with the same value' + (keyExprs.length > 1 ? 's in all of ' + node.groupC.text : '') + ' go into the same pile. Each colour below is one pile (group).', 'Rows are not removed here. In the next step each pile is squashed into a single row.'];
      if (d.rows && d.rows.some(r => r.slice(0, keyExprs.length).some(v => v == null))) ex.push('NULL values in a group key form their own group (all NULLs together).');
      B.steps.push({ stage: 'group', title: 'GROUP BY ' + node.groupC.text, clause: 'GROUP BY ' + node.groupC.text, span: { s: node.groupC.kwS, e: node.groupC.e }, explain: ex, view: { type: 'group', data: d, nKeys: keyExprs.length } });
    }
    if (grouped) {
      ctx.used.add('agg');
      const aggSel = aggItems.map(a => a.text + ' AS ' + qid(a.text)).join(', ');
      const gBy = rs => node.groupBy ? ' GROUP BY ' + keyExprs.map(k => rs ? substituteAliases(k, items) : k).join(', ') : '';
      const d = tryBoth(rs => 'SELECT ' + [node.groupBy ? keySel(rs) : '', 'COUNT(*) AS "rows in group"', aggSel].filter(Boolean).join(', ') + FROM + WHERE + gBy(rs) + (node.groupBy ? ' ORDER BY ' + keyExprs.map(k => rs ? substituteAliases(k, items) : k).join(', ') : ''));
      const ex = [node.groupBy ? 'Each pile becomes exactly one row. The aggregate functions are computed for each pile:' : 'There is no GROUP BY, but the query uses aggregate functions, so the whole table is treated as one single group and the result has one row:'];
      aggItems.forEach(a => ex.push(aggExplain(a)));
      if (!aggItems.length) ex.push('No aggregate functions are used; "rows in group" shows how many rows were in each pile.');
      // NULL notes for COUNT(col)/AVG(col)
      aggItems.forEach(a => {
        if (a.argList.length === 1 && a.argList[0] !== '*' && /^(COUNT|AVG|SUM|MIN|MAX)$/.test(a.fn)) {
          const arg = a.argList[0].replace(/^DISTINCT\s+/i, '');
          const nn = R('SELECT COUNT(*) - COUNT(' + arg + ') FROM ' + (F ? F.text : '(SELECT 1)') + WHERE);
          if (nn.rows && nn.rows[0] && nn.rows[0][0] > 0) {
            ex.push('Note: ' + nn.rows[0][0] + ' row(s) have NULL in ' + arg + '. ' + a.fn + '(' + arg + ') ignores them' + (a.fn === 'COUNT' ? ', so it can be smaller than COUNT(*).' : a.fn === 'AVG' ? ', so the average is over the non-NULL rows only.' : '.'));
            if (a.fn === 'COUNT') addFinding(ctx, { id: 'count-col-vs-star', sev: 'info', where: B.title, title: 'COUNT(' + arg + ') skips ' + nn.rows[0][0] + ' NULL row(s)', detail: 'COUNT(' + arg + ') only counts rows where ' + arg + ' is not NULL, while COUNT(*) counts every row in the group.', fix: 'Use COUNT(*) if you want total rows in each group, or keep COUNT(' + arg + ') if skipping NULLs is intentional.' });
          }
        }
      });
      // Attach per-group raw values for interactive formula breakdown
      let breakdown = null;
      const bdAggs = aggItems.filter(a => a.argList.length === 1 && a.argList[0] !== '*' && /^(SUM|AVG|COUNT|MIN|MAX)$/.test(a.fn)).slice(0, 5);
      if (bdAggs.length) {
        const bdCols = bdAggs.map((a, idx) => {
          const isDist = /^DISTINCT\s+/i.test(a.argList[0]);
          const arg = a.argList[0].replace(/^DISTINCT\s+/i, '');
          return 'GROUP_CONCAT(' + (isDist ? 'DISTINCT ' : '') + 'CASE WHEN (' + arg + ') IS NULL THEN \'∅\' ELSE (' + arg + ') END, \' ||| \') AS "__bd' + idx + '"';
        });
        const bdRes = tryBoth(rs => 'SELECT ' + bdCols.join(', ') + FROM + WHERE + gBy(rs) + (node.groupBy ? ' ORDER BY ' + keyExprs.map(k => rs ? substituteAliases(k, items) : k).join(', ') : ''));
        if (!bdRes.error && bdRes.rows) {
          breakdown = {
            items: bdAggs.map(a => ({ text: a.text, fn: a.fn, col: a.text })),
            rows: bdRes.rows
          };
        }
      }
      B.steps.push({ stage: 'agg', title: node.groupBy ? 'Squash each group into one row' : 'Whole table as one group', explain: ex, view: { type: 'agg', data: d, nKeys: node.groupBy ? keyExprs.length : 0, breakdown } });
      // non-aggregated columns check
      checkGroupColumns(node, ctx, B, keyExprs, srcs, FROM, WHERE, GROUP, R);
    }
    if (node.having) {
      ctx.used.add('having');
      const H = node.having.text, parts = splitBool(H);
      const subs = findSubqueries(H, node.having.s), subCols = [];
      subs.forEach((sq, j) => { const sb = subqueryBlock(sq, ctx, B, 'HAVING', j, allCols, { grouped: true, FROM, WHERE, GROUP }); if (sb.correlated && sq.kind === 'scalar') subCols.push({ sql: '(' + sq.inner + ')', label: 'subquery ' + (j + 1) + ' value (per group)' }); });
      const mk = rs => { const h = rs ? substituteAliases(H, items) : H; const gBy = node.groupBy ? ' GROUP BY ' + keyExprs.map(k => rs ? substituteAliases(k, items) : k).join(', ') : ''; const cs = parts.parts.length > 1 ? parts.parts.map((c, j) => { const cc = rs ? substituteAliases(c, items) : c; return 'CASE WHEN (' + cc + ') THEN 1 WHEN NOT (' + cc + ') THEN 0 END AS "__c' + j + '"'; }) : [];
        return 'SELECT ' + [node.groupBy ? keySel(rs) : '', 'COUNT(*) AS "rows in group"', ...aggItems.map(a => a.text + ' AS ' + qid(a.text)), ...cs, ...subCols.map((c, j) => c.sql + ' AS "__q' + j + '"'), 'CASE WHEN (' + h + ') THEN 1 WHEN NOT (' + h + ') THEN 0 END AS "__keep"'].filter(Boolean).join(', ') + FROM + WHERE + gBy + (node.groupBy ? ' ORDER BY ' + keyExprs.map(k => rs ? substituteAliases(k, items) : k).join(', ') : ''); };
      const d = tryBoth(mk);
      const ex = ['HAVING is like WHERE, but for groups: it checks the condition on each squashed group row and keeps the groups where it is TRUE.', 'It can use aggregates such as COUNT(*) or MAX(x), because they exist now. WHERE cannot, because it runs before grouping.'];
      if (parts.op) ex.push('Each part of the condition is shown as its own column (✓ / ✗ / ?).');
      if (subCols.length) ex.push('The subquery is re-run for every group, using that group\'s values. Its result is shown in the column “subquery … value”.');
      B.steps.push({ stage: 'having', title: 'HAVING ' + H, clause: 'HAVING ' + H, span: { s: node.havingC.kwS, e: node.havingC.e }, explain: ex, view: { type: 'having', data: d, nKeys: node.groupBy ? keyExprs.length : 0, nCond: parts.parts.length > 1 ? parts.parts.length : 0, condLabels: parts.parts.length > 1 ? parts.parts : [], nSub: subCols.length, subLabels: subCols.map(c => c.label) } });
      parts.parts.forEach(c => { if (!hasAgg(c) && !findSubqueries(c, 0).length) addFinding(ctx, { id: 'having-no-agg', sev: 'info', where: B.title, title: 'HAVING condition without an aggregate: ' + c, detail: 'This condition does not use COUNT/SUM/MAX…, so it could run earlier in WHERE. That filters rows before grouping, which is usually faster and clearer.', fix: 'Move "' + c + '" to WHERE.' }); });
    }

    // WINDOW functions
    const wins = []; items.forEach(it => winCalls(it.expr).forEach(c => wins.push(Object.assign(c, { item: it })))); if (node.orderBy) node.orderBy.forEach(o => winCalls(o.expr).forEach(c => wins.push(c)));
    const qualWins = node.qualify ? winCalls(node.qualify.text) : [];
    qualWins.forEach(c => wins.push(c));
    if (wins.length) {
      ctx.used.add('window');
      const specs = new Map();
      wins.forEach(w => { const sp = parseSpec(w.namedWindow ? (node.windowDefs[w.namedWindow] || '') : w.specText, node.windowDefs); w.spec = sp; const key = norm(sp.partition.join(',')) + '|' + norm(sp.order.map(o => o.expr + ' ' + o.dir).join(',')); if (!specs.has(key)) specs.set(key, []); specs.get(key).push(w); });
      specs.forEach(ws => {
        const sp = ws[0].spec;
        const ctxCols = grouped ? items.filter(it => !it.star && !winCalls(it.expr).length).map(it => it.expr + ' AS ' + qid(it.name)) : (allCols.length ? [qualSel(allCols)] : []);
        const ordBy = [...sp.partition, ...sp.order.map(o => o.expr + ' ' + o.dir)].join(', ');
        const sql = 'SELECT ' + [...sp.partition.map((p, i) => p + ' AS "__p' + i + '"'), ...sp.order.map((o, i) => o.expr + ' AS "__o' + i + '"'), ...ctxCols, ...ws.map((w, i) => w.text + ' AS "__w' + i + '"')].join(', ') + FROM + WHERE + GROUP + HAVING + WIN + (ordBy ? ' ORDER BY ' + ordBy : '');
        const d = R(sql);
        const ex = ['A window function calculates a value for each row by looking at a "window" of related rows, but unlike GROUP BY it does not squash the rows: every row stays.'];
        ex.push(sp.partition.length ? 'PARTITION BY ' + sp.partition.join(', ') + ' splits the rows into separate windows (one colour each). Each window is calculated on its own, as if it were a separate table.' : 'There is no PARTITION BY, so all rows form one single window.');
        if (sp.order.length) ex.push('ORDER BY ' + sp.order.map(o => o.expr + ' ' + o.dir).join(', ') + ' sorts the rows inside each window. Numbers like ranks, and running totals, follow this order.');
        ws.forEach(w => ex.push(windowExplain(w, sp)));
        // ties
        let ties = 0;
        if (d.rows && sp.order.length) { const np = sp.partition.length, no = sp.order.length; for (let r = 1; r < d.rows.length; r++) { const a = d.rows[r - 1], b = d.rows[r]; if (JSON.stringify(a.slice(0, np + no)) === JSON.stringify(b.slice(0, np + no))) ties++; } }
        if (ties) ex.push('Ties: ' + ties + ' row(s) have the same ORDER BY value as the row before them in the same window. RANK and DENSE_RANK give tied rows the same number; ROW_NUMBER gives them different numbers in an arbitrary order.');
        if (ties && ws.some(w => w.fn === 'ROW_NUMBER')) addFinding(ctx, { id: 'rownum-ties', sev: 'warn', where: B.title, title: 'ROW_NUMBER with ties picks a winner at random', detail: 'Some rows tie on ' + sp.order.map(o => o.expr).join(', ') + ' inside their window. ROW_NUMBER still numbers them 1, 2, …, in an arbitrary order, so filtering on = 1 silently drops tied rows and can change between runs.', fix: 'Use RANK() or DENSE_RANK() to keep ties, or add a tie-breaker column to ORDER BY (e.g. ORDER BY views DESC, page_url).' });
        if (!sp.order.length && ws.some(w => /^(ROW_NUMBER|RANK|DENSE_RANK|NTILE|LAG|LEAD|FIRST_VALUE|LAST_VALUE|NTH_VALUE|PERCENT_RANK|CUME_DIST)$/.test(w.fn))) addFinding(ctx, { id: 'window-no-order', sev: 'warn', where: B.title, title: ws[0].fn + ' without ORDER BY inside OVER()', detail: 'Ranking and LAG/LEAD need an order. Without ORDER BY the result depends on the physical order of rows, which is not guaranteed.', fix: 'Add ORDER BY inside OVER( ... ).' });
        B.steps.push({ stage: 'window', title: ws.map(w => w.text).join(' ; '), clause: ws.map(w => w.text).join('\n'), span: ws[0].item ? { s: ws[0].item.s, e: ws[0].item.e } : null, explain: ex, view: { type: 'window', data: d, nPart: sp.partition.length, nOrd: sp.order.length, nWin: ws.length, partLabels: sp.partition, ordLabels: sp.order.map(o => o.expr + (o.dir === 'DESC' ? ' ↓' : ' ↑')), winLabels: ws.map(w => w.text) } });
      });
    }

    // QUALIFY (filter after window functions)
    let qualFilterSql = null, qualProjCols = '*';
    if (node.qualify) {
      ctx.used.add('qualify');
      const Q = node.qualify.text;
      const replaceQWins = s => {
        let out = s;
        qualWins.forEach((w, i) => { out = out.replace(w.text, '"__qw' + i + '"'); });
        return out;
      };
      const qExpr = replaceQWins(Q);
      const qParts = splitBool(Q);
      const qBaseSql = 'SELECT ' + node.items.map(it => it.text).join(', ') +
        (qualWins.length ? ', ' + qualWins.map((w, i) => w.text + ' AS "__qw' + i + '"').join(', ') : '') +
        FROM + WHERE + GROUP + HAVING + WIN;
      const condCs = qParts.parts.length > 1
        ? qParts.parts.map((c, j) => 'CASE WHEN (' + replaceQWins(c) + ') THEN 1 WHEN NOT (' + replaceQWins(c) + ') THEN 0 END AS "__c' + j + '"')
        : [];
      const qd = R('SELECT ' + ['*', ...condCs, 'CASE WHEN (' + qExpr + ') THEN 1 WHEN NOT (' + qExpr + ') THEN 0 END AS "__keep"'].join(', ') + ' FROM (' + qBaseSql + ') AS __qbase');
      const qEx = [
        'QUALIFY filters rows AFTER window functions (like RANK or ROW_NUMBER) have been computed.',
        'Without QUALIFY, you would have to wrap the window query in a CTE or subquery and filter with WHERE.'
      ];
      if (qParts.op) qEx.push('Each part of the condition is shown as its own column (✓ / ✗ / ?).');
      B.steps.push({ stage: 'qualify', title: 'QUALIFY ' + Q, clause: 'QUALIFY ' + Q, span: { s: node.qualifyC.kwS, e: node.qualifyC.e }, explain: qEx, view: { type: 'where', qualify: true, data: qd, nCond: qParts.parts.length > 1 ? qParts.parts.length : 0, condLabels: qParts.parts.length > 1 ? qParts.parts : [], nSub: 0, subLabels: [] } });

      if (qualWins.length) {
        if (node.items.some(i => i.star)) {
          const cols = E.columns(P + 'SELECT ' + node.items.map(it => it.text).join(', ') + FROM + WHERE + GROUP + HAVING + WIN);
          qualProjCols = cols && cols.length ? cols.map(qid).join(', ') : '*';
        } else {
          qualProjCols = node.items.map(it => qid(it.alias || it.name)).join(', ');
        }
      }
      qualFilterSql = ' FROM (' + qBaseSql + ') AS __qbase WHERE (' + qExpr + ')';
    }

    // SELECT (projection)
    ctx.used.add('select');
    const core = qualFilterSql ? ('SELECT ' + qualProjCols + qualFilterSql) : ('SELECT ' + node.items.map(it => it.text).join(', ') + FROM + WHERE + GROUP + HAVING + WIN);
    const proj = R(core);
    const kinds = items.map(it => it.star ? 'star' : winCalls(it.expr).length ? 'window' : hasAgg(it.expr) ? 'aggregate' : findSubqueries(it.expr, 0).length ? 'subquery' : isSimpleCol(it.expr) ? 'column' : (toks(it.expr).every(t => t.t === 'num' || t.t === 'str' || isKw(t, 'NULL', 'TRUE', 'FALSE')) ? 'constant' : 'computed'));
    const selEx = ['SELECT runs late: it picks the columns to show and calculates new ones. This is the first moment the aliases (the names after AS) exist.'];
    items.forEach((it, i) => {
      const k = kinds[i];
      const label = it.alias ? '“' + it.alias + '”' : '“' + it.name + '”';
      if (k === 'star') selEx.push(it.expr + ' → all columns' + (it.expr.length > 1 ? ' of ' + it.expr.replace(/\.\*$/, '') : '') + '.');
      else if (k === 'column') selEx.push(label + ' ← column ' + it.expr + (it.alias && it.alias !== unq(toks(it.expr).pop().v) ? ', renamed to ' + it.alias : '') + '.');
      else if (k === 'aggregate') selEx.push(label + ' ← ' + it.expr + ' (aggregate, already computed per group).');
      else if (k === 'window') selEx.push(label + ' ← window function (computed in the window step).');
      else if (k === 'subquery') selEx.push(label + ' ← value returned by a subquery.');
      else if (k === 'constant') selEx.push(label + ' ← the fixed value ' + it.expr + ' on every row.');
      else selEx.push(label + ' ← calculated: ' + it.expr);
    });
    B.steps.push({ stage: 'select', title: 'SELECT ' + (items.length > 4 ? items.slice(0, 4).map(i => i.name).join(', ') + ', …' : items.map(i => i.alias || i.expr).join(', ')), clause: 'SELECT ' + node.selectC.text, span: { s: node.selectC.kwS, e: node.selectC.e }, explain: selEx, view: { type: 'select', data: proj, kinds: expandKinds(kinds, items, proj) } });
    // subqueries in SELECT list
    items.forEach((it, i) => findSubqueries(it.expr, it.s).forEach((sq, j) => subqueryBlock(sq, ctx, B, 'SELECT', j, allCols)));
    // expression breakdowns
    let nb = 0;
    items.forEach(it => {
      if (nb >= 5 || it.star) return;
      const bd = breakdown(it, grouped);
      if (!bd) return;
      const sql = 'SELECT ' + [...bd.pieces.map((p, i) => p.sql + ' AS "__a' + i + '"'), it.expr + ' AS "__res"'].join(', ') + FROM + WHERE + GROUP + HAVING + ' LIMIT 15';
      const d = R(sql); if (d.error) return;
      nb++; ctx.used.add('expr');
      B.steps.push({ stage: 'expr', title: 'How “' + it.name + '” is calculated', clause: it.expr, span: { s: it.s, e: it.e }, explain: bd.explain, view: { type: 'expr', data: d, labels: bd.pieces.map(p => p.label), mode: bd.mode, resultLabel: it.name } });
    });

    // DISTINCT
    if (node.distinct) {
      ctx.used.add('distinct');
      B.steps.push({ stage: 'distinct', title: 'DISTINCT', clause: 'SELECT DISTINCT', explain: ['DISTINCT removes rows that are exact copies of an earlier row (all selected columns equal). NULLs count as equal to each other here.', 'It looks at the selected columns only, after SELECT.'], view: { type: 'distinct', data: proj } });
      if (node.groupBy) addFinding(ctx, { id: 'distinct-group', sev: 'info', where: B.title, title: 'DISTINCT together with GROUP BY', detail: 'GROUP BY already returns one row per group, so DISTINCT is usually redundant here.', fix: 'Remove DISTINCT unless the selected columns are different from the group keys.' });
      if (B.steps.some(st => st.stage === 'join' && st.view && st.view.stats && st.view.stats.maxFan > 1)) {
        addFinding(ctx, { id: 'select-distinct-hides-fanout', sev: 'warn', where: B.title, title: 'SELECT DISTINCT after a one-to-many JOIN', detail: 'A join multiplied rows (fan-out) and DISTINCT is removing the duplicate rows. This can hide missing join keys or break aggregates.', fix: 'Filter or aggregate the right-side table in a CTE before joining, or use EXISTS instead of JOIN + DISTINCT.' });
      }
    }
    // ORDER BY
    const distinctSel = qualFilterSql
      ? ('SELECT ' + (node.distinct ? 'DISTINCT ' : '') + qualProjCols + qualFilterSql)
      : ('SELECT ' + (node.distinct ? 'DISTINCT ' : '') + node.items.map(it => it.text).join(', ') + FROM + WHERE + GROUP + HAVING + WIN);
    let ordered = null;
    if (node.orderBy) {
      ctx.used.add('order');
      const O = node.orderBy.map(o => o.text).join(', ');
      ordered = R(distinctSel + ' ORDER BY ' + O);
      const keys = node.orderBy.map(o => ({ col: colIndexFor(o.expr, ordered.cols || [], items), dir: o.dir, expr: o.expr }));
      let view = { type: 'order', data: ordered, keys };
      const missing = keys.filter(k => k.col < 0);
      if (missing.length && !node.distinct) {
        const d2 = R('SELECT ' + node.items.map(it => it.text).join(', ') + ', ' + missing.map((k, i) => substituteAliases(k.expr, items) + ' AS ' + qid('sort key: ' + k.expr)).join(', ') + FROM + WHERE + GROUP + HAVING + WIN + ' ORDER BY ' + O);
        if (!d2.error) { const base = d2.cols.length - missing.length; let m = 0; keys.forEach(k => { if (k.col < 0) k.col = base + (m++); }); view = { type: 'order', data: d2, keys, extra: missing.length }; }
      }
      const ex = ['ORDER BY sorts the final rows. It runs after SELECT, so it can use the aliases.'];
      node.orderBy.forEach(o => ex.push(o.expr + ' → ' + (o.dir === 'DESC' ? 'largest first (DESC)' : 'smallest first (ASC is the default)') + (o.nulls ? ', NULLs ' + o.nulls.toLowerCase() : '')));
      if (node.orderBy.length > 1) ex.push('Later keys only matter for rows that tie on the earlier keys.');
      const dd = view.data;
      if (dd.rows && keys.every(k => k.col >= 0)) {
        let ties = 0; for (let r = 1; r < dd.rows.length; r++) if (keys.every(k => JSON.stringify(dd.rows[r][k.col]) === JSON.stringify(dd.rows[r - 1][k.col]))) ties++;
        if (ties) ex.push(ties + ' row(s) tie with the row above on every sort key. Their relative order is not guaranteed; add another column to ORDER BY to make it fixed.');
        if (keys.some(k => dd.rows.some(r => r[k.col] == null))) ex.push('NULLs sort first in ascending order here (SQLite, MySQL). PostgreSQL and Oracle put them last.');
      }
      B.steps.push({ stage: 'order', title: 'ORDER BY ' + O, clause: 'ORDER BY ' + O, span: { s: node.orderC.kwS, e: node.orderC.e }, explain: ex, view });
    }
    if (node.limit) {
      ctx.used.add('limit');
      const base = ordered && !ordered.error ? ordered : R(distinctSel);
      B.steps.push(Object.assign(limitStep(node.limit, base, !!node.orderBy), { span: node.limitC ? { s: node.limitC.kwS, e: (node.offsetC || node.limitC).e } : null }));
      if (!node.orderBy) addFinding(ctx, { id: 'limit-no-order', sev: 'warn', where: B.title, title: 'LIMIT without ORDER BY', detail: 'Without ORDER BY the database may return any rows as "the first ones". The result can change between runs or databases.', fix: 'Add ORDER BY before LIMIT.' });
    }
    if (node.orderBy && (B.kind === 'cte' || B.kind === 'from-sub') && !node.limit) addFinding(ctx, { id: 'order-in-sub', sev: 'info', where: B.title, title: 'ORDER BY inside a CTE or subquery has no lasting effect', detail: 'A temporary table has no guaranteed order. The outer query can return its rows in any order, so this sort is wasted work.', fix: 'Sort in the outermost query instead (unless combined with LIMIT).' });
    markColumns(B, node, items, allCols, grouped);
    return B;
  }
  /* Which table columns does this SELECT name anywhere? The steps before SELECT show those and tuck the others away,
     and the SELECT step says how many columns it kept. Nothing is marked when every column is wanted (SELECT *). */
  function markColumns(B, node, items, allCols, grouped) {
    if (!allCols.length) return;
    const sel = B.steps.find(st => st.stage === 'select' && st.view && st.view.type === 'select');
    const all = [...new Set(allCols.map(c => c.label))], low = v => String(v).toLowerCase();
    const list = a => a.length > 5 ? a.slice(0, 4).join(', ') + ' and ' + (a.length - 4) + ' more' : a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join('');
    if (items.length === 1 && items[0].expr === '*') { if (sel) sel.caption = 'The star (*) keeps every column: all ' + all.length + ' of them.'; return; }
    const named = text => {   // plain names, and names written as table.column
      const T = toks(text), bare = new Set(), qual = new Set(), stars = new Set();
      T.forEach((t, i) => {
        const p = T[i - 1], p2 = T[i - 2], word = t.t === 'w' || t.t === 'qid';
        if (p && p.t === '.' && p2 && (p2.t === 'w' || p2.t === 'qid')) { if (word) qual.add(low(unq(p2.v)) + '.' + low(unq(t.v))); else if (t.v === '*') stars.add(low(unq(p2.v))); }
        else if (word && !(T[i + 1] && T[i + 1].t === '.') && !isKw(p, 'AS')) bare.add(low(unq(t.v)));
      });
      return c => { const l = low(c.label), k = l.lastIndexOf('.'), q = k < 0 ? '' : l.slice(0, k); return bare.has(l.slice(k + 1)) || qual.has(l) || stars.has(q); };
    };
    const natural = (node.from ? node.from.sources : []).some(s => s.natural);
    if (!natural && !items.some(i => i.expr === '*')) {
      const uses = named(node.text), used = [...new Set(allCols.filter(uses).map(c => c.label))];
      if (used.length && used.length < all.length) B.steps.forEach(st => { if (st.view && /^(from|join|where|group|window)$/.test(st.stage)) st.view.columns = { all, used }; });
    }
    if (sel && !grouped && !items.some(i => i.star)) {
      const plain = items.filter(i => isSimpleCol(i.expr)), kept = [...new Set(allCols.filter(c => plain.some(i => named(i.expr)(c))).map(c => c.label))];
      const names = items.map(i => i.alias || i.name), left = all.length - kept.length, many = new Set(allCols.map(c => c.src)).size > 1;
      sel.caption = 'Shows only the ' + (items.length === 1 ? 'column' : items.length + ' columns') + ' you asked for: ' + list(names) + '.' + (left > 0 ? ' The other ' + (left === 1 ? 'column' : left + ' columns') + (many ? ' of the joined tables are' : ' of the table ' + (left === 1 ? 'is' : 'are')) + ' left out.' : '');
      sel.view.colsIn = all.length; sel.view.colsOut = items.length;
      if (node.where) {
        const w = named(node.where.text), gone = [...new Set(allCols.filter(c => w(c) && !kept.includes(c.label)).map(c => c.label.split('.').pop()))];
        if (gone.length) sel.explain.push('WHERE needed ' + list(gone) + ' to check the rows. You did not put ' + (gone.length > 1 ? 'them' : 'it') + ' after SELECT, so ' + (gone.length > 1 ? 'they are' : 'it is') + ' not in the result.');
      }
    }
  }
  const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function expandKinds(kinds, items, proj) {
    if (!proj.cols) return [];
    if (!items.some(i => i.star)) return kinds;
    return proj.cols.map(() => 'column');
  }

  function joinStep(s, k, left, right, res, srcs) {
    const type = s.natural ? 'NATURAL ' + s.joinType : s.joinType;
    const ex = [];
    const nm = s.qual || s.name || 'the subquery';
    const cond = s.on ? 'ON ' + s.on : s.using ? 'USING (' + s.using + ') — the columns with these names must be equal' : s.natural ? 'NATURAL — all columns with the same name must be equal' : 'no condition';
    const T = {
      INNER: 'INNER JOIN pairs each row on the left with every row of “' + nm + '” where the condition is true. Rows without a partner on either side are dropped.',
      LEFT: 'LEFT JOIN keeps every row of the left side. Rows that find a partner in “' + nm + '” are paired with it; rows that find none are kept once, with NULL in all of ' + nm + '’s columns.',
      RIGHT: 'RIGHT JOIN keeps every row of “' + nm + '” (the right side). Left rows without a partner are dropped; right rows without a partner get NULL in the left columns.',
      FULL: 'FULL JOIN keeps every row from both sides. Missing partners are filled with NULL on whichever side is missing.',
      CROSS: 'CROSS JOIN pairs every left row with every row of “' + nm + '” (all combinations), with no condition.',
      COMMA: 'A comma in FROM is an old-style join: every left row is paired with every row of “' + nm + '”. Any matching condition has to be written in WHERE.'
    };
    ex.push(T[s.joinType] || T.INNER);
    ex.push('Condition: ' + cond + '.');
    const view = { type: 'join', joinType: s.joinType, natural: s.natural, left, right, data: res, k };
    if (!res.error && res.rows && left.rows && right.rows) {
      const hashIdx = res.cols.map((c, i) => [c, i]).filter(x => String(x[0]).startsWith('#'));
      const leftIdx = hashIdx.slice(0, k).map(x => x[1]), rightIdx = hashIdx[k] ? hashIdx[k][1] : -1;
      const lc = new Map(), rc = new Map();
      res.rows.forEach(r => { const lk = JSON.stringify(leftIdx.map(i => r[i])); if (leftIdx.some(i => r[i] != null)) lc.set(lk, (lc.get(lk) || 0) + 1); const rk = r[rightIdx]; if (rk != null) rc.set(rk, (rc.get(rk) || 0) + 1); });
      const lHash = left.cols.map((c, i) => [c, i]).filter(x => String(x[0]).startsWith('#')).map(x => x[1]);
      view.leftMatches = left.rows.map(r => lc.get(JSON.stringify(lHash.map(i => r[i]))) || 0);
      view.rightMatches = right.rows.map(r => rc.get(r[0]) || 0);
      view.resultTag = res.rows.map(r => { const l = leftIdx.some(i => r[i] != null), rr = rightIdx >= 0 && r[rightIdx] != null; return l && rr ? 'match' : l ? 'left-only' : 'right-only'; });
      const lu = view.leftMatches.filter(x => x === 0).length, ru = view.rightMatches.filter(x => x === 0).length;
      const maxFan = Math.max(1, ...view.leftMatches);
      view.stats = { left: left.total, right: right.total, out: res.total, lu, ru, maxFan };
      ex.push(left.total + ' left row(s) × ' + right.total + ' right row(s) → ' + res.total + ' row(s).');
      if (lu) ex.push(lu + ' left row(s) found no partner' + (s.joinType === 'LEFT' || s.joinType === 'FULL' ? ' and are kept with NULLs.' : ' and are dropped.'));
      if (ru && s.joinType !== 'CROSS' && s.joinType !== 'COMMA') ex.push(ru + ' row(s) of “' + nm + '” found no partner' + (s.joinType === 'RIGHT' || s.joinType === 'FULL' ? ' and are kept with NULLs.' : ' and do not appear in the result.'));
      if (maxFan > 1 && s.joinType !== 'CROSS' && s.joinType !== 'COMMA') ex.push('Some left rows matched several rows (up to ' + maxFan + '), so they now appear several times. This is normal for one-to-many joins, but it multiplies rows.');
    }
    return { stage: 'join', title: (s.joinType === 'COMMA' ? ', ' : (s.joinKw || 'JOIN') + ' ') + (s.kind === 'sub' ? '(subquery)' : s.srcText) + (s.alias ? ' AS ' + s.alias : '') + (s.on ? ' ON ' + s.on : s.using ? ' USING (' + s.using + ')' : ''), clause: s.text, explain: ex, view };
  }

  function subqueryBlock(sq, ctx, B, where, j, outerCols, grp) {
    const E = ctx.engine, P = prefixOf(ctx);
    ctx.used.add('subquery');
    const test = E.run(P + sq.inner);
    const kindTxt = { scalar: 'returns one value', in: 'returns a list for IN', 'not in': 'returns a list for NOT IN', exists: 'is checked with EXISTS (are there any rows?)', 'not exists': 'is checked with NOT EXISTS (are there no rows?)', any: 'is compared with ANY', all: 'is compared with ALL', some: 'is compared with SOME' }[sq.kind];
    let node; try { node = parseQuery(sq.inner, sq.innerOff); } catch (e) { node = null; }
    const info = { correlated: false };
    if (!test.error) {
      const blk = node ? buildQuery(node, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Subquery ' + (j + 1) + ' in ' + where + ' (' + kindTxt + ')', 'sub') : { id: ctx.uid(), kind: 'sub', title: 'Subquery in ' + where, steps: [], children: [], result: test };
      blk.note = 'This subquery does not depend on the outer query, so it runs once. Its result is then used by ' + where + '.';
      blk.usedIn = where.toLowerCase(); B.children.push(blk);
      if (sq.kind === 'not in' && test.rows && test.rows.some(r => r[0] == null)) addFinding(ctx, { id: 'notin-null', sev: 'error', where: B.title, title: 'NOT IN with a NULL in the list returns no rows', detail: 'The subquery inside NOT IN returns a NULL. "x NOT IN (1, 2, NULL)" is never TRUE (it is UNKNOWN), so WHERE drops every row.', fix: 'Use NOT EXISTS, or add WHERE col IS NOT NULL inside the subquery.' });
      else if (sq.kind === 'not in') addFinding(ctx, { id: 'notin-risk', sev: 'info', where: B.title, title: 'NOT IN with a subquery', detail: 'It works now, but if the subquery ever returns a NULL, NOT IN returns no rows at all.', fix: 'Prefer NOT EXISTS, or filter NULLs inside the subquery.' });
      if (sq.kind === 'scalar' && test.total > 1) addFinding(ctx, { id: 'scalar-many', sev: 'error', where: B.title, title: 'A subquery used as a single value returns ' + test.total + ' rows', detail: 'MySQL and PostgreSQL fail with "Subquery returns more than 1 row". SQLite silently takes the first row.', fix: 'Add an aggregate (MAX, MIN…), a LIMIT 1 with ORDER BY, or use IN instead of =.' });
      return info;
    }
    if (/no such column/i.test(test.error)) {
      info.correlated = true;
      ctx.used.add('correlated');
      // find outer references
      const innerAliases = new Set(); if (node && node.from) node.from.sources.forEach(s => { if (s.qual) innerAliases.add(s.qual.toUpperCase()); });
      collectInnerAliases(node, innerAliases);
      const refs = bareColumns(sq.inner).filter(c => c.q && !innerAliases.has(c.q.toUpperCase()));
      const uniq = []; refs.forEach(r => { if (!uniq.some(u => u.text.toUpperCase() === r.text.toUpperCase())) uniq.push(r); });
      const blkTitle = 'Correlated subquery ' + (j + 1) + ' in ' + where + ' (' + kindTxt + ')';
      const blk = { id: ctx.uid(), kind: 'sub', correlated: true, title: blkTitle, sql: sq.inner, steps: [], children: [], refs: uniq.map(r => r.text) };
      blk.note = 'This subquery uses ' + (uniq.length ? uniq.map(r => r.text).join(', ') : 'columns') + ' from the outer query, so it cannot run on its own: it runs again for every outer ' + (grp ? 'group' : 'row') + ', each time with that ' + (grp ? 'group' : 'row') + '\'s value(s).';
      // example run: substitute first outer row values
      if (uniq.length && outerCols) {
        const F = grp ? grp.FROM : '', base = grp ? '' : '';
        const ex = E.run(P + 'SELECT ' + uniq.map(r => r.text).join(', ') + (grp ? grp.FROM + grp.WHERE + grp.GROUP : (B.node && B.node.from ? ' FROM ' + B.node.from.text : '')) + ' LIMIT 1');
        if (ex.rows && ex.rows.length) {
          const vals = ex.rows[0]; let text = sq.inner, shift = 0;
          const T = toks(sq.inner);
          for (let i = 0; i < T.length; i++) {
            const t = T[i]; if (!(t.t === 'w' || t.t === 'qid') || !(T[i + 1] && T[i + 1].t === '.' && T[i + 2])) continue;
            const ref = t.v + '.' + T[i + 2].v; const ui = uniq.findIndex(u => u.text.toUpperCase() === ref.toUpperCase());
            if (ui < 0) continue;
            const v = vals[ui]; const lit = v == null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
            text = text.slice(0, t.s + shift) + lit + text.slice(T[i + 2].e + shift); shift += lit.length - (T[i + 2].e - t.s); i += 2;
          }
          let n2; try { n2 = parseQuery(text, 0); } catch (e) { n2 = null; }
          if (n2) {
            const sub = buildQuery(n2, Object.assign({}, ctx, { depth: ctx.depth + 1 }), 'Example: the subquery for the first outer ' + (grp ? 'group' : 'row') + ', where ' + uniq.map((u, i) => u.text + ' = ' + (vals[i] == null ? 'NULL' : JSON.stringify(vals[i]))).join(' and '), 'example');
            sub.note = 'The outer value has been put in place of ' + uniq.map(u => u.text).join(', ') + ' so you can see one run of the subquery.';
            sub.exampleSql = text;
            blk.children.push(sub);
          }
        }
      }
      blk.usedIn = where.toLowerCase(); B.children.push(blk);
      addFinding(ctx, { id: 'correlated', sev: 'info', where: B.title, title: 'Correlated subquery (runs once per outer ' + (grp ? 'group' : 'row') + ')', detail: 'It re-runs for every outer ' + (grp ? 'group' : 'row') + '. This is correct, but can be slow on big tables, and it is harder to read.', fix: 'Often you can compute the same thing once in a CTE (GROUP BY) and JOIN it, or use a window function such as MAX() OVER (PARTITION BY ...).' });
      if (sq.kind === 'not in') addFinding(ctx, { id: 'notin-risk', sev: 'info', where: B.title, title: 'NOT IN with a subquery', detail: 'If the subquery returns a NULL, NOT IN returns no rows.', fix: 'Prefer NOT EXISTS.' });
      return info;
    }
    const blk = { id: ctx.uid(), kind: 'sub', title: 'Subquery in ' + where, steps: [], children: [], error: explainError(test.error), sql: sq.inner };
    blk.usedIn = where.toLowerCase(); B.children.push(blk);
    return info;
  }
  function collectInnerAliases(node, set) {
    if (!node) return;
    if (node.kind === 'select' && node.from) node.from.sources.forEach(s => { if (s.qual) set.add(s.qual.toUpperCase()); if (s.node) collectInnerAliases(s.node, set); });
    if (node.kind === 'compound') node.parts.forEach(p => collectInnerAliases(p, set));
    if (node.kind === 'with') { node.ctes.forEach(c => { set.add(c.name.toUpperCase()); collectInnerAliases(c.node, set); }); collectInnerAliases(node.main, set); }
  }

  function checkGroupColumns(node, ctx, B, keyExprs, srcs, FROM, WHERE, GROUP, R) {
    const keyNorm = keyExprs.map(norm), keyLast = keyExprs.map(k => isSimpleCol(k) ? lastIdent(k) : null);
    // primary keys of grouped tables -> all columns of that table are allowed (functional dependency)
    const fdQuals = new Set();
    srcs.forEach(s => { if (s.kind !== 'table' || s.isCte) return; const pk = ctx.engine.pkCols(s.name); if (pk.length && pk.every(p => keyExprs.some(k => isSimpleCol(k) && lastIdent(k) === p && (!toks(k)[1] || unq(toks(k)[0].v).toUpperCase() === String(s.qual).toUpperCase())))) fdQuals.add(String(s.qual).toUpperCase()); });
    node.items.forEach(it => {
      if (it.star) { if (node.groupBy) addFinding(ctx, { id: 'group-star', sev: 'error', where: B.title, title: 'SELECT * in a GROUP BY query', detail: '* includes columns that are not grouped. MySQL (only_full_group_by) rejects this with error 1055.', fix: 'List the group columns and aggregates explicitly.' }); return; }
      if (keyNorm.includes(norm(it.expr)) || (it.alias && keyNorm.includes(norm(it.alias)))) return;
      const bad = bareColumns(it.expr).filter(c => {
        const n = norm(c.text);
        if (keyNorm.includes(n)) return false;
        if (keyLast.some((l, i) => l && l === String(c.col).toUpperCase() && (!c.q || !toks(keyExprs[i])[1] || unq(toks(keyExprs[i])[0].v).toUpperCase() === c.q.toUpperCase()))) return false;
        if (c.q && fdQuals.has(c.q.toUpperCase())) return false;
        if (!c.q && srcs.length === 1 && fdQuals.size) return false;
        return true;
      });
      if (!bad.length) return;
      // evidence: does it vary within a group?
      let evidence = '';
      const v = R('SELECT MAX(n) FROM (SELECT COUNT(DISTINCT ' + bad[0].text + ') AS n' + FROM + WHERE + GROUP + ')');
      if (v.rows && v.rows[0] && v.rows[0][0] > 1) evidence = ' In this data, some groups contain ' + v.rows[0][0] + ' different values of ' + bad[0].text + ', and SQLite simply shows one of them. The result looks fine but is arbitrary.';
      addFinding(ctx, { id: 'group-nonagg', sev: 'error', where: B.title, title: bad.map(b => b.text).join(', ') + ' is not in GROUP BY and not inside an aggregate', detail: 'After grouping, each group is one row, but ' + bad[0].text + ' can have many values in one group, so the database does not know which one to show. MySQL rejects this (error 1055, only_full_group_by) and so does PostgreSQL. SQLite runs it and picks a value from an arbitrary row.' + evidence, fix: 'Add ' + bad[0].text + ' to GROUP BY, wrap it in an aggregate (MAX, MIN, …), or, if you want "the row with the max", compute the max first (CTE) and join back, or use RANK() OVER (PARTITION BY ...).' });
    });
  }

  function aggExplain(a) {
    const arg = a.argList[0] || '', d = /^DISTINCT\s/i.test(arg);
    const m = { COUNT: arg === '*' ? 'COUNT(*) counts the rows in the group (NULLs included).' : d ? a.text + ' counts the different non-NULL values in the group.' : a.text + ' counts the rows where ' + arg + ' is not NULL.',
      SUM: a.text + ' adds up ' + arg + ' over the group (NULLs are skipped).', AVG: a.text + ' = sum ÷ count of non-NULL values of ' + arg + '.', MIN: a.text + ' = the smallest ' + arg + ' in the group.', MAX: a.text + ' = the largest ' + arg + ' in the group.', TOTAL: a.text + ' adds up like SUM but returns 0.0 for no rows.',
      GROUP_CONCAT: a.text + ' glues the values of the group into one text.', STRING_AGG: a.text + ' glues the values of the group into one text.' };
    return '• ' + (m[a.fn] || a.text + ' is computed once per group.');
  }
  function windowExplain(w, sp) {
    const ord = sp.order.length ? ' in the order ' + sp.order.map(o => o.expr + ' ' + o.dir).join(', ') : '';
    const frame = sp.frame ? ' The frame "' + sp.frame + '" decides exactly which rows of the window are included for each row.' : '';
    const runIfOrder = sp.order.length ? ' Because there is ORDER BY, it is a running value: from the first row of the window up to the current row (rows tied with the current row are included).' : ' Without ORDER BY it uses the whole window, so every row of a window gets the same value.';
    const a = w.argList;
    const M = {
      ROW_NUMBER: w.text + ' numbers the rows 1, 2, 3, … within each window' + ord + '. Ties still get different numbers.',
      RANK: w.text + ' gives the position' + ord + '. Tied rows share a rank and the next rank is skipped (1, 1, 3).',
      DENSE_RANK: w.text + ' gives the position' + ord + '. Tied rows share a rank and nothing is skipped (1, 1, 2).',
      NTILE: w.text + ' splits each window into ' + (a[0] || 'n') + ' nearly equal buckets numbered 1…' + (a[0] || 'n') + '.',
      LAG: w.text + ' looks back ' + (a[1] || '1') + ' row(s) and returns ' + (a[0] || 'the value') + ' from there' + ord + '. The first row(s) of each window get ' + (a[2] || 'NULL') + '.',
      LEAD: w.text + ' looks ahead ' + (a[1] || '1') + ' row(s) and returns ' + (a[0] || 'the value') + ' from there' + ord + '. The last row(s) of each window get ' + (a[2] || 'NULL') + '.',
      FIRST_VALUE: w.text + ' returns ' + a[0] + ' from the first row of the window frame.', LAST_VALUE: w.text + ' returns ' + a[0] + ' from the last row of the frame. With ORDER BY the default frame ends at the current row, so it is usually the current row itself. Add ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING to get the real last row.',
      NTH_VALUE: w.text + ' returns the value from row number ' + a[1] + ' of the frame.', PERCENT_RANK: w.text + ' = (rank − 1) ÷ (rows in window − 1), between 0 and 1.', CUME_DIST: w.text + ' = share of rows in the window with a value ≤ the current one.'
    };
    if (M[w.fn]) return '• ' + M[w.fn] + frame;
    if (AGG.has(w.fn)) return '• ' + w.text + ' computes ' + w.fn + '(' + w.args + ') over the window.' + (sp.frame ? frame : runIfOrder);
    return '• ' + w.text + ' is computed over the window.' + frame;
  }

  // break an item expression into visible pieces
  function breakdown(it, grouped) {
    const T = toks(it.expr); if (!T.length) return null;
    if (winCalls(it.expr).length) return null;
    if (isKw(T[0], 'CASE') && isKw(T[T.length - 1], 'END')) {
      // parse branches at CASE level
      let depthCase = 0; const marks = []; let simple = null;
      for (let i = 1; i < T.length - 1; i++) {
        const t = T[i]; if (t.d !== 0 || t.t !== 'w') continue;
        if (t.u === 'CASE') { depthCase++; continue; } if (t.u === 'END') { if (depthCase) depthCase--; continue; } if (depthCase) continue;
        if (t.u === 'WHEN' || t.u === 'THEN' || t.u === 'ELSE') marks.push({ k: t.u, s: t.s, e: t.e });
      }
      if (marks[0] && marks[0].k === 'WHEN' && marks[0].s > T[0].e + 1) simple = it.expr.slice(T[0].e, marks[0].s).trim();
      const seg = i => it.expr.slice(marks[i].e, i + 1 < marks.length ? marks[i + 1].s : T[T.length - 1].s).trim();
      const pieces = [], branches = [];
      marks.forEach((m, i) => { if (m.k === 'WHEN') { const c = seg(i); const cond = simple ? '(' + simple + ') = (' + c + ')' : c; pieces.push({ sql: 'CASE WHEN (' + cond + ') THEN 1 WHEN NOT (' + cond + ') THEN 0 END', label: 'WHEN ' + (simple ? simple + ' = ' + c : c) }); branches.push({ when: c, then: marks[i + 1] && marks[i + 1].k === 'THEN' ? seg(i + 1) : '' }); } });
      const els = marks.find(m => m.k === 'ELSE');
      return { mode: 'case', pieces, explain: ['CASE checks the WHEN conditions from top to bottom, on each row. The first one that is TRUE wins and its THEN value is used; later ones are not looked at.', els ? 'If none is TRUE, the ELSE value is used.' : 'There is no ELSE, so if none is TRUE the result is NULL.', 'The ✓ marks below show which WHEN fired for each row (the highlighted one).'] };
    }
    const calls = scanCalls(it.expr).filter(c => c.depth === 0 && !c.window);
    if (calls.length === 1 && calls[0].s === T[0].s && calls[0].e === T[T.length - 1].e) {
      const c = calls[0];
      if (c.agg) { if (c.argList.length === 1 && c.argList[0] !== '*' && !/^DISTINCT/i.test(c.argList[0]) && !grouped) return null; }
      if (c.agg) return null;
      if (!c.argList.length || (c.argList.length === 1 && isSimpleCol(c.argList[0]) && !/^(COALESCE|IFNULL|NULLIF|ISNULL|NVL)$/.test(c.fn))) {
        if (!c.argList.length) return null;
      }
      if (['CAST', 'EXTRACT', 'POSITION', 'TRIM', 'SUBSTRING'].includes(c.fn) && /\b(AS|FROM|IN|FOR|LEADING|TRAILING|BOTH)\b/i.test(c.args)) {
        if (c.fn === 'CAST') { const at = toks(c.args); const ai = at.findIndex(x => x.d === 0 && isKw(x, 'AS')); if (ai > 0) return { mode: 'fn', fn: c.fn, pieces: [{ sql: c.args.slice(0, at[ai].s), label: 'value before CAST' }], explain: [fnExplain('CAST')] }; }
        return null;
      }
      const pieces = c.argList.map((a, i) => ({ sql: a, label: (c.argList.length > 1 ? 'arg ' + (i + 1) + ': ' : 'input: ') + a }));
      if (pieces.every(p => toks(p.sql).every(t => t.t === 'num' || t.t === 'str'))) return null;
      return { mode: /^(COALESCE|IFNULL|NVL|ISNULL)$/.test(c.fn) ? 'coalesce' : 'fn', fn: c.fn, pieces, explain: [fnExplain(c.fn) || c.fn + '(…) is applied to the values below, row by row.'] };
    }
    // arithmetic / concatenation of a few columns
    const ops = T.filter(t => t.d === 0 && t.t === 'op' && /^(\+|-|\*|\/|%|\|\|)$/.test(t.v));
    if (ops.length && ops.length <= 4) {
      const parts = splitTop(it.expr, 0, t => t.t === 'op' && /^(\+|-|\*|\/|%|\|\|)$/.test(t.v));
      if (parts.length >= 2 && !parts.every(p => toks(p.text).every(t => t.t === 'num'))) {
        const ex = ['The value is calculated row by row from the pieces below.'];
        if (ops.some(o => o.v === '/')) ex.push('Division: if both sides are whole numbers, SQLite (and SQL Server, PostgreSQL) do integer division: 7 / 2 = 3. MySQL gives 3.5000. Multiply by 1.0 to be safe.');
        if (ops.some(o => o.v === '||')) ex.push('|| joins text together. If any piece is NULL, the result is NULL.');
        ex.push('Anything combined with NULL gives NULL.');
        return { mode: 'fn', pieces: parts.map(p => ({ sql: p.text, label: p.text })), explain: ex };
      }
    }
    return null;
  }

  /* ================= DML ================= */
  function buildDML(node, ctx) {
    const E = ctx.engine, text = node.text, T = toks(text), out = { verb: node.verb, text, steps: [] };
    const tableAfter = (i) => { let k = i; if (isKw(T[k], 'OR')) k += 2; if (isKw(T[k], 'IGNORE')) k++; return T[k] ? unq(T[k].v) : null; };
    const snap = (tbl, extra) => E.run('SELECT rowid AS "__rid", *' + (extra || '') + ' FROM ' + qid(tbl));
    if (node.verb === 'UPDATE') {
      const tbl = tableAfter(1); const si = T.findIndex(t => t.d === 0 && isKw(t, 'SET')), wi = T.findIndex(t => t.d === 0 && isKw(t, 'WHERE'));
      const fi = T.findIndex(t => t.d === 0 && isKw(t, 'FROM'));
      const where = wi >= 0 ? text.slice(T[wi].e) : null;
      const sets = splitTop(text.slice(T[si].e, fi >= 0 ? T[fi].s : wi >= 0 ? T[wi].s : text.length), 0).map(s => { const st = toks(s.text); const eq = st.findIndex(x => x.v === '='); return { col: unq(s.text.slice(0, st[eq].s).trim().split('.').pop()), expr: s.text.slice(st[eq].e).trim() }; });
      let before = fi < 0 ? snap(tbl, ', ' + (where ? 'CASE WHEN (' + where + ') THEN 1 WHEN NOT (' + where + ') THEN 0 END' : '1') + ' AS "__keep"' + sets.map(s => ', (' + s.expr + ') AS ' + qid('new ' + s.col)).join('')) : snap(tbl);
      if (before.error) before = snap(tbl);
      out.steps.push({ stage: 'where', title: 'Rows that will change', explain: [where ? 'UPDATE first finds the rows where "' + where.trim() + '" is TRUE (highlighted), exactly like WHERE in a SELECT.' : 'There is no WHERE, so EVERY row is updated.', 'For those rows it computes the new values shown in the "new …" columns. The other rows are not touched.'], view: { type: 'where', data: before, nCond: 0, nSub: 0, dml: true } });
      if (!where) addFinding(ctx, { id: 'update-no-where', sev: 'warn', where: 'UPDATE', title: 'UPDATE without WHERE changes every row', detail: 'This sets the value on all rows of ' + tbl + '.', fix: 'Add a WHERE condition unless you really mean every row.' });
      const r = E.write(text); if (r.error) { out.error = explainError(r.error); return out; }
      out.changes = r.changes;
      out.steps.push({ stage: 'select', title: 'Table after UPDATE (' + r.changes + ' row(s) changed)', explain: ['The changed rows are highlighted. The change is kept for the next queries until you reset the data.'], view: { type: 'table', data: snap(tbl), highlightRids: (before.rows || []).filter(x => x[x.length - 1 - sets.length] === 1 || (!where)).map(x => x[0]) } });
      return out;
    }
    if (node.verb === 'DELETE') {
      const fi = T.findIndex(t => isKw(t, 'FROM')); const tbl = unq(T[fi + 1].v); const wi = T.findIndex(t => t.d === 0 && isKw(t, 'WHERE'));
      const where = wi >= 0 ? text.slice(T[wi].e) : null;
      const before = snap(tbl, ', ' + (where ? 'CASE WHEN (' + where + ') THEN 1 WHEN NOT (' + where + ') THEN 0 END' : '1') + ' AS "__keep"');
      out.steps.push({ stage: 'where', title: 'Rows that will be deleted', explain: [where ? 'DELETE finds the rows where the condition is TRUE. Those rows (marked ✓ here) are removed.' : 'There is no WHERE, so ALL rows are deleted.'], view: { type: 'where', data: before, nCond: 0, nSub: 0, dml: true, invert: true } });
      if (!where) addFinding(ctx, { id: 'delete-no-where', sev: 'warn', where: 'DELETE', title: 'DELETE without WHERE removes every row', detail: 'The table will be empty.', fix: 'Add a WHERE condition, or use TRUNCATE if you really mean all rows.' });
      const r = E.write(text); if (r.error) { out.error = explainError(r.error); return out; }
      out.changes = r.changes;
      out.steps.push({ stage: 'select', title: 'Table after DELETE (' + r.changes + ' row(s) removed)', explain: ['This is what remains.'], view: { type: 'table', data: snap(tbl) } });
      return out;
    }
    if (node.verb === 'INSERT' || node.verb === 'REPLACE') {
      const ii = T.findIndex(t => isKw(t, 'INTO')); const tbl = unq(T[ii + 1].v);
      const mx = E.run('SELECT COALESCE(MAX(rowid), 0) FROM ' + qid(tbl)); const maxRid = mx.rows ? mx.rows[0][0] : 0;
      const sel = T.findIndex(t => t.d === 0 && isKw(t, 'SELECT', 'WITH'));
      if (sel > 0) { try { const n = parseQuery(text.slice(T[sel].s), 0); out.block = buildQuery(n, ctx, 'The SELECT that produces the new rows', 'sub'); } catch (e) { /* ignore */ } }
      const r = E.write(text); if (r.error) { out.error = explainError(r.error); return out; }
      out.changes = r.changes;
      const after = snap(tbl);
      out.steps.push({ stage: 'select', title: 'Table after INSERT (' + r.changes + ' new row(s))', explain: ['New rows are highlighted. The change is kept until you reset the data.'], view: { type: 'table', data: after, highlightRids: (after.rows || []).filter(x => x[0] > maxRid).map(x => x[0]) } });
      return out;
    }
    if (node.verb === 'CREATE') {
      const asI = T.findIndex(t => t.d === 0 && isKw(t, 'AS')), selI = T.findIndex(t => t.d === 0 && isKw(t, 'SELECT', 'WITH'));
      if (selI > 0 && asI >= 0 && asI < selI) { try { const n = parseQuery(text.slice(T[selI].s), 0); out.block = buildQuery(n, ctx, 'The SELECT that fills the new table', 'sub'); } catch (e) { /* ignore */ } }
      const r = E.write(text); if (r.error) { out.error = explainError(r.error); return out; }
      const kind = T[1] && isKw(T[1], 'TEMP', 'TEMPORARY') ? T[2] : T[1];
      let nmI = T.findIndex((t, i) => i > 1 && (t.t === 'w' || t.t === 'qid') && !isKw(t, 'TABLE', 'VIEW', 'INDEX', 'IF', 'NOT', 'EXISTS', 'TEMP', 'TEMPORARY', 'UNIQUE'));
      const name = nmI >= 0 ? unq(T[nmI].v) : '';
      out.steps.push({ stage: 'from', title: 'Created ' + (kind ? kind.u.toLowerCase() : '') + ' ' + name, explain: ['The new object exists now and can be used by the next statements. Open the Data tab to see it.'], view: isKw(kind, 'TABLE', 'VIEW') ? { type: 'table', data: E.run('SELECT * FROM ' + qid(name)) } : null });
      return out;
    }
    const r = E.write(text); if (r.error) out.error = explainError(r.error); else { out.changes = r.changes; out.steps.push({ stage: 'from', title: node.verb + ' done', explain: [node.verb + ' ran successfully' + (r.changes ? ' (' + r.changes + ' row(s) affected)' : '') + '.'], view: null }); }
    return out;
  }

  /* ================= statement-level lint ================= */
  function lintStatement(node, ctx, S) {
    const text = node.text, T = toks(text);
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.t === 'op' && (t.v === '=' || t.v === '<>' || t.v === '!=') && (isKw(T[i + 1], 'NULL') || isKw(T[i - 1], 'NULL')))
        addFinding(ctx, { id: 'eq-null', sev: 'error', where: 'query', title: 'Comparing with NULL using ' + t.v, detail: '"x ' + t.v + ' NULL" is never TRUE: comparing anything with NULL gives UNKNOWN, and WHERE drops UNKNOWN rows. This returns no rows.', fix: 'Use IS NULL or IS NOT NULL.' });
      if (isKw(t, 'LIKE') && T[i + 1] && T[i + 1].t === 'str' && /^'%/.test(T[i + 1].v)) addFinding(ctx, { id: 'like-leading', sev: 'info', where: 'query', title: 'LIKE pattern starting with %', detail: 'A pattern like ' + T[i + 1].v + ' cannot use an index, so the database scans every row. Fine for small tables.', fix: 'If speed matters, avoid a leading wildcard or use full-text search.' });
      if (isKw(t, 'UNION') && !isKw(T[i + 1], 'ALL') && t.d === 0) addFinding(ctx, { id: 'union-dedupe', sev: 'info', where: 'query', title: 'UNION removes duplicates', detail: 'UNION compares all rows to remove duplicates, which costs time. If duplicates are impossible or wanted, UNION ALL is faster.', fix: 'Use UNION ALL when you do not need de-duplication.' });
    }
    const avgColsBySource = new Map();
    const winAliasBySource = new Map();
    const collectSourceHints = (n, srcName) => {
      if (!n || n.kind !== 'select' || !n.items) return;
      const avgs = new Set(), wins = new Set();
      n.items.forEach(it => {
        if (aggCalls(it.expr).some(c => c.fn === 'AVG')) avgs.add(String(it.alias || it.name).toUpperCase());
        if (winCalls(it.expr).length) wins.add(String(it.alias || it.name).toUpperCase());
      });
      if (srcName) {
        if (avgs.size) avgColsBySource.set(srcName.toUpperCase(), avgs);
        if (wins.size) winAliasBySource.set(srcName.toUpperCase(), wins);
      }
    };
    const visit = n => {
      if (!n) return;
      if (n.kind === 'with') { n.ctes.forEach(c => { visit(c.node); collectSourceHints(c.node, c.name); }); visit(n.main); return; }
      if (n.kind === 'compound') { n.parts.forEach(visit); return; }
      if (n.kind !== 'select') return;
      if (n.from) n.from.sources.forEach(s => { if (s.node && s.alias) collectSourceHints(s.node, s.alias); });
      if (n.from) n.from.sources.forEach(s => {
        if (s.on && /\bOR\b/i.test(s.on)) {
          addFinding(ctx, { id: 'or-in-join', sev: 'warn', where: 'JOIN', title: 'OR inside JOIN ... ON condition', detail: 'Joining with OR ("' + s.on + '") prevents index lookups and can multiply matching rows unexpectedly.', fix: 'Split into two queries joined by UNION ALL, or normalize the join key.' });
        }
      });
      if (n.where) {
        if (hasAgg(n.where.text)) addFinding(ctx, { id: 'agg-where', sev: 'error', where: 'WHERE', title: 'Aggregate function inside WHERE', detail: 'WHERE runs on single rows before any grouping, so COUNT/SUM/MAX do not exist yet there.', fix: 'Move the condition to HAVING (after GROUP BY), or compute the aggregate in a subquery/CTE first.' });
        if (winCalls(n.where.text).length) addFinding(ctx, { id: 'win-where', sev: 'error', where: 'WHERE', title: 'Window function inside WHERE', detail: 'Window functions are computed at the SELECT step, after WHERE.', fix: 'Compute the window function in a CTE/subquery, then filter on it outside.' });
        const parts = splitBool(n.where.text).parts;
        if (n.from) n.from.sources.filter(s => s.joinType === 'LEFT' && s.qual).forEach(s => {
          parts.forEach(c => { if (new RegExp('\\b' + escRe(s.qual) + '\\s*\\.', 'i').test(c) && !/\bIS\s+(NOT\s+)?NULL\b/i.test(c) && !/\bCOALESCE\b|\bIFNULL\b/i.test(c))
            addFinding(ctx, { id: 'left-where', sev: 'warn', where: 'WHERE', title: 'WHERE on the right table of a LEFT JOIN turns it into an INNER JOIN', detail: 'The condition "' + c + '" is FALSE/UNKNOWN for the rows that LEFT JOIN kept with NULLs, so WHERE removes exactly those rows.', fix: 'Move "' + c + '" into the ON clause of the LEFT JOIN if you want to keep the unmatched rows.' }); });
        });
        parts.forEach(c => { const calls = scanCalls(c).filter(x => !x.agg && !x.window && /^(YEAR|MONTH|DAY|DATE|LOWER|UPPER|TRIM|SUBSTR|SUBSTRING|STRFTIME|CAST|COALESCE|IFNULL|DATE_FORMAT)$/.test(x.fn) && x.argList.some(isSimpleCol));
          if (calls.length && /(=|<|>|\bBETWEEN\b|\bIN\b)/i.test(c)) addFinding(ctx, { id: 'sarg', sev: 'info', where: 'WHERE', title: 'Function applied to a column in WHERE: ' + calls[0].text, detail: 'Wrapping the column in a function means an index on it cannot be used, so the database checks every row. It is correct, just slower on big tables.', fix: 'Compare the raw column instead, e.g. order_date >= \'2024-01-01\' AND order_date < \'2025-01-01\' instead of YEAR(order_date) = 2024.' }); });

        // implicit-type-compare: numeric-looking column compared to quoted number
        const wt = toks(n.where.text);
        for (let wi = 0; wi < wt.length - 2; wi++) {
          const a = wt[wi], op = wt[wi + 1], b = wt[wi + 2];
          if (op && op.t === 'op' && /^(=|<>|!=|<|>|<=|>=)$/.test(op.v) && (a.t === 'w' || a.t === 'qid') && b && b.t === 'str' && /^'-?\d+(?:\.\d+)?'$/.test(b.v)) {
            const colName = unq(a.v).toLowerCase();
            if (/^(id|.*_id|salary|amount|price|quantity|qty|age|year|level|cnt|count|total|score|rate)$/.test(colName)) {
              addFinding(ctx, { id: 'implicit-type-compare', sev: 'warn', where: 'WHERE', title: 'Quoted number compared to numeric column (' + a.v + ' ' + op.v + ' ' + b.v + ')', detail: 'Comparing a number column to a text string forces implicit type conversion and can silently fail or skip indexes.', fix: 'Remove quotes around the number: ' + a.v + ' ' + op.v + ' ' + b.v.slice(1, -1) + '.' });
            }
          }
        }
        // between-dates-time: timestamp column with BETWEEN 'YYYY-MM-DD' AND 'YYYY-MM-DD'
        const bm = /(\b[\w.]*(?:time|datetime|timestamp|[a-z0-9_]+_at)\b)\s+BETWEEN\s+'(\d{4}-\d{2}-\d{2})'\s+AND\s+'(\d{4}-\d{2}-\d{2})'/i.exec(n.where.text);
        if (bm) {
          addFinding(ctx, { id: 'between-dates-time', sev: 'warn', where: 'WHERE', title: 'BETWEEN with date-only strings on timestamp column ' + bm[1], detail: "'" + bm[3] + "' means midnight (00:00:00), so rows later on " + bm[3] + ' are missed.', fix: 'Use >= \'' + bm[2] + '\' AND < next day instead of BETWEEN.' });
        }
        // qualify-alternative: filtering on window rank from CTE/subquery
        if (n.from && n.from.sources.some(s => {
          const srcKey = String(s.name || s.alias || '').toUpperCase();
          const ws = winAliasBySource.get(srcKey);
          return ws && parts.some(p => toks(p).some(t => t.t === 'w' && ws.has(t.u)));
        })) {
          addFinding(ctx, { id: 'qualify-alternative', sev: 'info', where: 'WHERE', title: 'Filtering a window function via CTE/subquery', detail: 'Wrapping a window query just to filter on its rank is standard SQL. In Snowflake, BigQuery, and DuckDB you can shorten this with a QUALIFY clause.', fix: 'Optional: write QUALIFY <condition> directly after OVER(...).' });
        }
      }
      // avg-of-avg
      if (n.items && n.from) {
        n.items.forEach(it => {
          aggCalls(it.expr).filter(c => c.fn === 'AVG').forEach(ac => {
            const argIdent = lastIdent(ac.argList[0] || '');
            if (argIdent && n.from.sources.some(s => {
              const avgs = avgColsBySource.get(String(s.name || s.alias || '').toUpperCase());
              return avgs && avgs.has(argIdent);
            })) {
              addFinding(ctx, { id: 'avg-of-avg', sev: 'warn', where: 'SELECT', title: 'Average of an already-averaged column (' + ac.text + ')', detail: 'Averaging group averages gives every group equal weight even when group sizes differ (Simpson\'s paradox / unweighted mean).', fix: 'Compute SUM(total) / SUM(count) from the raw totals instead.' });
            }
          });
        });
      }
      // redundant-case-bool
      if (n.items) {
        n.items.forEach(it => {
          if (/\bCASE\s+WHEN\s+.+\s+IS\s+NULL\s+THEN\s+.+\s+ELSE\s+.+\s+END\b/i.test(it.expr) || /\bCASE\s+WHEN\s+.+\s+THEN\s+(?:1|TRUE)\s+ELSE\s+(?:0|FALSE)\s+END\b/i.test(it.expr)) {
            addFinding(ctx, { id: 'redundant-case-bool', sev: 'info', where: 'SELECT', title: 'Verbose CASE expression in ' + (it.alias || it.name), detail: 'A CASE checking IS NULL or returning 1/0 (TRUE/FALSE) can be written more concisely with COALESCE() or a direct boolean expression.', fix: 'Use COALESCE(col, fallback) for NULL checks.' });
          }
        });
      }
      if (n.items && n.items.some(i => i.star) && !n.groupBy && ctx.depth === 0) addFinding(ctx, { id: 'select-star', sev: 'info', where: 'SELECT', title: 'SELECT * returns every column', detail: 'Fine for exploring. In real queries, listing the columns is clearer, faster and does not break when the table changes.', fix: 'List the columns you need.' });
      const names = (n.items || []).filter(i => !i.star).map(i => String(i.name).toUpperCase());
      const dup = names.find((x, i) => names.indexOf(x) !== i);
      if (dup) addFinding(ctx, { id: 'dup-col', sev: 'info', where: 'SELECT', title: 'Two output columns are both called ' + dup, detail: 'Readers (and tools) cannot tell them apart.', fix: 'Give them different aliases with AS.' });
      if (n.from) n.from.sources.forEach(s => { if (s.node) visit(s.node); });
      if (n.from && n.from.sources.some(s => s.joinType === 'COMMA')) addFinding(ctx, { id: 'comma-join', sev: 'info', where: 'FROM', title: 'Old-style comma join', detail: 'FROM a, b WHERE a.id = b.id works, but the join condition is mixed with the filters and is easy to forget.', fix: 'Write JOIN b ON a.id = b.id.' });
      if (n.groupBy && n.groupBy.some(g => toks(g.text).length === 1 && toks(g.text)[0].t === 'num')) addFinding(ctx, { id: 'ordinal', sev: 'info', where: 'GROUP BY', title: 'GROUP BY by column number', detail: 'GROUP BY 1 means "the first SELECT column". It works, but breaks silently if the SELECT list changes.', fix: 'Write the column name.' });
      if (n.items) n.items.forEach(it => { const ops = toks(it.expr).filter(t => t.t === 'op' && t.v === '/'); if (ops.length && !/\*\s*1\.0|1\.0\s*\*|CAST\s*\(|\d+\.\d+/i.test(it.expr)) addFinding(ctx, { id: 'int-div', sev: 'info', where: 'SELECT', title: 'Division in ' + (it.alias || it.expr), detail: 'If both sides are whole numbers, SQLite, PostgreSQL and SQL Server cut off the decimals (7 / 2 = 3). MySQL returns 3.5000. The result here may differ from MySQL.', fix: 'Multiply by 1.0 first, e.g. 100.0 * a / b, or CAST to a decimal.' }); });
    };
    visit(node);
  }

  /* ================= glossary ================= */
  const G = {
    SELECT: ['clause', 'Chooses which columns to show and calculates new ones. Written first, but runs late (after FROM, WHERE, GROUP BY, HAVING).'],
    FROM: ['clause', 'Says which table(s) to read. It runs first.'],
    WHERE: ['clause', 'Keeps only the rows where the condition is TRUE. Runs before grouping, so it cannot use aggregates.'],
    'GROUP BY': ['clause', 'Puts rows with the same values into groups; each group becomes one row.'],
    HAVING: ['clause', 'Filters groups after GROUP BY. Can use aggregates like COUNT(*) > 5.'],
    'ORDER BY': ['clause', 'Sorts the result. ASC (default) = smallest first, DESC = largest first.'],
    LIMIT: ['clause', 'Keeps only the first n rows (after sorting). OFFSET skips rows first.'],
    DISTINCT: ['clause', 'Removes duplicate rows from the result.'],
    JOIN: ['clause', 'Combines rows of two tables that match on a condition (ON).'],
    'INNER JOIN': ['clause', 'Keeps only pairs of rows that match on both sides.'],
    'LEFT JOIN': ['clause', 'Keeps all rows of the left table; unmatched ones get NULLs for the right table.'],
    'RIGHT JOIN': ['clause', 'Keeps all rows of the right table; unmatched ones get NULLs for the left table.'],
    'FULL JOIN': ['clause', 'Keeps all rows from both tables, filling the gaps with NULL.'],
    'CROSS JOIN': ['clause', 'Pairs every row with every row (all combinations).'],
    WITH: ['clause', 'Defines CTEs: named temporary tables that exist only during this query.'],
    UNION: ['clause', 'Stacks the results of two SELECTs and removes duplicates. UNION ALL keeps them.'],
    INTERSECT: ['clause', 'Rows present in both results.'], EXCEPT: ['clause', 'Rows of the first result that are not in the second.'],
    OVER: ['clause', 'Turns a function into a window function: computed over related rows without collapsing them.'],
    QUALIFY: ['clause', 'Filters rows AFTER window functions run (Snowflake, BigQuery, DuckDB).'],
    ROLLUP: ['clause', 'Generates subtotals and a grand total alongside GROUP BY.'],
    FILTER: ['clause', 'COUNT(*) FILTER (WHERE cond) aggregates only rows matching cond.'],
    NVL: ['function', 'Oracle equivalent of IFNULL(a, b) / COALESCE(a, b).'],
    DECODE: ['function', 'Oracle shorthand for CASE expr WHEN k1 THEN v1 ... END.'],
    ILIKE: ['operator', 'PostgreSQL case-insensitive LIKE.'],
    'PARTITION BY': ['clause', 'Inside OVER(): splits rows into independent windows, like GROUP BY but rows stay.'],
    CASE: ['expression', 'If/else for SQL: CASE WHEN cond THEN a WHEN … ELSE b END. The first TRUE condition wins.', "CASE WHEN age < 18 THEN 'minor' ELSE 'adult' END"],
    EXISTS: ['operator', 'TRUE if the subquery returns at least one row.'], IN: ['operator', 'TRUE if the value equals one of the values in the list or subquery.', "country IN ('IN', 'US')"],
    BETWEEN: ['operator', 'a BETWEEN x AND y means a >= x AND a <= y (both ends included).'], LIKE: ['operator', "Pattern match: % = any text, _ = one character. 'A%n' = starts with A, ends with n."],
    'IS NULL': ['operator', 'The correct way to test for NULL. "= NULL" never works.'],
    COALESCE: ['function', 'Returns the first value in the list that is not NULL.', "COALESCE(phone, email, 'no contact')"],
    IFNULL: ['function', 'IFNULL(a, b): a, or b when a is NULL (MySQL/SQLite). SQL Server: ISNULL, Oracle: NVL.', 'IFNULL(bonus, 0)'],
    NULLIF: ['function', 'NULLIF(a, b) returns NULL if a = b, otherwise a. Handy to avoid division by zero: x / NULLIF(y, 0).'],
    IIF: ['function', 'IIF(cond, a, b): a if cond is TRUE, else b. Same as MySQL IF().'], IF: ['function', 'IF(cond, a, b) (MySQL): a if cond is TRUE, else b.'],
    CAST: ['function', 'Converts a value to another type: CAST(x AS INTEGER), CAST(x AS TEXT), CAST(x AS DECIMAL(10,2)).'],
    ROUND: ['function', 'ROUND(x, d) rounds x to d decimal places.', 'ROUND(3.14159, 2) = 3.14'], CEIL: ['function', 'Rounds up to the next whole number.'], CEILING: ['function', 'Rounds up to the next whole number.'], FLOOR: ['function', 'Rounds down.'], ABS: ['function', 'Absolute value (drops the minus sign).'],
    MOD: ['function', 'Remainder of a division: MOD(7, 3) = 1.'], POWER: ['function', 'POWER(a, b) = a to the power b.'], SQRT: ['function', 'Square root.'], TRUNCATE: ['function', 'Cuts decimals without rounding.'],
    UPPER: ['function', 'Converts text to upper case.'], LOWER: ['function', 'Converts text to lower case.'], TRIM: ['function', 'Removes spaces at both ends.'], LTRIM: ['function', 'Removes spaces on the left.'], RTRIM: ['function', 'Removes spaces on the right.'],
    LENGTH: ['function', 'Number of characters in the text (MySQL: bytes; use CHAR_LENGTH for characters).'], CHAR_LENGTH: ['function', 'Number of characters.'],
    SUBSTR: ['function', 'SUBSTR(text, start, length): part of the text. Positions start at 1.', "SUBSTR('database', 1, 4) = 'data'"], SUBSTRING: ['function', 'Same as SUBSTR: part of the text, starting at position 1.'],
    REPLACE: ['function', 'REPLACE(text, from, to) replaces every occurrence.'], INSTR: ['function', 'Position of a piece of text inside another (0 if not found).'], LOCATE: ['function', 'LOCATE(sub, text): position of sub inside text (0 if missing).'],
    CONCAT: ['function', 'Joins texts together. In MySQL (and here) any NULL makes the whole result NULL; use CONCAT_WS or COALESCE to avoid that.'], CONCAT_WS: ['function', 'CONCAT_WS(sep, a, b, …) joins with a separator and skips NULLs.'],
    LEFT: ['function', 'LEFT(text, n): the first n characters.'], RIGHT: ['function', 'RIGHT(text, n): the last n characters.'], LPAD: ['function', 'Pads text on the left to a length.'], RPAD: ['function', 'Pads text on the right to a length.'], REVERSE: ['function', 'Reverses the text.'],
    SUBSTRING_INDEX: ['function', "SUBSTRING_INDEX(text, delim, n): text before the n-th delimiter (from the right if n < 0). Used to split strings in MySQL.", "SUBSTRING_INDEX('a@b.com', '@', -1) = 'b.com'"],
    SPLIT_PART: ['function', 'SPLIT_PART(text, delim, n) (PostgreSQL): the n-th piece.'], GROUP_CONCAT: ['aggregate', 'Joins the values of a group into one text (MySQL/SQLite). PostgreSQL: STRING_AGG.'], STRING_AGG: ['aggregate', 'Joins the values of a group into one text.'],
    COUNT: ['aggregate', 'COUNT(*) counts rows; COUNT(col) counts non-NULL values; COUNT(DISTINCT col) counts different values.'], SUM: ['aggregate', 'Adds up values (NULLs skipped).'], AVG: ['aggregate', 'Average of the non-NULL values.'], MIN: ['aggregate', 'Smallest value.'], MAX: ['aggregate', 'Largest value.'],
    STDDEV: ['aggregate', 'Standard deviation (how spread out the values are).'], VARIANCE: ['aggregate', 'Variance.'], MEDIAN: ['aggregate', 'The middle value.'],
    ROW_NUMBER: ['window', 'Numbers rows 1, 2, 3 … in each window. Ties get different numbers.'], RANK: ['window', 'Position with gaps after ties: 1, 1, 3.'], DENSE_RANK: ['window', 'Position without gaps: 1, 1, 2.'],
    NTILE: ['window', 'NTILE(n) splits rows into n buckets.'], LAG: ['window', 'Value from a previous row (default: 1 row back).', 'LAG(revenue) OVER (ORDER BY month)'], LEAD: ['window', 'Value from a following row.'],
    FIRST_VALUE: ['window', 'Value from the first row of the window frame.'], LAST_VALUE: ['window', 'Value from the last row of the frame (watch the default frame!).'], NTH_VALUE: ['window', 'Value from the n-th row of the frame.'],
    PERCENT_RANK: ['window', 'Relative rank between 0 and 1.'], CUME_DIST: ['window', 'Share of rows with a value ≤ the current one.'],
    DATE: ['function', "DATE(x) keeps only the date part: '2024-05-01 10:30' → '2024-05-01'."], STRFTIME: ['function', "STRFTIME(format, date) (SQLite): formats a date, e.g. '%Y-%m' gives year-month."], JULIANDAY: ['function', 'Day number; the difference of two JULIANDAY values is a number of days (SQLite).'],
    YEAR: ['function', 'The year of a date.'], MONTH: ['function', 'The month number (1-12).'], DAY: ['function', 'Day of the month.'], NOW: ['function', 'Current date and time.'], CURDATE: ['function', 'Current date.'], CURRENT_DATE: ['function', 'Current date.'],
    DATEDIFF: ['function', 'DATEDIFF(a, b) (MySQL): number of days from b to a.'], DATE_ADD: ['function', 'DATE_ADD(date, INTERVAL n unit): adds time.'], DATE_SUB: ['function', 'DATE_SUB(date, INTERVAL n unit): subtracts time.'],
    DATE_FORMAT: ['function', "DATE_FORMAT(date, '%Y-%m') (MySQL): formats a date."], EXTRACT: ['function', 'EXTRACT(YEAR FROM date): one part of a date.'], DATE_TRUNC: ['function', "DATE_TRUNC('month', date) (PostgreSQL): first day of the month."], TIMESTAMPDIFF: ['function', 'TIMESTAMPDIFF(unit, a, b): difference in the given unit.'],
    GREATEST: ['function', 'The largest of several values.'], LEAST: ['function', 'The smallest of several values.'], RANDOM: ['function', 'A random number.']
  };
  function fnExplain(fn) { const g = G[fn]; return g ? fn + ': ' + g[1] : null; }
  function glossaryFor(text) {
    const T = toks(text), seen = new Set(), out = [];
    const add = k => { if (G[k] && !seen.has(k)) { seen.add(k); out.push({ k, kind: G[k][0], text: G[k][1], ex: G[k][2] }); } };
    T.forEach((t, i) => {
      if (t.t !== 'w') return;
      const two = T[i + 1] && T[i + 1].t === 'w' ? t.u + ' ' + T[i + 1].u : '';
      if (two === 'GROUP BY' || two === 'ORDER BY' || two === 'PARTITION BY') add(two);
      else if (t.u === 'JOIN') { const p = T[i - 1] && T[i - 1].t === 'w' ? (T[i - 1].u === 'OUTER' ? T[i - 2].u : T[i - 1].u) : ''; add(['LEFT', 'RIGHT', 'FULL', 'CROSS', 'INNER'].includes(p) ? p + ' JOIN' : 'INNER JOIN'); }
      else if (t.u === 'IS' && (isKw(T[i + 1], 'NULL') || (isKw(T[i + 1], 'NOT') && isKw(T[i + 2], 'NULL')))) add('IS NULL');
      else if (T[i + 1] && T[i + 1].t === '(') add(t.u === 'IF' ? 'IF' : t.u);
      else if (['SELECT', 'FROM', 'WHERE', 'HAVING', 'LIMIT', 'DISTINCT', 'WITH', 'UNION', 'INTERSECT', 'EXCEPT', 'OVER', 'CASE', 'EXISTS', 'IN', 'BETWEEN', 'LIKE', 'ILIKE', 'CURRENT_DATE', 'QUALIFY', 'ROLLUP', 'FILTER'].includes(t.u)) add(t.u);
    });
    return out;
  }

  return { tokenize, toks, isKw, matchParen, splitTop, norm, parseQuery, splitStatements, translate, makeEngine, analyze, explainError, STAGES, glossaryFor, GLOSSARY: G, SqlSyntaxError, unq, qid };
});
