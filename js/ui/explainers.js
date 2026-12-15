/* Interactive Notion-style Concept Cards rendered inside the Step Detail panel using real query rows. */
(function (root) {
  'use strict';
  const { esc, valHtml, icon } = root.VizDOM;

  function miniVenn(type, active) {
    const fg = active ? 'var(--tag-orange-fg)' : 'var(--ink-muted)';
    const bg = active ? 'var(--tag-orange-bg)' : 'var(--surface-2)';
    const border = active ? 'var(--tag-orange-fg)' : 'var(--border)';
    if (type === 'CROSS') {
      return '<div class="venn-item' + (active ? ' active' : '') + '" style="border-color:' + border + ';background:' + bg + '">' +
        '<svg width="56" height="32" viewBox="0 0 80 44" aria-hidden="true">' +
        [10, 22, 34].map(y => '<circle cx="14" cy="' + y + '" r="3.5" fill="' + fg + '"/><circle cx="66" cy="' + y + '" r="3.5" fill="' + fg + '"/>').join('') +
        [10, 22, 34].map(y1 => [10, 22, 34].map(y2 => '<line x1="18" y1="' + y1 + '" x2="62" y2="' + y2 + '" stroke="' + fg + '" stroke-width="1" opacity=".55"/>').join('')).join('') +
        '</svg><span>CROSS</span></div>';
    }
    if (type === 'SELF') {
      return '<div class="venn-item' + (active ? ' active' : '') + '" style="border-color:' + border + ';background:' + bg + '">' +
        '<svg width="56" height="32" viewBox="0 0 80 44" aria-hidden="true">' +
        '<circle cx="34" cy="24" r="14" fill="' + fg + '" fill-opacity=".24" stroke="' + fg + '" stroke-width="1.6"/>' +
        '<path d="M 45 14 C 66 4, 68 38, 46 31" fill="none" stroke="' + fg + '" stroke-width="1.8" stroke-dasharray="3 2"/>' +
        '<polygon points="44,30 50,27 49,34" fill="' + fg + '"/>' +
        '</svg><span>SELF</span></div>';
    }
    const L = type === 'LEFT' || type === 'FULL';
    const R = type === 'RIGHT' || type === 'FULL';
    const id = 'cv_' + type;
    return '<div class="venn-item' + (active ? ' active' : '') + '" style="border-color:' + border + ';background:' + bg + '">' +
      '<svg width="56" height="32" viewBox="0 0 80 44" aria-hidden="true">' +
      '<defs><clipPath id="' + id + '"><circle cx="31" cy="22" r="15"/></clipPath></defs>' +
      '<circle cx="31" cy="22" r="15" fill="' + (L ? fg : 'transparent') + '" fill-opacity="' + (L ? .38 : 0) + '" stroke="' + fg + '" stroke-width="1.6"/>' +
      '<circle cx="49" cy="22" r="15" fill="' + (R ? fg : 'transparent') + '" fill-opacity="' + (R ? .38 : 0) + '" stroke="' + fg + '" stroke-width="1.6"/>' +
      '<circle cx="49" cy="22" r="15" fill="' + fg + '" fill-opacity=".68" clip-path="url(#' + id + ')"/>' +
      '</svg><span>' + esc(type) + '</span></div>';
  }

  function joinConcept(step) {
    const jt = ((step.view && step.view.joinType) || 'INNER').toUpperCase();
    const isSelf = /\b(\w+)\b[\s\S]*\bJOIN\s+\1\b/i.test(step.sqlClause || step.title || '');
    const types = ['INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'SELF'];
    const cur = isSelf ? 'SELF' : (types.includes(jt) ? jt : 'INNER');
    return {
      icon: 'git-merge',
      title: 'How ' + cur + ' JOIN decides which rows survive',
      summary: isSelf
        ? 'Self join pairs a table with itself using two different aliases (e.g. employee → manager).'
        : 'Compare all 6 join types — highlighted is the one running in this step.',
      body: '<div class="venn-gallery">' + types.map(t => miniVenn(t, t === cur)).join('') + '</div>'
    };
  }

  function groupVsPartitionConcept(keys, isWindow, stats) {
    const sampleKeys = (keys || []).slice(0, 3);
    const keyTxt = sampleKeys.length ? sampleKeys.join(', ') : 'key';
    const inRows = stats && stats.inRows != null ? stats.inRows : 4;
    const grpRows = stats && stats.groups != null ? stats.groups : 1;
    const partCnt = stats && stats.parts != null ? stats.parts : null;
    const grpSummary = stats && stats.groups != null
      ? (inRows + ' rows → ' + grpRows + ' group row(s)')
      : '1 row per group';
    const winSummary = stats && stats.inRows != null
      ? (inRows + ' rows → all ' + inRows + ' kept' + (partCnt ? ' (' + partCnt + ' partition' + (partCnt > 1 ? 's' : '') + ')' : ''))
      : '4 rows + window col';

    return {
      icon: 'sliders',
      title: 'GROUP BY vs PARTITION BY',
      summary: isWindow
        ? 'PARTITION BY groups rows for calculation WITHOUT collapsing them — unlike GROUP BY.'
        : 'GROUP BY squashes each bucket of matching ' + keyTxt + ' values into 1 summary row.',
      body: '<div class="compare-mini">' +
        '<div class="compare-pane' + (!isWindow ? ' active' : '') + '">' +
        '<div class="compare-h"><span class="tag purple">GROUP BY</span> Collapses rows</div>' +
        '<div class="compare-rows"><span class="tag gray">' + esc(inRows) + ' rows</span> → <span class="tag purple">' + esc(grpSummary) + '</span></div>' +
        '</div>' +
        '<div class="compare-pane' + (isWindow ? ' active' : '') + '">' +
        '<div class="compare-h"><span class="tag green">PARTITION BY</span> Keeps all rows</div>' +
        '<div class="compare-rows"><span class="tag gray">' + esc(inRows) + ' rows</span> → <span class="tag green">' + esc(winSummary) + '</span></div>' +
        '</div></div>'
    };
  }

  function extractLiveWindowSample(step) {
    const v = step.view || {};
    const d = v.data;
    if (!d || !d.rows || !d.rows.length) return null;
    const cols = d.cols || [];
    const np = v.nPart || 0;
    const no = v.nOrd || 0;
    if (!no) return null;

    // Group rows by partition key and prefer one containing a tie on the first order column
    const partMap = new Map();
    d.rows.forEach((r, idx) => {
      const pk = np ? JSON.stringify(r.slice(0, np)) : '__all__';
      if (!partMap.has(pk)) partMap.set(pk, []);
      partMap.get(pk).push({ r, idx });
    });

    let chosen = [...partMap.values()][0] || [];
    for (const arr of partMap.values()) {
      const vals = arr.map(x => JSON.stringify(x.r.slice(np, np + no)));
      if (new Set(vals).size < vals.length) { chosen = arr; break; }
    }

    const slice = chosen.slice(0, 5);
    const ordColIdx = np;
    const ordLabel = (v.ordLabels && v.ordLabels[0]) || 'Order key';
    const partVal = np ? chosen[0].r.slice(0, np).map(x => x == null ? 'NULL' : String(x)).join(', ') : null;

    // Find a friendly label column (first non-internal column)
    const labelIdx = cols.findIndex(c => !/^__/.test(c));
    const labelName = labelIdx >= 0 ? cols[labelIdx].split('.').pop() : null;

    // Compute ROW_NUMBER, RANK, DENSE_RANK over the chosen slice
    let dense = 0, lastKey = null;
    const rows = slice.map((item, i) => {
      const key = JSON.stringify(item.r.slice(np, np + no));
      const isTie = i > 0 && key === lastKey;
      const rn = i + 1;
      const rnk = isTie ? null : (i + 1);
      if (!isTie) dense++;
      lastKey = key;
      return {
        label: labelIdx >= 0 ? item.r[labelIdx] : ('Row ' + (i + 1)),
        val: item.r[ordColIdx],
        rn,
        rnkRaw: rnk,
        dense,
        isTie
      };
    });
    let prevRnk = 1;
    rows.forEach(row => {
      if (row.rnkRaw == null) row.rnk = prevRnk;
      else { row.rnk = row.rnkRaw; prevRnk = row.rnk; }
    });

    return { rows, ordLabel, partVal, labelName, partCount: partMap.size, totalRows: d.rows.length };
  }

  function windowConcept(step) {
    const txt = (step.title || '') + ' ' + (step.sqlClause || '');
    const v = step.view || {};
    const d = v.data;
    const parts = [];
    const live = extractLiveWindowSample(step);

    if (/\b(ROW_NUMBER|RANK|DENSE_RANK)\s*\(/i.test(txt)) {
      if (live && live.rows.length) {
        const hasTie = live.rows.some(r => r.isTie);
        parts.push(
          '<div class="concept-sub"><b>Live tie comparison' + (live.partVal ? ' (partition: ' + esc(live.partVal) + ')' : '') + ':</b>' +
          (hasTie ? ' <span class="tag yellow">Ties detected</span>' : '') + '</div>' +
          '<table class="mini-matrix"><thead><tr>' +
          (live.labelName ? '<th>' + esc(live.labelName) + '</th>' : '') +
          '<th>' + esc(live.ordLabel) + '</th><th>ROW_NUMBER</th><th>RANK</th><th>DENSE_RANK</th></tr></thead><tbody>' +
          live.rows.map((r, i) => {
            const tieNext = live.rows[i + 1] && live.rows[i + 1].isTie;
            const tied = r.isTie || tieNext;
            const skipped = !tied && r.rnk !== r.dense;
            return '<tr>' +
              (live.labelName ? '<td>' + valHtml(r.label) + '</td>' : '') +
              '<td>' + valHtml(r.val) + '</td>' +
              '<td><span class="tag gray">' + r.rn + '</span></td>' +
              '<td><span class="tag ' + (tied ? 'yellow' : skipped ? 'red' : 'gray') + '">' + r.rnk + (tied ? ' (tie)' : skipped ? ' (gap!)' : '') + '</span></td>' +
              '<td><span class="tag ' + (tied || skipped ? 'green' : 'gray') + '">' + r.dense + (tied ? ' (tie)' : skipped ? ' (no gap)' : '') + '</span></td>' +
              '</tr>';
          }).join('') +
          '</tbody></table>'
        );
      } else {
        parts.push(
          '<div class="concept-sub"><b>Ranking tied values (example: 120, 120, 90):</b></div>' +
          '<table class="mini-matrix"><thead><tr><th>Salary</th><th>ROW_NUMBER</th><th>RANK</th><th>DENSE_RANK</th></tr></thead>' +
          '<tbody>' +
          '<tr><td>120</td><td><span class="tag gray">1</span></td><td><span class="tag yellow">1 (tie)</span></td><td><span class="tag green">1 (tie)</span></td></tr>' +
          '<tr><td>120</td><td><span class="tag gray">2</span></td><td><span class="tag yellow">1 (tie)</span></td><td><span class="tag green">1 (tie)</span></td></tr>' +
          '<tr><td>90</td><td><span class="tag gray">3</span></td><td><span class="tag red">3 (skips 2!)</span></td><td><span class="tag green">2 (no gap)</span></td></tr>' +
          '</tbody></table>'
        );
      }
    }

    if (/\b(LAG|LEAD)\s*\(/i.test(txt)) {
      const isLag = /\bLAG\s*\(/i.test(txt);
      if (live && live.rows.length >= 2) {
        const subset = live.rows.slice(0, 4);
        parts.push(
          '<div class="concept-sub"><b>Live ' + (isLag ? 'LAG (previous row)' : 'LEAD (next row)') + (live.partVal ? ' in ' + esc(live.partVal) : '') + ':</b></div>' +
          '<div class="offset-demo">' +
          subset.map((r, i) => {
            const peer = isLag ? subset[i - 1] : subset[i + 1];
            const valTxt = r.val == null ? 'NULL' : String(r.val);
            const peerTxt = peer ? (peer.val == null ? 'NULL' : String(peer.val)) : null;
            return '<div class="offset-row"><span>Row ' + (i + 1) + ' (<b>' + esc(valTxt) + '</b>)</span>' +
              '<span class="tag ' + (peer ? 'blue' : 'gray') + '">' +
              (peer ? (isLag ? '← peeks Row ' + i + ' (' + esc(peerTxt) + ')' : '→ peeks Row ' + (i + 2) + ' (' + esc(peerTxt) + ')') : (isLag ? '← NULL (no previous)' : '→ NULL (no next)')) +
              '</span></div>';
          }).join('') +
          '</div>'
        );
      } else {
        parts.push(
          '<div class="concept-sub"><b>' + (isLag ? 'LAG reads the previous row' : 'LEAD reads the next row') + ':</b></div>' +
          '<div class="offset-demo">' +
          '<div class="offset-row"><span>Row 1</span><span class="tag gray">' + (isLag ? '← NULL (no previous)' : '→ peeks Row 2') + '</span></div>' +
          '<div class="offset-row"><span>Row 2</span><span class="tag blue">' + (isLag ? '← peeks Row 1' : '→ peeks Row 3') + '</span></div>' +
          '<div class="offset-row"><span>Row 3</span><span class="tag gray">' + (isLag ? '← peeks Row 2' : '→ NULL (no next)') + '</span></div>' +
          '</div>'
        );
      }
    }

    if (/\bNTILE\s*\(/i.test(txt)) {
      const wi = d && d.cols ? d.cols.indexOf('__w0') : -1;
      if (wi >= 0 && d.rows && d.rows.length) {
        const counts = new Map();
        d.rows.forEach(r => { const b = r[wi]; counts.set(b, (counts.get(b) || 0) + 1); });
        const tags = ['blue', 'purple', 'green', 'orange', 'pink', 'yellow'];
        parts.push(
          '<div class="concept-sub"><b>Live NTILE buckets across ' + d.rows.length + ' rows:</b></div>' +
          '<div class="stat-row">' + [...counts.entries()].map(([b, c], idx) => '<span class="tag ' + tags[idx % tags.length] + '">Bucket ' + esc(b) + ': ' + c + ' row(s)</span>').join('') + '</div>'
        );
      } else {
        parts.push(
          '<div class="concept-sub"><b>NTILE(n) splits sorted rows into equal buckets:</b></div>' +
          '<div class="stat-row"><span class="tag blue">Bucket 1</span><span class="tag purple">Bucket 2</span><span class="tag green">Bucket 3</span><span class="tag orange">Bucket 4</span></div>'
        );
      }
    }

    if (/\b(ROWS|RANGE)\s+BETWEEN\b/i.test(txt)) {
      if (live && live.rows.length >= 3) {
        const sub = live.rows.slice(0, 5);
        const cur = Math.min(2, sub.length - 1);
        parts.push(
          '<div class="concept-sub"><b>Sliding Window Frame on live rows (hover table rows above to inspect any frame):</b></div>' +
          '<div class="frame-demo">' +
          sub.map((r, i) => {
            if (i === cur) return '<span class="tag blue">[ Row ' + (i + 1) + ': ' + esc(r.val) + ' (CURRENT) ]</span>';
            if (i < cur) return '<span class="tag green">Row ' + (i + 1) + ': ' + esc(r.val) + '</span>';
            return '<span class="tag gray">Row ' + (i + 1) + ': ' + esc(r.val) + '</span>';
          }).join('') +
          '</div>'
        );
      } else {
        parts.push(
          '<div class="concept-sub"><b>Sliding Window Frame:</b></div>' +
          '<div class="frame-demo">' +
          '<span class="tag gray">Row 1</span><span class="tag green">[ Row 2 (2 prec)</span><span class="tag green">Row 3 (1 prec)</span><span class="tag blue">Row 4 (CURRENT) ]</span><span class="tag gray">Row 5</span>' +
          '</div>'
        );
      }
    }

    if (v.nPart > 0 || !parts.length) {
      const partCount = live ? live.partCount : (d && d.rows ? 1 : null);
      const inRows = d && d.rows ? d.rows.length : step.rowsOut;
      parts.push(groupVsPartitionConcept(v.partLabels, true, { inRows, parts: partCount }).body);
    }

    return {
      icon: 'layers',
      title: 'How Window Functions (OVER) Work',
      summary: 'Windows look across related rows without shrinking the table.',
      body: parts.join('')
    };
  }

  function qualifyConcept() {
    return {
      icon: 'target',
      title: 'Filter Timing: WHERE vs HAVING vs QUALIFY',
      summary: 'Each filter runs at a different point in the SQL pipeline.',
      body: '<div class="stat-row">' +
        '<span class="tag red">1. WHERE (raw rows)</span><span>→</span>' +
        '<span class="tag yellow">2. HAVING (grouped rows)</span><span>→</span>' +
        '<span class="tag green">3. QUALIFY (windowed rows)</span>' +
        '</div>'
    };
  }

  function exprConcept(step) {
    const v = step.view || {};
    const d = v.data;
    const clause = step.sqlClause || step.title || '';

    // CAST type-converter pipeline
    if (v.fn === 'CAST' || /\bCAST\s*\(/i.test(clause)) {
      const tm = /\bCAST\s*\([\s\S]+\bAS\s+([A-Za-z0-9_()]+)\s*\)/i.exec(clause);
      const targetType = tm ? tm[1].toUpperCase() : 'TYPE';
      if (d && d.rows && d.rows.length) {
        const r = d.rows[0];
        const n = (v.labels || []).length || 1;
        const rawIn = r[0];
        const outVal = r[n];
        return {
          icon: 'refresh-cw',
          title: 'CAST Type Converter → ' + targetType,
          summary: 'Converts a value from one data type to another row by row.',
          body: '<div class="coalesce-row">' +
            '<span class="tag gray">Input: ' + (rawIn == null ? 'NULL' : esc(rawIn)) + ' (' + (rawIn == null ? 'null' : typeof rawIn) + ')</span>' +
            '<span>→</span><span class="tag purple">CAST AS ' + esc(targetType) + '</span><span>→</span>' +
            '<span class="tag green">Output: ' + (outVal == null ? 'NULL' : esc(outVal)) + ' (' + (outVal == null ? 'null' : typeof outVal) + ')</span>' +
            '</div>'
        };
      }
      return {
        icon: 'refresh-cw',
        title: 'CAST Type Converter → ' + targetType,
        summary: 'Converts column values into ' + targetType + ' row by row.',
        body: '<div class="coalesce-row"><span class="tag gray">raw value</span><span>→</span><span class="tag purple">CAST AS ' + esc(targetType) + '</span><span>→</span><span class="tag green">' + esc(targetType) + ' value</span></div>'
      };
    }

    // COALESCE / IFNULL / NVL chain using real sample rows
    if (v.mode === 'coalesce' || /\b(COALESCE|IFNULL|NVL|NULLIF)\b/i.test(clause)) {
      let chains = '';
      if (d && d.rows && d.rows.length) {
        const n = (v.labels || []).length;
        const rows = d.rows.slice(0, 3);
        chains = rows.map((r, ri) => {
          const args = r.slice(0, n);
          const first = args.findIndex(x => x != null);
          return '<div class="coalesce-row">' +
            '<span class="tag gray">Row ' + (ri + 1) + '</span>' +
            args.map((x, ai) =>
              '<span class="tag ' + (ai === first ? 'green' : 'gray') + '">' +
              (x == null ? 'NULL' : esc(x)) + (ai === first ? ' ★' : '') +
              '</span>'
            ).join('<span>→</span>') +
            '<span>=</span><span class="tag blue">' + (r[n] == null ? 'NULL' : esc(r[n])) + '</span>' +
            '</div>';
        }).join('');
      } else {
        chains = '<div class="coalesce-row"><span class="tag gray">NULL</span><span>→</span><span class="tag green">fallback ★</span><span>=</span><span class="tag blue">fallback</span></div>';
      }
      return {
        icon: 'zap',
        title: 'COALESCE Chain: First non-NULL value wins',
        summary: 'Checks arguments left to right and stops at the first value that is not NULL.',
        body: '<div class="coalesce-chain">' + chains + '</div>'
      };
    }

    // CASE decision ladder
    if (v.mode === 'case' || /\bCASE\b/i.test(clause)) {
      let ladder = '';
      if (d && d.rows && d.rows.length && v.labels && v.labels.length) {
        const n = v.labels.length;
        const r = d.rows[0];
        const first = r.slice(0, n).findIndex(x => x === 1);
        ladder = '<div class="case-ladder">' +
          v.labels.map((lbl, i) =>
            '<div class="case-rung' + (i === first ? ' hit' : '') + '">' +
            '<span class="tag ' + (i === first ? 'green' : 'gray') + '">' + (i === first ? '✓ MATCH' : 'skip') + '</span>' +
            '<span class="mono" style="font-size:12px">' + esc(lbl) + '</span>' +
            '</div>'
          ).join('') +
          '<div class="case-rung' + (first < 0 ? ' hit' : '') + '"><span class="tag ' + (first < 0 ? 'blue' : 'gray') + '">ELSE</span><span>' + (first < 0 ? 'Fallback used → ' + esc(r[n]) : 'Result on Row 1: ' + esc(r[n])) + '</span></div>' +
          '</div>';
      } else {
        ladder = '<div class="case-ladder"><div class="case-rung hit"><span class="tag green">✓ MATCH</span><span>First TRUE WHEN wins top-to-bottom</span></div></div>';
      }
      return {
        icon: 'layers',
        title: 'CASE Decision Ladder (first TRUE branch wins)',
        summary: 'SQL tests each WHEN top-to-bottom per row and stops as soon as one is TRUE.',
        body: ladder
      };
    }

    // Generic function machine
    if (d && d.rows && d.rows.length && v.labels && v.labels.length) {
      const r = d.rows[0];
      const n = v.labels.length;
      return {
        icon: 'code',
        title: 'Expression Machine (Row 1 example)',
        summary: 'Transforms input column values into the computed output column row by row.',
        body: '<div class="coalesce-row">' +
          r.slice(0, n).map((x, i) => '<span class="tag gray">' + esc(v.labels[i]) + ': ' + (x == null ? 'NULL' : esc(x)) + '</span>').join(' ') +
          '<span>⟶</span><span class="tag green">' + esc(v.resultLabel || 'result') + ': ' + (r[n] == null ? 'NULL' : esc(r[n])) + '</span></div>'
      };
    }

    return null;
  }

  function whereNullConcept(step) {
    const v = step.view || {};
    const d = v.data;
    const hasUnknown = d && d.cols && d.rows && (() => {
      const ki = d.cols.indexOf('__keep');
      return ki >= 0 && d.rows.some(r => r[ki] == null);
    })();
    if (!hasUnknown && !/\bNULL\b/i.test(step.sqlClause || step.title || '')) return null;
    return {
      icon: 'info',
      title: '3-Valued NULL Logic (TRUE / FALSE / UNKNOWN)',
      summary: 'Comparing anything with NULL produces UNKNOWN — and WHERE/HAVING only keep TRUE.',
      body: '<div class="truth-grid">' +
        '<div class="truth-cell"><span class="tag green">TRUE</span><span>Row stays</span></div>' +
        '<div class="truth-cell"><span class="tag red">FALSE</span><span>Row drops</span></div>' +
        '<div class="truth-cell"><span class="tag yellow">UNKNOWN (NULL)</span><span>Row drops! Use IS NULL</span></div>' +
        '</div>'
    };
  }

  function recursiveConcept(step, model) {
    const rounds = (model && model.timeline || []).filter(s => s.blockId === step.blockId && (s.stage === 'from' || s.stage === 'select' || s.stage === 'result'));
    const badges = rounds.length > 1
      ? rounds.map((r, i) => '<span class="tag ' + (i === 0 ? 'blue' : 'purple') + '">' + esc(r.title.slice(0, 26)) + ' (' + (r.rowsOut ?? '?') + 'r)</span>').join('<span>→</span>')
      : '<span class="tag blue">Anchor (Round 0)</span><span>→</span><span class="tag purple">Round 1 (joins Round 0)</span><span>→</span><span class="tag gray">0 new rows → Stop</span>';
    return {
      icon: 'rotate-ccw',
      title: 'How Recursive CTEs Stack Rounds',
      summary: 'Starts from the Anchor SELECT, then repeats the Recursive SELECT using only the previous round’s new rows.',
      body: '<div class="stat-row">' + badges + '</div>'
    };
  }

  function renderConceptCard(step, model, container) {
    if (!container || !step) return;
    let card = null;

    if (step.blockTitle && /recursive/i.test(step.blockTitle) && step.stage === 'from') {
      card = recursiveConcept(step, model);
    } else if (step.stage === 'join') {
      card = joinConcept(step);
    } else if (step.stage === 'group' || step.stage === 'agg') {
      const aggStep = (model && model.timeline || []).find(s => s.blockId === step.blockId && s.stage === 'agg');
      const grpStep = (model && model.timeline || []).find(s => s.blockId === step.blockId && s.stage === 'group');
      const keys = grpStep ? grpStep.title.replace(/^GROUP BY\s+/i, '').split(',').map(s => s.trim()) : [];
      card = groupVsPartitionConcept(keys, false, {
        inRows: (grpStep && grpStep.rowsIn) ?? step.rowsIn,
        groups: (aggStep && aggStep.rowsOut) ?? step.rowsOut
      });
    } else if (step.stage === 'window') {
      card = windowConcept(step);
    } else if (step.stage === 'qualify') {
      card = qualifyConcept();
    } else if (step.stage === 'expr') {
      card = exprConcept(step);
    } else if (step.stage === 'where' || step.stage === 'having') {
      card = whereNullConcept(step);
    } else if (step.correlated) {
      card = {
        icon: 'refresh-cw',
        title: 'Correlated Subquery Loop',
        summary: 'Because it references a column from the outer table, it re-runs once per outer row.',
        body: '<div class="stat-row"><span class="tag orange">Outer Row 1 → run inner query</span><span class="tag orange">Outer Row 2 → run inner query</span><span class="tag gray">(' + (step.rowsOut != null ? step.rowsOut + ' result rows for sample outer row' : 'repeats per outer row') + ')</span></div>'
      };
    } else if ((step.blockKind === 'sub' || step.blockKind === 'from-sub') && step.stage === 'from') {
      const isFromSub = step.blockKind === 'from-sub';
      card = {
        icon: 'box',
        title: isFromSub ? 'Derived Table (Subquery in FROM)' : 'Independent Inner Subquery',
        summary: isFromSub
          ? 'Runs once before the outer query and acts like an inline temporary table.'
          : 'Runs on its own first (not correlated), returning ' + (step.rowsOut ?? '?') + ' value(s) to the outer clause.',
        body: '<div class="stat-row"><span class="tag purple">1. Inner query executes first</span><span>→</span><span class="tag blue">2. Outer query reads result (' + (step.rowsOut ?? '?') + ' rows)</span></div>'
      };
    }

    if (!card) {
      container.innerHTML = '';
      container.hidden = true;
      return;
    }

    container.hidden = false;
    container.innerHTML =
      '<div class="concept-card">' +
      '<div class="concept-head"><span class="concept-ico">' + icon(card.icon, 16) + '</span><div><h4>' + esc(card.title) + '</h4><p>' + esc(card.summary) + '</p></div></div>' +
      '<div class="concept-body">' + card.body + '</div>' +
      '</div>';
  }

  root.VizExplainers = { renderConceptCard };
})(this);
