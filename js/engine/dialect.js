/* Multi-dialect SQL translator (PostgreSQL, SQL Server, Oracle, ROLLUP -> SQLite) + unsupported detector. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const V = require('./viz-core.js');
    module.exports = factory(V);
  } else {
    root.VizDialect = factory(root.SQLViz);
  }
})(this, function (V) {
  'use strict';

  const tokenize = V.tokenize;
  const toks = V.toks;
  const isKw = V.isKw;
  const matchParen = V.matchParen;
  const splitTop = V.splitTop;

  function checkUnsupported(sql) {
    const T = toks(sql);
    const out = [];
    const seen = new Set();
    const add = (keyword, reason) => {
      if (seen.has(keyword)) return;
      seen.add(keyword);
      out.push({ keyword, reason });
    };

    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.t !== 'w') continue;
      if ((t.u === 'PIVOT' || t.u === 'UNPIVOT') && T[i + 1] && T[i + 1].t === '(') {
        add(t.u, t.u + ' reshapes rows into columns dynamically, which SQLite does not support.');
      } else if (t.u === 'MERGE' && (i === 0 || isKw(T[i + 1], 'INTO'))) {
        add('MERGE', 'MERGE INTO (upsert) is not supported in SQLite.');
      } else if (t.u === 'LATERAL') {
        add('LATERAL', 'LATERAL correlated joins in FROM are not supported in SQLite.');
      } else if ((t.u === 'CROSS' || t.u === 'OUTER') && isKw(T[i + 1], 'APPLY')) {
        add(t.u + ' APPLY', t.u + ' APPLY (SQL Server correlated join) is not supported in SQLite.');
      } else if (t.u === 'CONNECT' && isKw(T[i + 1], 'BY')) {
        add('CONNECT BY', 'Oracle hierarchical CONNECT BY is not supported in SQLite (use WITH RECURSIVE instead).');
      }
    }
    return out;
  }

  function detectDialect(sql) {
    const T = toks(sql);
    let hasPg = false, hasMs = false, hasOra = false, hasQualify = false, hasMysql = false;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.t === 'op' && t.v === '::') hasPg = true;
      if (t.t === 'qid' && t.v.startsWith('[')) hasMs = true;
      if (t.t !== 'w') continue;
      if (t.u === 'ILIKE' || t.u === 'DATE_TRUNC' || t.u === 'STRING_AGG' || t.u === 'GENERATE_SERIES') hasPg = true;
      if (t.u === 'DISTINCT' && isKw(T[i + 1], 'ON')) hasPg = true;
      if ((t.u === 'TOP' && isKw(T[i - 1], 'SELECT', 'DISTINCT')) || t.u === 'GETDATE' || t.u === 'DATEADD' || (t.u === 'ISNULL' && T[i + 1] && T[i + 1].t === '(')) {
        if (t.u === 'ISNULL') {
          const j = matchParen(T, i + 1);
          if (j > 0 && splitTop(sql.slice(T[i + 1].e, T[j].s), 0).length === 2) hasMs = true;
        } else hasMs = true;
      }
      if (t.u === 'NVL' || t.u === 'NVL2' || t.u === 'DECODE' || t.u === 'SYSDATE' || t.u === 'MINUS' || (t.u === 'DUAL' && isKw(T[i - 1], 'FROM'))) hasOra = true;
      if (t.u === 'QUALIFY') hasQualify = true;
      if (t.u === 'DATE_FORMAT' || t.u === 'DATE_SUB' || t.u === 'DATE_ADD' || t.u === 'SUBSTRING_INDEX' || t.u === 'GROUP_CONCAT') hasMysql = true;
    }
    if (hasQualify) return 'Snowflake / BigQuery';
    if (hasPg) return 'PostgreSQL';
    if (hasMs) return 'SQL Server';
    if (hasOra) return 'Oracle';
    if (hasMysql) return 'MySQL';
    return 'Standard SQL';
  }

  function mapPgType(raw) {
    const u = String(raw || '').toUpperCase().replace(/\(.*\)/, '').trim();
    if (/^(INT|INT2|INT4|INT8|INTEGER|BIGINT|SMALLINT|TINYINT|SERIAL|BIGSERIAL)$/.test(u)) return 'INTEGER';
    if (/^(REAL|FLOAT|FLOAT4|FLOAT8|DOUBLE|NUMERIC|DECIMAL|NUMBER)$/.test(u)) return 'REAL';
    return 'TEXT';
  }

  function applyReplacements(sql, reps) {
    reps.sort((a, b) => a.s - b.s || (b.e - b.s) - (a.e - a.s));
    let out = '', p = 0;
    for (const r of reps) {
      if (r.s < p) continue;
      out += sql.slice(p, r.s) + r.text;
      p = r.e;
    }
    return out + sql.slice(p);
  }

  function translateTokenPass(sql, notes) {
    const T = toks(sql);
    const reps = [];
    const note = msg => { if (notes && !notes.includes(msg)) notes.push(msg); };

    const argsOf = openIdx => {
      const close = matchParen(T, openIdx);
      if (close < 0) return null;
      const inner = sql.slice(T[openIdx].e, T[close].s);
      const parts = splitTop(inner, 0).map(p => p.text);
      return { close, inner, parts };
    };

    for (let i = 0; i < T.length; i++) {
      const t = T[i], nx = T[i + 1];

      // SQL Server [ident] -> "ident"
      if (t.t === 'qid' && t.v.startsWith('[')) {
        reps.push({ s: t.s, e: t.e, text: '"' + t.v.slice(1, -1).replace(/"/g, '""') + '"' });
        note('[identifier] -> "identifier"');
        continue;
      }

      // PostgreSQL ILIKE -> LIKE
      if (t.t === 'w' && t.u === 'ILIKE') {
        reps.push({ s: t.s, e: t.e, text: 'LIKE' });
        note('ILIKE -> LIKE');
        continue;
      }

      // Oracle bare SYSDATE -> now()
      if (t.t === 'w' && t.u === 'SYSDATE' && !(nx && nx.t === '(')) {
        reps.push({ s: t.s, e: t.e, text: 'now()' });
        note('SYSDATE -> now()');
        continue;
      }

      // Oracle FROM DUAL -> omit
      if (t.t === 'w' && t.u === 'FROM' && isKw(nx, 'DUAL') && !(T[i + 2] && T[i + 2].t === '.')) {
        reps.push({ s: t.s, e: nx.e, text: '' });
        note('FROM DUAL omitted');
        i++;
        continue;
      }

      // Postgres ::type cast -> CAST(lhs AS type)
      if (t.t === 'op' && t.v === '::' && nx && i > 0) {
        let lhsStartIdx = i - 1;
        if (T[lhsStartIdx].t === ')') {
          let depth = 0, m = lhsStartIdx;
          for (; m >= 0; m--) {
            if (T[m].t === ')') depth++;
            else if (T[m].t === '(') { depth--; if (!depth) break; }
          }
          lhsStartIdx = m;
          if (lhsStartIdx > 0 && T[lhsStartIdx - 1].t === 'w') lhsStartIdx--;
        } else {
          while (lhsStartIdx >= 2 && T[lhsStartIdx - 1].t === '.' && (T[lhsStartIdx - 2].t === 'w' || T[lhsStartIdx - 2].t === 'qid')) {
            lhsStartIdx -= 2;
          }
        }
        let typeEndIdx = i + 1;
        let typeEndPos = nx.e;
        if (T[i + 2] && T[i + 2].t === '(') {
          const c = matchParen(T, i + 2);
          if (c >= 0) { typeEndIdx = c; typeEndPos = T[c].e; }
        }
        const lhsText = sql.slice(T[lhsStartIdx].s, t.s).trim();
        const rawType = sql.slice(nx.s, typeEndPos).trim();
        const mapped = mapPgType(rawType);
        // Remove any reps overlapping lhs to avoid conflict, wrap recursively
        for (let r = reps.length - 1; r >= 0; r--) {
          if (reps[r].s >= T[lhsStartIdx].s && reps[r].e <= typeEndPos) reps.splice(r, 1);
        }
        const lhsTranslated = translateTokenPass(lhsText, notes);
        reps.push({ s: T[lhsStartIdx].s, e: typeEndPos, text: 'CAST(' + lhsTranslated + ' AS ' + mapped + ')' });
        note('::' + rawType + ' -> CAST(... AS ' + mapped + ')');
        i = typeEndIdx;
        continue;
      }

      // Postgres quoted INTERVAL '3 days' after + or -
      if (t.t === 'w' && t.u === 'INTERVAL' && i >= 2 && T[i - 1].t === 'op' && (T[i - 1].v === '+' || T[i - 1].v === '-') && nx && nx.t === 'str') {
        const strVal = nx.v.slice(1, -1).trim();
        const m = /^(-?\d+)\s+([A-Za-z]+)$/.exec(strVal);
        if (m) {
          let k = i - 2;
          if (T[k].t === ')') {
            let depth = 0, p = k;
            for (; p >= 0; p--) { if (T[p].t === ')') depth++; else if (T[p].t === '(') { depth--; if (!depth) break; } }
            k = p > 0 && T[p - 1].t === 'w' ? p - 1 : p;
          } else {
            while (k >= 2 && T[k - 1].t === '.') k -= 2;
          }
          const lhs = sql.slice(T[k].s, T[i - 1].s).trim();
          const sign = T[i - 1].v === '-' ? '-' : '';
          for (let r = reps.length - 1; r >= 0; r--) if (reps[r].s >= T[k].s) reps.splice(r, 1);
          reps.push({ s: T[k].s, e: nx.e, text: 'date_add_fn(' + translateTokenPass(lhs, notes) + ', ' + sign + m[1] + ", '" + m[2].toUpperCase() + "')" });
          note("INTERVAL '" + strVal + "'");
          i++;
          continue;
        }
      }

      // SQL Server OFFSET n ROWS FETCH NEXT m ROWS ONLY
      if (t.t === 'w' && t.u === 'OFFSET' && nx && nx.t === 'num') {
        let p = i + 2;
        if (isKw(T[p], 'ROW', 'ROWS')) p++;
        if (isKw(T[p], 'FETCH') && isKw(T[p + 1], 'NEXT', 'FIRST') && T[p + 2] && T[p + 2].t === 'num') {
          let eIdx = p + 3;
          while (T[eIdx] && isKw(T[eIdx], 'ROW', 'ROWS', 'ONLY')) eIdx++;
          reps.push({ s: t.s, e: T[eIdx - 1].e, text: 'LIMIT ' + T[p + 2].v + ' OFFSET ' + nx.v });
          note('OFFSET ... FETCH -> LIMIT ... OFFSET');
          i = eIdx - 1;
          continue;
        }
      }

      // Function calls
      if (t.t === 'w' && nx && nx.t === '(' && !(T[i - 1] && T[i - 1].t === '.')) {
        const u = t.u;
        let A;
        if (u === 'ISNULL' && (A = argsOf(i + 1)) && A.parts.length === 2) {
          reps.push({ s: t.s, e: T[A.close].e, text: 'IFNULL(' + A.parts.map(x => translateTokenPass(x, notes)).join(', ') + ')' });
          note('ISNULL(a, b) -> IFNULL(a, b)');
          i = A.close; continue;
        }
        if (u === 'NVL' && (A = argsOf(i + 1)) && A.parts.length === 2) {
          reps.push({ s: t.s, e: T[A.close].e, text: 'IFNULL(' + A.parts.map(x => translateTokenPass(x, notes)).join(', ') + ')' });
          note('NVL(a, b) -> IFNULL(a, b)');
          i = A.close; continue;
        }
        if (u === 'NVL2' && (A = argsOf(i + 1)) && A.parts.length === 3) {
          const [a, b, c] = A.parts.map(x => translateTokenPass(x, notes));
          reps.push({ s: t.s, e: T[A.close].e, text: 'CASE WHEN (' + a + ') IS NOT NULL THEN (' + b + ') ELSE (' + c + ') END' });
          note('NVL2 -> CASE WHEN ... IS NOT NULL');
          i = A.close; continue;
        }
        if (u === 'DECODE' && (A = argsOf(i + 1)) && A.parts.length >= 3) {
          const ps = A.parts.map(x => translateTokenPass(x, notes));
          const expr = ps[0];
          let caseSql = 'CASE (' + expr + ')';
          let k = 1;
          for (; k + 1 < ps.length; k += 2) {
            caseSql += ' WHEN ' + ps[k] + ' THEN ' + ps[k + 1];
          }
          if (k < ps.length) caseSql += ' ELSE ' + ps[k];
          caseSql += ' END';
          reps.push({ s: t.s, e: T[A.close].e, text: caseSql });
          note('DECODE -> CASE');
          i = A.close; continue;
        }
        if (u === 'STRING_AGG' && (A = argsOf(i + 1)) && A.parts.length >= 2) {
          const expr = translateTokenPass(A.parts[0], notes);
          const sepClean = A.parts[1].replace(/\bORDER\s+BY\b[\s\S]*$/i, '').trim();
          reps.push({ s: t.s, e: T[A.close].e, text: 'GROUP_CONCAT(' + expr + ', ' + translateTokenPass(sepClean, notes) + ')' });
          note('STRING_AGG -> GROUP_CONCAT');
          i = A.close; continue;
        }
      }
    }

    return applyReplacements(sql, reps);
  }

  function rewriteGroupingExtensions(sql, notes) {
    // Handles GROUP BY ROLLUP(...), GROUP BY ... WITH ROLLUP, CUBE(...), and GROUPING SETS(...)
    const hasSemi = /;\s*$/.test(sql);
    const cleanSql = sql.replace(/;\s*$/, '');
    const T = toks(cleanSql);
    let gbIdx = -1;
    for (let i = 0; i < T.length - 1; i++) {
      if (T[i].d === 0 && isKw(T[i], 'GROUP') && isKw(T[i + 1], 'BY')) { gbIdx = i; break; }
    }
    if (gbIdx < 0) return { sql, hasRollup: false };

    let havingIdx = -1;
    let postIdx = T.length;
    for (let i = gbIdx + 2; i < T.length; i++) {
      if (T[i].d !== 0) continue;
      if (havingIdx < 0 && isKw(T[i], 'HAVING')) {
        havingIdx = i;
        continue;
      }
      if (isKw(T[i], 'WINDOW', 'QUALIFY', 'LIMIT', 'OFFSET') || (isKw(T[i], 'ORDER') && isKw(T[i + 1], 'BY'))) {
        postIdx = i;
        break;
      }
    }
    const gbEndPos = havingIdx >= 0 ? T[havingIdx].s : (postIdx < T.length ? T[postIdx].s : cleanSql.length);
    const gbBody = cleanSql.slice(T[gbIdx + 1].e, gbEndPos).trim();
    const gT = toks(gbBody);

    let sets = null;
    let kindLabel = 'ROLLUP';

    if (isKw(gT[0], 'ROLLUP') && gT[1] && gT[1].t === '(') {
      const c = matchParen(gT, 1);
      if (c >= 0) {
        const keys = splitTop(gbBody.slice(gT[1].e, gT[c].s), 0).map(p => p.text).filter(Boolean);
        if (keys.length) {
          sets = [];
          for (let level = keys.length; level >= 0; level--) sets.push(keys.slice(0, level));
        }
      }
    } else if (gT.length >= 3 && isKw(gT[gT.length - 2], 'WITH') && isKw(gT[gT.length - 1], 'ROLLUP')) {
      const keys = splitTop(gbBody.slice(0, gT[gT.length - 2].s), 0).map(p => p.text).filter(Boolean);
      if (keys.length) {
        sets = [];
        for (let level = keys.length; level >= 0; level--) sets.push(keys.slice(0, level));
      }
    } else if (isKw(gT[0], 'CUBE') && gT[1] && gT[1].t === '(') {
      const c = matchParen(gT, 1);
      if (c >= 0) {
        const keys = splitTop(gbBody.slice(gT[1].e, gT[c].s), 0).map(p => p.text).filter(Boolean);
        if (keys.length && keys.length <= 4) {
          kindLabel = 'CUBE';
          sets = [];
          const total = 1 << keys.length;
          for (let mask = total - 1; mask >= 0; mask--) {
            const sub = [];
            for (let b = 0; b < keys.length; b++) if (mask & (1 << b)) sub.push(keys[b]);
            sets.push(sub);
          }
          sets.sort((a, b) => b.length - a.length);
        }
      }
    } else if (isKw(gT[0], 'GROUPING') && isKw(gT[1], 'SETS') && gT[2] && gT[2].t === '(') {
      const c = matchParen(gT, 2);
      if (c >= 0) {
        kindLabel = 'GROUPING SETS';
        const rawSets = splitTop(gbBody.slice(gT[2].e, gT[c].s), 0).map(p => p.text.trim());
        sets = rawSets.map(item => {
          if (/^\(\s*\)$/.test(item)) return [];
          const it = toks(item);
          if (it[0] && it[0].t === '(' && matchParen(it, 0) === it.length - 1) {
            return splitTop(item.slice(1, -1), 0).map(p => p.text).filter(Boolean);
          }
          return item ? [item] : [];
        });
      }
    }

    if (!sets || !sets.length) return { sql, hasRollup: false };

    // Extract SELECT list and FROM/WHERE, preserving leading CTE WITH prefix
    const selIdx = T.findIndex(t => t.d === 0 && isKw(t, 'SELECT'));
    const fromIdx = T.findIndex(t => t.d === 0 && isKw(t, 'FROM'));
    if (selIdx < 0 || fromIdx < 0 || fromIdx < selIdx) return { sql, hasRollup: false };

    const ctePrefix = cleanSql.slice(0, T[selIdx].s);
    const selItems = splitTop(cleanSql.slice(T[selIdx].e, T[fromIdx].s), 0).map(p => p.text);
    const fromWhere = cleanSql.slice(T[fromIdx].s, T[gbIdx].s).trim();
    const havingClause = havingIdx >= 0 ? ' ' + cleanSql.slice(T[havingIdx].s, postIdx < T.length ? T[postIdx].s : cleanSql.length).trim() : '';
    const postTail = postIdx < T.length ? ' ' + cleanSql.slice(T[postIdx].s).trim() : '';

    // Collect union of all keys across grouping sets
    const allKeyNorms = [];
    sets.forEach(s => s.forEach(k => {
      const kn = V.norm(k);
      if (!allKeyNorms.includes(kn)) allKeyNorms.push(kn);
    }));

    const branches = sets.map(activeKeys => {
      const activeNorms = new Set(activeKeys.map(k => V.norm(k)));
      const proj = selItems.map(item => {
        const itToks = toks(item);
        let expr = item, alias = null;
        const n = itToks.length;
        if (n >= 3 && isKw(itToks[n - 2], 'AS')) {
          alias = itToks[n - 1].v;
          expr = item.slice(0, itToks[n - 2].s).trim();
        }
        const en = V.norm(expr);
        if (allKeyNorms.includes(en) && !activeNorms.has(en)) {
          return 'NULL AS ' + (alias || expr.split('.').pop());
        }
        return item;
      }).join(', ');
      const grp = activeKeys.length ? ' GROUP BY ' + activeKeys.join(', ') : '';
      return 'SELECT ' + proj + ' ' + fromWhere + grp + havingClause;
    });

    if (notes) notes.push('GROUP BY ' + kindLabel + ' expanded into UNION ALL subtotal levels');
    return { sql: ctePrefix + branches.join('\nUNION ALL\n') + postTail + (hasSemi ? ';' : ''), hasRollup: true };
  }

  function rewriteDistinctOn(sql, notes) {
    const T = toks(sql);
    if (!(isKw(T[0], 'SELECT') && isKw(T[1], 'DISTINCT') && isKw(T[2], 'ON') && T[3] && T[3].t === '(')) {
      return sql;
    }
    const c = matchParen(T, 3);
    if (c < 0) return sql;
    const partKeys = sql.slice(T[3].e, T[c].s).trim();
    const hasSemi = /;\s*$/.test(sql);
    const rest = sql.slice(T[c].e).trim().replace(/;\s*$/, '');
    // Split trailing ORDER BY / LIMIT so ROW_NUMBER uses ORDER BY
    const RT = toks(rest);
    let ordIdx = -1, limIdx = -1;
    for (let i = 0; i < RT.length; i++) {
      if (RT[i].d !== 0) continue;
      if (ordIdx < 0 && isKw(RT[i], 'ORDER') && isKw(RT[i + 1], 'BY')) ordIdx = i;
      if (limIdx < 0 && isKw(RT[i], 'LIMIT')) limIdx = i;
    }
    const coreRest = ordIdx >= 0 ? rest.slice(0, RT[ordIdx].s).trim() : (limIdx >= 0 ? rest.slice(0, RT[limIdx].s).trim() : rest);
    const ordText = ordIdx >= 0 ? rest.slice(RT[ordIdx].s, limIdx >= 0 ? RT[limIdx].s : rest.length).trim() : ('ORDER BY ' + partKeys);
    const limText = limIdx >= 0 ? ' ' + rest.slice(RT[limIdx].s).trim() : '';

    // Parse SELECT items to keep final column names clean
    const fromInCore = toks(coreRest).findIndex(t => t.d === 0 && isKw(t, 'FROM'));
    const selList = fromInCore >= 0 ? coreRest.slice(0, toks(coreRest)[fromInCore].s).trim() : coreRest;
    const afterSel = fromInCore >= 0 ? coreRest.slice(toks(coreRest)[fromInCore].s).trim() : '';
    const outCols = splitTop(selList, 0).map(p => {
      const pt = toks(p.text);
      const asI = pt.findIndex(x => x.d === 0 && isKw(x, 'AS'));
      if (asI >= 0 && pt[asI + 1]) return pt[asI + 1].v;
      return p.text.split('.').pop();
    }).join(', ');

    if (notes) notes.push('DISTINCT ON rewritten as ROW_NUMBER() OVER (PARTITION BY ...)');
    return 'SELECT ' + outCols + ' FROM (SELECT ' + selList + ', ROW_NUMBER() OVER (PARTITION BY ' + partKeys + ' ' + ordText + ') AS __dn_rn ' + afterSel + ') WHERE __dn_rn = 1' + limText + (hasSemi ? ';' : '');
  }

  function rewriteGenerateSeries(sql, notes) {
    const T = toks(sql);
    for (let i = 0; i < T.length - 1; i++) {
      if (T[i].t === 'w' && T[i].u === 'GENERATE_SERIES' && T[i + 1].t === '(') {
        const c = matchParen(T, i + 1);
        if (c < 0) continue;
        const parts = splitTop(sql.slice(T[i + 1].e, T[c].s), 0).map(p => p.text);
        if (parts.length < 2) continue;
        const start = parts[0], stop = parts[1], step = parts[2] || '1';
        const replaced = sql.slice(0, T[i].s) + '__gs' + sql.slice(T[c].e);
        const cte = '__gs(value) AS (SELECT ' + start + ' UNION ALL SELECT value + (' + step + ') FROM __gs WHERE value + (' + step + ') <= (' + stop + '))';
        if (notes) notes.push('GENERATE_SERIES -> recursive CTE __gs');
        if (/^\s*WITH\s+RECURSIVE\b/i.test(replaced)) {
          return replaced.replace(/^\s*WITH\s+RECURSIVE\s+/i, 'WITH RECURSIVE ' + cte + ', ');
        }
        if (/^\s*WITH\b/i.test(replaced)) {
          return replaced.replace(/^\s*WITH\s+/i, 'WITH RECURSIVE ' + cte + ', ');
        }
        return 'WITH RECURSIVE ' + cte + '\n' + replaced;
      }
    }
    return sql;
  }

  function toSqlite(sql) {
    const src = String(sql || '');
    const dialect = detectDialect(src);
    const unsupported = checkUnsupported(src);
    const notes = [];
    const hasQualify = toks(src).some(t => t.t === 'w' && t.u === 'QUALIFY');

    if (unsupported.length) {
      return { sql: src, dialect, notes, unsupported, hasRollup: false, hasQualify };
    }

    let out = translateTokenPass(src, notes);
    out = rewriteGenerateSeries(out, notes);
    out = rewriteDistinctOn(out, notes);
    const ro = rewriteGroupingExtensions(out, notes);
    out = ro.sql;

    // Also record TOP / FETCH notes if present so badge notes stay accurate
    if (toks(src).some((t, i, a) => t.t === 'w' && t.u === 'TOP' && isKw(a[i - 1], 'SELECT', 'DISTINCT'))) {
      if (!notes.includes('TOP n -> LIMIT n')) notes.push('TOP n -> LIMIT n');
    }

    return {
      sql: out,
      dialect,
      notes,
      unsupported,
      hasRollup: ro.hasRollup,
      hasQualify
    };
  }

  return { detectDialect, toSqlite, checkUnsupported };
});
