/* Tier 3 Power & Teaching Tools: SQL Formatter, Glossary Modal, SVG/PNG/MD Export, Query Compare, Practice Mode. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const V = require('../engine/viz-core.js');
    module.exports = factory(V, null);
  } else {
    root.VizTools = factory(root.SQLViz, root.VizDOM);
  }
})(this, function (V, DOM) {
  'use strict';

  const esc = DOM ? DOM.esc : (s => String(s));
  const valHtml = DOM ? DOM.valHtml : (s => String(s));
  const toast = DOM ? DOM.toast : (() => {});
  const icon = DOM && DOM.icon ? DOM.icon : (() => '');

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

  /* ================= 2. Interactive SQL Glossary Modal ================= */
  function openGlossaryModal(activeSql) {
    const layer = document.getElementById('layer');
    if (!layer) return;
    const used = V.glossaryFor(activeSql || '');
    const usedSet = new Set(used.map(u => u.k));
    const entries = Object.keys(V.GLOSSARY).map(k => ({
      k,
      kind: V.GLOSSARY[k][0],
      text: V.GLOSSARY[k][1],
      ex: V.GLOSSARY[k][2] || ''
    }));
    const kinds = ['all', 'clause', 'window', 'aggregate', 'function', 'operator', 'expression'];

    let activeKind = 'all';
    let query = '';

    const draw = () => {
      const q = query.trim().toLowerCase();
      const filtered = entries.filter(e => {
        if (activeKind !== 'all' && e.kind !== activeKind) return false;
        if (q && !e.k.toLowerCase().includes(q) && !e.text.toLowerCase().includes(q)) return false;
        return true;
      });
      const listEl = layer.querySelector('#glossaryList');
      if (!listEl) return;
      listEl.innerHTML = filtered.length
        ? filtered.map(e =>
          '<div class="glossary-card' + (usedSet.has(e.k) ? ' used' : '') + '">' +
          '<div class="glossary-card-h"><span class="mono" style="font-weight:700">' + esc(e.k) + '</span>' +
          '<span class="tag ' + (e.kind === 'window' ? 'green' : e.kind === 'aggregate' ? 'purple' : e.kind === 'clause' ? 'blue' : 'gray') + '">' + esc(e.kind) + '</span>' +
          (usedSet.has(e.k) ? '<span class="tag orange">In your query</span>' : '') +
          '</div>' +
          '<p>' + esc(e.text) + '</p>' +
          (e.ex ? '<code class="flaw-snip">' + esc(e.ex) + '</code>' : '') +
          '</div>'
        ).join('')
        : '<div class="empty-state" style="padding:20px"><p>No matching SQL terms found.</p></div>';
    };

    layer.innerHTML =
      '<div class="scrim" data-close-modal="1"></div>' +
      '<div class="modal" role="dialog" aria-label="SQL Glossary and Cheat Sheet">' +
      '<div class="modal-h"><b>SQL Glossary &amp; Cheat Sheet (' + entries.length + ' terms)</b>' +
      '<button type="button" class="btn sm" data-close-modal="1">Close</button></div>' +
      '<div class="modal-b">' +
      (used.length ? '<div style="margin-bottom:10px"><div class="sec-label" style="margin-bottom:5px">Used in your current query</div><div class="stat-row">' +
        used.map(u => '<button type="button" class="btn sm" data-gterm="' + esc(u.k) + '">' + esc(u.k) + '</button>').join('') +
        '</div></div>' : '') +
      '<div class="ctrl-group" style="margin-bottom:10px">' +
      '<input type="search" id="glossarySearch" class="sb-search" style="margin:0;flex:1;min-width:180px" placeholder="Search clause, window, function…">' +
      kinds.map(k => '<button type="button" class="btn sm' + (k === 'all' ? ' pri' : '') + '" data-gkind="' + k + '">' + k + '</button>').join('') +
      '</div>' +
      '<div class="glossary-grid" id="glossaryList"></div>' +
      '</div></div>';

    draw();

    layer.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', () => { layer.innerHTML = ''; }));
    const sIn = layer.querySelector('#glossarySearch');
    if (sIn) sIn.addEventListener('input', e => { query = e.target.value; draw(); });
    layer.querySelectorAll('[data-gkind]').forEach(b => {
      b.addEventListener('click', () => {
        activeKind = b.dataset.gkind;
        layer.querySelectorAll('[data-gkind]').forEach(x => x.classList.toggle('pri', x === b));
        draw();
      });
    });
    layer.querySelectorAll('[data-gterm]').forEach(b => {
      b.addEventListener('click', () => {
        query = b.dataset.gterm;
        if (sIn) sIn.value = query;
        activeKind = 'all';
        layer.querySelectorAll('[data-gkind]').forEach(x => x.classList.toggle('pri', x.dataset.gkind === 'all'));
        draw();
      });
    });
  }

  /* ================= 3. Export (Standalone SVG, PNG, Markdown) ================= */
  function buildStandalonePlanSvg() {
    const canvas = document.getElementById('planCanvas');
    const layerEl = canvas && canvas.querySelector('.plan-layer');
    if (!layerEl) return null;
    const cs = getComputedStyle(document.documentElement);
    const cv = name => (cs.getPropertyValue(name) || '').trim() || '#37352f';

    const w = parseInt(layerEl.style.width, 10) || 800;
    const h = parseInt(layerEl.style.height, 10) || 400;
    const bg = cv('--surface');
    const border = cv('--border-strong');
    const ink = cv('--ink');
    const muted = cv('--ink-muted');
    const ink2 = cv('--ink-2');
    const accent = cv('--accent');
    const surf2 = cv('--surface-2');

    let body = '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="' + esc(bg) + '" rx="8"/>';
    body += '<defs><marker id="expArr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="' + esc(muted) + '"/></marker></defs>';

    // Copy containers from existing SVG
    const origSvg = layerEl.querySelector('.plan-svg');
    if (origSvg) {
      origSvg.querySelectorAll('g').forEach(g => {
        const rects = g.querySelectorAll('rect');
        const txt = g.querySelector('text');
        if (rects[0]) {
          body += '<rect x="' + rects[0].getAttribute('x') + '" y="' + rects[0].getAttribute('y') + '" width="' + rects[0].getAttribute('width') + '" height="' + rects[0].getAttribute('height') + '" rx="8" fill="' + esc(surf2) + '" stroke="' + esc(border) + '" stroke-dasharray="5 4"/>';
        }
        if (txt) {
          body += '<text x="' + txt.getAttribute('x') + '" y="' + txt.getAttribute('y') + '" font-family="system-ui, sans-serif" font-size="11.5" font-weight="600" fill="' + esc(muted) + '">' + esc(txt.textContent) + '</text>';
        }
      });
      origSvg.querySelectorAll('path[marker-end]').forEach(p => {
        body += '<path d="' + esc(p.getAttribute('d')) + '" fill="none" stroke="' + esc(muted) + '" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#expArr)"/>';
      });
    }

    // Render cards cleanly
    layerEl.querySelectorAll('.plan-node').forEach(card => {
      const x = parseFloat(card.style.left) || 0;
      const y = parseFloat(card.style.top) || 0;
      const cw = parseFloat(card.style.width) || 210;
      const ch = parseFloat(card.style.height) || 108;
      const isAct = card.classList.contains('active');
      const tag = (card.querySelector('.tag') || {}).textContent || '';
      const title = (card.querySelector('.plan-node-title') || {}).textContent || '';
      const rows = (card.querySelector('.plan-node-props') || {}).textContent || '';
      const detail = (card.querySelector('.plan-node-detail') || {}).textContent || '';

      body += '<rect x="' + x + '" y="' + y + '" width="' + cw + '" height="' + ch + '" rx="6" fill="' + esc(bg) + '" stroke="' + esc(isAct ? accent : border) + '" stroke-width="' + (isAct ? '2' : '1') + '"/>';
      body += '<text x="' + (x + 11) + '" y="' + (y + 21) + '" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="' + esc(accent) + '">' + esc(tag) + '</text>';
      body += '<text x="' + (x + 11) + '" y="' + (y + 42) + '" font-family="system-ui, sans-serif" font-size="12.5" font-weight="700" fill="' + esc(ink) + '">' + esc(title.slice(0, 26)) + '</text>';
      body += '<text x="' + (x + 11) + '" y="' + (y + 62) + '" font-family="system-ui, sans-serif" font-size="11" fill="' + esc(muted) + '">' + esc(rows.slice(0, 28)) + '</text>';
      if (detail) {
        body += '<text x="' + (x + 11) + '" y="' + (y + 88) + '" font-family="monospace" font-size="10.5" fill="' + esc(ink2) + '">' + esc(detail.slice(0, 28)) + '</text>';
      }
    });

    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + body + '</svg>';
  }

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

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function openExportModal(model, sql) {
    const layer = document.getElementById('layer');
    if (!layer) return;
    const svgText = buildStandalonePlanSvg();
    const mdText = buildMarkdownWalkthrough(model, sql);

    layer.innerHTML =
      '<div class="scrim" data-close-modal="1"></div>' +
      '<div class="modal" role="dialog" aria-label="Export Query Plan and Walkthrough">' +
      '<div class="modal-h"><b>Export Query Plan &amp; Walkthrough</b>' +
      '<button type="button" class="btn sm" data-close-modal="1">Close</button></div>' +
      '<div class="modal-b">' +
      '<div class="export-actions">' +
      '<button type="button" class="btn pri" id="expSvgBtn"' + (svgText ? '' : ' disabled') + '>' + icon('download', 14) + ' Download Plan (.svg)</button>' +
      '<button type="button" class="btn" id="expPngBtn"' + (svgText ? '' : ' disabled') + '>' + icon('download', 14) + ' Download Plan (.png)</button>' +
      '<button type="button" class="btn" id="expMdBtn">' + icon('code', 14) + ' Copy Markdown</button>' +
      '</div>' +
      '<div class="sec-label" style="margin:12px 0 6px">Markdown Preview</div>' +
      '<textarea id="expMdBox" readonly style="width:100%;height:260px;font-family:var(--font-mono);font-size:12px;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);background:var(--surface-2)">' + esc(mdText) + '</textarea>' +
      '</div></div>';

    layer.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', () => { layer.innerHTML = ''; }));
    const svgBtn = layer.querySelector('#expSvgBtn');
    if (svgBtn && svgText) {
      svgBtn.addEventListener('click', () => {
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
        triggerDownload(url, 'query-plan.svg');
        toast('Downloaded query-plan.svg');
      });
    }
    const pngBtn = layer.querySelector('#expPngBtn');
    if (pngBtn && svgText) {
      pngBtn.addEventListener('click', () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width * 2;
          c.height = img.height * 2;
          const g = c.getContext('2d');
          g.scale(2, 2);
          g.drawImage(img, 0, 0);
          triggerDownload(c.toDataURL('image/png'), 'query-plan.png');
          toast('Downloaded query-plan.png');
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
      });
    }
    const mdBtn = layer.querySelector('#expMdBtn');
    if (mdBtn) {
      mdBtn.addEventListener('click', async () => {
        const box = layer.querySelector('#expMdBox');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(mdText);
          else if (box) { box.select(); document.execCommand('copy'); }
          toast('Copied Markdown walkthrough');
        } catch (e) {
          if (box) { box.select(); document.execCommand('copy'); }
          toast('Selected Markdown for copying');
        }
      });
    }
  }

  /* ================= 4. Side-by-Side Query Compare Tab ================= */
  let cmpSqlA = '';
  let cmpSqlB = '';

  function defaultComparePresets(activeDs, curSql, computeAutoFix, findings) {
    const ds = (activeDs && activeDs[0]) || 'hr';
    const list = [];
    if (findings && findings.length && computeAutoFix) {
      for (const f of findings) {
        const fx = computeAutoFix(f, curSql);
        if (fx) {
          list.push({ label: 'Current vs Auto-Fixed (' + f.id + ')', a: curSql, b: fx.sql });
          break;
        }
      }
    }
    if (ds === 'shop') {
      list.push(
        { label: 'INNER vs LEFT JOIN', a: 'SELECT c.name, o.order_id, o.amount\nFROM customers c\nINNER JOIN orders o ON o.customer_id = c.customer_id;', b: 'SELECT c.name, o.order_id, o.amount\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id;' },
        { label: 'WHERE vs HAVING', a: 'SELECT customer_id, COUNT(*) AS cnt\nFROM orders\nWHERE amount > 50\nGROUP BY customer_id;', b: 'SELECT customer_id, COUNT(*) AS cnt\nFROM orders\nGROUP BY customer_id\nHAVING SUM(amount) > 100;' },
        { label: 'UNION vs UNION ALL', a: 'SELECT country FROM customers\nUNION\nSELECT country FROM customers;', b: 'SELECT country FROM customers\nUNION ALL\nSELECT country FROM customers;' }
      );
    } else if (ds === 'web') {
      list.push(
        { label: 'RANK vs DENSE_RANK', a: 'SELECT country, COUNT(*) AS views, RANK() OVER (ORDER BY COUNT(*) DESC) AS rk\nFROM users u JOIN page_views p ON p.user_id = u.user_id\nGROUP BY country;', b: 'SELECT country, COUNT(*) AS views, DENSE_RANK() OVER (ORDER BY COUNT(*) DESC) AS rk\nFROM users u JOIN page_views p ON p.user_id = u.user_id\nGROUP BY country;' },
        { label: 'INNER vs LEFT JOIN', a: 'SELECT u.user_id, u.country, p.page_url\nFROM users u\nINNER JOIN page_views p ON p.user_id = u.user_id;', b: 'SELECT u.user_id, u.country, p.page_url\nFROM users u\nLEFT JOIN page_views p ON p.user_id = u.user_id;' }
      );
    } else {
      list.push(
        { label: 'INNER vs LEFT JOIN', a: 'SELECT e.name, d.dept_name\nFROM employees e\nINNER JOIN departments d ON e.dept_id = d.dept_id;', b: 'SELECT e.name, d.dept_name\nFROM employees e\nLEFT JOIN departments d ON e.dept_id = d.dept_id;' },
        { label: 'RANK vs DENSE_RANK', a: 'SELECT name, salary, RANK() OVER (ORDER BY salary DESC) AS rk\nFROM employees;', b: 'SELECT name, salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rk\nFROM employees;' },
        { label: 'WHERE vs HAVING', a: 'SELECT dept_id, COUNT(*) AS cnt\nFROM employees\nWHERE salary > 80000\nGROUP BY dept_id;', b: 'SELECT dept_id, COUNT(*) AS cnt\nFROM employees\nGROUP BY dept_id\nHAVING AVG(salary) > 80000;' },
        { label: 'UNION vs UNION ALL', a: 'SELECT dept_id FROM employees WHERE salary > 90000\nUNION\nSELECT dept_id FROM departments;', b: 'SELECT dept_id FROM employees WHERE salary > 90000\nUNION ALL\nSELECT dept_id FROM departments;' }
      );
    }
    return list;
  }

  function renderCompareTab(pane, opts) {
    if (!pane) return;
    const presets = defaultComparePresets(opts.activeDs, opts.sql, opts.computeAutoFix, opts.findings);
    if (!cmpSqlA) cmpSqlA = presets[0].a;
    if (!cmpSqlB) cmpSqlB = presets[0].b;

    pane.innerHTML =
      '<div class="diagram-stage">' +
      '<div class="sec-row"><span class="sec-label">Compare Two Queries Side-by-Side</span>' +
      '<div class="ctrl-group">' +
      presets.map((p, idx) => '<button type="button" class="btn sm" data-cpreset="' + idx + '">' + esc(p.label) + '</button>').join('') +
      '<button type="button" class="btn sm link" id="cmpUseCurBtn">Use editor in A</button>' +
      '</div></div>' +
      '<div class="compare-grid">' +
      '<div class="tool-box"><div class="sec-label" style="margin-bottom:6px">Query A</div><textarea id="cmpA" rows="5">' + esc(cmpSqlA) + '</textarea></div>' +
      '<div class="tool-box"><div class="sec-label" style="margin-bottom:6px">Query B</div><textarea id="cmpB" rows="5">' + esc(cmpSqlB) + '</textarea></div>' +
      '</div>' +
      '<div><button type="button" class="btn pri" id="cmpRunBtn">' + icon('git-compare', 14) + ' Compare A vs B</button></div>' +
      '<div id="cmpOut"></div>' +
      '</div>';

    const taA = pane.querySelector('#cmpA');
    const taB = pane.querySelector('#cmpB');
    const outEl = pane.querySelector('#cmpOut');

    const executeCompare = () => {
      cmpSqlA = taA.value;
      cmpSqlB = taB.value;
      const tA0 = performance.now();
      const mA = opts.analyzeSnapshot(cmpSqlA);
      const msA = (performance.now() - tA0);
      const tB0 = performance.now();
      const mB = opts.analyzeSnapshot(cmpSqlB);
      const msB = (performance.now() - tB0);

      const sumCard = (lbl, m, ms) => {
        const rows = m.finalResult ? m.finalResult.total : 0;
        const errs = (m.errors || []).length;
        return '<div class="compare-pane">' +
          '<div class="compare-h"><span class="tag ' + (lbl === 'A' ? 'blue' : 'green') + '">Query ' + lbl + '</span>' +
          '<span>' + (errs ? '<span class="tag red">Error</span>' : '<span class="tag gray">' + rows + ' rows</span>') + '</span></div>' +
          '<div class="compare-rows"><span class="tag gray">' + m.timeline.length + ' steps</span><span class="tag ' + (m.findings.length ? 'orange' : 'green') + '">' + m.findings.length + ' flaw(s)</span><span class="tag blue">' + ms.toFixed(1) + ' ms</span><span class="tag gray">' + esc(m.dialect || 'SQL') + '</span></div>' +
          (errs ? '<div style="font-size:12px;color:var(--tag-red-fg)">' + esc(m.errors[0].title) + '</div>' : '') +
          '</div>';
      };

      const rA = (mA.finalResult && mA.finalResult.rows) || [];
      const rB = (mB.finalResult && mB.finalResult.rows) || [];
      const cols = (mA.finalResult && mA.finalResult.cols) || (mB.finalResult && mB.finalResult.cols) || [];
      const setA = new Set(rA.map(r => JSON.stringify(r)));
      const setB = new Set(rB.map(r => JSON.stringify(r)));

      const diffRows = [];
      rA.forEach(r => {
        const k = JSON.stringify(r);
        diffRows.push({ kind: setB.has(k) ? 'both' : 'onlyA', r });
      });
      rB.forEach(r => {
        const k = JSON.stringify(r);
        if (!setA.has(k)) diffRows.push({ kind: 'onlyB', r });
      });

      const onlyACnt = diffRows.filter(d => d.kind === 'onlyA').length;
      const onlyBCnt = diffRows.filter(d => d.kind === 'onlyB').length;
      const bothCnt = diffRows.filter(d => d.kind === 'both').length;

      outEl.innerHTML =
        '<div class="compare-mini" style="margin-bottom:10px">' + sumCard('A', mA, msA) + sumCard('B', mB, msB) + '</div>' +
        '<div class="stat-row" style="margin-bottom:8px">' +
        '<span class="tag gray">= Same in both (' + bothCnt + ')</span>' +
        '<span class="tag red">− Only in A (' + onlyACnt + ')</span>' +
        '<span class="tag green">+ Only in B (' + onlyBCnt + ')</span>' +
        '</div>' +
        (cols.length ? '<div class="vtable-wrap"><table class="vtable"><thead><tr><th>Diff</th>' + cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
          (diffRows.length ? diffRows.slice(0, 60).map(item =>
            '<tr style="' + (item.kind === 'onlyA' ? 'background:var(--tag-red-bg)' : item.kind === 'onlyB' ? 'background:var(--tag-green-bg)' : '') + '">' +
            '<td><span class="tag ' + (item.kind === 'onlyA' ? 'red' : item.kind === 'onlyB' ? 'green' : 'gray') + '">' + (item.kind === 'onlyA' ? '− A' : item.kind === 'onlyB' ? '+ B' : '= Both') + '</span></td>' +
            item.r.map(v => '<td>' + valHtml(v) + '</td>').join('') +
            '</tr>'
          ).join('') : '<tr><td colspan="' + (cols.length + 1) + '" style="text-align:center;padding:16px;color:var(--ink-muted)">0 rows returned by either query</td></tr>') +
          '</tbody></table></div>' : '');
    };

    pane.querySelectorAll('[data-cpreset]').forEach(b => {
      b.addEventListener('click', () => {
        const p = presets[+b.dataset.cpreset];
        taA.value = p.a;
        taB.value = p.b;
        executeCompare();
      });
    });
    const curBtn = pane.querySelector('#cmpUseCurBtn');
    if (curBtn) curBtn.addEventListener('click', () => { taA.value = opts.sql || ''; cmpSqlA = taA.value; });
    pane.querySelector('#cmpRunBtn').addEventListener('click', executeCompare);
  }

  /* ================= 5. Interactive Practice / Predict Mode ================= */
  const QUIZ_STAGES = new Set(['where', 'having', 'qualify', 'join', 'agg', 'distinct', 'limit']);

  function buildChoices(actual) {
    const set = new Set([actual]);
    const candidates = [
      actual === 0 ? 1 : 0,
      Math.max(0, actual - 2),
      Math.max(0, actual - 1),
      actual + 1,
      actual + 2,
      actual + 4,
      actual * 2 + 1
    ];
    for (const c of candidates) {
      if (set.size >= 4) break;
      set.add(c);
    }
    return [...set].sort((a, b) => a - b);
  }

  function renderQuizCard(step, quizState, container, onResolved) {
    if (!container) return { locked: false };
    if (!quizState || !quizState.enabled || !step || !QUIZ_STAGES.has(step.stage) || step.rowsOut == null || (step.view && step.view.type === 'structure')) {
      container.hidden = true;
      container.innerHTML = '';
      return { locked: false };
    }

    const ans = quizState.answers.get(step.id);
    const actual = step.rowsOut;
    const choices = buildChoices(actual);
    const resolved = !!ans;

    container.hidden = false;
    container.innerHTML =
      '<div class="quiz-card">' +
      '<div class="quiz-head">' +
      '<span>' + icon('target', 14) + ' <b>Predict before peeking:</b> How many rows survive <code>' + esc(step.clause) + '</code>?</span>' +
      '<span class="tag blue">Score: ' + quizState.correct + ' / ' + quizState.total + '</span>' +
      '</div>' +
      '<div class="ctrl-group">' +
      choices.map(ch => {
        let cls = 'btn sm';
        if (resolved) {
          if (ch === actual) cls += ' pri';
          else if (ans.picked === ch) cls += ' quiz-wrong';
        }
        return '<button type="button" class="' + cls + '" data-qchoice="' + ch + '"' + (resolved ? ' disabled' : '') + '>' + ch + ' row' + (ch === 1 ? '' : 's') + '</button>';
      }).join('') +
      (!resolved ? '<button type="button" class="btn sm link" data-qreveal="1">Reveal answer</button>' : '') +
      (resolved ? '<span class="tag ' + (ans.isCorrect ? 'green' : 'orange') + '">' + (ans.isCorrect ? '✓ Spot on!' : 'Answer: ' + actual + ' row(s)') + '</span>' : '') +
      '</div></div>';

    if (!resolved) {
      container.querySelectorAll('[data-qchoice]').forEach(btn => {
        btn.addEventListener('click', () => {
          const picked = +btn.dataset.qchoice;
          const isCorrect = picked === actual;
          quizState.total++;
          if (isCorrect) quizState.correct++;
          quizState.answers.set(step.id, { picked, isCorrect });
          if (onResolved) onResolved();
        });
      });
      const rev = container.querySelector('[data-qreveal]');
      if (rev) {
        rev.addEventListener('click', () => {
          quizState.total++;
          quizState.answers.set(step.id, { picked: null, isCorrect: false });
          if (onResolved) onResolved();
        });
      }
    }

    return { locked: !resolved };
  }

  return { formatSql, openGlossaryModal, openExportModal, buildStandalonePlanSvg, buildMarkdownWalkthrough, renderCompareTab, renderQuizCard };
});
