/* Large operator-level Query Plan canvas on a dotted surface with containers, pan/zoom & smooth focus. */
(function (root) {
  'use strict';
  const { esc, stageTag, stageColor } = root.VizDOM;

  const OP_NAMES = {
    from: 'Scan',
    where: 'Filter (WHERE)',
    group: 'Group By',
    agg: 'Aggregate',
    having: 'Filter (HAVING)',
    window: 'Window Function',
    qualify: 'Filter (QUALIFY)',
    select: 'Select',
    expr: 'Compute Column',
    distinct: 'Distinct',
    order: 'Sort',
    limit: 'Limit',
    error: 'Error'
  };

  function opLabel(step) {
    if (step.stage === 'join') {
      const jt = step.view && step.view.joinType;
      return jt ? jt + ' Join' : 'Join';
    }
    if (step.stage === 'combine') {
      return (step.view && step.view.ops && step.view.ops[0]) || 'Union';
    }
    if (step.stage === 'result') {
      const nm = step.view && step.view.tableName;
      return 'Materialized' + (nm ? ': ' + nm : '');
    }
    return OP_NAMES[step.stage] || step.clause || step.stage;
  }

  function stepDetailText(step) {
    const t = step.title || '';
    if (step.stage === 'from') return t.replace(/^FROM\s+/i, '');
    if (step.stage === 'join') {
      const onM = /\bON\s+(.+)$/i.exec(t) || /\bUSING\s+(.+)$/i.exec(t);
      return onM ? onM[0] : t;
    }
    if (step.stage === 'where' || step.stage === 'having' || step.stage === 'qualify') {
      return (step.sqlClause || t).replace(/^(WHERE|HAVING|QUALIFY)\s+/i, '');
    }
    if (step.stage === 'group') return t.replace(/^GROUP BY\s+/i, '');
    if (step.stage === 'window') {
      return (step.view && step.view.winLabels && step.view.winLabels[0]) || t;
    }
    if (step.stage === 'expr') return step.sqlClause || t;
    return t;
  }

  function buildPlanData(model) {
    const timeline = (model && model.timeline) || [];
    const gNodes = (model && model.graph && model.graph.nodes) || [];
    const gEdges = (model && model.graph && model.graph.edges) || [];

    const nodes = [];
    const nodeById = new Map();
    const edges = [];

    const addNode = n => {
      nodes.push(n);
      nodeById.set(n.id, n);
      return n;
    };
    const addEdge = (from, to, opts) => {
      if (!from || !to || from === to) return;
      if (edges.some(e => e.from === from && e.to === to && !!e.correlated === !!(opts && opts.correlated))) return;
      edges.push(Object.assign({ from, to, correlated: false, label: '' }, opts || {}));
    };

    // 1. Operator nodes for every timeline step
    const stepsByBlockNode = new Map();
    const stepsByBlockId = new Map();
    timeline.forEach((s, idx) => {
      const n = addNode({
        id: s.id,
        kind: 'step',
        stepId: s.id,
        stepIdx: idx,
        blockId: s.blockId,
        blockKind: s.blockKind,
        blockTitle: s.blockTitle,
        nodeId: s.nodeId,
        stage: s.stage,
        tag: stageTag(s.stage),
        title: opLabel(s),
        rowsTxt: s.view && s.view.type === 'structure'
          ? 'Schematic'
          : ('Rows: ' + (s.rowsIn != null && s.rowsIn !== s.rowsOut ? s.rowsIn + ' → ' : '') + (s.rowsOut != null ? s.rowsOut : '?')),
        detail: stepDetailText(s),
        correlated: !!s.correlated,
        findings: s.findings || [],
        w: 210,
        h: 108
      });
      if (!stepsByBlockNode.has(s.nodeId)) stepsByBlockNode.set(s.nodeId, []);
      stepsByBlockNode.get(s.nodeId).push(n);
      if (!stepsByBlockId.has(s.blockId)) stepsByBlockId.set(s.blockId, []);
      stepsByBlockId.get(s.blockId).push(n);
    });

    // 2. Sequential edges within each blockId
    stepsByBlockId.forEach(list => {
      for (let i = 1; i < list.length; i++) {
        addEdge(list[i - 1].id, list[i].id, { correlated: list[i].correlated && !list[i - 1].correlated });
      }
    });

    // Bridge empty-step wrapper blocks (e.g. correlated subquery shell -> example block)
    const resolveSourceSteps = (gId, seen) => {
      seen = seen || new Set();
      if (seen.has(gId)) return [];
      seen.add(gId);
      const direct = stepsByBlockNode.get(gId);
      if (direct && direct.length) return direct;
      const incoming = gEdges.filter(e => e.to === gId && !e.from.startsWith('tbl:'));
      let out = [];
      incoming.forEach(e => { out = out.concat(resolveSourceSteps(e.from, seen)); });
      return out;
    };

    // 3. Extra base-table nodes + edges
    const tableConsumers = new Map();
    gEdges.forEach(e => {
      if (e.from.startsWith('tbl:')) {
        if (!tableConsumers.has(e.from)) tableConsumers.set(e.from, []);
        tableConsumers.get(e.from).push(e.to);
      }
    });

    gNodes.filter(gn => gn.type === 'table').forEach(gn => {
      const consumers = tableConsumers.get(gn.id) || [];
      let assignedBlock = null;
      const consumerBlocks = new Set();
      let firstJumpId = timeline[0] ? timeline[0].id : null;

      const targets = [];
      consumers.forEach(cid => {
        const cSteps = stepsByBlockNode.get(cid) || [];
        if (cSteps.length) {
          cSteps.forEach(cs => consumerBlocks.add(cs.blockId));
          const escName = gn.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp('\\b' + escName + '\\b', 'i');
          const match = cSteps.find(cs => (cs.stage === 'from' || cs.stage === 'join') && re.test(cs.detail + ' ' + timeline[cs.stepIdx].title));
          const tgt = match || cSteps[0];
          targets.push(tgt);
          if (!firstJumpId || tgt.stepIdx < (nodeById.get(firstJumpId) ? nodeById.get(firstJumpId).stepIdx : 9999)) {
            firstJumpId = tgt.stepId;
          }
        }
      });

      if (consumerBlocks.size === 1) {
        const onlyBid = [...consumerBlocks][0];
        const sample = (stepsByBlockId.get(onlyBid) || [])[0];
        if (sample && sample.blockKind !== 'main' && sample.blockKind !== 'dml') {
          assignedBlock = onlyBid;
        }
      }

      const tn = addNode({
        id: gn.id,
        kind: 'table',
        stepId: firstJumpId,
        stepIdx: targets[0] ? targets[0].stepIdx : 0,
        blockId: assignedBlock != null ? assignedBlock : '__tbl:' + gn.id,
        blockKind: assignedBlock != null ? (stepsByBlockId.get(assignedBlock)[0].blockKind) : 'table',
        blockTitle: '',
        nodeId: gn.id,
        stage: 'from',
        tag: 'blue',
        title: gn.label,
        rowsTxt: 'Rows: ' + (gn.rows != null ? gn.rows : '?'),
        detail: '',
        correlated: false,
        findings: [],
        w: 170,
        h: 82
      });

      targets.forEach(tgt => addEdge(tn.id, tgt.id, {}));
    });

    // 4. Cross-block edges
    gEdges.forEach(e => {
      if (e.from.startsWith('tbl:')) return;
      const fromSteps = resolveSourceSteps(e.from);
      const toSteps = stepsByBlockNode.get(e.to) || [];
      if (!fromSteps.length || !toSteps.length) return;
      const lastFrom = fromSteps[fromSteps.length - 1];
      const afterTarget = toSteps.find(ts => ts.stepIdx > lastFrom.stepIdx) || toSteps[0];
      addEdge(lastFrom.id, afterTarget.id, {
        correlated: !!e.correlated,
        label: e.correlated ? 'repeats per row' : ''
      });
    });

    return { nodes, nodeById, edges };
  }

  function containerTitle(repNode) {
    const bt = repNode.blockTitle || '';
    if (repNode.correlated) return 'Correlated subquery (runs per outer row)';
    if (repNode.blockKind === 'cte') {
      const m = /“([^”]+)”/.exec(bt);
      return 'CTE ' + (m ? m[1] : bt) + ' (executed once)';
    }
    if (repNode.blockKind === 'from-sub') return bt.replace(/ →.*$/, '') + ' (executed once)';
    if (repNode.blockKind === 'part') return bt;
    return bt || 'Subquery (executed once)';
  }

  function layoutPlan(plan) {
    const { nodes, nodeById, edges } = plan;
    if (!nodes.length) return { nodes: [], edges: [], containers: [], width: 300, height: 200 };

    // Longest-path rank
    const rank = new Map(nodes.map(n => [n.id, 0]));
    for (let pass = 0; pass < nodes.length; pass++) {
      let changed = false;
      edges.forEach(e => {
        const a = rank.get(e.from) || 0;
        const b = rank.get(e.to) || 0;
        if (a + 1 > b) { rank.set(e.to, a + 1); changed = true; }
      });
      if (!changed) break;
    }

    // Group into blocks ordered by earliest stepIdx
    const blockMap = new Map();
    nodes.forEach(n => {
      const bk = String(n.blockId);
      if (!blockMap.has(bk)) blockMap.set(bk, { key: bk, nodes: [], minStep: Infinity, isContainer: false });
      const b = blockMap.get(bk);
      b.nodes.push(n);
      if (n.stepIdx < b.minStep) b.minStep = n.stepIdx;
      if (n.kind === 'step' && n.blockKind !== 'main' && n.blockKind !== 'dml') b.isContainer = true;
    });

    const blocks = [...blockMap.values()].sort((a, b) => a.minStep - b.minStep);
    blocks.forEach(b => {
      b.minR = Math.min(...b.nodes.map(n => rank.get(n.id)));
      b.maxR = Math.max(...b.nodes.map(n => rank.get(n.id)));
      b.byRank = new Map();
      b.nodes.forEach(n => {
        const r = rank.get(n.id);
        if (!b.byRank.has(r)) b.byRank.set(r, []);
        b.byRank.get(r).push(n);
      });
      b.maxRows = Math.max(1, ...[...b.byRank.values()].map(arr => arr.length));
    });

    // Assign each block to the first vertical lane where [minR, maxR] does not overlap
    const lanes = [];
    blocks.forEach(b => {
      let placed = null;
      for (const lane of lanes) {
        const conflicts = lane.blocks.some(ob => !(b.maxR < ob.minR || b.minR > ob.maxR));
        if (!conflicts) { placed = lane; break; }
      }
      if (!placed) {
        placed = { blocks: [], maxRows: 1 };
        lanes.push(placed);
      }
      placed.blocks.push(b);
      placed.maxRows = Math.max(placed.maxRows, b.maxRows);
    });

    const SLOT_W = 210, GAP_X = 64, SLOT_H = 108, GAP_Y = 24, BAND_GAP = 72, PAD = 36, C_PAD = 16, C_HEAD = 26;
    let curY = PAD + C_HEAD;
    const laneY = [];
    lanes.forEach(lane => {
      laneY.push(curY);
      const laneH = lane.maxRows * SLOT_H + (lane.maxRows - 1) * GAP_Y;
      curY += laneH + BAND_GAP;
    });

    const containers = [];
    let maxX = 320, maxY = curY;

    lanes.forEach((lane, li) => {
      const topY = laneY[li];
      lane.blocks.forEach(b => {
        let bx1 = Infinity, by1 = Infinity, bx2 = -Infinity, by2 = -Infinity;
        b.byRank.forEach((arr, r) => {
          const xBase = PAD + r * (SLOT_W + GAP_X);
          arr.forEach((n, rowIdx) => {
            const x = xBase + (SLOT_W - n.w) / 2;
            const y = topY + rowIdx * (SLOT_H + GAP_Y) + (SLOT_H - n.h) / 2;
            n.x = x; n.y = y;
            bx1 = Math.min(bx1, x);
            by1 = Math.min(by1, y);
            bx2 = Math.max(bx2, x + n.w);
            by2 = Math.max(by2, y + n.h);
            maxX = Math.max(maxX, x + n.w + PAD);
            maxY = Math.max(maxY, y + n.h + PAD);
          });
        });

        if (b.isContainer && bx1 < Infinity) {
          const stepRep = b.nodes.find(n => n.kind === 'step') || b.nodes[0];
          containers.push({
            id: 'cont-' + b.key,
            x: bx1 - C_PAD,
            y: by1 - C_PAD - C_HEAD,
            w: (bx2 - bx1) + C_PAD * 2,
            h: (by2 - by1) + C_PAD * 2 + C_HEAD,
            title: containerTitle(stepRep),
            correlated: !!stepRep.correlated
          });
        }
      });
    });

    return { nodes, nodeById, edges, containers, width: maxX + C_PAD, height: maxY + C_PAD };
  }

  // Persistent pan/zoom state
  const viewState = { x: 24, y: 24, k: 1, modelKey: null, eventsBound: false };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function applyTransform(canvas) {
    const layer = canvas.querySelector('.plan-layer');
    const lbl = canvas.querySelector('.plan-zoom-lbl');
    if (layer) layer.style.transform = 'translate(' + viewState.x.toFixed(1) + 'px,' + viewState.y.toFixed(1) + 'px) scale(' + viewState.k.toFixed(3) + ')';
    if (lbl) lbl.textContent = Math.round(viewState.k * 100) + '%';
  }

  function ensureVisible(canvas, node, centerForce) {
    if (!canvas || !node) return;
    const vw = canvas.clientWidth || 800;
    const vh = canvas.clientHeight || 440;
    const k = viewState.k;
    const nx1 = node.x * k + viewState.x;
    const ny1 = node.y * k + viewState.y;
    const nx2 = (node.x + node.w) * k + viewState.x;
    const ny2 = (node.y + node.h) * k + viewState.y;
    const m = 44;

    if (centerForce) {
      viewState.x = vw / 2 - (node.x + node.w / 2) * k;
      viewState.y = vh / 2 - (node.y + node.h / 2) * k;
    } else {
      if (nx1 < m) viewState.x += (m - nx1);
      else if (nx2 > vw - m) viewState.x -= (nx2 - (vw - m));
      if (ny1 < m) viewState.y += (m - ny1);
      else if (ny2 > vh - m) viewState.y -= (ny2 - (vh - m));
    }
    applyTransform(canvas);
  }

  function fitPlan(canvas, layout, allowZoomOne) {
    const vw = canvas.clientWidth || 800;
    const vh = canvas.clientHeight || 440;
    const fitK = Math.min((vw - 40) / layout.width, (vh - 40) / layout.height);
    if (allowZoomOne) {
      viewState.k = layout.width <= vw && layout.height <= vh ? 1 : (vw < 600 ? clamp(fitK, 0.45, 0.9) : clamp(Math.max(0.9, fitK), 0.4, 1.6));
    } else {
      viewState.k = clamp(fitK, 0.4, 1.6);
    }
    viewState.x = Math.max(16, (vw - layout.width * viewState.k) / 2);
    viewState.y = Math.max(20, (vh - layout.height * viewState.k) / 2);
    applyTransform(canvas);
  }

  function bindCanvasInteractions(canvas) {
    if (viewState.eventsBound) return;
    viewState.eventsBound = true;
    let dragging = false, startX = 0, startY = 0, origX = 0, origY = 0, moved = false;

    canvas.addEventListener('pointerdown', e => {
      if (e.target.closest('.plan-toolbar') || e.target.closest('.plan-node')) return;
      dragging = true;
      moved = false;
      startX = e.clientX; startY = e.clientY;
      origX = viewState.x; origY = viewState.y;
      canvas.classList.add('panning');
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      viewState.x = origX + dx;
      viewState.y = origY + dy;
      applyTransform(canvas);
    });
    const endDrag = () => { dragging = false; canvas.classList.remove('panning'); void moved; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
        const oldK = viewState.k;
        const nextK = clamp(oldK * (e.deltaY < 0 ? 1.12 : 0.89), 0.4, 1.6);
        viewState.x = cx - ((cx - viewState.x) / oldK) * nextK;
        viewState.y = cy - ((cy - viewState.y) / oldK) * nextK;
        viewState.k = nextK;
      } else {
        viewState.x -= e.deltaX;
        viewState.y -= e.deltaY;
      }
      applyTransform(canvas);
    }, { passive: false });
  }

  function renderPlan(model, activeStep, onJumpStep, onHoverStep) {
    const canvas = document.getElementById('planCanvas');
    if (!canvas) return;
    const plan = buildPlanData(model);
    const layout = layoutPlan(plan);

    if (!layout.nodes.length) {
      canvas.innerHTML = '<div class="empty-state"><h3>No query plan yet</h3><p>Type a SQL query above and click <b>Visualize</b>.</p></div>';
      return;
    }

    const activeId = activeStep ? activeStep.id : null;

    // Build SVG for containers and dashed curved connectors in layer coordinates
    let svg = '<svg class="plan-svg" width="' + layout.width + '" height="' + layout.height + '">' +
      '<defs><marker id="pArr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="var(--ink-muted)"/></marker>' +
      '<marker id="pArrCorr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="var(--tag-orange-fg)"/></marker></defs>';

    layout.containers.forEach(c => {
      svg += '<g>' +
        '<rect class="plan-container-box" x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="8"/>' +
        '<rect class="plan-container-head" x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="24" rx="8"/>' +
        '<text x="' + (c.x + 10) + '" y="' + (c.y + 16) + '" font-size="11.5" font-weight="600" fill="' + (c.correlated ? 'var(--tag-orange-fg)' : 'var(--ink-muted)') + '">' + esc(c.title) + '</text>' +
        '</g>';
    });

    layout.edges.forEach(e => {
      const a = layout.nodeById.get(e.from);
      const b = layout.nodeById.get(e.to);
      if (!a || !b) return;
      const x1 = a.x + a.w, y1 = a.y + a.h / 2;
      const x2 = b.x, y2 = b.y + b.h / 2;
      const dx = Math.max(32, Math.abs(x2 - x1) * 0.45);
      const d = x2 >= x1
        ? 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + dx) + ' ' + y1 + ', ' + (x2 - dx) + ' ' + y2 + ', ' + x2 + ' ' + y2
        : 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + 40) + ' ' + (y1 - 48) + ', ' + (x2 - 40) + ' ' + (y2 - 48) + ', ' + x2 + ' ' + y2;
      const isActiveEdge = activeId && (e.from === activeId || e.to === activeId);
      const col = e.correlated ? 'var(--tag-orange-fg)' : (isActiveEdge ? 'var(--accent-2)' : 'var(--ink-muted)');
      const mk = e.correlated ? 'url(#pArrCorr)' : 'url(#pArr)';
      svg += '<path class="plan-edge' + (isActiveEdge ? ' active-edge' : '') + '" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="1.5" stroke-dasharray="4 3" marker-end="' + mk + '"/>';
      if (e.label) {
        svg += '<text x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 - 6) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--tag-orange-fg)">' + esc(e.label) + '</text>';
      }
    });
    svg += '</svg>';

    // Container markers for automated verification + card HTML
    const contHtml = layout.containers.map(c =>
      '<div class="plan-container" data-cid="' + esc(c.id) + '" style="position:absolute;left:' + c.x + 'px;top:' + c.y + 'px;width:' + c.w + 'px;height:' + c.h + 'px;pointer-events:none"></div>'
    ).join('');

    const cardsHtml = layout.nodes.map(n => {
      const isAct = n.kind === 'step' && n.id === activeId;
      const worst = n.findings && n.findings[0] ? n.findings[0].sev : null;
      const accentCol = stageColor ? stageColor(n.stage) : 'var(--accent)';
      return '<div class="plan-node' + (isAct ? ' active' : '') + '" data-step-id="' + esc(n.stepId || '') + '" data-nid="' + esc(n.id) + '" style="left:' + n.x + 'px;top:' + n.y + 'px;width:' + n.w + 'px;height:' + n.h + 'px;--node-accent:' + accentCol + '" title="' + esc(n.detail) + '">' +
        '<div class="plan-node-top">' +
        '<span class="tag ' + esc(n.tag) + '">' + esc(n.kind === 'table' ? 'Table' : n.stage.toUpperCase()) + '</span>' +
        (worst ? '<span class="plan-flaw-dot ' + esc(worst) + '" title="' + esc(n.findings[0].title) + '"></span>' : '') +
        '</div>' +
        '<div class="plan-node-title">' + esc(n.title) + '</div>' +
        '<div class="plan-node-props"><span>' + esc(n.rowsTxt) + '</span></div>' +
        (n.detail ? '<div class="plan-node-detail">' + esc(n.detail) + '</div>' : '') +
        '</div>';
    }).join('');

    const toolbarHtml = '<div class="plan-toolbar">' +
      '<button type="button" class="btn sm link" data-pz="out" title="Zoom out">−</button>' +
      '<span class="plan-zoom-lbl">' + Math.round(viewState.k * 100) + '%</span>' +
      '<button type="button" class="btn sm link" data-pz="in" title="Zoom in">+</button>' +
      '<button type="button" class="btn sm link" data-pz="fit" title="Fit entire plan">Fit</button>' +
      '<button type="button" class="btn sm link" data-pz="center" title="Center on current step">Center</button>' +
      '</div>';

    canvas.innerHTML = toolbarHtml + '<div class="plan-layer" style="width:' + layout.width + 'px;height:' + layout.height + 'px">' + svg + contHtml + cardsHtml + '</div>';
    bindCanvasInteractions(canvas);

    const modelKey = (model.text || '') + '|' + layout.nodes.length;
    const isNewModel = viewState.modelKey !== modelKey;
    if (isNewModel) {
      viewState.modelKey = modelKey;
      fitPlan(canvas, layout, true);
    }
    const activeNode = activeId ? layout.nodeById.get(activeId) : layout.nodes[0];
    if (activeNode) ensureVisible(canvas, activeNode, false);

    canvas.querySelectorAll('.plan-node').forEach(card => {
      card.addEventListener('click', e => {
        e.stopPropagation();
        if (card.dataset.stepId && onJumpStep) onJumpStep(card.dataset.stepId);
      });
      if (onHoverStep) {
        card.addEventListener('mouseenter', () => {
          if (card.dataset.stepId) onHoverStep(card.dataset.stepId);
        });
        card.addEventListener('mouseleave', () => onHoverStep(null));
      }
    });

    canvas.querySelectorAll('[data-pz]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const act = btn.dataset.pz;
        if (act === 'in') { viewState.k = clamp(viewState.k * 1.15, 0.4, 1.6); applyTransform(canvas); }
        else if (act === 'out') { viewState.k = clamp(viewState.k * 0.87, 0.4, 1.6); applyTransform(canvas); }
        else if (act === 'fit') fitPlan(canvas, layout, false);
        else if (act === 'center' && activeNode) ensureVisible(canvas, activeNode, true);
      });
    });
  }

  root.VizGraph = { renderPlan, renderGraph: renderPlan };
})(this);
