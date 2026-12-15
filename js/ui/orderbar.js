/* Notion-style Execution Order property row + thin-stroke "Written vs Run order" overlay. */
(function (root) {
  'use strict';
  const { esc } = root.VizDOM;

  const CLAUSE_TAG = {
    FROM: 'blue',
    JOIN: 'orange',
    WHERE: 'red',
    'GROUP BY': 'purple',
    HAVING: 'yellow',
    WINDOW: 'green',
    QUALIFY: 'green',
    SELECT: 'gray',
    DISTINCT: 'pink',
    'SET OP': 'pink',
    'ORDER BY': 'brown',
    LIMIT: 'red'
  };

  const WRITTEN_ORDER = ['SELECT', 'DISTINCT', 'FROM', 'JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'WINDOW', 'QUALIFY', 'SET OP', 'ORDER BY', 'LIMIT'];

  let showWritten = false;

  function renderOrderBar(model, activeStep, onJumpClause) {
    const el = document.getElementById('orderBar');
    if (!el) return;

    const clauses = (model && model.ORDER_CLAUSES) || [];
    const timeline = (model && model.timeline) || [];

    const counts = {};
    const flawSev = {};
    const rank = { error: 3, warn: 2, info: 1 };
    timeline.forEach(s => {
      counts[s.clause] = (counts[s.clause] || 0) + 1;
      (s.findings || []).forEach(f => {
        if (!flawSev[s.clause] || rank[f.sev] > rank[flawSev[s.clause]]) flawSev[s.clause] = f.sev;
      });
    });

    const activeClause = activeStep ? activeStep.clause : null;
    const isWith = activeStep && activeStep.clause === 'WITH';

    const pillsHtml = clauses.map((c, idx) => {
      const cnt = counts[c.k] || 0;
      const used = cnt > 0;
      const isAct = activeClause === c.k;
      const sev = flawSev[c.k];
      const tagName = CLAUSE_TAG[c.k] || 'gray';
      const title = used ? c.desc + ' (' + cnt + ' step' + (cnt > 1 ? 's' : '') + ' — click to jump)' : 'Not used in this query';
      return (idx ? '<span class="ob-arrow" aria-hidden="true">→</span>' : '') +
        '<button type="button" class="ob-pill' + (used ? ' used' : '') + (isAct ? ' active' : '') + '"' +
        ' data-clause="' + esc(c.k) + '" style="--tbg:var(--tag-' + tagName + '-bg);--tfg:var(--tag-' + tagName + '-fg)"' +
        (used ? '' : ' disabled') + ' title="' + esc(title) + '">' +
        '<span>' + (idx + 1) + ' ' + esc(c.label) + '</span>' +
        (used ? '<span class="ob-cnt">· ' + cnt + '</span>' : '') +
        (sev ? '<span class="ob-flaw ' + esc(sev) + '" title="Flaw detected in ' + esc(c.label) + '">!</span>' : '') +
        '</button>';
    }).join('');

    const writtenUsed = WRITTEN_ORDER.filter(k => counts[k] > 0);
    const writtenHtml = showWritten && writtenUsed.length ? (
      '<div class="written-overlay">' +
      '<div class="written-label">Written SQL order (curves connect each clause to when it actually runs)</div>' +
      '<svg class="ob-svg" id="obCurves" aria-hidden="true"></svg>' +
      '<div class="written-row" id="obWrittenRow">' +
      writtenUsed.map(k => '<span class="wr-pill" data-wclause="' + esc(k) + '">' + esc(k) + '</span>').join('<span class="ob-arrow">→</span>') +
      '</div></div>'
    ) : '';

    el.innerHTML =
      '<div class="sec-row">' +
      '<span class="sec-label">Execution Order' +
      (isWith ? ' · <span class="tag purple" style="text-transform:none">WITH / CTE prep</span>' : '') +
      '</span>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm link" id="toggleWrittenBtn" aria-pressed="' + showWritten + '">' +
      (showWritten ? 'Hide written order' : 'Written vs Run order') + '</button>' +
      '</div></div>' +
      '<div class="orderbar-wrap" id="obWrap"><div class="orderbar-row" id="obRunRow">' + pillsHtml + '</div>' + writtenHtml + '</div>';

    el.querySelectorAll('.ob-pill.used').forEach(btn => {
      btn.addEventListener('click', () => onJumpClause && onJumpClause(btn.dataset.clause));
    });

    const tog = document.getElementById('toggleWrittenBtn');
    if (tog) {
      tog.addEventListener('click', () => {
        showWritten = !showWritten;
        renderOrderBar(model, activeStep, onJumpClause);
      });
    }

    if (showWritten && writtenUsed.length) {
      requestAnimationFrame(() => drawWrittenCurves());
    }
  }

  function drawWrittenCurves() {
    const svg = document.getElementById('obCurves');
    const wrap = document.getElementById('obWrap');
    if (!svg || !wrap) return;
    const base = wrap.getBoundingClientRect();
    const w = Math.max(300, wrap.scrollWidth);
    svg.setAttribute('viewBox', '0 0 ' + w + ' 36');

    let paths = '';
    wrap.querySelectorAll('.wr-pill[data-wclause]').forEach(wp => {
      const k = wp.dataset.wclause;
      const rp = wrap.querySelector('.ob-pill[data-clause="' + k + '"]');
      if (!rp) return;
      const wr = wp.getBoundingClientRect();
      const rr = rp.getBoundingClientRect();
      const x1 = (rr.left + rr.width / 2) - base.left + wrap.scrollLeft;
      const x2 = (wr.left + wr.width / 2) - base.left + wrap.scrollLeft;
      const tagName = CLAUSE_TAG[k] || 'gray';
      const col = 'var(--tag-' + tagName + '-fg)';
      paths += '<path d="M ' + x1.toFixed(1) + ' 0 C ' + x1.toFixed(1) + ' 18, ' + x2.toFixed(1) + ' 18, ' + x2.toFixed(1) + ' 36" fill="none" stroke="' + col + '" stroke-width="1.5" stroke-opacity="0.75"/>' +
        '<circle cx="' + x1.toFixed(1) + '" cy="2.5" r="2.5" fill="' + col + '"/>' +
        '<circle cx="' + x2.toFixed(1) + '" cy="33.5" r="2.5" fill="' + col + '"/>';
    });
    svg.innerHTML = paths;
  }

  root.VizOrderBar = { renderOrderBar };
})(this);
