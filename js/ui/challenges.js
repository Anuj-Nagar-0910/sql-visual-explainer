/* Challenges & Bug Hunts Page: Graded SQL Missions with progressive hints & progress tracking. */
(function (root) {
  'use strict';

  const V = root.SQLViz;
  const D = root.VizDialect;
  const { DATASETS, seedFor } = root.VizDatasets;
  const { CHALLENGES, gradeChallenge } = root.VizChallengesData;
  const { esc, valHtml, icon, store, toast } = root.VizDOM;

  let activeTrack = 'All';
  let activeId = CHALLENGES[0].id;
  let searchQuery = '';
  let diffFilter = 'All';
  let dsFilter = 'All';
  let statusFilter = 'All';
  const draftSql = new Map();
  const revealedHints = new Map();
  let lastResult = null;

  function getFiltered(solved) {
    const q = searchQuery.trim().toLowerCase();
    return CHALLENGES.filter(c => {
      if (activeTrack !== 'All' && c.track !== activeTrack) return false;
      if (diffFilter !== 'All' && c.difficulty !== diffFilter) return false;
      if (dsFilter !== 'All' && c.ds[0] !== dsFilter) return false;
      const isDone = solved.has(c.id);
      if (statusFilter === 'Solved' && !isDone) return false;
      if (statusFilter === 'Unsolved' && isDone) return false;
      if (q && !(c.title + ' ' + c.goal + ' ' + c.track).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderChallengeListHtml(filtered, solved, curId) {
    if (!filtered.length) {
      return '<div class="empty-state" style="padding:20px 12px;text-align:center">' +
        '<p style="margin:0 0 10px;color:var(--ink-muted);font-size:13px">No matching missions found.</p>' +
        '<button type="button" class="btn sm" id="chalClearFiltersBtn">Reset Filters</button>' +
        '</div>';
    }
    return filtered.map(item => {
      const done = solved.has(item.id);
      const isAct = item.id === curId;
      const itemDs = DATASETS[item.ds[0]];
      return '<button type="button" class="chal-item' + (isAct ? ' active' : '') + '" data-cid="' + esc(item.id) + '">' +
        '<div class="chal-item-top">' +
        '<span class="tag ' + (item.difficulty === 'Bug Hunt' ? 'red' : item.difficulty === 'Hard' ? 'purple' : item.difficulty === 'Medium' ? 'orange' : 'blue') + '">' + esc(item.difficulty) + '</span>' +
        (itemDs ? '<span class="tag gray" style="font-size:10px">' + esc(itemDs.label) + '</span>' : '') +
        (done ? '<span style="color:var(--tag-green-fg);margin-left:auto">' + icon('check-circle', 14) + '</span>' : '') +
        '</div>' +
        '<div class="chal-item-title">' + esc(item.title) + '</div>' +
        '</button>';
    }).join('');
  }

  function getSolved() {
    return new Set(store.get('solvedChallenges', []));
  }
  function saveSolved(set) {
    store.set('solvedChallenges', [...set]);
  }

  function miniResultTable(res) {
    if (!res || !res.cols) return '';
    return '<div class="vtable-wrap" style="max-height:220px"><table class="vtable"><thead><tr>' +
      res.cols.map(c => '<th>' + esc(c) + '</th>').join('') +
      '</tr></thead><tbody>' +
      (res.rows || []).slice(0, 12).map(r => '<tr>' + r.map(v => '<td>' + valHtml(v) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }

  function renderChallengesPage(container, handlers) {
    if (!container) return;
    handlers = handlers || {};
    const solved = getSolved();
    const tracks = ['All', 'Foundations', 'Joins', 'Grouping', 'Windows & CTEs', 'Complex Schemas', 'Date & Time', 'Bug Hunts'];
    const filtered = getFiltered(solved);
    if (!filtered.some(c => c.id === activeId) && filtered.length) {
      activeId = filtered[0].id;
      lastResult = null;
    }
    const ch = CHALLENGES.find(c => c.id === activeId) || CHALLENGES[0];
    const dsInfo = DATASETS[ch.ds[0]] || DATASETS.hr;

    // Preview expected result & schema metadata using fresh isolated snapshot
    let expPreview = null;
    let chTables = [];
    if (handlers.SQL) {
      const E = V.makeEngine(handlers.SQL);
      E.exec(seedFor(ch.ds));
      chTables = E.tables();
      const trSol = D ? D.toSqlite(ch.solution) : { sql: ch.solution };
      expPreview = E.run((trSol.sql || ch.solution).replace(/;\s*$/, ''), 50);
      E.db.close();
    }
    const tablesApi = root.VizTables || {};
    const erHtml = (tablesApi.renderER && chTables.length)
      ? '<details open class="chal-er-box" id="chalErWrap">' +
          '<summary class="chal-er-sum">' + icon('table', 14) + ' <span>' + esc(dsInfo.label) + ' Schema &amp; ER Diagram (' + chTables.length + ' tables)</span>' +
          '<span class="chal-er-tip">Click column to insert · Click header to peek rows</span></summary>' +
          '<div class="chal-er-body">' + tablesApi.renderER(chTables, ch.ds, { title: dsInfo.label + ' Crow\'s Foot ER Diagram', showInsertHint: true }) + '</div>' +
        '</details>'
      : '';

    const curSql = draftSql.has(ch.id) ? draftSql.get(ch.id) : ch.starter;
    const hCount = revealedHints.get(ch.id) || 0;
    const isSolved = solved.has(ch.id);
    const pct = Math.round((solved.size / CHALLENGES.length) * 100);

    container.innerHTML =
      '<header class="page-header">' +
      '<div class="page-title-row">' +
      '<div class="page-hero-ic">' + icon('target', 18) + '</div>' +
      '<div><h1 class="page-title">Challenges &amp; Bug Hunts</h1><div class="page-sub">Write SQL or debug broken queries and check against live output</div></div>' +
      '</div>' +
      '<div class="ctrl-group">' +
      '<span class="tag green">' + solved.size + ' / ' + CHALLENGES.length + ' Solved (' + pct + '%)</span>' +
      '</div></header>' +
      '<div class="ctrl-group">' +
      tracks.map(tr => {
        const cnt = tr === 'All' ? CHALLENGES.length : CHALLENGES.filter(c => c.track === tr).length;
        return '<button type="button" class="btn sm' + (activeTrack === tr ? ' pri' : '') + '" data-ctrack="' + esc(tr) + '">' + esc(tr) + ' <span style="opacity:.75">(' + cnt + ')</span></button>';
      }).join('') +
      '</div>' +
      '<div class="chal-filters">' +
      '<input type="search" id="chalSearch" class="chal-search-inp" placeholder="Search ' + CHALLENGES.length + ' missions by keyword..." aria-label="Search challenges" value="' + esc(searchQuery) + '">' +
      '<select id="chalDiffFilter" aria-label="Filter by difficulty">' +
      ['All', 'Easy', 'Medium', 'Hard', 'Bug Hunt'].map(d => '<option value="' + esc(d) + '"' + (diffFilter === d ? ' selected' : '') + '>' + (d === 'All' ? 'All Difficulties' : esc(d)) + '</option>').join('') +
      '</select>' +
      '<select id="chalDsFilter" aria-label="Filter by dataset">' +
      '<option value="All"' + (dsFilter === 'All' ? ' selected' : '') + '>All Datasets</option>' +
      Object.keys(DATASETS).map(k => '<option value="' + esc(k) + '"' + (dsFilter === k ? ' selected' : '') + '>' + esc(DATASETS[k].label) + '</option>').join('') +
      '</select>' +
      '<select id="chalStatusFilter" aria-label="Filter by completion status">' +
      ['All', 'Unsolved', 'Solved'].map(st => '<option value="' + esc(st) + '"' + (statusFilter === st ? ' selected' : '') + '>' + (st === 'All' ? 'All Status' : esc(st)) + '</option>').join('') +
      '</select>' +
      '<span class="chal-match-count" id="chalMatchCount">' + filtered.length + ' / ' + CHALLENGES.length + ' shown</span>' +
      '<button type="button" class="btn sm" id="chalNextBtn">Next Unsolved ' + icon('arrow-right', 13) + '</button>' +
      '</div>' +
      '<div class="chal-layout">' +
      '<div class="chal-list" id="chalList">' +
      renderChallengeListHtml(filtered, solved, ch.id) +
      '</div>' +
      '<div class="chal-main">' +
      '<div class="concept-card">' +
      '<div class="sec-row">' +
      '<h2 style="margin:0;font-size:18px">' + esc(ch.title) + '</h2>' +
      '<div class="ctrl-group"><span class="tag gray">' + esc(dsInfo.label) + '</span>' +
      (isSolved ? '<span class="tag green">' + icon('check-circle', 12) + ' Solved</span>' : '') + '</div>' +
      '</div>' +
      '<p style="margin:0;font-size:13.5px;color:var(--ink-2)">' + esc(ch.goal) + '</p>' +
      '</div>' +
      erHtml +
      (expPreview ? '<div><div class="sec-label" style="margin-bottom:6px">Target Output (' + expPreview.total + ' rows)</div>' + miniResultTable(expPreview) + '</div>' : '') +
      '<div class="tool-box">' +
      '<div class="sec-row" style="margin-bottom:8px"><span class="sec-label">Your SQL Solution</span>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm link" id="chalResetBtn">Reset starter</button>' +
      '<button type="button" class="btn sm" id="chalHintBtn">' + icon('info', 13) + ' Hint (' + hCount + '/' + ch.hints.length + ')</button>' +
      '<button type="button" class="btn sm link" id="chalSolBtn">Reveal solution</button>' +
      '</div></div>' +
      '<textarea id="chalSql" rows="6" spellcheck="false">' + esc(curSql) + '</textarea>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn pri" id="chalCheckBtn">' + icon('check-circle', 14) + ' Check Answer</button>' +
      '<button type="button" class="btn" id="chalVizBtn">' + icon('play', 14) + ' Open in Visualizer</button>' +
      '</div></div>' +
      (hCount > 0 ? '<div class="callout blue"><span class="callout-ico">' + icon('info', 15) + '</span><div class="callout-body">' +
        ch.hints.slice(0, hCount).map((h, i) => '<p><b>Hint ' + (i + 1) + ':</b> ' + esc(h) + '</p>').join('') +
        '</div></div>' : '') +
      '<div id="chalFeedback">' +
      (lastResult ? '<div class="callout ' + (lastResult.passed ? 'blue' : 'red') + '">' +
        '<span class="callout-ico">' + icon(lastResult.passed ? 'check-circle' : 'x-circle', 15) + '</span>' +
        '<div class="callout-body"><h4>' + (lastResult.passed ? 'Challenge Passed' : 'Not quite yet') + '</h4><p>' + esc(lastResult.message) + '</p>' +
        (!lastResult.passed && lastResult.actual && lastResult.actual.cols ? '<div style="margin-top:8px"><div class="sec-label" style="margin-bottom:4px">Your Query Returned (' + lastResult.actual.total + ' rows)</div>' + miniResultTable(lastResult.actual) + '</div>' : '') +
        '</div></div>' : '') +
      '</div></div></div>';

    const rerender = () => renderChallengesPage(container, handlers);

    function bindListClicks() {
      container.querySelectorAll('.chal-item[data-cid]').forEach(b => {
        b.addEventListener('click', () => { activeId = b.dataset.cid; lastResult = null; rerender(); });
      });
      const clr = container.querySelector('#chalClearFiltersBtn');
      if (clr) {
        clr.addEventListener('click', () => {
          activeTrack = 'All'; searchQuery = ''; diffFilter = 'All'; dsFilter = 'All'; statusFilter = 'All';
          lastResult = null; rerender();
        });
      }
    }

    function refreshList() {
      const curList = getFiltered(solved);
      const listEl = container.querySelector('#chalList');
      const cntEl = container.querySelector('#chalMatchCount');
      if (listEl) listEl.innerHTML = renderChallengeListHtml(curList, solved, activeId);
      if (cntEl) cntEl.textContent = curList.length + ' / ' + CHALLENGES.length + ' shown';
      bindListClicks();
    }

    container.querySelectorAll('[data-ctrack]').forEach(b => {
      b.addEventListener('click', () => { activeTrack = b.dataset.ctrack; lastResult = null; rerender(); });
    });
    bindListClicks();

    const searchInp = container.querySelector('#chalSearch');
    if (searchInp) searchInp.addEventListener('input', () => { searchQuery = searchInp.value; refreshList(); });
    const diffSel = container.querySelector('#chalDiffFilter');
    if (diffSel) diffSel.addEventListener('change', () => { diffFilter = diffSel.value; lastResult = null; rerender(); });
    const dsSel = container.querySelector('#chalDsFilter');
    if (dsSel) dsSel.addEventListener('change', () => { dsFilter = dsSel.value; lastResult = null; rerender(); });
    const statusSel = container.querySelector('#chalStatusFilter');
    if (statusSel) statusSel.addEventListener('change', () => { statusFilter = statusSel.value; lastResult = null; rerender(); });
    const nextBtn = container.querySelector('#chalNextBtn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const curList = getFiltered(solved);
        const pool = curList.some(c => !solved.has(c.id)) ? curList : CHALLENGES;
        const idx = pool.findIndex(c => c.id === activeId);
        let picked = null;
        for (let offset = 1; offset <= pool.length; offset++) {
          const cand = pool[(Math.max(0, idx) + offset) % pool.length];
          if (!solved.has(cand.id)) { picked = cand; break; }
        }
        if (!picked) { toast('All missions solved!'); return; }
        if (!curList.some(c => c.id === picked.id)) {
          activeTrack = 'All'; diffFilter = 'All'; dsFilter = 'All'; statusFilter = 'All'; searchQuery = '';
        }
        activeId = picked.id;
        lastResult = null;
        rerender();
      });
    }

    const ta = container.querySelector('#chalSql');
    ta.addEventListener('input', () => { draftSql.set(ch.id, ta.value); });

    const erWrap = container.querySelector('#chalErWrap');
    if (erWrap && tablesApi.bindERInteractions) {
      tablesApi.bindERInteractions(erWrap, {
        onInsertText(colRef) {
          const start = ta.selectionStart != null ? ta.selectionStart : ta.value.length;
          const end = ta.selectionEnd != null ? ta.selectionEnd : ta.value.length;
          ta.value = ta.value.slice(0, start) + colRef + ta.value.slice(end);
          ta.selectionStart = ta.selectionEnd = start + colRef.length;
          ta.focus();
          draftSql.set(ch.id, ta.value);
          toast('Inserted ' + colRef);
        },
        onPeekTable(tblName) {
          if (!handlers.SQL || !tablesApi.peekTable) return;
          const Etmp = V.makeEngine(handlers.SQL);
          try {
            Etmp.exec(seedFor(ch.ds));
            tablesApi.peekTable(Etmp, tblName);
          } finally {
            Etmp.db.close();
          }
        }
      });
    }

    container.querySelector('#chalResetBtn').addEventListener('click', () => {
      draftSql.set(ch.id, ch.starter);
      lastResult = null;
      rerender();
    });
    container.querySelector('#chalHintBtn').addEventListener('click', () => {
      revealedHints.set(ch.id, Math.min(ch.hints.length, hCount + 1));
      rerender();
    });
    container.querySelector('#chalSolBtn').addEventListener('click', () => {
      draftSql.set(ch.id, ch.solution);
      lastResult = null;
      rerender();
    });
    container.querySelector('#chalVizBtn').addEventListener('click', () => {
      if (handlers.onOpenInVisualizer) handlers.onOpenInVisualizer(ta.value, ch.ds);
    });
    container.querySelector('#chalCheckBtn').addEventListener('click', () => {
      draftSql.set(ch.id, ta.value);
      lastResult = gradeChallenge(handlers.SQL, V, D, seedFor, ch, ta.value);
      if (lastResult.passed) {
        solved.add(ch.id);
        saveSolved(solved);
        if (handlers.onProgressChange) handlers.onProgressChange();
        toast('Challenge solved!');
      }
      rerender();
    });
  }

  root.VizChallenges = { renderChallengesPage };
})(this);
