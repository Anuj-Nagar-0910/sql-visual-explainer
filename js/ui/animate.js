/* Notion-styled per-stage diagrams (database tables, Board view for GROUP BY, callouts, tags). */
(function (root) {
  'use strict';
  const { esc, valHtml, triHtml, colorMapper, icon } = root.VizDOM;
  const { pickRows, pickJoinSide } = root.VizRows;

  let vennSeq = 0;
  const isInternal = c => /^#|^__/.test(String(c));
  const isQualWinCol = c => /^__qw\d+$/.test(String(c));
  const isHash = c => String(c).startsWith('#');
  const hashHead = c => '<small>row id</small>' + esc(String(c).slice(1));

  function anim(el, keyframes, opts, ctx) {
    if (!el || ctx.reduced || typeof el.animate !== 'function') return null;
    const dur = Math.max(80, Math.round((opts.duration || 360) / (ctx.speed || 1)));
    const delay = opts.delay ? Math.round(opts.delay / (ctx.speed || 1)) : 0;
    return el.animate(keyframes, Object.assign({}, opts, { duration: dur, delay, fill: opts.fill || 'both' }));
  }

  function colTypeGlyph(rows, colIdx) {
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const v = rows[i][colIdx];
      if (v != null) return typeof v === 'number' ? '#' : 'Aa';
    }
    return 'Aa';
  }

  function renderTableHtml(data, opts) {
    opts = opts || {};
    if (!data) return '';
    if (data.error) return '<div class="callout red"><span class="callout-ico">' + icon('x-circle', 15) + '</span><div class="callout-body"><h4>Step error</h4><p>' + esc(data.error) + '</p></div></div>';
    const cols = data.cols || [];
    const rows = data.rows || [];
    const indices = opts.indices || rows.map((_, i) => i);
    const visCols = [];
    cols.forEach((c, j) => { if (!opts.hide || !opts.hide(c, j)) visCols.push(j); });

    let h = '<div class="vtable-wrap"><table class="vtable"><thead><tr>';
    if (opts.leadHead) h += '<th>' + esc(opts.leadHead) + '</th>';
    visCols.forEach(j => {
      const c = cols[j];
      const glyph = isHash(c) || /^__/.test(c) ? '' : '<span class="col-glyph">' + colTypeGlyph(rows, j) + '</span>';
      const head = opts.head ? opts.head(j, c) : glyph + esc(c);
      h += '<th>' + head + '</th>';
    });
    h += '</tr></thead><tbody>';

    if (!indices.length) {
      h += '<tr><td colspan="' + (visCols.length + (opts.leadHead ? 1 : 0)) + '" style="text-align:center;color:var(--ink-muted);padding:16px">0 rows</td></tr>';
    } else {
      indices.forEach((origIdx, dispIdx) => {
        const r = rows[origIdx];
        const rc = opts.rowClass ? opts.rowClass(origIdx, r, dispIdx) : '';
        const rs = opts.rowStyle ? ' style="' + opts.rowStyle(origIdx, r, dispIdx) + '"' : '';
        const ra = opts.rowAttr ? ' ' + opts.rowAttr(origIdx, r, dispIdx) : '';
        h += '<tr data-ri="' + origIdx + '"' + (rc ? ' class="' + rc + '"' : '') + rs + ra + '>';
        if (opts.lead) h += '<td>' + opts.lead(origIdx, r, dispIdx) + '</td>';
        visCols.forEach(j => {
          const cc = opts.cellClass ? opts.cellClass(origIdx, j, r) : '';
          const cell = opts.cell ? opts.cell(origIdx, j, r[j], r) : valHtml(r[j]);
          h += '<td class="val-cell' + (cc ? ' ' + cc : '') + '">' + cell + '</td>';
        });
        h += '</tr>';
      });
    }
    h += '</tbody></table></div>';
    return h;
  }

  function sampleBarHtml(hidden, total, showAll) {
    if (!hidden && !showAll) return '';
    return '<div class="sample-bar">' +
      (showAll
        ? '<span>Showing all ' + total + ' row(s)</span><button type="button" class="btn sm" data-act="toggleAll">Show smart 12</button>'
        : '<span>Showing ' + (total - hidden) + ' representative row(s) · <b>+' + hidden + ' more</b></span><button type="button" class="btn sm" data-act="toggleAll">Show all ' + total + '</button>') +
      '</div>';
  }

  function vennSvg(type) {
    const c = 'var(--tag-orange-fg)';
    if (type === 'CROSS' || type === 'COMMA') {
      return '<svg width="84" height="44" viewBox="0 0 120 64" aria-hidden="true">' +
        [0, 1, 2].map(i => '<circle cx="18" cy="' + (12 + i * 20) + '" r="5.5" fill="' + c + '"/>').join('') +
        [0, 1, 2].map(i => '<circle cx="102" cy="' + (12 + i * 20) + '" r="5.5" fill="' + c + '" opacity=".6"/>').join('') +
        [0, 1, 2].map(i => [0, 1, 2].map(k => '<line x1="24" y1="' + (12 + i * 20) + '" x2="96" y2="' + (12 + k * 20) + '" stroke="' + c + '" stroke-width="1.2" opacity=".6"/>').join('')).join('') +
        '</svg>';
    }
    const L = type === 'LEFT' || type === 'FULL';
    const R = type === 'RIGHT' || type === 'FULL';
    const id = 'vn' + (++vennSeq);
    return '<svg width="84" height="44" viewBox="0 0 120 64" aria-hidden="true"><defs><clipPath id="' + id + '"><circle cx="46" cy="32" r="25"/></clipPath></defs>' +
      '<circle cx="46" cy="32" r="25" fill="' + (L ? c : 'transparent') + '" fill-opacity="' + (L ? .35 : 0) + '" stroke="' + c + '" stroke-width="2"/>' +
      '<circle cx="74" cy="32" r="25" fill="' + (R ? c : 'transparent') + '" fill-opacity="' + (R ? .35 : 0) + '" stroke="' + c + '" stroke-width="2"/>' +
      '<circle cx="74" cy="32" r="25" fill="' + c + '" fill-opacity=".65" clip-path="url(#' + id + ')"/>' +
      '<text x="29" y="36" font-size="11" font-weight="700" fill="var(--ink)">L</text>' +
      '<text x="83" y="36" font-size="11" font-weight="700" fill="var(--ink)">R</text></svg>';
  }

  function renderJoinView(step, v, ctx, showAll) {
    const s = v.stats || {};
    const lhash = (v.left.cols || []).map((c, i) => [c, i]).filter(x => isHash(x[0])).map(x => x[1]);
    const keyL = r => JSON.stringify(lhash.map(i => r[i]));
    const lPick = showAll ? { rows: v.left.rows.map((_, i) => i), hidden: 0, total: v.left.rows.length } : pickJoinSide(v.left.rows, v.leftMatches, 8);
    const rPick = showAll ? { rows: v.right.rows.map((_, i) => i), hidden: 0, total: v.right.rows.length } : pickJoinSide(v.right.rows, v.rightMatches, 8);
    const outPick = showAll ? { rows: (v.data.rows || []).map((_, i) => i), hidden: 0, total: (v.data.rows || []).length } : pickRows(step, 12);

    const pills = '<div class="stat-row">' + vennSvg(v.joinType) +
      (s.left != null ? '<span class="tag gray">' + s.left + ' left</span><span class="tag gray">' + s.right + ' right</span><span class="tag green">' + s.out + ' combined</span>' : '') +
      (s.lu ? '<span class="tag ' + (v.joinType === 'LEFT' || v.joinType === 'FULL' ? 'yellow' : 'red') + '">' + s.lu + ' left unmatched</span>' : '') +
      (s.ru && v.joinType !== 'CROSS' && v.joinType !== 'COMMA' ? '<span class="tag ' + (v.joinType === 'RIGHT' || v.joinType === 'FULL' ? 'yellow' : 'red') + '">' + s.ru + ' right unmatched</span>' : '') +
      '</div>';

    const sideOpts = (matches, which, indices) => ({
      indices,
      hide: c => isInternal(c),
      head: (j, c) => isHash(c) ? hashHead(c) : esc(c),
      leadHead: 'Match',
      lead: i => {
        const m = matches ? matches[i] : null;
        if (m == null) return '';
        if (m === 0) return '<span class="tag red">0</span>';
        if (m > 1) return '<span class="tag orange">×' + m + '</span>';
        return '<span class="tag green">1</span>';
      },
      rowClass: i => matches && matches[i] === 0 ? 'row-faded' : '',
      rowAttr: (i, r) => which === 'l' ? 'data-lk="' + esc(keyL(r)) + '"' : 'data-rk="' + esc(r[0]) + '"'
    });

    const pairHtml = '<div class="join-pair" id="joinPair">' +
      '<div class="join-side" id="joinLeft"><h5>Left side (' + v.left.total + ' rows)</h5>' + renderTableHtml(v.left, sideOpts(v.leftMatches, 'l', lPick.rows)) + '</div>' +
      '<svg class="join-wires" id="joinWires" aria-hidden="true"></svg>' +
      '<div class="join-side" id="joinRight"><h5>Right side (' + v.right.total + ' rows)</h5>' + renderTableHtml(v.right, sideOpts(v.rightMatches, 'r', rPick.rows)) + '</div>' +
      '</div>';

    const cols = v.data.cols || [];
    const hidx = cols.map((c, i) => [c, i]).filter(x => isHash(x[0])).map(x => x[1]);
    const lIdx = hidx.slice(0, v.k), rIdx = hidx[v.k];

    const resHtml = '<div style="font-size:12.5px;color:var(--ink-muted);font-weight:500">Combined result (hover a row to trace its left &amp; right partners)</div>' +
      renderTableHtml(v.data, {
        indices: outPick.rows,
        hide: c => isInternal(c),
        head: (j, c) => isHash(c) ? hashHead(c) : esc(c),
        rowStyle: i => v.resultTag ? (v.resultTag[i] === 'left-only' ? 'background:var(--tag-yellow-bg)' : v.resultTag[i] === 'right-only' ? 'background:var(--tag-blue-bg)' : '') : '',
        rowAttr: (i, r) => 'data-jl="' + esc(JSON.stringify(lIdx.map(x => r[x]))) + '" data-jr="' + esc(r[rIdx]) + '"'
      }) + sampleBarHtml(outPick.hidden, outPick.total, showAll);

    return {
      html: '<div class="join-stage">' + pills + pairHtml + resHtml + '</div>',
      after: rootEl => {
        drawJoinWires(rootEl, v, lIdx, rIdx, ctx);
        rootEl.addEventListener('mouseover', ev => {
          const tr = ev.target.closest('tr[data-jl]');
          if (!tr) return;
          rootEl.querySelectorAll('tr.row-hl').forEach(x => x.classList.remove('row-hl'));
          tr.classList.add('row-hl');
          const jl = tr.getAttribute('data-jl'), jr = tr.getAttribute('data-jr');
          rootEl.querySelectorAll('tr[data-lk]').forEach(x => { if (x.getAttribute('data-lk') === jl) x.classList.add('row-hl'); });
          rootEl.querySelectorAll('tr[data-rk]').forEach(x => { if (jr !== '' && x.getAttribute('data-rk') === jr) x.classList.add('row-hl'); });
        });
      }
    };
  }

  function drawJoinWires(rootEl, v, lIdx, rIdx, ctx) {
    const pair = rootEl.querySelector('#joinPair');
    const svg = rootEl.querySelector('#joinWires');
    if (!pair || !svg || !v.data || !v.data.rows) return;
    requestAnimationFrame(() => {
      const pRect = pair.getBoundingClientRect();
      const sRect = svg.getBoundingClientRect();
      if (!sRect.width) return;
      svg.setAttribute('viewBox', '0 0 ' + sRect.width + ' ' + Math.max(120, pRect.height));
      svg.style.height = pRect.height + 'px';

      const lMap = new Map();
      rootEl.querySelectorAll('#joinLeft tr[data-lk]').forEach(tr => lMap.set(tr.getAttribute('data-lk'), tr));
      const rMap = new Map();
      rootEl.querySelectorAll('#joinRight tr[data-rk]').forEach(tr => rMap.set(tr.getAttribute('data-rk'), tr));

      const seen = new Set();
      let lines = '';
      v.data.rows.forEach(r => {
        const lk = JSON.stringify(lIdx.map(x => r[x]));
        const rk = r[rIdx] == null ? '' : String(r[rIdx]);
        if (!rk || seen.has(lk + '->' + rk)) return;
        const ltr = lMap.get(lk), rtr = rMap.get(rk);
        if (!ltr || !rtr) return;
        seen.add(lk + '->' + rk);
        const lr = ltr.getBoundingClientRect();
        const rr = rtr.getBoundingClientRect();
        const y1 = (lr.top + lr.height / 2) - sRect.top;
        const y2 = (rr.top + rr.height / 2) - sRect.top;
        const w = sRect.width;
        lines += '<path class="jwire" d="M 0 ' + y1.toFixed(1) + ' C ' + (w * 0.45).toFixed(1) + ' ' + y1.toFixed(1) + ', ' + (w * 0.55).toFixed(1) + ' ' + y2.toFixed(1) + ', ' + w.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="var(--tag-orange-fg)" stroke-width="1.5" stroke-opacity="0.75"/>';
      });
      svg.innerHTML = lines;
      svg.querySelectorAll('.jwire').forEach((p, idx) => {
        anim(p, [{ opacity: 0 }, { opacity: 0.8 }], { duration: 300, delay: Math.min(idx * 30, 260) }, ctx);
      });
    });
  }

  function renderWhereView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const cols = d.cols || [], ki = cols.indexOf('__keep');
    let kept = 0, dropped = 0, unk = 0;
    d.rows.forEach(r => { if (r[ki] === 1) kept++; else if (r[ki] === 0) dropped++; else unk++; });
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);

    const pills = '<div class="stat-row">' +
      '<button type="button" class="btn sm active" data-wfilter="all">All (' + d.total + ')</button>' +
      '<button type="button" class="btn sm" data-wfilter="kept"><span class="tag green">' + kept + ' kept</span></button>' +
      '<button type="button" class="btn sm" data-wfilter="dropped"><span class="tag red">' + (dropped + unk) + ' dropped' + (unk ? ' (' + unk + ' NULL)' : '') + '</span></button>' +
      '</div>';

    const tblHtml = renderTableHtml(d, {
      indices: pick.rows,
      hide: c => isQualWinCol(c),
      head: (j, c) => {
        let m;
        if ((m = /^__c(\d+)$/.exec(c))) return '<small>part ' + (+m[1] + 1) + '</small>' + esc(v.condLabels[m[1]]);
        if ((m = /^__q(\d+)$/.exec(c))) return '<small>subquery</small>' + esc(v.subLabels[m[1]]);
        if (c === '__keep') return 'Status';
        if (c === '__rid') return 'rowid';
        return esc(c);
      },
      cell: (i, j, x) => {
        const c = cols[j];
        if (/^__c\d/.test(c)) return triHtml(x);
        if (c === '__keep') {
          if (x === 1) return '<span class="tag green">Kept</span>';
          if (x === 0) return '<span class="tag red">Dropped</span>';
          return '<span class="tag yellow">Unknown (NULL)</span>';
        }
        return valHtml(x);
      },
      rowClass: (i, r) => r[ki] === 1 ? 'row-kept' : r[ki] === 0 ? 'row-dropped' : 'row-unknown'
    });

    return {
      html: '<div class="diagram-stage">' + pills + tblHtml +
        '<div class="callout" id="whereInspect"><span class="callout-ico">' + icon('eye', 15) + '</span><div class="callout-body"><p>Click any row above to see how the condition evaluated its values.</p></div></div>' +
        sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        rootEl.querySelectorAll('[data-wfilter]').forEach(btn => {
          btn.addEventListener('click', () => {
            const f = btn.dataset.wfilter;
            rootEl.querySelectorAll('[data-wfilter]').forEach(b => b.classList.toggle('active', b === btn));
            rootEl.querySelectorAll('tbody tr[data-ri]').forEach(tr => {
              const res = d.rows[+tr.dataset.ri][ki];
              const show = f === 'all' || (f === 'kept' && res === 1) || (f === 'dropped' && res !== 1);
              tr.style.display = show ? '' : 'none';
            });
          });
        });
        rootEl.querySelectorAll('tbody tr[data-ri]').forEach((tr, idx) => {
          const ri = +tr.dataset.ri;
          const res = d.rows[ri][ki];
          anim(tr, [{ opacity: 0 }, { opacity: res === 1 ? 1 : 0.6 }], { duration: 280, delay: Math.min(idx * 25, 220) }, ctx);
          tr.style.cursor = 'pointer';
          tr.addEventListener('click', () => {
            const r = d.rows[ri];
            const pairs = cols.filter(c => !/^__/.test(c)).slice(0, 5).map(c => {
              const ci = cols.indexOf(c);
              return esc(c) + ' = <b>' + (r[ci] == null ? 'NULL' : esc(r[ci])) + '</b>';
            }).join(' · ');
            const statusTxt = res === 1 ? 'TRUE → Kept' : res === 0 ? 'FALSE → Dropped' : 'UNKNOWN (NULL) → Dropped';
            const insp = rootEl.querySelector('#whereInspect .callout-body');
            if (insp) insp.innerHTML = '<p><b>Row #' + (ri + 1) + ':</b> ' + pairs + ' → <span class="tag ' + (res === 1 ? 'green' : res === 0 ? 'red' : 'yellow') + '">' + esc(statusTxt) + '</span></p>';
          });
        });
      }
    };
  }

  function renderGroupView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const n = v.nKeys || 0;
    const cm = colorMapper();
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);
    const buckets = new Map();
    pick.rows.forEach(i => {
      const r = d.rows[i];
      const keyParts = r.slice(0, n).map(x => x == null ? 'NULL' : String(x));
      const k = keyParts.join(' | ') || 'All rows';
      const gId = cm(JSON.stringify(r.slice(0, n)));
      if (!buckets.has(k)) buckets.set(k, { gId, rows: [] });
      buckets.get(k).rows.push({ idx: i, row: r });
    });

    const totalGroups = new Set(d.rows.map(r => JSON.stringify(r.slice(0, n)))).size;
    const pills = '<div class="stat-row"><span class="tag gray">' + d.total + ' rows</span><span class="tag purple">' + totalGroups + ' group column(s)</span></div>';

    const cols = d.cols || [];
    const previewCols = cols.slice(n, n + 3);
    const boardHtml = '<div class="board-view">' + [...buckets.entries()].map(([k, b]) =>
      '<div class="board-col">' +
      '<div class="board-col-h"><span class="tag" style="--tbg:var(--g' + b.gId + '-bg);--tfg:var(--g' + b.gId + '-fg)">' + esc(k) + '</span><span style="font-size:12px;color:var(--ink-muted)">' + b.rows.length + (pick.hidden ? '+' : '') + '</span></div>' +
      b.rows.map(item =>
        '<div class="board-card">' + previewCols.map((c, j) => '<div class="board-prop"><span>' + esc(c.split('.').pop()) + '</span><span>' + valHtml(item.row[n + j]) + '</span></div>').join('') + '</div>'
      ).join('') +
      '</div>'
    ).join('') + '</div>';

    return {
      html: '<div class="diagram-stage">' + pills + boardHtml + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        rootEl.querySelectorAll('.board-card').forEach((card, idx) => {
          anim(card, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 280, delay: Math.min(idx * 35, 320) }, ctx);
        });
      }
    };
  }

  function formatAggMath(bdItem, rawStr, finalVal) {
    const tokens = String(rawStr || '').split(' ||| ').filter(Boolean);
    const nonNull = tokens.filter(t => t !== '∅');
    const nulls = tokens.length - nonNull.length;
    const nullNote = nulls ? (' (skipped ' + nulls + ' NULL' + (nulls > 1 ? 's' : '') + ')') : '';
    const fn = bdItem.fn;
    const shown = nonNull.slice(0, 8);
    const more = nonNull.length > 8 ? ' + … (' + nonNull.length + ' values)' : '';
    if (fn === 'SUM') return esc(bdItem.col) + ' = ' + esc(shown.join(' + ')) + esc(more) + ' = <b>' + esc(finalVal) + '</b>' + esc(nullNote);
    if (fn === 'AVG') return esc(bdItem.col) + ' = (' + esc(shown.join(' + ')) + esc(more) + ') / ' + nonNull.length + ' = <b>' + esc(finalVal) + '</b>' + esc(nullNote);
    if (fn === 'COUNT') return esc(bdItem.col) + ' counted ' + nonNull.length + ' non-NULL value(s) out of ' + tokens.length + ': [' + esc(shown.join(', ')) + (nonNull.length > 8 ? ', …' : '') + '] = <b>' + esc(finalVal) + '</b>' + esc(nullNote);
    if (fn === 'MIN' || fn === 'MAX') return esc(bdItem.col) + ' over [' + esc(shown.join(', ')) + (nonNull.length > 8 ? ', …' : '') + '] = <b>' + esc(finalVal) + '</b>' + esc(nullNote);
    return esc(bdItem.col) + ' = <b>' + esc(finalVal) + '</b>';
  }

  function renderAggView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const n = v.nKeys || 0;
    const cm = colorMapper();
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);
    const ri = d.cols.indexOf('rows in group');
    const bd = v.breakdown;
    const bdColMap = new Map();
    if (bd && bd.items) {
      d.cols.forEach((c, j) => {
        const bi = bd.items.findIndex(it => it.col === c);
        if (bi >= 0) bdColMap.set(j, bi);
      });
    }

    return {
      html: '<div class="diagram-stage">' +
        '<div class="stat-row"><span class="tag purple">' + d.total + ' summary row(s)</span>' +
        (bdColMap.size ? '<span class="tag gray">∑ Click any aggregate number to see its math</span>' : '') + '</div>' +
        renderTableHtml(d, {
          indices: pick.rows,
          head: (j, c) => j < n ? '<small>group key</small>' + esc(c.replace(/^group key: /, '')) : c === 'rows in group' ? '<small>collapsed</small>rows in group' : '<small>aggregate</small>' + esc(c),
          cellClass: (origIdx, j) => bdColMap.has(j) ? 'agg-calc-cell' : '',
          cell: (origIdx, j, x, r) => {
            if (j < n) {
              const gId = cm(JSON.stringify(r.slice(0, n)));
              return '<span class="tag" style="--tbg:var(--g' + gId + '-bg);--tfg:var(--g' + gId + '-fg)">' + (x == null ? 'NULL' : esc(x)) + '</span>';
            }
            if (j === ri) return '<span class="tag gray">' + esc(x) + ' → 1</span>';
            if (bdColMap.has(j)) return '<span data-bd-ri="' + origIdx + '" data-bd-ci="' + j + '">' + valHtml(x) + '</span>';
            return valHtml(x);
          }
        }) +
        (bdColMap.size ? '<div class="callout" id="aggMathBox"><span class="callout-ico">∑</span><div class="callout-body"><p>Click any aggregate value above to inspect the exact numbers added or counted in that group.</p></div></div>' : '') +
        sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        rootEl.querySelectorAll('tbody tr').forEach((tr, idx) => {
          anim(tr, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: Math.min(idx * 35, 260) }, ctx);
        });
        rootEl.querySelectorAll('td.agg-calc-cell').forEach(td => {
          td.title = 'Click to see exact group values';
          td.addEventListener('click', () => {
            const sp = td.querySelector('[data-bd-ri]');
            if (!sp || !bd) return;
            const rowIdx = +sp.dataset.bdRi;
            const colIdx = +sp.dataset.bdCi;
            const bi = bdColMap.get(colIdx);
            const rawStr = bd.rows[rowIdx] && bd.rows[rowIdx][bi];
            const finalVal = d.rows[rowIdx] && d.rows[rowIdx][colIdx];
            const box = rootEl.querySelector('#aggMathBox .callout-body');
            if (box) box.innerHTML = '<p>' + formatAggMath(bd.items[bi], rawStr, finalVal == null ? 'NULL' : finalVal) + '</p>';
          });
        });
      }
    };
  }

  function renderHavingView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const n = v.nKeys || 0, cols = d.cols || [], ki = cols.indexOf('__keep');
    let kept = 0, dropped = 0;
    d.rows.forEach(r => { if (r[ki] === 1) kept++; else dropped++; });
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);

    return {
      html: '<div class="diagram-stage">' +
        '<div class="stat-row">' +
        '<button type="button" class="btn sm active" data-hfilter="all">All groups (' + d.total + ')</button>' +
        '<button type="button" class="btn sm" data-hfilter="kept"><span class="tag green">' + kept + ' kept</span></button>' +
        '<button type="button" class="btn sm" data-hfilter="dropped"><span class="tag red">' + dropped + ' dropped</span></button>' +
        '</div>' +
        renderTableHtml(d, {
          indices: pick.rows,
          head: (j, c) => {
            let m;
            if (j < n) return '<small>group key</small>' + esc(c.replace(/^group key: /, ''));
            if ((m = /^__c(\d+)$/.exec(c))) return '<small>part ' + (+m[1] + 1) + '</small>' + esc(v.condLabels[m[1]]);
            if ((m = /^__q(\d+)$/.exec(c))) return '<small>subquery</small>' + esc(v.subLabels[m[1]]);
            if (c === '__keep') return 'Status';
            return '<small>aggregate</small>' + esc(c);
          },
          cell: (i, j, x) => {
            const c = cols[j];
            if (/^__c\d/.test(c)) return triHtml(x);
            if (c === '__keep') return x === 1 ? '<span class="tag green">Kept</span>' : x === 0 ? '<span class="tag red">Dropped</span>' : '<span class="tag yellow">Unknown</span>';
            return valHtml(x);
          },
          rowClass: (i, r) => r[ki] === 1 ? 'row-kept' : r[ki] === 0 ? 'row-dropped' : 'row-unknown'
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        rootEl.querySelectorAll('[data-hfilter]').forEach(btn => {
          btn.addEventListener('click', () => {
            const f = btn.dataset.hfilter;
            rootEl.querySelectorAll('[data-hfilter]').forEach(b => b.classList.toggle('active', b === btn));
            rootEl.querySelectorAll('tbody tr[data-ri]').forEach(tr => {
              const res = d.rows[+tr.dataset.ri][ki];
              const show = f === 'all' || (f === 'kept' && res === 1) || (f === 'dropped' && res !== 1);
              tr.style.display = show ? '' : 'none';
            });
          });
        });
      }
    };
  }

  function parseWindowHoverRule(winLabel) {
    const txt = String(winLabel || '');
    const lagM = /\b(LAG|LEAD)\s*\([^,)]+(?:,\s*(\d+))?/i.exec(txt);
    if (lagM) {
      return { kind: lagM[1].toUpperCase(), offset: +(lagM[2] || 1) };
    }
    const fm = /\b(ROWS|RANGE)\s+BETWEEN\s+(.+?)\s+AND\s+([^\)]+)/i.exec(txt);
    if (fm) {
      const parseBound = b => {
        if (/UNBOUNDED\s+PRECEDING/i.test(b)) return -Infinity;
        if (/UNBOUNDED\s+FOLLOWING/i.test(b)) return Infinity;
        if (/CURRENT\s+ROW/i.test(b)) return 0;
        const m = /(\d+)\s+(PRECEDING|FOLLOWING)/i.exec(b);
        return m ? (m[2].toUpperCase() === 'PRECEDING' ? -Number(m[1]) : Number(m[1])) : 0;
      };
      return { kind: 'frame', lo: parseBound(fm[2]), hi: parseBound(fm[3]) };
    }
    if (/\b(SUM|AVG|COUNT|MIN|MAX)\s*\([^)]*\)\s*OVER\b[\s\S]*\bORDER\s+BY\b/i.test(txt)) {
      return { kind: 'frame', lo: -Infinity, hi: 0 };
    }
    if (/\bOVER\b/i.test(txt)) return { kind: 'frame', lo: -Infinity, hi: Infinity };
    return null;
  }

  function renderWindowView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const np = v.nPart || 0, no = v.nOrd || 0;
    const cm = colorMapper();
    const partKeys = d.rows.map(r => np ? JSON.stringify(r.slice(0, np)) : '__all__');
    const gIds = partKeys.map(pk => np ? cm(pk) : 0);
    const parts = np ? new Set(partKeys).size : 1;
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);
    const hoverRule = parseWindowHoverRule(v.winLabels && v.winLabels[0]);

    const isTie = i => no > 0 && i > 0 && JSON.stringify(d.rows[i].slice(0, np + no)) === JSON.stringify(d.rows[i - 1].slice(0, np + no));

    return {
      html: '<div class="diagram-stage">' +
        '<div class="callout"><span class="callout-ico">' + icon('layers', 15) + '</span><div class="callout-body"><p id="winFrameStatus"><b>Rows are kept</b> — window functions don\'t collapse rows (' + d.total + ' rows across ' + parts + ' partition' + (parts === 1 ? '' : 's') + '). Hover any row to trace its window.</p></div></div>' +
        renderTableHtml(d, {
          indices: pick.rows,
          head: (j, c) => {
            let m;
            if ((m = /^__p(\d+)$/.exec(c))) return '<small>partition</small>' + esc(v.partLabels[m[1]]);
            if ((m = /^__o(\d+)$/.exec(c))) return '<small>order</small>' + esc(v.ordLabels[m[1]]);
            if ((m = /^__w(\d+)$/.exec(c))) return '<small>window</small>' + esc(v.winLabels[m[1]]);
            return esc(c);
          },
          cell: (origIdx, j, x) => {
            const c = d.cols[j];
            if (/^__p\d+$/.test(c)) {
              const gId = gIds[origIdx];
              return '<span class="tag" style="--tbg:var(--g' + gId + '-bg);--tfg:var(--g' + gId + '-fg)">' + (x == null ? 'NULL' : esc(x)) + '</span>';
            }
            if (/^__w0$/.test(c) && isTie(origIdx)) return valHtml(x) + ' <span class="tag yellow">Tie</span>';
            return valHtml(x);
          },
          rowStyle: origIdx => 'border-left:3px solid var(--g' + gIds[origIdx] + '-fg)',
          rowClass: (origIdx, r, dispIdx) => np && dispIdx > 0 && gIds[origIdx] !== gIds[pick.rows[dispIdx - 1]] ? 'sep' : ''
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        const statusEl = rootEl.querySelector('#winFrameStatus');
        const defaultMsg = statusEl ? statusEl.innerHTML : '';
        rootEl.querySelectorAll('tbody tr[data-ri]').forEach((tr, idx) => {
          anim(tr, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: Math.min(idx * 30, 280) }, ctx);
          if (!hoverRule) return;
          tr.addEventListener('mouseenter', () => {
            const ri = +tr.dataset.ri;
            const pk = partKeys[ri];
            const partIndices = [];
            d.rows.forEach((_, k) => { if (partKeys[k] === pk) partIndices.push(k); });
            const pos = partIndices.indexOf(ri);
            rootEl.querySelectorAll('tbody tr').forEach(rowEl => rowEl.classList.remove('row-frame', 'row-peer', 'row-hl'));
            tr.classList.add('row-hl');

            if (hoverRule.kind === 'LAG' || hoverRule.kind === 'LEAD') {
              const peerPos = hoverRule.kind === 'LAG' ? pos - hoverRule.offset : pos + hoverRule.offset;
              const peerRi = peerPos >= 0 && peerPos < partIndices.length ? partIndices[peerPos] : -1;
              if (peerRi >= 0) {
                const peerEl = rootEl.querySelector('tbody tr[data-ri="' + peerRi + '"]');
                if (peerEl) peerEl.classList.add('row-peer');
                if (statusEl) statusEl.innerHTML = '<b>Row #' + (ri + 1) + '</b> (' + hoverRule.kind + ') peeks at <b>Row #' + (peerRi + 1) + '</b> in the same partition.';
              } else if (statusEl) {
                statusEl.innerHTML = '<b>Row #' + (ri + 1) + '</b> (' + hoverRule.kind + ') hits the partition boundary → returns <b>NULL</b> (or default).';
              }
            } else {
              const loPos = hoverRule.lo === -Infinity ? 0 : Math.max(0, pos + hoverRule.lo);
              const hiPos = hoverRule.hi === Infinity ? partIndices.length - 1 : Math.min(partIndices.length - 1, pos + hoverRule.hi);
              const inFrame = new Set(partIndices.slice(loPos, hiPos + 1));
              rootEl.querySelectorAll('tbody tr[data-ri]').forEach(rowEl => {
                if (inFrame.has(+rowEl.dataset.ri)) rowEl.classList.add('row-frame');
              });
              if (statusEl) statusEl.innerHTML = '<b>Window frame for Row #' + (ri + 1) + ':</b> includes rows #' + (partIndices[loPos] + 1) + '–#' + (partIndices[hiPos] + 1) + ' (' + inFrame.size + ' row' + (inFrame.size === 1 ? '' : 's') + ' in partition).';
            }
          });
          tr.addEventListener('mouseleave', () => {
            rootEl.querySelectorAll('tbody tr').forEach(rowEl => rowEl.classList.remove('row-frame', 'row-peer', 'row-hl'));
            if (statusEl) statusEl.innerHTML = defaultMsg;
          });
        });
      }
    };
  }

  function renderSelectOrExpr(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);

    if (v.type === 'expr') {
      const n = (v.labels || []).length;
      const modeHint = v.mode === 'coalesce'
        ? 'Green tag = first non-NULL value (COALESCE winner)'
        : v.mode === 'case'
          ? 'Green tag = first WHEN branch that matched TRUE'
          : 'Inputs on the left → computed result on the right';
      return {
        html: '<div class="diagram-stage">' +
          '<div class="stat-row"><span class="tag green">' + esc(modeHint) + '</span></div>' +
          renderTableHtml(d, {
            indices: pick.rows,
            head: (j, c) => {
              let m;
              if ((m = /^__a(\d+)$/.exec(c))) return '<small>' + (v.mode === 'case' ? 'when' : 'input') + '</small>' + esc(v.labels[m[1]]);
              if (c === '__res') return '<small>result</small>' + esc(v.resultLabel);
              return esc(c);
            },
            cell: (origIdx, j, x, r) => {
              if (v.mode === 'case' && j < n) {
                const first = r.slice(0, n).findIndex(z => z === 1);
                return first === j ? '<span class="tag green">✓ First TRUE</span>' : triHtml(x);
              }
              if (v.mode === 'coalesce' && j < n) {
                const first = r.slice(0, n).findIndex(z => z != null);
                return first === j ? '<span class="tag green">' + (x == null ? 'NULL' : esc(x)) + ' ★</span>' : valHtml(x);
              }
              return valHtml(x);
            }
          }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>'
      };
    }

    const kl = { column: 'column', computed: 'computed', aggregate: 'aggregate', window: 'window', constant: 'constant', subquery: 'subquery', star: 'column' };
    return {
      html: '<div class="diagram-stage">' +
        renderTableHtml(d, {
          indices: pick.rows,
          head: (j, c) => '<small>' + (v.kinds ? (kl[v.kinds[j]] || 'column') : 'column') + '</small>' + esc(c)
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>'
    };
  }

  function renderDistinctView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const seen = new Map();
    const dup = d.rows.map((r, i) => {
      const k = JSON.stringify(r);
      if (seen.has(k)) return seen.get(k);
      seen.set(k, i);
      return -1;
    });
    const removed = dup.filter(x => x >= 0).length;
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);

    return {
      html: '<div class="diagram-stage">' +
        '<div class="stat-row"><span class="tag gray">' + d.total + ' before</span><span class="tag pink">−' + removed + ' duplicate(s)</span><span class="tag green">' + (d.total - removed) + ' unique</span></div>' +
        renderTableHtml(d, {
          indices: pick.rows,
          leadHead: 'Status',
          lead: i => dup[i] >= 0 ? '<span class="tag pink">duplicate of #' + (dup[i] + 1) + '</span>' : '<span class="tag green">unique #' + (i + 1) + '</span>',
          rowClass: i => dup[i] >= 0 ? 'row-dropped' : '',
          rowAttr: i => dup[i] >= 0 ? 'data-dup-of="' + dup[i] + '"' : ''
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        rootEl.querySelectorAll('tbody tr[data-dup-of]').forEach(tr => {
          const orig = tr.getAttribute('data-dup-of');
          tr.addEventListener('mouseenter', () => {
            tr.classList.add('row-hl');
            const origEl = rootEl.querySelector('tbody tr[data-ri="' + orig + '"]');
            if (origEl) origEl.classList.add('row-hl');
          });
          tr.addEventListener('mouseleave', () => {
            rootEl.querySelectorAll('tbody tr.row-hl').forEach(el => el.classList.remove('row-hl'));
          });
        });
      }
    };
  }

  function renderOrderView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const keys = new Map();
    (v.keys || []).forEach((k, i) => { if (k.col >= 0 && !keys.has(k.col)) keys.set(k.col, { dir: k.dir, n: i + 1 }); });
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);

    return {
      html: '<div class="diagram-stage">' +
        renderTableHtml(d, {
          indices: pick.rows,
          leadHead: '#',
          lead: i => '<span class="mono" style="color:var(--ink-muted)">' + (i + 1) + '</span>',
          head: (j, c) => keys.has(j) ? '<small>sort #' + keys.get(j).n + ' ' + (keys.get(j).dir === 'DESC' ? '↓ DESC' : '↑ ASC') + '</small>' + esc(c.replace(/^sort key: /, '')) : esc(c)
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        const rows = [...rootEl.querySelectorAll('tbody tr')];
        if (ctx.reduced || typeof Element.prototype.animate !== 'function' || !rows.length) return;
        const firstTops = rows.map((_, i) => rows[rows.length - 1 - i].getBoundingClientRect().top);
        rows.forEach((tr, idx) => {
          const curTop = tr.getBoundingClientRect().top;
          const dy = Math.max(-90, Math.min(90, firstTops[idx] - curTop)) || (idx % 2 ? 12 : -12);
          anim(tr, [{ opacity: 0.45, transform: 'translateY(' + dy.toFixed(1) + 'px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', delay: Math.min(idx * 25, 220) }, ctx);
        });
      }
    };
  }

  function renderLimitView(step, v, ctx, showAll) {
    const d = v.data;
    if (!d || d.error) return { html: renderTableHtml(d) };
    const from = v.from || 0, to = v.to == null ? Infinity : v.to;
    const kept = Math.max(0, Math.min(d.rows.length, to) - from);
    const pick = showAll ? { rows: d.rows.map((_, i) => i), hidden: 0, total: d.rows.length } : pickRows(step, 12);

    return {
      html: '<div class="diagram-stage">' +
        '<div class="stat-row"><span class="tag gray">' + d.total + ' before</span>' +
        (from ? '<span class="tag yellow">' + from + ' skipped</span>' : '') +
        '<span class="tag green">' + kept + ' kept</span></div>' +
        renderTableHtml(d, {
          indices: pick.rows,
          leadHead: 'Limit',
          lead: (origIdx, r, dispIdx) => {
            const prevOrig = dispIdx > 0 ? pick.rows[dispIdx - 1] : -1;
            if (origIdx >= to && prevOrig < to) return '<span class="tag red">' + icon('scissors', 12) + ' cut here</span>';
            if (origIdx < from) return '<span class="tag yellow">skipped</span>';
            if (origIdx < to) return '<span class="tag green">kept #' + (origIdx + 1) + '</span>';
            return '<span class="tag gray">cut</span>';
          },
          rowClass: (origIdx, r, dispIdx) => {
            const base = origIdx < from ? 'row-unknown' : origIdx < to ? '' : 'row-faded';
            const prevOrig = dispIdx > 0 ? pick.rows[dispIdx - 1] : -1;
            return base + (origIdx >= to && prevOrig < to ? ' cut-row' : '');
          }
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>'
    };
  }

  function renderCombineView(step, v, ctx, showAll) {
    const stacked = (v.parts || []).reduce((s, p) => s + (p.total || 0), 0);
    const res = v.result || { cols: [], rows: [] };
    const pick = showAll ? { rows: (res.rows || []).map((_, i) => i), hidden: 0, total: (res.rows || []).length } : pickRows(step, 12);

    return {
      html: '<div class="diagram-stage">' +
        '<div class="stat-row"><span class="tag gray">' + stacked + ' across parts</span><span class="tag pink">' + (res.total != null ? res.total : '?') + ' after ' + esc((v.ops || []).join(' / ')) + '</span></div>' +
        '<div class="ds-grid">' + (v.parts || []).map((p, i) => '<div class="tbl-mini"><div class="tbl-mini-h"><span>Part ' + (i + 1) + '</span><span class="tag gray">' + (p.total || 0) + ' rows</span></div>' + renderTableHtml(p, { indices: (p.rows || []).slice(0, 5).map((_, k) => k) }) + '</div>').join('') + '</div>' +
        renderTableHtml(res, { indices: pick.rows }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>'
    };
  }

  function renderGenericTable(step, v, ctx, showAll) {
    if (!v || !v.data) return { html: '<div class="callout"><span class="callout-ico">' + icon('code', 15) + '</span><div class="callout-body"><p>1 computed row (no FROM table)</p></div></div>' };
    const d = v.data;
    const pick = showAll ? { rows: (d.rows || []).map((_, i) => i), hidden: 0, total: (d.rows || []).length } : pickRows(step, 12);
    const hl = v.highlightRids ? new Set(v.highlightRids) : null;
    const canTrace = step.stage === 'from' && ctx && ctx.onTraceRow && d.rows && d.rows.length > 0;

    const banner = step.stage === 'result'
      ? '<div class="callout"><span class="callout-ico">' + icon('box', 15) + '</span><div class="callout-body"><p>Temporary table <b>' + esc(v.tableName || 'result') + '</b> is ready (' + (d.total || 0) + ' rows).</p></div></div>'
      : '';

    return {
      html: '<div class="diagram-stage">' + banner +
        renderTableHtml(d, {
          indices: pick.rows,
          hide: c => isInternal(c),
          leadHead: canTrace ? 'Trace' : '',
          lead: canTrace ? (origIdx => '<button type="button" class="btn sm link" data-trace-ri="' + origIdx + '" title="Trace this row\'s journey">' + icon('route', 13) + ' Trace</button>') : null,
          head: (j, c) => isHash(c) ? hashHead(c) : esc(c),
          rowStyle: (i, r) => hl && hl.has(r[0]) ? 'background:var(--tag-green-bg)' : ''
        }) + sampleBarHtml(pick.hidden, pick.total, showAll) + '</div>',
      after: rootEl => {
        if (!canTrace) return;
        rootEl.querySelectorAll('[data-trace-ri]').forEach(btn => {
          btn.addEventListener('click', () => ctx.onTraceRow(+btn.dataset.traceRi));
        });
      }
    };
  }

  function renderStructureView(step, v, ctx) {
    let body = '';
    if (v.stage === 'from') {
      body = '<div class="struct-row"><span class="tag blue">Table</span><span class="mono">' + esc(v.table || 'source') + '</span><span class="tag gray">all rows</span></div>';
    } else if (v.stage === 'join') {
      body = '<div class="struct-row">' + vennSvg(v.joinType || 'INNER') +
        '<span class="tag orange">' + esc(v.joinType || 'INNER') + ' JOIN</span>' +
        (v.cond ? '<span class="mono" style="font-size:12.5px">' + esc(v.cond) + '</span>' : '') + '</div>';
    } else if (v.stage === 'where' || v.stage === 'having' || v.stage === 'qualify') {
      body = '<div class="struct-row"><span class="tag green">✓ TRUE stays</span><span class="tag red">✗ FALSE drops</span><span class="tag yellow">? NULL drops</span></div>' +
        '<div class="struct-mock-rows">' +
        '<div class="struct-mock"><span class="tag green">Kept</span><span class="mono">Sample row matching ' + esc(v.cond || 'condition') + '</span></div>' +
        '<div class="struct-mock faded"><span class="tag red">Dropped</span><span class="mono">Sample row failing condition</span></div>' +
        '</div>';
    } else if (v.stage === 'group') {
      body = '<div class="struct-row">' + (v.keys || []).map(k => '<span class="tag purple">Bucket: ' + esc(k) + '</span>').join('') + '</div>';
    } else if (v.stage === 'agg') {
      body = '<div class="struct-row">' + ((v.aggs && v.aggs.length) ? v.aggs.map(a => '<span class="tag purple">' + esc(a) + '</span>').join('') : '<span class="tag purple">1 row per group</span>') + '</div>';
    } else if (v.stage === 'window') {
      body = '<div class="struct-row">' + (v.winLabels || []).map(w => '<span class="tag green">' + esc(w) + '</span>').join('') + '</div>';
    } else if (v.stage === 'select') {
      body = '<div class="struct-row">' + (v.columns || []).map(c => '<span class="tag gray">Aa ' + esc(c) + '</span>').join('') + '</div>';
    } else if (v.stage === 'expr') {
      body = '<div class="struct-row"><span class="tag gray">Input</span><span>→</span><span class="tag green">' + esc(v.expr || v.resultLabel) + '</span></div>';
    } else if (v.stage === 'order') {
      body = '<div class="struct-row">' + (v.keys || []).map(k => '<span class="tag brown">↕ ' + esc(k) + '</span>').join('') + '</div>';
    } else if (v.stage === 'limit') {
      body = '<div class="struct-row"><span class="tag yellow">Skip ' + (v.from || 0) + '</span><span class="tag red">' + icon('scissors', 12) + ' Keep ' + (v.to != null ? v.to : 'all') + '</span></div>';
    } else {
      body = '<div class="struct-row"><span class="tag pink">' + esc((v.ops || ['SET OP']).join(' / ')) + '</span></div>';
    }

    return {
      html: '<div class="struct-stage">' +
        '<div class="callout blue"><span class="callout-ico">' + icon('layers', 15) + '</span><div class="callout-body"><h4>Structure-only preview</h4><p>Showing how this step transforms columns and rows without touching real table data.</p></div></div>' +
        body +
        '<div style="margin-top:4px"><button type="button" class="btn sm pri" data-act="fillSample">' + icon('sparkles', 13) + ' Fill with sample rows to run live</button></div>' +
        '</div>'
    };
  }

  function renderStep(step, container, opts) {
    if (!container) return;
    if (!step) {
      container.innerHTML = '<div class="empty-state"><h3>Pick an example or type any SQL query</h3><p>Click <b>Visualize</b> to watch your query run step by step.</p></div>';
      return;
    }
    const ctx = opts || { speed: 1, reduced: false };
    const showAll = !!ctx.showAll;
    const v = step.view;

    let res;
    if (step.stage === 'error') {
      const e = step.error || { title: step.title, detail: step.caption };
      res = { html: '<div class="callout red"><span class="callout-ico">' + icon('x-circle', 15) + '</span><div class="callout-body"><h4>Stopped here: ' + esc(e.title) + '</h4><p>' + esc(e.detail) + '</p></div></div>' };
    } else if (!v) {
      res = renderGenericTable(step, null, ctx, showAll);
    } else if (v.type === 'structure') {
      res = renderStructureView(step, v, ctx);
    } else {
      switch (v.type) {
        case 'join': res = renderJoinView(step, v, ctx, showAll); break;
        case 'where': res = renderWhereView(step, v, ctx, showAll); break;
        case 'group': res = renderGroupView(step, v, ctx, showAll); break;
        case 'agg': res = renderAggView(step, v, ctx, showAll); break;
        case 'having': res = renderHavingView(step, v, ctx, showAll); break;
        case 'window': res = renderWindowView(step, v, ctx, showAll); break;
        case 'select':
        case 'expr': res = renderSelectOrExpr(step, v, ctx, showAll); break;
        case 'distinct': res = renderDistinctView(step, v, ctx, showAll); break;
        case 'order': res = renderOrderView(step, v, ctx, showAll); break;
        case 'limit': res = renderLimitView(step, v, ctx, showAll); break;
        case 'combine': res = renderCombineView(step, v, ctx, showAll); break;
        default: res = renderGenericTable(step, v, ctx, showAll); break;
      }
    }

    container.innerHTML = res.html;
    if (res.after) res.after(container);
    const tog = container.querySelector('[data-act="toggleAll"]');
    if (tog && ctx.onToggleAll) tog.addEventListener('click', ctx.onToggleAll);
    const fill = container.querySelector('[data-act="fillSample"]');
    if (fill && ctx.onFillSample) fill.addEventListener('click', ctx.onFillSample);
  }

  root.VizAnimate = { renderStep };
})(this);
