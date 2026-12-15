/* Learn SQL Page: Visual Concept Atlas (Unreel-inspired topic grid) + 2-sided Cue Cards + Flashcard Study Mode. */
(function (root) {
  'use strict';

  const { esc, icon, store, toast } = root.VizDOM;
  const { TOPICS, CONCEPTS } = root.VizConcepts;

  let viewMode = 'home'; // 'home' | 'topic' | 'deck'
  let activeTopicId = null;
  let searchQuery = '';
  const flipped = new Set();

  // Flashcard deck session state
  let deckQueue = [];
  let deckPos = 0;
  let deckFlipped = false;
  let deckTopicFilter = 'all';

  function getMastered() {
    return new Set(store.get('mastered', []));
  }
  function saveMastered(set) {
    store.set('mastered', [...set]);
  }

  function renderDiagram(diag) {
    if (!diag) return '';
    if (diag.kind === 'venn') {
      const jt = diag.joinType || 'INNER';
      const fg = 'var(--tag-orange-fg)';
      if (jt === 'CROSS') {
        return '<div class="cue-diagram"><svg width="110" height="48" viewBox="0 0 110 48" aria-hidden="true">' +
          [10, 24, 38].map(y => '<circle cx="18" cy="' + y + '" r="4" fill="' + fg + '"/><circle cx="92" cy="' + y + '" r="4" fill="' + fg + '"/>').join('') +
          [10, 24, 38].map(y1 => [10, 24, 38].map(y2 => '<line x1="23" y1="' + y1 + '" x2="87" y2="' + y2 + '" stroke="' + fg + '" stroke-width="1.1" opacity=".55"/>').join('')).join('') +
          '</svg><span class="tag orange">L × R Cartesian</span></div>';
      }
      if (jt === 'SELF') {
        return '<div class="cue-diagram"><svg width="96" height="48" viewBox="0 0 96 48" aria-hidden="true">' +
          '<circle cx="38" cy="24" r="15" fill="' + fg + '" fill-opacity=".24" stroke="' + fg + '" stroke-width="1.8"/>' +
          '<path d="M 50 13 C 74 3, 76 41, 51 33" fill="none" stroke="' + fg + '" stroke-width="1.8" stroke-dasharray="3 2"/>' +
          '<polygon points="48,32 55,29 53,36" fill="' + fg + '"/>' +
          '</svg><span class="tag orange">Table paired with itself</span></div>';
      }
      const L = jt === 'LEFT' || jt === 'FULL';
      const R = jt === 'RIGHT' || jt === 'FULL';
      const cid = 'ld_' + jt + '_' + Math.random().toString(36).slice(2, 6);
      return '<div class="cue-diagram"><svg width="96" height="48" viewBox="0 0 96 48" aria-hidden="true">' +
        '<defs><clipPath id="' + cid + '"><circle cx="37" cy="24" r="17"/></clipPath></defs>' +
        '<circle cx="37" cy="24" r="17" fill="' + (L ? fg : 'transparent') + '" fill-opacity="' + (L ? .38 : 0) + '" stroke="' + fg + '" stroke-width="1.8"/>' +
        '<circle cx="59" cy="24" r="17" fill="' + (R ? fg : 'transparent') + '" fill-opacity="' + (R ? .38 : 0) + '" stroke="' + fg + '" stroke-width="1.8"/>' +
        '<circle cx="59" cy="24" r="17" fill="' + fg + '" fill-opacity=".68" clip-path="url(#' + cid + ')"/>' +
        '</svg><span class="tag orange">' + esc(jt) + ' JOIN</span></div>';
    }
    if (diag.kind === 'flow') {
      return '<div class="cue-diagram">' +
        (diag.items || []).map((it, i) => (i ? '<span class="ob-arrow">→</span>' : '') + '<span class="tag ' + (i === diag.items.length - 1 ? 'blue' : 'gray') + '">' + esc(it) + '</span>').join('') +
        '</div>';
    }
    if (diag.kind === 'compare') {
      return '<div class="cue-diagram">' +
        '<span class="tag ' + esc(diag.left.tone || 'gray') + '">' + esc(diag.left.tag) + '</span>' +
        '<span class="ob-arrow">vs</span>' +
        '<span class="tag ' + esc(diag.right.tone || 'green') + '">' + esc(diag.right.tag) + '</span>' +
        '</div>';
    }
    if (diag.kind === 'truth') {
      return '<div class="cue-diagram">' +
        '<span class="tag green">' + icon('check-circle', 12) + ' ' + esc(diag.kept) + '</span>' +
        '<span class="tag red">' + icon('x-circle', 12) + ' ' + esc(diag.dropped) + '</span>' +
        '</div>';
    }
    if (diag.kind === 'transform') {
      return '<div class="cue-diagram">' +
        '<span class="tag gray">' + esc(diag.left) + '</span>' +
        '<span class="tag purple">' + esc(diag.mid) + '</span>' +
        '<span class="tag green">' + esc(diag.right) + '</span>' +
        '</div>';
    }
    return '';
  }

  function renderCueCardHtml(c, masteredSet) {
    const isFlip = flipped.has(c.id);
    const isMast = masteredSet.has(c.id);
    const topic = TOPICS.find(t => t.id === c.topic) || { title: c.topic, tag: 'gray' };
    return '<article class="cue-card' + (isFlip ? ' flipped' : '') + (isMast ? ' mastered' : '') + '" data-cid="' + esc(c.id) + '">' +
      '<div class="cue-card-top">' +
      '<span class="tag ' + esc(topic.tag) + '">' + esc(topic.title) + '</span>' +
      (isMast ? '<span class="tag green">' + icon('check-circle', 11) + ' Mastered</span>' : '') +
      '</div>' +
      (!isFlip
        ? '<div class="cue-face cue-front">' +
          '<h3 class="cue-title">' + esc(c.title) + '</h3>' +
          renderDiagram(c.diagram) +
          '<p class="cue-tagline">' + esc(c.tagline) + '</p>' +
          '<div class="cue-trap">' + icon('alert-triangle', 13) + '<span><b>Common trap:</b> ' + esc(c.trap) + '</span></div>' +
          '<div class="cue-actions">' +
          '<button type="button" class="btn sm" data-flip="' + esc(c.id) + '">' + icon('refresh-cw', 12) + ' Flip for syntax &amp; SQL</button>' +
          '<button type="button" class="btn sm pri" data-try="' + esc(c.id) + '">' + icon('play', 12) + ' Try live</button>' +
          '</div>' +
          '</div>'
        : '<div class="cue-face cue-back">' +
          '<h3 class="cue-title">' + esc(c.title) + '</h3>' +
          '<div class="sec-label" style="margin-bottom:4px">Pattern</div>' +
          '<pre class="cue-code">' + esc(c.syntax) + '</pre>' +
          '<div class="sec-label" style="margin:6px 0 4px">Live Example</div>' +
          '<pre class="cue-code">' + esc(c.sql) + '</pre>' +
          '<div class="cue-actions">' +
          '<button type="button" class="btn sm" data-flip="' + esc(c.id) + '">' + icon('rotate-ccw', 12) + ' Front</button>' +
          '<button type="button" class="btn sm' + (isMast ? ' active' : '') + '" data-master="' + esc(c.id) + '">' + icon('check-circle', 12) + (isMast ? ' Mastered' : ' Mark mastered') + '</button>' +
          '<button type="button" class="btn sm pri" data-try="' + esc(c.id) + '">' + icon('play', 12) + ' Try in Visualizer</button>' +
          '</div>' +
          '</div>') +
      '</article>';
  }

  function startDeck(topicId) {
    deckTopicFilter = topicId || 'all';
    const list = deckTopicFilter === 'all' ? CONCEPTS : CONCEPTS.filter(c => c.topic === deckTopicFilter);
    deckQueue = list.map(c => c.id);
    deckPos = 0;
    deckFlipped = false;
    viewMode = 'deck';
  }

  function bindCueEvents(container, handlers, masteredSet, rerender) {
    container.querySelectorAll('[data-flip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.flip;
        if (flipped.has(id)) flipped.delete(id); else flipped.add(id);
        rerender();
      });
    });
    container.querySelectorAll('[data-master]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.master;
        if (masteredSet.has(id)) masteredSet.delete(id); else masteredSet.add(id);
        saveMastered(masteredSet);
        if (handlers.onProgressChange) handlers.onProgressChange();
        rerender();
      });
    });
    container.querySelectorAll('[data-try]').forEach(btn => {
      btn.addEventListener('click', () => {
        const c = CONCEPTS.find(x => x.id === btn.dataset.try);
        if (c && handlers.onTryInVisualizer) handlers.onTryInVisualizer(c.sql, c.ds);
      });
    });
  }

  function renderLearnPage(container, handlers) {
    if (!container) return;
    handlers = handlers || {};
    const masteredSet = getMastered();
    const rerender = () => renderLearnPage(container, handlers);

    if (viewMode === 'deck') {
      if (!deckQueue.length) startDeck(deckTopicFilter);
      const curId = deckQueue[Math.min(deckPos, deckQueue.length - 1)];
      const cur = CONCEPTS.find(c => c.id === curId) || CONCEPTS[0];
      const topic = TOPICS.find(t => t.id === cur.topic) || { title: cur.topic, tag: 'gray' };
      const pct = Math.round(((deckPos + 1) / deckQueue.length) * 100);

      container.innerHTML =
        '<header class="page-header">' +
        '<div class="page-title-row">' +
        '<button type="button" class="btn sm" id="deckBackBtn">← All Topics</button>' +
        '<div><h1 class="page-title">Flashcard Study Mode</h1><div class="page-sub">Flip cards to test your intuition, then try live queries in the Visualizer</div></div>' +
        '</div>' +
        '<div class="ctrl-group">' +
        '<select id="deckTopicSel" class="speed-sel" aria-label="Filter flashcards by topic">' +
        '<option value="all"' + (deckTopicFilter === 'all' ? ' selected' : '') + '>All topics (' + CONCEPTS.length + ')</option>' +
        TOPICS.map(t => '<option value="' + esc(t.id) + '"' + (deckTopicFilter === t.id ? ' selected' : '') + '>' + esc(t.title) + '</option>').join('') +
        '</select>' +
        '<span class="tag green">Mastered ' + masteredSet.size + ' / ' + CONCEPTS.length + '</span>' +
        '</div></header>' +
        '<div class="deck-stage">' +
        '<div class="deck-progress">' +
        '<span class="mono" style="font-size:12px;color:var(--ink-muted)">Card ' + (deckPos + 1) + ' of ' + deckQueue.length + '</span>' +
        '<div class="wf-track" style="flex:1"><div class="wf-bar" style="width:' + pct + '%"></div></div>' +
        '<span class="mono" style="font-size:12px;color:var(--ink-muted)">Space to flip · ← / →</span>' +
        '</div>' +
        '<div class="cue-card deck-card' + (deckFlipped ? ' flipped' : '') + '">' +
        '<div class="cue-card-top"><span class="tag ' + esc(topic.tag) + '">' + esc(topic.title) + '</span>' +
        (masteredSet.has(cur.id) ? '<span class="tag green">' + icon('check-circle', 11) + ' Mastered</span>' : '') + '</div>' +
        (!deckFlipped
          ? '<h2 style="margin:6px 0 8px;font-size:22px">' + esc(cur.title) + '</h2>' +
            renderDiagram(cur.diagram) +
            '<p class="cue-tagline" style="font-size:14.5px">' + esc(cur.tagline) + '</p>' +
            '<div class="cue-trap">' + icon('alert-triangle', 14) + '<span><b>Common trap:</b> ' + esc(cur.trap) + '</span></div>'
          : '<h2 style="margin:6px 0 8px;font-size:20px">' + esc(cur.title) + '</h2>' +
            '<div class="sec-label" style="margin-bottom:4px">Syntax Pattern</div>' +
            '<pre class="cue-code">' + esc(cur.syntax) + '</pre>' +
            '<div class="sec-label" style="margin:8px 0 4px">Live Example</div>' +
            '<pre class="cue-code">' + esc(cur.sql) + '</pre>') +
        '</div>' +
        '<div class="ctrl-group" style="justify-content:center">' +
        '<button type="button" class="btn" id="deckPrevBtn"' + (deckPos === 0 ? ' disabled' : '') + '>Prev</button>' +
        '<button type="button" class="btn" id="deckFlipBtn">' + icon('refresh-cw', 14) + (deckFlipped ? ' Show Front' : ' Flip Card') + '</button>' +
        '<button type="button" class="btn" id="deckAgainBtn">' + icon('rotate-ccw', 14) + ' Review again</button>' +
        '<button type="button" class="btn pri" id="deckGotItBtn">' + icon('check-circle', 14) + ' Got it</button>' +
        '<button type="button" class="btn" id="deckTryBtn">' + icon('play', 14) + ' Try in Visualizer</button>' +
        '</div></div>';

      container.querySelector('#deckBackBtn').addEventListener('click', () => { viewMode = 'home'; rerender(); });
      container.querySelector('#deckTopicSel').addEventListener('change', e => { startDeck(e.target.value); rerender(); });
      container.querySelector('#deckPrevBtn').addEventListener('click', () => { if (deckPos > 0) { deckPos--; deckFlipped = false; rerender(); } });
      container.querySelector('#deckFlipBtn').addEventListener('click', () => { deckFlipped = !deckFlipped; rerender(); });
      container.querySelector('#deckAgainBtn').addEventListener('click', () => {
        if (deckPos < deckQueue.length - 1) deckQueue.push(cur.id);
        deckPos = Math.min(deckQueue.length - 1, deckPos + 1);
        deckFlipped = false;
        toast('Queued for another pass');
        rerender();
      });
      container.querySelector('#deckGotItBtn').addEventListener('click', () => {
        masteredSet.add(cur.id);
        saveMastered(masteredSet);
        if (handlers.onProgressChange) handlers.onProgressChange();
        if (deckPos < deckQueue.length - 1) deckPos++;
        else toast('Finished deck! All cards reviewed.');
        deckFlipped = false;
        rerender();
      });
      container.querySelector('#deckTryBtn').addEventListener('click', () => {
        if (handlers.onTryInVisualizer) handlers.onTryInVisualizer(cur.sql, cur.ds);
      });
      return;
    }

    if (viewMode === 'topic' && activeTopicId) {
      const topic = TOPICS.find(t => t.id === activeTopicId) || TOPICS[0];
      const list = CONCEPTS.filter(c => c.topic === topic.id);
      container.innerHTML =
        '<header class="page-header">' +
        '<div class="page-title-row">' +
        '<button type="button" class="btn sm" id="topicBackBtn">← All Topics</button>' +
        '<div class="page-hero-ic">' + icon(topic.icon, 18) + '</div>' +
        '<div><h1 class="page-title">' + esc(topic.title) + '</h1><div class="page-sub">' + esc(topic.desc) + '</div></div>' +
        '</div>' +
        '<div class="ctrl-group">' +
        '<button type="button" class="btn pri sm" id="topicDeckBtn">' + icon('layers', 13) + ' Study as flashcards</button>' +
        '</div></header>' +
        '<div class="cue-grid">' + list.map(c => renderCueCardHtml(c, masteredSet)).join('') + '</div>';

      container.querySelector('#topicBackBtn').addEventListener('click', () => { viewMode = 'home'; rerender(); });
      container.querySelector('#topicDeckBtn').addEventListener('click', () => { startDeck(topic.id); rerender(); });
      bindCueEvents(container, handlers, masteredSet, rerender);
      return;
    }

    // Atlas Home View (Unreel-inspired search + swipe CTA + 9-topic grid)
    const q = searchQuery.trim().toLowerCase();
    const matches = q
      ? CONCEPTS.filter(c => c.title.toLowerCase().includes(q) || c.tagline.toLowerCase().includes(q) || c.syntax.toLowerCase().includes(q))
      : [];

    container.innerHTML =
      '<div class="atlas-hero">' +
      '<div class="atlas-head-row">' +
      '<div><h1 class="page-title">SQL Concept Atlas</h1><div class="page-sub">Visual cue cards for every SQL clause, trap &amp; optimization mental model</div></div>' +
      '<span class="tag green">Mastered: ' + masteredSet.size + ' / ' + CONCEPTS.length + '</span>' +
      '</div>' +
      '<div class="atlas-search-wrap">' +
      '<span class="atlas-search-ico">' + icon('search', 16) + '</span>' +
      '<input type="search" id="conceptSearch" class="atlas-search" value="' + esc(searchQuery) + '" placeholder="Search ' + CONCEPTS.length + ' SQL concepts (e.g. NULL, RANK, LEFT JOIN, CTE)…">' +
      '</div>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="atlas-deck-cta" id="startDeckBtn">' + icon('play', 14) + ' Swipe through visual cue cards →</button>' +
      '</div>' +
      '</div>' +
      (q
        ? '<div class="atlas-divider"><span>SEARCH RESULTS (' + matches.length + ')</span></div>' +
          (matches.length ? '<div class="cue-grid">' + matches.map(c => renderCueCardHtml(c, masteredSet)).join('') + '</div>' : '<div class="empty-state"><h3>No matching concepts</h3><p>Try another keyword like JOIN, WINDOW, NULL, or HAVING.</p></div>')
        : '<div class="atlas-divider"><span>BROWSE BY TOPIC</span></div>' +
          '<div class="atlas-grid">' +
          TOPICS.map(t => {
            const cnt = CONCEPTS.filter(c => c.topic === t.id).length;
            const mCnt = CONCEPTS.filter(c => c.topic === t.id && masteredSet.has(c.id)).length;
            return '<button type="button" class="atlas-tile" data-topic="' + esc(t.id) + '">' +
              '<div class="atlas-tile-ico tag ' + esc(t.tag) + '">' + icon(t.icon, 24) + '</div>' +
              '<div class="atlas-tile-title">' + esc(t.title) + '</div>' +
              '<div class="atlas-tile-count mono" style="color:var(--tag-' + esc(t.tag) + '-fg)">' + cnt + ' CONCEPTS' + (mCnt ? ' · ' + mCnt + ' DONE' : '') + '</div>' +
              '</button>';
          }).join('') +
          '</div>');

    const sIn = container.querySelector('#conceptSearch');
    if (sIn) {
      sIn.addEventListener('input', e => {
        const pos = e.target.selectionStart;
        searchQuery = e.target.value;
        rerender();
        const nextIn = container.querySelector('#conceptSearch');
        if (nextIn) { nextIn.focus(); nextIn.setSelectionRange(pos, pos); }
      });
    }
    const deckBtn = container.querySelector('#startDeckBtn');
    if (deckBtn) deckBtn.addEventListener('click', () => { startDeck('all'); rerender(); });
    container.querySelectorAll('.atlas-tile[data-topic]').forEach(tile => {
      tile.addEventListener('click', () => {
        activeTopicId = tile.dataset.topic;
        viewMode = 'topic';
        rerender();
      });
    });
    if (q) bindCueEvents(container, handlers, masteredSet, rerender);
  }

  function handleKey(e, container, handlers) {
    if (viewMode !== 'deck') return false;
    if (e.key === ' ') {
      e.preventDefault();
      deckFlipped = !deckFlipped;
      renderLearnPage(container, handlers);
      return true;
    }
    if (e.key === 'ArrowRight' && deckPos < deckQueue.length - 1) {
      deckPos++; deckFlipped = false; renderLearnPage(container, handlers); return true;
    }
    if (e.key === 'ArrowLeft' && deckPos > 0) {
      deckPos--; deckFlipped = false; renderLearnPage(container, handlers); return true;
    }
    return false;
  }

  root.VizLearn = { renderLearnPage, handleKey };
})(this);
