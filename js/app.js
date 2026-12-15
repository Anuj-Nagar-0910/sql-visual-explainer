/* Main controller for SQL Visual Explainer (Release 1 + Release 2). */
(function (root) {
  'use strict';

  const V = root.SQLViz;
  const D = root.VizDialect;
  const S = root.VizStructure;
  const M = root.VizModel;
  const { DATASETS, seedFor } = root.VizDatasets;
  const { EXAMPLES } = root.VizExamples;
  const { $, esc, icon, store, toast, stageTag, stageEmoji, valHtml } = root.VizDOM;
  const { renderHighlight, autosize, resolveStepSpan } = root.VizEditor;
  const { renderOrderBar } = root.VizOrderBar;
  const { renderPlan } = root.VizGraph;
  const { renderStep } = root.VizAnimate;
  const { renderConceptCard } = root.VizExplainers || {};
  const { renderTopBanner, renderFlawsTab, computeAutoFix } = root.VizFlaws;
  const { renderTablesTab } = root.VizTables;
  const Tools = root.VizTools || {};
  const Insights = root.VizInsights || {};
  const Learn = root.VizLearn || {};
  const Challenges = root.VizChallenges || {};
  const Builder = root.VizBuilder || {};

  let SQL = null;
  let E = null;
  let baseline = null;
  let activePage = 'visualizer';
  let activeDs = ['web'];
  let activeExIdx = -1;
  let hasCustomData = false;
  let mode = store.get('mode', 'run');
  let model = null;
  let stepIdx = 0;
  let showAllRows = false;
  let speed = 1;
  let playTimer = null;
  let saveTimer = null;
  let pendingBuilderImportSql = '';
  const quizState = { enabled: false, answers: new Map(), correct: 0, total: 0 };
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      store.set('query', $('#sql').value);
      store.set('ds', activeDs);
      store.set('mode', mode);
      if (hasCustomData && E) {
        try {
          const bytes = E.export();
          if (bytes.length < 2 * 1024 * 1024) store.set('customDb', bytesToBase64(bytes));
          else store.set('customDb', null);
        } catch (e) { /* ignore */ }
      } else {
        store.set('customDb', null);
      }
    }, 500);
  }

  function updateModeUi() {
    const isStruct = mode === 'structure';
    const mr = $('#modeRun'), ms = $('#modeStruct'), sb = $('#synthBtn');
    if (mr) mr.classList.toggle('active', !isStruct);
    if (ms) ms.classList.toggle('active', isStruct);
    if (sb) sb.hidden = !isStruct;
  }

  function setMode(nextMode) {
    mode = nextMode === 'structure' ? 'structure' : 'run';
    updateModeUi();
    scheduleSave();
  }

  function updateDatasetUi() {
    const primary = DATASETS[activeDs[0]] || DATASETS.hr;
    const lbl = activeDs.length > 1
      ? activeDs.map(id => (DATASETS[id] || {}).label).join(' + ')
      : primary.label;
    const nameEl = $('#dsPillName');
    if (nameEl) nameEl.textContent = lbl;

    document.querySelectorAll('.sidebar .sb-ds-item').forEach(btn => {
      const isOn = activeDs.includes(btn.dataset.ds);
      btn.classList.toggle('active', isOn);
      const oldDot = btn.querySelector('.sb-ds-active-dot');
      if (oldDot) oldDot.remove();
      if (isOn) {
        const dot = document.createElement('span');
        dot.className = 'sb-ds-active-dot';
        btn.appendChild(dot);
      }
    });
  }

  function loadDatasets(ids, keepCustom) {
    activeDs = Array.isArray(ids) && ids.length ? ids.slice() : ['hr'];
    if (!keepCustom) hasCustomData = false;
    E.replace(null);
    E.exec(seedFor(activeDs));
    baseline = E.export();
    updateDatasetUi();
  }

  function renderSidebarExamples(filter) {
    const box = $('#sbExamples');
    const cnt = $('#exCount');
    if (!box) return;
    if (cnt) cnt.textContent = String(EXAMPLES.length);
    const q = (filter || '').trim().toLowerCase();
    const groups = {};
    EXAMPLES.forEach((x, i) => {
      if (q && !x.t.toLowerCase().includes(q) && !x.g.toLowerCase().includes(q)) return;
      (groups[x.g] = groups[x.g] || []).push([x, i]);
    });

    const keys = Object.keys(groups);
    if (!keys.length) {
      box.innerHTML = '<div style="padding:8px;font-size:12px;color:var(--ink-muted)">No matching examples.</div>';
      return;
    }

    box.innerHTML = keys.map((g, gi) => {
      const hasAct = groups[g].some(([, idx]) => idx === activeExIdx);
      const open = q || hasAct || gi === 0 || g.includes('Top page') ? ' open' : '';
      return '<details class="sb-group"' + open + '>' +
        '<summary>' + esc(g) + ' (' + groups[g].length + ')</summary>' +
        '<div class="sb-group-items">' +
        groups[g].map(([x, i]) =>
          '<button type="button" class="ex-item' + (i === activeExIdx ? ' active' : '') + '" data-ex-index="' + i + '" title="' + esc(x.t) + '">' + esc(x.t) + '</button>'
        ).join('') +
        '</div></details>';
    }).join('');
  }

  function loadExample(idx) {
    const ex = EXAMPLES[idx];
    if (!ex) return;
    if (activePage !== 'visualizer') switchPage('visualizer');
    activeExIdx = idx;
    if (!hasCustomData) loadDatasets(ex.ds, false);
    else {
      const existing = E.tableNames();
      const missing = (ex.ds || []).filter(id => DATASETS[id] && DATASETS[id].tables.some(t => !existing.has(t.toUpperCase())));
      if (missing.length) { E.exec(seedFor(missing)); baseline = E.export(); }
    }
    $('#sql').value = ex.sql;
    renderSidebarExamples($('#exSearch') ? $('#exSearch').value : '');
    switchTab('steps');
    run();
  }

  function stopPlay() {
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    const pb = document.getElementById('playBtn');
    if (pb) pb.innerHTML = icon('play', 13) + ' Play';
  }

  function togglePlay() {
    if (playTimer) { stopPlay(); return; }
    if (!model || !model.timeline.length) return;
    if (stepIdx >= model.timeline.length - 1) stepIdx = 0;
    const ms = Math.max(600, Math.round(2500 / speed));
    const pb = document.getElementById('playBtn');
    if (pb) pb.innerHTML = icon('pause', 13) + ' Pause';
    playTimer = setInterval(() => {
      if (!model || stepIdx >= model.timeline.length - 1) { stopPlay(); return; }
      stepIdx++;
      showAllRows = false;
      renderActiveStep();
    }, ms);
  }

  function renderStepStrip() {
    const box = $('#timeline');
    if (!box) return;
    const list = (model && model.timeline) || [];
    if (!list.length) { box.innerHTML = ''; return; }

    box.innerHTML = list.map((s, i) => {
      const act = i === stepIdx;
      return '<button type="button" class="step-chip' + (act ? ' active' : '') + '" data-si="' + i + '" title="' + esc(s.title) + '">' +
        '<span>' + (i + 1) + '</span>' +
        '<span>' + esc(s.clause) + '</span>' +
        '</button>';
    }).join('');

    box.querySelectorAll('.step-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        stopPlay();
        stepIdx = +btn.dataset.si;
        showAllRows = false;
        renderActiveStep();
      });
    });

    const activeBtn = box.querySelector('.step-chip.active');
    if (activeBtn && activeBtn.scrollIntoView) {
      activeBtn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  }

  function renderResultTab() {
    const pane = $('#paneResult');
    if (!pane) return;
    const r = model && model.finalResult;
    if (!r || !r.cols) {
      pane.innerHTML = '<div class="empty-state"><h3>No final result rows</h3><p>' +
        (model && model.structural ? 'Switch to <b>Run on data</b> or click <b>Fill sample rows</b> to see real output rows.' : 'Run a SELECT query to inspect its final output table here.') +
        '</p></div>';
      return;
    }
    pane.innerHTML = '<div class="sec-row" style="margin-bottom:8px"><span class="sec-label">Final Query Output</span><span class="tag green">' + r.total + ' row(s)</span></div>' +
      '<div class="vtable-wrap"><table class="vtable"><thead><tr>' +
      r.cols.map(c => '<th>' + esc(c) + '</th>').join('') +
      '</tr></thead><tbody>' +
      r.rows.slice(0, 100).map(row => '<tr>' + row.map(v => '<td>' + valHtml(v) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }

  function fillSampleRows() {
    if (!E || !S) return;
    const sql = $('#sql').value;
    const schema = S.inferSchema(sql);
    const names = Object.keys(schema);
    if (!names.length) {
      toast('Could not detect any table names in this query.');
      return;
    }
    const synth = S.synthesizeData(schema);
    try {
      E.exec(synth.sql);
      hasCustomData = true;
      baseline = E.export();
      setMode('run');
      refreshTablesTab();
      toast('Created sample rows for ' + names.length + ' table(s): ' + names.join(', '));
      run();
    } catch (err) {
      toast('Sample creation failed: ' + (err.message || err));
    }
  }

  function applyAutoFix(newSql, finding) {
    $('#sql').value = newSql;
    renderHighlight(newSql, [], null);
    autosize();
    toast('Applied fix: ' + finding.title);
    run();
  }

  function analyzeSnapshot(querySql) {
    const tr = D ? D.toSqlite(querySql) : { sql: querySql, dialect: 'Standard SQL', notes: [], unsupported: [] };
    if (tr.unsupported && tr.unsupported.length > 0) {
      return M.buildModel(S.analyzeStructure(querySql));
    }
    const tempE = V.makeEngine(SQL);
    if (baseline) tempE.replace(baseline);
    else tempE.exec(seedFor(activeDs));
    const res = V.analyze(tr.sql, tempE);
    res.dialect = tr.dialect;
    res.notes = [...new Set([...(tr.notes || []), ...(res.notes || [])])];
    return M.buildModel(res);
  }

  function refreshCompareTab() {
    const pane = $('#paneCompare');
    if (!pane || !Tools.renderCompareTab) return;
    Tools.renderCompareTab(pane, {
      activeDs,
      sql: $('#sql') ? $('#sql').value : '',
      findings: model ? model.findings : [],
      computeAutoFix,
      analyzeSnapshot
    });
  }

  function renderActiveStep() {
    const list = (model && model.timeline) || [];
    stepIdx = Math.max(0, Math.min(stepIdx, Math.max(0, list.length - 1)));
    const step = list[stepIdx] || null;

    const sqlText = $('#sql') ? $('#sql').value : '';
    const errPos = model && model.errors[0] && model.errors[0].pos != null ? model.errors[0].pos : null;
    const activeSpan = resolveStepSpan ? resolveStepSpan(step, sqlText) : null;
    renderHighlight(sqlText, model ? model.findings : [], errPos, activeSpan);

    renderOrderBar(model, step, clause => {
      stopPlay();
      const idx = list.findIndex(s => s.clause === clause && (!step || s.blockId === step.blockId));
      const fallback = list.findIndex(s => s.clause === clause);
      stepIdx = idx >= 0 ? idx : (fallback >= 0 ? fallback : stepIdx);
      showAllRows = false;
      renderActiveStep();
    });

    renderPlan(model, step, stepId => {
      stopPlay();
      const idx = list.findIndex(s => s.id === stepId);
      if (idx >= 0) {
        stepIdx = idx;
        showAllRows = false;
        switchTab('steps');
        renderActiveStep();
      }
    }, hoverStepId => {
      const hStep = hoverStepId ? list.find(s => s.id === hoverStepId) : step;
      const hSpan = resolveStepSpan ? resolveStepSpan(hStep, sqlText) : null;
      renderHighlight(sqlText, model ? model.findings : [], errPos, hSpan);
    });

    renderStepStrip();

    const pane = $('#paneSteps');
    if (!step) {
      pane.innerHTML = '<div class="empty-state"><h3>Pick an example or type any SQL query</h3><p>Click <b>Visualize</b> to watch every step come alive.</p></div>';
      return;
    }

    const tag = stageTag(step.stage);
    const emoji = stageEmoji(step.stage);
    const quizRes = Tools.renderQuizCard ? { locked: false } : { locked: false };
    const rowsProp = step.view && step.view.type === 'structure'
      ? 'Schematic (no data executed)'
      : (step.rowsIn != null
        ? (step.rowsIn + ' in → ' + (step.rowsOut != null ? step.rowsOut : '?') + ' out')
        : ((step.rowsOut != null ? step.rowsOut + ' rows' : '—')));

    const flawTags = (step.findings || []).map(f =>
      '<span class="tag ' + (f.sev === 'error' ? 'red' : f.sev === 'warn' ? 'orange' : 'blue') + '">' + esc(f.title) + '</span>'
    ).join('');

    const propsHtml = '<div class="prop-table">' +
      '<div class="prop-k">Clause</div><div class="prop-v"><span class="tag ' + esc(tag) + '">' + esc(step.clause) + '</span></div>' +
      '<div class="prop-k">Block</div><div class="prop-v"><span>' + esc(step.blockTitle || 'Main Query') + '</span></div>' +
      '<div class="prop-k">Rows</div><div class="prop-v"><span class="tag gray" id="stepRowsBadge">' + esc(rowsProp) + '</span></div>' +
      (step.correlated ? '<div class="prop-k">Repeats</div><div class="prop-v"><span class="tag orange">↻ Runs once for every outer row</span></div>' : '') +
      (flawTags ? '<div class="prop-k">Flaws</div><div class="prop-v">' + flawTags + '</div>' : '') +
      '</div>';

    const calloutCls = step.stage === 'error' ? 'callout red' : 'callout';
    const calloutIco = step.stage === 'error' ? icon('x-circle', 15) : icon('info', 15);
    const captionHtml = '<div class="' + calloutCls + '"><span class="callout-ico">' + calloutIco + '</span><div class="callout-body"><p>' + esc(step.caption) + '</p></div></div>';

    const detailHtml = step.detail && step.detail.length
      ? '<details class="detail-box"><summary>More detail</summary><ul>' +
        step.detail.map(d => '<li>' + esc(d).replace(/^• /, '') + '</li>').join('') +
        '</ul></details>'
      : '';

    pane.innerHTML =
      '<div class="step-page-head">' +
      '<div class="step-h-left">' +
      '<span class="step-emoji" aria-hidden="true">' + emoji + '</span>' +
      '<h2 class="step-title">' + esc(step.title) + '</h2>' +
      '</div>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm" id="prevBtn"' + (stepIdx === 0 ? ' disabled' : '') + '>◂ Prev</button>' +
      '<span class="step-counter">Step ' + (stepIdx + 1) + ' of ' + list.length + '</span>' +
      '<button type="button" class="btn sm pri" id="nextBtn"' + (stepIdx >= list.length - 1 ? ' disabled' : '') + '>Next ▸</button>' +
      '</div></div>' +
      propsHtml +
      '<div id="quizSlot" hidden></div>' +
      captionHtml +
      '<div id="diagramBody"></div>' +
      '<div id="conceptSlot" hidden></div>' +
      detailHtml +
      '<div class="controls">' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm" id="replayBtn">' + icon('rotate-ccw', 13) + ' Replay</button>' +
      '<button type="button" class="btn sm" id="playBtn">' + icon(playTimer ? 'pause' : 'play', 13) + (playTimer ? ' Pause' : ' Play') + '</button>' +
      '<select class="speed-sel" id="speedSel" aria-label="Animation speed">' +
      '<option value="0.5"' + (speed === 0.5 ? ' selected' : '') + '>0.5×</option>' +
      '<option value="1"' + (speed === 1 ? ' selected' : '') + '>1×</option>' +
      '<option value="2"' + (speed === 2 ? ' selected' : '') + '>2×</option>' +
      '</select>' +
      '</div></div>';

    const diag = document.getElementById('diagramBody');
    const qRes = Tools.renderQuizCard
      ? Tools.renderQuizCard(step, quizState, document.getElementById('quizSlot'), renderActiveStep)
      : quizRes;
    if (qRes.locked) {
      const rb = document.getElementById('stepRowsBadge');
      if (rb) rb.textContent = (step.rowsIn != null ? step.rowsIn + ' in → ? out' : '? rows');
      if (diag) diag.classList.add('diagram-locked');
    }

    renderStep(step, diag, {
      speed,
      reduced: reducedMotion(),
      showAll: showAllRows,
      onToggleAll: () => { showAllRows = !showAllRows; renderActiveStep(); },
      onFillSample: fillSampleRows,
      onTraceRow: rowIdx => {
        if (Insights.renderRowTracer) {
          Insights.renderRowTracer(model, $('#traceBox'), rowIdx);
          const tb = $('#traceBox');
          if (tb && tb.scrollIntoView) tb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    });

    if (renderConceptCard) {
      renderConceptCard(step, model, document.getElementById('conceptSlot'));
    }

    $('#prevBtn').addEventListener('click', () => { stopPlay(); stepIdx--; showAllRows = false; renderActiveStep(); });
    $('#nextBtn').addEventListener('click', () => { stopPlay(); stepIdx++; showAllRows = false; renderActiveStep(); });
    $('#replayBtn').addEventListener('click', () => {
      renderStep(step, diag, {
        speed,
        reduced: reducedMotion(),
        showAll: showAllRows,
        onToggleAll: () => { showAllRows = !showAllRows; renderActiveStep(); },
        onFillSample: fillSampleRows
      });
    });
    $('#playBtn').addEventListener('click', togglePlay);
    $('#speedSel').addEventListener('change', e => {
      speed = Number(e.target.value) || 1;
      if (playTimer) { stopPlay(); togglePlay(); }
    });
  }

  function switchTab(name) {
    document.querySelectorAll('.tab-btn').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    document.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== name; });
  }

  function updateSidebarProgress() {
    const lc = $('#navLearnCount');
    if (lc && root.VizConcepts) {
      const m = store.get('mastered', []).length;
      lc.textContent = m > 0 ? (m + '/' + root.VizConcepts.CONCEPTS.length) : String(root.VizConcepts.CONCEPTS.length);
    }
    const cp = $('#navChalProgress');
    if (cp && root.VizChallengesData) {
      const s = store.get('solvedChallenges', []).length;
      cp.textContent = s + '/' + root.VizChallengesData.CHALLENGES.length;
    }
  }

  function openQueryInVisualizer(sql, dsIds) {
    if (dsIds && dsIds.length && !hasCustomData) loadDatasets(dsIds, false);
    $('#sql').value = sql;
    switchPage('visualizer');
    switchTab('steps');
    run();
  }

  function getTablesForDataset(dsId) {
    if (!SQL) return [];
    const tmp = V.makeEngine(SQL);
    tmp.exec(seedFor([dsId]));
    const tbls = tmp.tables();
    tmp.db.close();
    return tbls;
  }

  function runBuilderPreview(dsId, sql) {
    if (!SQL) return { error: 'Engine loading' };
    if (!sql || !String(sql).trim()) return { error: 'Empty query' };
    const tmp = V.makeEngine(SQL);
    try {
      tmp.exec(seedFor([dsId]));
      const tr = D.toSqlite(String(sql).replace(/;\s*$/, ''));
      if (Array.isArray(tr.unsupported) && tr.unsupported.length) return { error: tr.unsupported.join('; ') };
      const res = V.analyze(tr.sql, tmp);
      if (res.parseError) return { error: res.parseError.message || 'Parse error' };
      const st = res.statements && res.statements[0];
      if (!st) return { error: 'No statement produced' };
      if (st.error) return { error: st.error.title || st.error.message || st.error.raw || String(st.error) };
      return st.result || { error: 'No result' };
    } catch (e) {
      return { error: e && e.message ? e.message : String(e) };
    } finally {
      tmp.db.close();
    }
  }

  function setMobileDrawer(open) {
    document.body.classList.toggle('drawer-open', !!open);
    const btn = $('#mobMenuBtn');
    if (btn) btn.setAttribute('aria-expanded', String(!!open));
  }

  function switchPage(pageName) {
    activePage = pageName || 'visualizer';
    setMobileDrawer(false);
    document.querySelectorAll('.sb-nav-item[data-page], .mob-tab[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === activePage));
    document.querySelectorAll('.ws-page[data-ws]').forEach(p => { p.hidden = p.dataset.ws !== activePage; });
    if (window.innerWidth <= 900) window.scrollTo(0, 0);

    if (activePage === 'learn' && Learn.renderLearnPage) {
      Learn.renderLearnPage($('#pageLearn'), {
        onTryInVisualizer: openQueryInVisualizer,
        onProgressChange: updateSidebarProgress
      });
    } else if (activePage === 'challenges' && Challenges.renderChallengesPage) {
      Challenges.renderChallengesPage($('#pageChallenges'), {
        SQL,
        onOpenInVisualizer: openQueryInVisualizer,
        onProgressChange: updateSidebarProgress
      });
    } else if (activePage === 'builder' && Builder.renderBuilderPage) {
      const imp = pendingBuilderImportSql;
      pendingBuilderImportSql = '';
      Builder.renderBuilderPage($('#pageBuilder'), {
        getTablesForDataset,
        runPreview: runBuilderPreview,
        onVisualize: openQueryInVisualizer,
        getVisualizerSql: () => ($('#sql') ? $('#sql').value : ''),
        pendingImportSql: imp
      });
    } else if (activePage === 'visualizer') {
      autosize();
    }
  }

  function switchDataset(id) {
    setMobileDrawer(false);
    if (activePage !== 'visualizer') switchPage('visualizer');
    loadDatasets([id], false);
    refreshTablesTab();
    scheduleSave();
    toast('Switched to ' + DATASETS[id].label + ' dataset');
    run();
  }

  function refreshTablesTab() {
    renderTablesTab(E, activeDs, {
      onSwitchDataset: switchDataset,
      onReset() {
        loadDatasets(activeDs, false);
        refreshTablesTab();
        scheduleSave();
        toast('Dataset reset to default rows');
        run();
      },
      onQuickQuery(tbl) {
        $('#sql').value = 'SELECT *\nFROM ' + tbl + '\nLIMIT 10;';
        switchTab('steps');
        run();
      },
      onCustomData(msg) {
        hasCustomData = true;
        baseline = E.export();
        refreshTablesTab();
        scheduleSave();
        toast(msg);
      }
    });
  }

  function run() {
    if (!E) return;
    stopPlay();
    const text = $('#sql').value;
    if ($('#autoReset').checked && baseline) E.replace(baseline);

    const t0 = performance.now();
    const tr = D ? D.toSqlite(text) : { sql: text, dialect: 'Standard SQL', notes: [], unsupported: [] };
    const badge = $('#dialectBadge');
    if (badge) {
      badge.textContent = tr.dialect || 'Standard SQL';
      badge.className = 'tag ' + (tr.dialect && tr.dialect !== 'Standard SQL' ? 'blue' : 'gray');
    }

    let res;
    if ((tr.unsupported && tr.unsupported.length > 0) || mode === 'structure') {
      res = S.analyzeStructure(text);
    } else {
      res = V.analyze(tr.sql, E);
      const mergedNotes = new Set([...(tr.notes || []), ...(res.notes || [])]);
      res.notes = [...mergedNotes];
      res.dialect = tr.dialect;
    }

    model = M.buildModel(res);
    stepIdx = 0;
    showAllRows = false;
    quizState.answers.clear();

    const errPos = model.errors[0] && model.errors[0].pos != null ? model.errors[0].pos : null;
    renderHighlight(text, model.findings, errPos);
    autosize();

    $('#notesBanner').textContent = model.notes && model.notes.length
      ? 'Translated (' + (model.dialect || 'SQL') + '): ' + model.notes.join(' · ')
      : '';

    renderTopBanner(model, text, applyAutoFix);
    const tb = $('#topBanner');
    if (tb) {
      const fs = tb.querySelector('[data-fallback-struct]');
      if (fs) fs.addEventListener('click', () => { setMode('structure'); run(); });
      const fy = tb.querySelector('[data-fallback-synth]');
      if (fy) fy.addEventListener('click', fillSampleRows);
    }

    renderFlawsTab(model, text, sid => {
      const idx = model.timeline.findIndex(s => s.id === sid);
      if (idx >= 0) {
        stepIdx = idx;
        switchTab('steps');
        renderActiveStep();
      }
    }, applyAutoFix);
    renderResultTab();
    refreshCompareTab();
    if (Insights.renderPerfTab) {
      Insights.renderPerfTab($('#panePerf'), { SQL, E, model, sql: text });
    }
    if (Insights.renderWhatIfBar) {
      Insights.renderWhatIfBar($('#whatIfBar'), text, model, {
        analyzeSnapshot,
        onApply(nextSql) {
          $('#sql').value = nextSql;
          run();
        }
      });
    }
    if (Insights.renderStoryBox) Insights.renderStoryBox(model, $('#storyBox'));
    if (Insights.renderRowTracer) Insights.renderRowTracer(model, $('#traceBox'));
    renderActiveStep();
    refreshTablesTab();

    const modeLabel = model.structural ? 'Structure mode' : ('SQLite ' + E.run('SELECT sqlite_version()').rows[0][0]);
    $('#status').textContent = 'Visualized in ' + Math.round(performance.now() - t0) + ' ms · ' + modeLabel;
    scheduleSave();
  }

  function applyTheme(next) {
    document.documentElement.dataset.theme = next;
    const tb = $('#themeBtn');
    if (tb) tb.innerHTML = icon(next === 'dark' ? 'sun' : 'moon', 13) + (next === 'dark' ? ' Light' : ' Dark');
    const mtb = $('#mobThemeBtn');
    if (mtb) mtb.innerHTML = icon(next === 'dark' ? 'sun' : 'moon', 17);
  }

  async function boot() {
    const savedTheme = store.get('theme', null) || 'dark';
    applyTheme(savedTheme);
    updateModeUi();

    if (location.protocol === 'file:') {
      try {
        await loadScript('vendor/sql-asm.js');
        SQL = await root.initSqlJs({ useOldExtensionFunctions: false });
      } catch (e2) {
        $('#status').textContent = 'Engine failed to start';
        $('#topBanner').innerHTML = '<div class="callout red"><span class="callout-ico">' + icon('x-circle', 15) + '</span><div class="callout-body"><h4>Could not start SQL engine</h4><p>' + esc(e2 && e2.message) + '</p></div></div>';
        return;
      }
    } else {
      try {
        SQL = await root.initSqlJs({ locateFile: f => 'vendor/' + f, useOldExtensionFunctions: false });
      } catch (e) {
        try {
          await loadScript('vendor/sql-asm.js');
          SQL = await root.initSqlJs({ useOldExtensionFunctions: false });
        } catch (e2) {
          $('#status').textContent = 'Engine failed to start';
          $('#topBanner').innerHTML = '<div class="callout red"><span class="callout-ico">' + icon('x-circle', 15) + '</span><div class="callout-body"><h4>Could not start SQL engine</h4><p>' + esc((e2 && e2.message) || (e && e.message)) + '</p></div></div>';
          return;
        }
      }
    }

    E = V.makeEngine(SQL);
    const savedDs = store.get('ds', ['web']);
    const savedDb = store.get('customDb', null);
    if (savedDb) {
      try {
        E.replace(base64ToBytes(savedDb));
        activeDs = Array.isArray(savedDs) ? savedDs : ['web'];
        hasCustomData = true;
        baseline = E.export();
        updateDatasetUi();
      } catch (e) { loadDatasets(savedDs, false); }
    } else {
      loadDatasets(savedDs, false);
    }

    const defIdx = EXAMPLES.findIndex(x => x.t.includes('Version 3: RANK()'));
    activeExIdx = defIdx >= 0 ? defIdx : 0;
    renderSidebarExamples('');

    const savedQuery = store.get('query', null);
    $('#sql').value = savedQuery || EXAMPLES[activeExIdx].sql;

    updateSidebarProgress();
    run();
  }

  // Events
  document.addEventListener('click', e => {
    const pgBtn = e.target.closest('.sb-nav-item[data-page], .mob-tab[data-page]');
    if (pgBtn) { switchPage(pgBtn.dataset.page); return; }

    const tb = e.target.closest('.tab-btn[data-tab]');
    if (tb) { switchTab(tb.dataset.tab); return; }

    const exBtn = e.target.closest('.ex-item[data-ex-index]');
    if (exBtn) { setMobileDrawer(false); loadExample(+exBtn.dataset.exIndex); return; }

    const dsBtn = e.target.closest('.sidebar .sb-ds-item[data-ds]');
    if (dsBtn) { switchDataset(dsBtn.dataset.ds); }
  });

  if ($('#mobMenuBtn')) $('#mobMenuBtn').addEventListener('click', () => setMobileDrawer(!document.body.classList.contains('drawer-open')));
  if ($('#sbCloseBtn')) $('#sbCloseBtn').addEventListener('click', () => setMobileDrawer(false));
  if ($('#sbBackdrop')) $('#sbBackdrop').addEventListener('click', () => setMobileDrawer(false));
  if ($('#mobThemeBtn')) {
    $('#mobThemeBtn').addEventListener('click', () => {
      const cur = document.documentElement.dataset.theme || 'dark';
      const next = cur === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      store.set('theme', next);
    });
  }

  if ($('#modeRun')) $('#modeRun').addEventListener('click', () => { setMode('run'); run(); });
  if ($('#modeStruct')) $('#modeStruct').addEventListener('click', () => { setMode('structure'); run(); });
  if ($('#synthBtn')) $('#synthBtn').addEventListener('click', fillSampleRows);
  if ($('#formatBtn') && Tools.formatSql) {
    $('#formatBtn').addEventListener('click', () => {
      const formatted = Tools.formatSql($('#sql').value);
      $('#sql').value = formatted;
      run();
      toast('SQL formatted');
    });
  }
  if ($('#openInBuilderBtn')) {
    $('#openInBuilderBtn').addEventListener('click', () => {
      pendingBuilderImportSql = $('#sql') ? $('#sql').value : '';
      switchPage('builder');
    });
  }
  if ($('#glossaryBtn') && Tools.openGlossaryModal) {
    $('#glossaryBtn').addEventListener('click', () => { setMobileDrawer(false); Tools.openGlossaryModal($('#sql').value); });
  }
  if ($('#exportBtn') && Tools.openExportModal) {
    $('#exportBtn').addEventListener('click', () => Tools.openExportModal(model, $('#sql').value));
  }
  if ($('#quizBtn')) {
    const qBtn = $('#quizBtn');
    qBtn.innerHTML = icon('target', 13) + ' Practice: Off';
    qBtn.addEventListener('click', () => {
      quizState.enabled = !quizState.enabled;
      qBtn.setAttribute('aria-pressed', String(quizState.enabled));
      qBtn.classList.toggle('active', quizState.enabled);
      qBtn.innerHTML = icon('target', 13) + (quizState.enabled ? ' Practice: On' : ' Practice: Off');
      renderActiveStep();
    });
  }

  $('#exSearch').addEventListener('input', e => renderSidebarExamples(e.target.value));
  $('#sbTablesLink').addEventListener('click', () => {
    setMobileDrawer(false);
    switchPage('visualizer');
    switchTab('tables');
    const pane = $('#paneTables');
    if (pane && pane.scrollIntoView) pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#runBtn').addEventListener('click', run);

  $('#sql').addEventListener('input', () => {
    const txt = $('#sql').value;
    if (D && $('#dialectBadge')) {
      const dl = D.detectDialect(txt);
      $('#dialectBadge').textContent = dl;
      $('#dialectBadge').className = 'tag ' + (dl !== 'Standard SQL' ? 'blue' : 'gray');
    }
    renderHighlight(txt, [], null);
    autosize();
    scheduleSave();
  });
  $('#sql').addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); return; }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const ta = e.target, s = ta.selectionStart;
      ta.setRangeText('    ', s, ta.selectionEnd, 'end');
      renderHighlight(ta.value, [], null);
      autosize();
    }
  });
  window.addEventListener('resize', autosize);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('#layer').innerHTML = ''; setMobileDrawer(false); stopPlay(); return; }
    if (/input|textarea|select/i.test(e.target.tagName)) return;
    if (activePage === 'learn' && Learn.handleKey) {
      if (Learn.handleKey(e, $('#pageLearn'), { onTryInVisualizer: openQueryInVisualizer, onProgressChange: updateSidebarProgress })) return;
    }
    if (activePage !== 'visualizer') return;
    if (!model || !model.timeline.length) return;
    if (e.key === 'ArrowRight' && stepIdx < model.timeline.length - 1) {
      stopPlay(); stepIdx++; showAllRows = false; renderActiveStep();
    } else if (e.key === 'ArrowLeft' && stepIdx > 0) {
      stopPlay(); stepIdx--; showAllRows = false; renderActiveStep();
    }
  });

  $('#themeBtn').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    store.set('theme', next);
  });

  boot();
})(this);
