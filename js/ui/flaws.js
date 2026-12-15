/* Notion callout banners, Flaws tab, Before/After diffs, and one-click Apply Fix. */
(function (root) {
  'use strict';
  const { esc, icon } = root.VizDOM;

  const SEV_RANK = { error: 0, warn: 1, info: 2 };
  const SEV_LABEL = { error: 'Error', warn: 'Risk', info: 'Tip' };
  const SEV_TAG = { error: 'red', warn: 'orange', info: 'blue' };
  const SEV_CALLOUT = { error: 'red', warn: 'warn', info: 'blue' };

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

  function diffHtml(fixObj, idx) {
    if (!fixObj) return '';
    return '<div class="fix-diff">' +
      '<div class="fix-line del">− ' + esc(fixObj.beforeLine) + '</div>' +
      '<div class="fix-line add">+ ' + esc(fixObj.afterLine) + '</div>' +
      '<button type="button" class="btn sm pri" data-apply-fix="' + idx + '" style="margin-top:6px">Apply fix</button>' +
      '</div>';
  }

  function renderTopBanner(model, sql, onApplyFix) {
    const el = document.getElementById('topBanner');
    if (!el) return;
    const errs = (model && model.errors) || [];
    const fatalFindings = ((model && model.findings) || []).filter(f => f.sev === 'error');
    const fixes = [];
    const parts = [];

    if (model && model.unsupported && model.unsupported.length) {
      const kws = model.unsupported.map(u => u.keyword).join(', ');
      parts.push('<div class="callout warn"><span class="callout-ico">' + icon('layers', 15) + '</span><div class="callout-body">' +
        '<h4>Unsupported in browser SQLite (' + esc(kws) + ') — showing Structure-only plan</h4>' +
        '<p>' + esc(model.unsupported.map(u => u.reason).join(' ')) + '</p></div></div>');
    }

    errs.forEach(e => {
      const isNoTbl = /does not exist|no such table/i.test(e.title || '');
      parts.push('<div class="callout red"><span class="callout-ico">' + icon('x-circle', 15) + '</span><div class="callout-body">' +
        '<h4>' + esc(e.title) + '</h4><p>' + esc(e.detail) + '</p>' +
        (isNoTbl ? '<div class="ctrl-group" style="margin-top:8px"><button type="button" class="btn sm" data-fallback-struct="1">Switch to Structure mode</button><button type="button" class="btn sm pri" data-fallback-synth="1">' + icon('sparkles', 13) + ' Fill with sample rows</button></div>' : '') +
        '</div></div>');
    });

    fatalFindings.forEach(f => {
      const fx = computeAutoFix(f, sql);
      let fxHtml = '';
      if (fx) {
        const idx = fixes.length;
        fixes.push({ fx, f });
        fxHtml = diffHtml(fx, idx);
      }
      parts.push('<div class="callout red"><span class="callout-ico">' + icon('alert-triangle', 15) + '</span><div class="callout-body"><h4>' + esc(f.title) + '</h4><p>' + esc(f.detail) + (f.fix ? ' <b>Fix:</b> ' + esc(f.fix) : '') + '</p>' + fxHtml + '</div></div>');
    });

    el.innerHTML = parts.join('');
    el.querySelectorAll('[data-apply-fix]').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = fixes[+btn.dataset.applyFix];
        if (entry && onApplyFix) onApplyFix(entry.fx.sql, entry.f);
      });
    });
  }

  function renderFlawsTab(model, sql, onJumpStep, onApplyFix) {
    const pane = document.getElementById('paneFlaws');
    const badge = document.getElementById('flawBadge');
    if (!pane) return;

    const list = ((model && model.findings) || []).slice().sort((a, b) => (SEV_RANK[a.sev] ?? 9) - (SEV_RANK[b.sev] ?? 9));
    if (badge) {
      badge.textContent = String(list.length);
      badge.className = 'tag ' + (list.length === 0 ? 'green' : list.some(f => f.sev === 'error') ? 'red' : 'orange');
    }

    if (!list.length) {
      pane.innerHTML = '<div class="callout"><span class="callout-ico">' + icon('check-circle', 15) + '</span><div class="callout-body"><h4>No flaws or traps detected</h4><p>Your query follows clean SQL rules for this dataset.</p></div></div>';
      return;
    }

    const fixes = [];
    const spans = root.VizEditor && root.VizEditor.findFlawSpans ? root.VizEditor.findFlawSpans(sql || '', list) : [];
    pane.innerHTML = '<div class="flaw-list">' + list.map(f => {
      const fx = computeAutoFix(f, sql);
      let fxHtml = '';
      if (fx) {
        const idx = fixes.length;
        fixes.push({ fx, f });
        fxHtml = diffHtml(fx, idx);
      }
      const sp = spans.find(x => x.id === f.id);
      const snip = sp && sql ? sql.slice(sp.s, sp.e).replace(/\s+/g, ' ').trim() : '';
      const fIco = f.sev === 'error' ? icon('x-circle', 15) : f.sev === 'warn' ? icon('alert-triangle', 15) : icon('info', 15);
      return '<article class="callout ' + esc(SEV_CALLOUT[f.sev] || '') + '">' +
        '<span class="callout-ico">' + fIco + '</span>' +
        '<div class="callout-body">' +
        '<h4 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span class="tag ' + esc(SEV_TAG[f.sev] || 'gray') + '">' + esc(SEV_LABEL[f.sev] || f.sev) + '</span>' +
        '<span>' + esc(f.title) + '</span>' +
        (f.where && f.where !== 'query' ? '<span class="tag gray">in ' + esc(f.where) + '</span>' : '') +
        (f.stepId ? '<button type="button" class="btn sm link" data-jump-step="' + esc(f.stepId) + '" style="margin-left:auto">See step →</button>' : '') +
        '</h4>' +
        '<p>' + esc(f.detail) + '</p>' +
        (snip ? '<div style="margin-top:4px"><code class="flaw-snip">' + esc(snip.slice(0, 80)) + '</code></div>' : '') +
        (f.fix ? '<div class="flaw-fix">Fix: ' + esc(f.fix) + '</div>' : '') +
        fxHtml +
        '</div></article>';
    }).join('') + '</div>';

    pane.querySelectorAll('[data-jump-step]').forEach(btn => {
      btn.addEventListener('click', () => onJumpStep && onJumpStep(btn.dataset.jumpStep));
    });
    pane.querySelectorAll('[data-apply-fix]').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = fixes[+btn.dataset.applyFix];
        if (entry && onApplyFix) onApplyFix(entry.fx.sql, entry.f);
      });
    });
  }

  root.VizFlaws = { renderTopBanner, renderFlawsTab, computeAutoFix };
})(this);
