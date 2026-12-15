/* Tables tab & Interactive Crow's Foot ER Diagrams + custom import. */
(function (root) {
  'use strict';
  const V = root.SQLViz;
  const { DATASETS, ORDER } = root.VizDatasets;
  const { esc, valHtml, toast, icon } = root.VizDOM;

  function parseCSV(t) {
    const first = t.split('\n')[0] || '';
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
    const rows = [];
    let row = [], cur = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    row.push(cur.replace(/\r$/, ''));
    rows.push(row);
    return rows;
  }

  function csvToTable(E, name, text) {
    const rows = parseCSV(text.trim());
    if (rows.length < 1) throw new Error('The CSV is empty.');
    const head = rows[0].map((h, i) => (h || 'col' + (i + 1)).trim().replace(/\s+/g, '_'));
    const body = rows.slice(1).filter(r => r.length > 1 || (r[0] || '').trim());
    const types = head.map((h, j) => {
      const vals = body.map(r => r[j]).filter(v => v != null && v !== '');
      if (vals.length && vals.every(v => /^-?\d+$/.test(v))) return 'INTEGER';
      if (vals.length && vals.every(v => /^-?\d*\.?\d+(e-?\d+)?$/i.test(v))) return 'REAL';
      return 'TEXT';
    });
    const tn = (name || 'my_table').trim().replace(/[^A-Za-z0-9_]/g, '_') || 'my_table';
    E.write('DROP TABLE IF EXISTS ' + V.qid(tn));
    const r = E.write('CREATE TABLE ' + V.qid(tn) + ' (' + head.map((h, j) => V.qid(h) + ' ' + types[j]).join(', ') + ')');
    if (r.error) throw new Error(r.error);
    const st = E.db.prepare('INSERT INTO ' + V.qid(tn) + ' VALUES (' + head.map(() => '?').join(', ') + ')');
    body.forEach(row => st.run(head.map((h, j) => {
      const v = row[j];
      if (v == null || v === '' || /^null$/i.test(v)) return null;
      return types[j] === 'TEXT' ? v : Number(v);
    })));
    st.free();
    return { tn, n: body.length };
  }

  function collectRelations(tables, activeDs) {
    const visibleNames = new Set((tables || []).map(t => t.name.toLowerCase()));
    const rels = [];
    const seen = new Set();

    const addFromDs = ds => {
      if (!ds || !ds.relations) return;
      ds.relations.forEach(r => {
        const ft = r.from.split('.')[0].toLowerCase();
        const tt = r.to.split('.')[0].toLowerCase();
        if (!visibleNames.has(ft) || !visibleNames.has(tt)) return;
        const key = r.from + '->' + r.to;
        if (!seen.has(key)) { seen.add(key); rels.push(r); }
      });
    };

    (activeDs || []).forEach(id => addFromDs(DATASETS[id]));
    ORDER.forEach(id => addFromDs(DATASETS[id]));
    return rels;
  }

  function shortType(t) {
    const s = String(t || '').toUpperCase();
    if (!s) return '';
    if (s.includes('INT')) return 'INT';
    if (s.includes('REAL') || s.includes('FLOAT') || s.includes('NUM')) return 'REAL';
    if (s.includes('TEXT') || s.includes('CHAR')) return 'TEXT';
    return s.slice(0, 5);
  }

  /* Draws textbook IE / Crow's Foot end symbol touching (bx, by) and extending in outDir (+1 right, -1 left). */
  function drawCrowEnd(bx, by, outDir, card) {
    const c = String(card || '0..N');
    const isMany = c.includes('N');
    const isOpt = c.startsWith('0');
    let out = '';

    if (isMany) {
      const tipX = bx + outDir * 11;
      out += '<path class="er-crow" d="M ' + bx + ' ' + (by - 5.5) + ' L ' + tipX + ' ' + by + ' L ' + bx + ' ' + (by + 5.5) +
        ' M ' + bx + ' ' + by + ' L ' + tipX + ' ' + by + '"/>';
    } else {
      const barX = bx + outDir * 6;
      out += '<line class="er-crow" x1="' + barX + '" y1="' + (by - 5.5) + '" x2="' + barX + '" y2="' + (by + 5.5) + '"/>';
    }

    if (isOpt) {
      const cx = bx + outDir * 16.5;
      out += '<circle class="er-crow-opt" cx="' + cx + '" cy="' + by + '" r="3.8"/>';
    } else {
      const bar2X = bx + (isMany ? outDir * 13 : outDir * 11);
      out += '<line class="er-crow" x1="' + bar2X + '" y1="' + (by - 5.5) + '" x2="' + bar2X + '" y2="' + (by + 5.5) + '"/>';
    }
    return out;
  }

  function computeLayout(tables, rels) {
    const byName = new Map();
    tables.forEach(t => byName.set(t.name.toLowerCase(), t));

    // Topological tiering: parent tables ('to') sit left of child tables ('from')
    const tier = new Map();
    tables.forEach(t => tier.set(t.name.toLowerCase(), 0));
    for (let pass = 0; pass < tables.length + 1; pass++) {
      let changed = false;
      rels.forEach(r => {
        const f = r.from.split('.')[0].toLowerCase();
        const t = r.to.split('.')[0].toLowerCase();
        if (f === t || !tier.has(f) || !tier.has(t)) return;
        const want = (tier.get(t) || 0) + 1;
        if (want > (tier.get(f) || 0)) {
          tier.set(f, Math.min(4, want));
          changed = true;
        }
      });
      if (!changed) break;
    }

    // Wrap tiers cleanly into at most 3 columns so diagrams remain large & legible without wide scrolling
    const maxCols = 3;
    const cols = [[], [], []];
    const sorted = tables.slice().sort((a, b) => (tier.get(a.name.toLowerCase()) || 0) - (tier.get(b.name.toLowerCase()) || 0));

    sorted.forEach(t => {
      const tr = tier.get(t.name.toLowerCase()) || 0;
      let colIdx = Math.min(maxCols - 1, tr);
      if (tr >= maxCols) {
        // Place deeper tiers beneath columns in descending order (col 2, col 1, col 0)
        colIdx = Math.max(0, (maxCols - 1) - (tr - maxCols));
      }
      cols[colIdx].push(t);
    });

    // Remove empty trailing columns while preserving populated column indices sequentially
    const nonEmptyCols = cols.filter(c => c.length > 0);
    const numCols = nonEmptyCols.length;
    const maxRows = Math.max(1, ...nonEmptyCols.map(c => c.length));

    const W = 248, HDR = 30, ROW_H = 21, PAD_B = 8;
    const PAD_X = 28, PAD_Y = 24, GAP_X = 104, GAP_Y = 64;

    const hasSelfOnCol = nonEmptyCols.map(col =>
      col.some(t => rels.some(r => {
        const f = r.from.split('.')[0].toLowerCase();
        const to = r.to.split('.')[0].toLowerCase();
        return f === to && f === t.name.toLowerCase();
      }))
    );

    // Compute per-column X with extra clearance when a column contains a self-loop on the right
    const colXs = [];
    let curX = PAD_X;
    for (let c = 0; c < numCols; c++) {
      colXs.push(curX);
      curX += W + GAP_X + (hasSelfOnCol[c] ? 38 : 0);
    }

    // Compute per-row Y based on tallest card in each row band
    const boxH = t => HDR + Math.min(t.cols.length, 10) * ROW_H + PAD_B;
    const rowHeights = [];
    for (let r = 0; r < maxRows; r++) {
      let mh = 90;
      for (let c = 0; c < numCols; c++) {
        if (nonEmptyCols[c][r]) mh = Math.max(mh, boxH(nonEmptyCols[c][r]));
      }
      rowHeights.push(mh);
    }
    const rowYs = [];
    let curY = PAD_Y;
    for (let r = 0; r < maxRows; r++) {
      rowYs.push(curY);
      curY += rowHeights[r] + GAP_Y;
    }

    const boxes = new Map();
    nonEmptyCols.forEach((col, cIdx) => {
      col.forEach((t, rIdx) => {
        const shownCols = t.cols.slice(0, 10);
        const rowYMap = new Map();
        shownCols.forEach((colObj, k) => {
          rowYMap.set(colObj.name.toLowerCase(), rowYs[rIdx] + HDR + k * ROW_H + ROW_H / 2);
        });
        boxes.set(t.name.toLowerCase(), {
          t,
          cIdx,
          rIdx,
          x: colXs[cIdx],
          y: rowYs[rIdx],
          w: W,
          h: boxH(t),
          shownCols,
          rowYMap
        });
      });
    });

    const totalW = curX - GAP_X + PAD_X + 26;
    const totalH = curY - GAP_Y + PAD_Y + 12;
    return { boxes, totalW, totalH, HDR, ROW_H, colXs, rowYs, rowHeights, hasSelfOnCol, W };
  }

  function roundedOrthoPath(rawPts, radius) {
    // Collapse consecutive duplicates and collinear intermediate points
    const pts = [];
    rawPts.forEach(p => {
      const x = Math.round(p[0] * 10) / 10;
      const y = Math.round(p[1] * 10) / 10;
      if (pts.length && pts[pts.length - 1][0] === x && pts[pts.length - 1][1] === y) return;
      pts.push([x, y]);
    });
    const clean = [];
    for (let i = 0; i < pts.length; i++) {
      if (i > 0 && i < pts.length - 1) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1];
        if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) continue;
      }
      clean.push(pts[i]);
    }
    if (clean.length < 2) return '';
    if (clean.length === 2) {
      return 'M ' + clean[0][0] + ' ' + clean[0][1] + ' L ' + clean[1][0] + ' ' + clean[1][1];
    }
    const rMax = radius || 8;
    let d = 'M ' + clean[0][0] + ' ' + clean[0][1];
    for (let i = 1; i < clean.length - 1; i++) {
      const p0 = clean[i - 1], p1 = clean[i], p2 = clean[i + 1];
      const dx1 = p1[0] - p0[0], dy1 = p1[1] - p0[1];
      const dx2 = p2[0] - p1[0], dy2 = p2[1] - p1[1];
      const len1 = Math.hypot(dx1, dy1);
      const len2 = Math.hypot(dx2, dy2);
      const r = Math.min(rMax, len1 / 2, len2 / 2);
      if (r < 1) {
        d += ' L ' + p1[0] + ' ' + p1[1];
        continue;
      }
      const ax = p1[0] - (dx1 / len1) * r;
      const ay = p1[1] - (dy1 / len1) * r;
      const bx = p1[0] + (dx2 / len2) * r;
      const by = p1[1] + (dy2 / len2) * r;
      d += ' L ' + ax + ' ' + ay + ' Q ' + p1[0] + ' ' + p1[1] + ' ' + bx + ' ' + by;
    }
    const last = clean[clean.length - 1];
    d += ' L ' + last[0] + ' ' + last[1];
    return d;
  }

  function longestSegMid(pts) {
    let bestLen = -1, mx = 0, my = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dy = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dy);
      if (len > bestLen) {
        bestLen = len;
        mx = (pts[i][0] + pts[i + 1][0]) / 2;
        my = (pts[i][1] + pts[i + 1][1]) / 2;
      }
    }
    return { mx, my };
  }

  function renderER(tables, activeDs, opts) {
    opts = opts || {};
    const visible = (tables || []).slice(0, 12);
    if (!visible.length) return '';

    const rels = collectRelations(visible, activeDs);
    const fkCols = new Set(rels.map(r => r.from.toLowerCase()));
    const { boxes, totalW, totalH, HDR, ROW_H, colXs, rowYs, rowHeights, hasSelfOnCol, W } = computeLayout(visible, rels);

    const colY = (box, colName) => {
      const k = String(colName || '').toLowerCase();
      return box.rowYMap.get(k) || (box.y + HDR + ROW_H / 2);
    };

    const STUB = 22;

    // Classify every relation endpoint side upfront so shared (box, side, col) ports never overlap Crow's Foot glyphs
    const edgeSpecs = [];
    const portTotals = new Map();
    const corridorTotals = new Map();

    const bump = (map, k) => { map.set(k, (map.get(k) || 0) + 1); };

    rels.forEach((r, idx) => {
      const [ft, fc] = r.from.split('.');
      const [tt, tc] = r.to.split('.');
      const b1 = boxes.get(ft.toLowerCase());
      const b2 = boxes.get(tt.toLowerCase());
      if (!b1 || !b2) return;

      const isSelf = b1 === b2;
      let out1, out2, kind, corrKey;
      if (isSelf) {
        kind = 'self';
        out1 = 1; out2 = 1;
        corrKey = 'self:' + b1.cIdx;
      } else if (b1.cIdx === b2.cIdx) {
        kind = 'sameCol';
        out1 = 1; out2 = 1;
        corrKey = 'same:' + b1.cIdx;
      } else if (Math.abs(b1.cIdx - b2.cIdx) === 1) {
        kind = 'adj';
        const ltr = b1.cIdx < b2.cIdx;
        out1 = ltr ? 1 : -1;
        out2 = ltr ? -1 : 1;
        corrKey = 'adj:' + Math.min(b1.cIdx, b2.cIdx);
      } else {
        kind = 'skip';
        const ltr = b1.cIdx < b2.cIdx;
        out1 = ltr ? 1 : -1;
        out2 = ltr ? -1 : 1;
        corrKey = 'skip';
      }

      const pk1 = b1.t.name.toLowerCase() + ':' + (out1 > 0 ? 'R' : 'L') + ':' + String(fc).toLowerCase();
      const pk2 = b2.t.name.toLowerCase() + ':' + (out2 > 0 ? 'R' : 'L') + ':' + String(tc).toLowerCase();
      bump(portTotals, pk1);
      bump(portTotals, pk2);
      bump(corridorTotals, corrKey);
      edgeSpecs.push({ r, idx, ft, fc, tt, tc, b1, b2, kind, out1, out2, pk1, pk2, corrKey });
    });

    const portSlots = new Map();
    const corridorSlots = new Map();
    const takeSlot = (map, totals, k) => {
      const s = map.get(k) || 0;
      map.set(k, s + 1);
      return { slot: s, total: totals.get(k) || 1 };
    };

    let edgesSvg = '';
    let maxDrawnX = totalW;
    let maxDrawnY = totalH;

    edgeSpecs.forEach(sp => {
      const { r, idx, ft, fc, tt, tc, b1, b2, kind, out1, out2, pk1, pk2, corrKey } = sp;
      const fCard = r.fromCard || '0..N';
      const tCard = r.toCard || '1';

      const p1 = takeSlot(portSlots, portTotals, pk1);
      const p2 = takeSlot(portSlots, portTotals, pk2);
      const y1 = colY(b1, fc) + (p1.slot - (p1.total - 1) / 2) * 9;
      const y2 = colY(b2, tc) + (p2.slot - (p2.total - 1) / 2) * 9;

      const bx1 = out1 > 0 ? (b1.x + b1.w) : b1.x;
      const bx2 = out2 > 0 ? (b2.x + b2.w) : b2.x;
      const sx1 = bx1 + out1 * STUB;
      const sx2 = bx2 + out2 * STUB;

      const corr = takeSlot(corridorSlots, corridorTotals, corrKey);
      let pts;

      if (kind === 'self') {
        const loopX = bx1 + 40 + corr.slot * 14;
        pts = [[sx1, y1], [loopX, y1], [loopX, y2], [sx2, y2]];
      } else if (kind === 'sameCol') {
        const laneX = Math.max(bx1, bx2) + 40 + corr.slot * 18;
        pts = [[sx1, y1], [laneX, y1], [laneX, y2], [sx2, y2]];
      } else if (kind === 'adj') {
        const leftColIdx = Math.min(b1.cIdx, b2.cIdx);
        const leftEdge = colXs[leftColIdx] + W;
        const rightEdge = colXs[leftColIdx + 1];
        const minClear = leftEdge + (hasSelfOnCol[leftColIdx] ? 56 : STUB + 4);
        const maxClear = rightEdge - (STUB + 4);
        const centerX = (minClear + maxClear) / 2;
        const laneX = centerX + (corr.slot - (corr.total - 1) / 2) * 14;
        pts = [[sx1, y1], [laneX, y1], [laneX, y2], [sx2, y2]];
      } else {
        // Skip-column orthogonal routing through the empty horizontal aisle between row 0 & row 1 (or above row 0)
        const aisleBase = rowYs.length > 1
          ? (rowYs[0] + rowHeights[0] + 24)
          : Math.max(8, PAD_Y - 14);
        const aisleY = aisleBase + (corr.slot - (corr.total - 1) / 2) * 14;
        const nearCorr1 = b1.cIdx < b2.cIdx
          ? (colXs[b1.cIdx] + W + (hasSelfOnCol[b1.cIdx] ? 58 : 30))
          : (colXs[b1.cIdx] - 30);
        const nearCorr2 = b1.cIdx < b2.cIdx
          ? (colXs[b2.cIdx] - 30)
          : (colXs[b2.cIdx] + W + (hasSelfOnCol[b2.cIdx] ? 58 : 30));
        pts = [[sx1, y1], [nearCorr1, y1], [nearCorr1, aisleY], [nearCorr2, aisleY], [nearCorr2, y2], [sx2, y2]];
      }

      pts.forEach(([px, py]) => {
        maxDrawnX = Math.max(maxDrawnX, px + 18);
        maxDrawnY = Math.max(maxDrawnY, py + 18);
      });

      const pathD = roundedOrthoPath(pts, 8);
      const { mx, my } = longestSegMid(pts);
      const tipText = r.label || (ft + '.' + fc + ' = ' + tt + '.' + tc);
      const tipW = Math.max(54, tipText.length * 6.1 + 14);
      maxDrawnX = Math.max(maxDrawnX, mx + tipW / 2 + 8);

      const dataAttrs = 'data-idx="' + idx + '" data-from-tbl="' + esc(ft) + '" data-to-tbl="' + esc(tt) +
        '" data-from-col="' + esc(r.from) + '" data-to-col="' + esc(r.to) +
        '" data-label="' + esc(r.label || '') + '" data-fcard="' + esc(fCard) + '" data-tcard="' + esc(tCard) + '"';

      edgesSvg += '<g class="er-edge' + (kind === 'self' ? ' er-self-loop' : '') + '" ' + dataAttrs + '>' +
        '<path class="er-edge-hit" d="' + pathD + '"/>' +
        '<path class="er-edge-line" d="' + pathD + '"/>' +
        drawCrowEnd(bx1, y1, out1, fCard) +
        drawCrowEnd(bx2, y2, out2, tCard) +
        '<circle class="er-port" cx="' + bx1 + '" cy="' + y1 + '" r="3"/>' +
        '<circle class="er-port" cx="' + bx2 + '" cy="' + y2 + '" r="3"/>' +
        '<g class="er-edge-tip">' +
          '<rect class="er-edge-pill" x="' + (mx - tipW / 2) + '" y="' + (my - 9) + '" width="' + tipW + '" height="18" rx="9"/>' +
          '<text class="er-edge-lbl" x="' + mx + '" y="' + (my + 3.5) + '" text-anchor="middle">' + esc(tipText) + '</text>' +
        '</g>' +
        '</g>';
    });

    let boxesSvg = '';
    boxes.forEach(b => {
      const t = b.t;
      boxesSvg += '<g class="er-table" data-tbl="' + esc(t.name) + '">' +
        '<rect class="er-box-bg" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="8"/>' +
        '<g class="er-tbl-hdr" data-peek-tbl="' + esc(t.name) + '" style="cursor:pointer">' +
          '<rect class="er-box-hdr" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + HDR + '" rx="8"/>' +
          '<rect class="er-box-hdr-flat" x="' + b.x + '" y="' + (b.y + HDR - 8) + '" width="' + b.w + '" height="8"/>' +
          '<text class="er-tbl-title" x="' + (b.x + 11) + '" y="' + (b.y + 19) + '">' + esc(t.name) + '</text>' +
          '<text class="er-tbl-cnt" x="' + (b.x + b.w - 10) + '" y="' + (b.y + 19) + '" text-anchor="end">' + t.count + ' rows</text>' +
        '</g>';

      b.shownCols.forEach((c, idx) => {
        const ry = b.y + HDR + idx * ROW_H;
        const isPk = !!c.pk;
        const isFk = fkCols.has((t.name + '.' + c.name).toLowerCase());
        const badge = isPk ? 'PK' : (isFk ? 'FK' : '');
        const badgeCls = isPk ? 'er-key-pk' : (isFk ? 'er-key-fk' : '');
        const colRef = t.name + '.' + c.name;

        boxesSvg += '<g class="er-col-row" data-insert-col="' + esc(colRef) + '" style="cursor:pointer">' +
          '<rect class="er-col-hit" x="' + (b.x + 2) + '" y="' + (ry + 1) + '" width="' + (b.w - 4) + '" height="' + (ROW_H - 1) + '" rx="4"/>' +
          (badge
            ? '<rect class="' + badgeCls + '" x="' + (b.x + 8) + '" y="' + (ry + 4) + '" width="22" height="14" rx="3"/>' +
              '<text class="er-key-txt" x="' + (b.x + 19) + '" y="' + (ry + 14) + '" text-anchor="middle">' + badge + '</text>'
            : '<circle class="er-col-dot" cx="' + (b.x + 16) + '" cy="' + (ry + 11) + '" r="2"/>') +
          '<text class="er-col-name" x="' + (b.x + 36) + '" y="' + (ry + 14.5) + '">' + esc(c.name) + '</text>' +
          '<text class="er-col-type" x="' + (b.x + b.w - 9) + '" y="' + (ry + 14.5) + '" text-anchor="end">' + esc(shortType(c.type)) + '</text>' +
          '</g>';
      });
      boxesSvg += '</g>';
    });

    const viewW = Math.round(Math.max(totalW, maxDrawnX + 20));
    const viewH = Math.round(Math.max(totalH, maxDrawnY + 12));
    const svg = '<svg class="er-svg" width="100%" viewBox="0 0 ' + viewW + ' ' + viewH + '" style="min-width:' + Math.min(720, viewW) + 'px;max-width:' + viewW + 'px;display:block">' +
      boxesSvg + edgesSvg + '</svg>';

    const legendGlyph = (label, drawFn) =>
      '<span class="er-legend-item">' +
      '<svg width="32" height="16" viewBox="0 0 32 16" aria-hidden="true">' +
      '<line x1="2" y1="8" x2="29" y2="8" stroke="var(--accent-2)" stroke-width="1.6"/>' +
      drawFn + '</svg><span>' + label + '</span></span>';

    const legendHtml = '<div class="er-legend">' +
      '<span class="er-legend-item"><span class="er-lg-pk">PK</span> Primary Key</span>' +
      '<span class="er-legend-item"><span class="er-lg-fk">FK</span> Foreign Key</span>' +
      legendGlyph('1 Mandatory One', drawCrowEnd(4, 8, 1, '1')) +
      legendGlyph('0..1 Optional One', drawCrowEnd(4, 8, 1, '0..1')) +
      legendGlyph('1..N One or Many', drawCrowEnd(4, 8, 1, '1..N')) +
      legendGlyph('0..N Zero or Many', drawCrowEnd(4, 8, 1, '0..N')) +
      '<span class="er-legend-item">' + icon('refresh-cw', 12) + ' Self-Join</span>' +
      '</div>';

    const defaultHint = opts.showInsertHint
      ? 'Hover a table or arrow to inspect JOIN key · Click a column to insert · Click header to peek rows'
      : 'Hover any table or relationship arrow to inspect JOIN keys &amp; cardinality · Click a header to inspect rows';

    return '<div class="er-wrap">' +
      '<div class="er-head">' +
        '<span class="sec-label">' + esc(opts.title || 'Entity Relationship Diagram (Crow\'s Foot Notation)') + '</span>' +
        '<span class="er-hint-bar" data-er-hint="1">' + defaultHint + '</span>' +
      '</div>' +
      svg +
      legendHtml +
      '</div>';
  }

  function bindERInteractions(rootEl, opts) {
    if (!rootEl) return;
    opts = opts || {};
    const wrap = rootEl.querySelector('.er-wrap');
    if (!wrap) return;
    const hintEl = wrap.querySelector('[data-er-hint]');
    const baseHint = hintEl ? hintEl.textContent : '';
    const tables = Array.from(wrap.querySelectorAll('.er-table'));
    const edges = Array.from(wrap.querySelectorAll('.er-edge'));

    const clearHi = () => {
      tables.forEach(t => t.classList.remove('er-dim', 'er-hi'));
      edges.forEach(e => e.classList.remove('er-dim', 'er-hi'));
      if (hintEl) hintEl.textContent = baseHint;
    };

    edges.forEach(edge => {
      edge.addEventListener('mouseenter', () => {
        const ft = edge.dataset.fromTbl;
        const tt = edge.dataset.toTbl;
        tables.forEach(t => {
          const match = t.dataset.tbl === ft || t.dataset.tbl === tt;
          t.classList.toggle('er-hi', match);
          t.classList.toggle('er-dim', !match);
        });
        edges.forEach(e => {
          e.classList.toggle('er-hi', e === edge);
          e.classList.toggle('er-dim', e !== edge);
        });
        if (hintEl) {
          hintEl.textContent = 'JOIN ' + tt + ' ON ' + edge.dataset.fromCol + ' = ' + edge.dataset.toCol +
            ' (' + edge.dataset.fcard + ' -> ' + edge.dataset.tcard + (edge.dataset.label ? ' · ' + edge.dataset.label : '') + ')';
        }
      });
      edge.addEventListener('mouseleave', clearHi);
    });

    tables.forEach(tbl => {
      tbl.addEventListener('mouseenter', () => {
        const name = tbl.dataset.tbl;
        const linkedTbls = new Set([name]);
        edges.forEach(e => {
          const linked = e.dataset.fromTbl === name || e.dataset.toTbl === name;
          e.classList.toggle('er-hi', linked);
          e.classList.toggle('er-dim', !linked);
          if (linked) { linkedTbls.add(e.dataset.fromTbl); linkedTbls.add(e.dataset.toTbl); }
        });
        tables.forEach(t => {
          const match = linkedTbls.has(t.dataset.tbl);
          t.classList.toggle('er-hi', t === tbl);
          t.classList.toggle('er-dim', !match);
        });
        if (hintEl) {
          const relCount = edges.filter(e => e.dataset.fromTbl === name || e.dataset.toTbl === name).length;
          hintEl.textContent = name + ' · ' + relCount + ' relationship' + (relCount === 1 ? '' : 's') +
            (opts.onInsertText ? ' · Click column to insert, header to view rows' : ' · Click header to view sample rows');
        }
      });
      tbl.addEventListener('mouseleave', clearHi);
    });

    if (opts.onInsertText) {
      wrap.querySelectorAll('.er-col-row[data-insert-col]').forEach(row => {
        row.addEventListener('click', e => {
          e.stopPropagation();
          opts.onInsertText(row.dataset.insertCol);
        });
      });
    }

    if (opts.onPeekTable) {
      wrap.querySelectorAll('.er-tbl-hdr[data-peek-tbl]').forEach(hdr => {
        hdr.addEventListener('click', e => {
          e.stopPropagation();
          opts.onPeekTable(hdr.dataset.peekTbl);
        });
      });
    }
  }

  function peekTable(E, name) {
    const r = E.run('SELECT * FROM ' + V.qid(name), 200);
    const cols = r.cols || [], rows = r.rows || [];
    const tblHtml = '<div class="vtable-wrap"><table class="vtable"><thead><tr>' +
      cols.map(c => '<th>' + esc(c) + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows.map(row => '<tr>' + row.map(v => '<td>' + valHtml(v) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
    const layer = document.getElementById('layer');
    layer.innerHTML = '<div class="scrim" data-close-modal="1"></div>' +
      '<div class="modal" role="dialog" aria-label="Table ' + esc(name) + '">' +
      '<div class="modal-h"><b class="mono">' + esc(name) + ' · ' + (r.total || 0) + ' rows</b>' +
      '<button type="button" class="btn sm" data-close-modal="1">Close</button></div>' +
      '<div class="modal-b">' + tblHtml + '</div></div>';
    layer.querySelectorAll('[data-close-modal]').forEach(el => {
      el.addEventListener('click', () => { layer.innerHTML = ''; });
    });
  }

  function renderTablesTab(E, activeDs, handlers) {
    const pane = document.getElementById('paneTables');
    if (!pane || !E) return;
    const tables = E.tables();
    const activeSet = new Set(activeDs || []);

    const dsHtml = '<div class="ds-grid">' + ORDER.map(id => {
      const ds = DATASETS[id];
      const on = activeSet.has(id);
      return '<button type="button" class="ds-card' + (on ? ' active' : '') + '" data-ds="' + esc(id) + '">' +
        '<div style="color:var(--accent-2)">' + icon(ds.icon, 20) + '</div>' +
        '<h4>' + esc(ds.label) + '</h4>' +
        '<p>' + esc(ds.desc) + '</p>' +
        '</button>';
    }).join('') + '</div>';

    const erHtml = renderER(tables, activeDs);

    const cardsHtml = '<div class="tbl-cards">' + tables.map(t =>
      '<div class="tbl-mini">' +
      '<div class="tbl-mini-h"><span class="mono">' + esc(t.name) + '</span><span class="tag gray">' + t.count + ' rows</span></div>' +
      '<div class="tbl-cols">' + t.cols.map(c => (c.pk ? '<span class="tag blue" style="padding:0 4px;font-size:10px">PK</span> ' : '') + esc(c.name) + ' <span style="opacity:.65">' + esc((c.type || '').toLowerCase()) + '</span>').join('<br>') + '</div>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm" data-peek="' + esc(t.name) + '">View rows</button>' +
      '<button type="button" class="btn sm pri" data-insq="' + esc(t.name) + '">Query it</button>' +
      '</div></div>'
    ).join('') + '</div>';

    const toolsHtml = '<div class="split-tools">' +
      '<div class="tool-box">' +
      '<h4 style="margin:0 0 6px;font-size:13px">Paste CREATE / INSERT SQL</h4>' +
      '<textarea id="pasteSql" rows="4" placeholder="CREATE TABLE scores (name TEXT, pts INT);&#10;INSERT INTO scores VALUES (\'Asha\', 95);"></textarea>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm pri" id="runPaste">Run to add tables</button>' +
      '<button type="button" class="btn sm" id="resetDsBtn">Reset dataset</button>' +
      '</div></div>' +
      '<div class="tool-box">' +
      '<h4 style="margin:0 0 6px;font-size:13px">Import CSV or .sql / .db file</h4>' +
      '<input type="text" id="csvName" placeholder="Table name (e.g. my_sales)">' +
      '<textarea id="csvText" rows="3" placeholder="id,name,score&#10;1,Asha,98"></textarea>' +
      '<div class="ctrl-group">' +
      '<button type="button" class="btn sm pri" id="runCsv">Create table from CSV</button>' +
      '<input type="file" id="fileIn" accept=".csv,.sql,.db,.sqlite,.sqlite3" style="font-size:12px">' +
      '</div></div></div>';

    pane.innerHTML = '<div class="sec-row" style="margin-bottom:8px"><span class="sec-label">Practice Datasets</span></div>' +
      dsHtml + erHtml + cardsHtml + toolsHtml;

    bindERInteractions(pane, { onPeekTable: tbl => peekTable(E, tbl) });

    pane.querySelectorAll('[data-ds]').forEach(b => b.addEventListener('click', () => handlers.onSwitchDataset(b.dataset.ds)));
    pane.querySelectorAll('[data-peek]').forEach(b => b.addEventListener('click', () => peekTable(E, b.dataset.peek)));
    pane.querySelectorAll('[data-insq]').forEach(b => b.addEventListener('click', () => handlers.onQuickQuery(b.dataset.insq)));

    pane.querySelector('#resetDsBtn').addEventListener('click', handlers.onReset);
    pane.querySelector('#runPaste').addEventListener('click', () => {
      const s = pane.querySelector('#pasteSql').value;
      if (!s.trim()) return;
      try {
        E.exec(s);
        handlers.onCustomData('Custom SQL ran — tables updated.');
      } catch (err) { toast('Error: ' + (err.message || err)); }
    });
    pane.querySelector('#runCsv').addEventListener('click', () => {
      try {
        const res = csvToTable(E, pane.querySelector('#csvName').value, pane.querySelector('#csvText').value);
        handlers.onCustomData('Created table ' + res.tn + ' (' + res.n + ' rows)');
      } catch (err) { toast('Error: ' + (err.message || err)); }
    });
    pane.querySelector('#fileIn').addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        if (/\.(db|sqlite3?)$/i.test(f.name)) {
          const buf = new Uint8Array(await f.arrayBuffer());
          E.replace(buf);
          handlers.onCustomData('Loaded database ' + f.name);
        } else {
          const text = await f.text();
          if (/\.csv$/i.test(f.name)) {
            const res = csvToTable(E, f.name.replace(/\.csv$/i, ''), text);
            handlers.onCustomData('Created table ' + res.tn + ' (' + res.n + ' rows)');
          } else {
            E.exec(text);
            handlers.onCustomData('Ran ' + f.name);
          }
        }
      } catch (err) { toast('Could not load ' + f.name + ': ' + (err.message || err)); }
      e.target.value = '';
    });
  }

  root.VizTables = { renderER, bindERInteractions, peekTable, renderTablesTab, parseCSV, csvToTable };
})(this);
