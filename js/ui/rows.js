/* Deterministic row sampling for large tables, prioritizing rows that matter per stage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizRows = factory();
})(this, function () {
  'use strict';

  function takeEvenly(arr, count) {
    if (count <= 0 || !arr.length) return [];
    if (arr.length <= count) return arr.slice();
    const out = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((i * arr.length) / count);
      out.push(arr[idx]);
    }
    return out;
  }

  function allocateBuckets(buckets, max) {
    const picked = new Set();
    const nonEmpty = buckets.filter(b => b.length > 0);
    if (!nonEmpty.length) return [];

    // First guarantee fair share from each bucket
    const base = Math.max(1, Math.floor(max / nonEmpty.length));
    nonEmpty.forEach(b => {
      const slice = b.slice(0, base);
      slice.forEach(i => picked.add(i));
    });

    // Fill remaining slots round-robin
    let changed = true;
    const ptr = new Map(nonEmpty.map(b => [b, base]));
    while (picked.size < max && changed) {
      changed = false;
      for (const b of nonEmpty) {
        if (picked.size >= max) break;
        const p = ptr.get(b);
        if (p < b.length) {
          picked.add(b[p]);
          ptr.set(b, p + 1);
          changed = true;
        }
      }
    }
    return [...picked].sort((a, b) => a - b).slice(0, max);
  }

  function pickRows(step, max) {
    max = max || 12;
    const v = step && step.view;
    if (!v) return { rows: [], hidden: 0, total: 0 };
    const d = v.data || v.result;
    if (!d || !d.rows) return { rows: [], hidden: 0, total: 0 };
    const total = d.rows.length;
    if (total <= max) {
      return { rows: d.rows.map((_, i) => i), hidden: 0, total };
    }

    const stage = step.stage || v.type;
    let indices = null;

    if (stage === 'where' || stage === 'having') {
      const ki = d.cols ? d.cols.indexOf('__keep') : -1;
      if (ki >= 0) {
        const kept = [], dropped = [], unk = [];
        d.rows.forEach((r, i) => {
          if (r[ki] === 1) kept.push(i);
          else if (r[ki] === 0) dropped.push(i);
          else unk.push(i);
        });
        indices = allocateBuckets([kept, dropped, unk], max);
      }
    } else if (stage === 'join' && v.resultTag) {
      const match = [], lo = [], ro = [];
      v.resultTag.forEach((t, i) => {
        if (t === 'left-only') lo.push(i);
        else if (t === 'right-only') ro.push(i);
        else match.push(i);
      });
      indices = allocateBuckets([match, lo, ro], max);
    } else if (stage === 'window') {
      const np = v.nPart || 0;
      const no = v.nOrd || 0;
      if (np > 0) {
        // Keep whole partitions together where possible
        const parts = [];
        let curKey = null, curArr = [];
        d.rows.forEach((r, i) => {
          const k = JSON.stringify(r.slice(0, np));
          if (k !== curKey) {
            if (curArr.length) parts.push(curArr);
            curKey = k;
            curArr = [i];
          } else {
            curArr.push(i);
          }
        });
        if (curArr.length) parts.push(curArr);

        const picked = [];
        for (const p of parts) {
          if (picked.length + p.length <= max) {
            picked.push(...p);
          } else if (picked.length === 0) {
            // Single partition larger than max: keep ties together if possible
            picked.push(...p.slice(0, max));
            break;
          } else {
            break;
          }
        }
        if (picked.length > 0) indices = picked;
      } else if (no > 0) {
        // Keep tied rows together near top
        const picked = [];
        for (let i = 0; i < d.rows.length; i++) {
          if (picked.length < max) picked.push(i);
          else break;
        }
        indices = picked;
      }
    } else if (stage === 'group' && v.nKeys > 0) {
      const n = v.nKeys;
      const groups = new Map();
      d.rows.forEach((r, i) => {
        const k = JSON.stringify(r.slice(0, n));
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(i);
      });
      const picked = [];
      for (const g of groups.values()) {
        if (picked.length >= max) break;
        const take = Math.min(g.length, Math.max(2, Math.floor(max / Math.min(groups.size, 4))));
        for (let j = 0; j < take && picked.length < max; j++) picked.push(g[j]);
      }
      indices = picked.sort((a, b) => a - b);
    } else if (stage === 'distinct') {
      const seen = new Set();
      const unique = [], dups = [];
      d.rows.forEach((r, i) => {
        const k = JSON.stringify(r);
        if (seen.has(k)) dups.push(i);
        else { seen.add(k); unique.push(i); }
      });
      indices = allocateBuckets([unique, dups], max);
    } else if (stage === 'limit') {
      const from = v.from || 0;
      const to = v.to == null || v.to === Infinity ? total : Math.min(total, v.to);
      const skip = [], kept = [], cut = [];
      for (let i = 0; i < total; i++) {
        if (i < from) skip.push(i);
        else if (i < to) kept.push(i);
        else cut.push(i);
      }
      const picked = new Set();
      skip.slice(Math.max(0, skip.length - 2)).forEach(i => picked.add(i));
      const cutSample = cut.slice(0, 3);
      const keptBudget = Math.max(1, max - picked.size - cutSample.length);
      if (kept.length <= keptBudget) {
        kept.forEach(i => picked.add(i));
      } else {
        const head = Math.ceil(keptBudget / 2);
        const tail = keptBudget - head;
        kept.slice(0, head).forEach(i => picked.add(i));
        kept.slice(kept.length - tail).forEach(i => picked.add(i));
      }
      cutSample.forEach(i => picked.add(i));
      indices = [...picked].sort((a, b) => a - b).slice(0, max);
    } else if (stage === 'order') {
      const head = Math.max(1, max - 2);
      const picked = [];
      for (let i = 0; i < head && i < total; i++) picked.push(i);
      for (let i = Math.max(head, total - 2); i < total; i++) picked.push(i);
      indices = picked;
    }

    if (!indices || !indices.length) {
      indices = takeEvenly(d.rows.map((_, i) => i), max);
    }
    return {
      rows: indices,
      hidden: total - indices.length,
      total
    };
  }

  function pickJoinSide(rows, matches, max) {
    max = max || 12;
    if (!rows || rows.length <= max) return { rows: (rows || []).map((_, i) => i), hidden: 0, total: (rows || []).length };
    const matched = [], unmatched = [], fanout = [];
    rows.forEach((_, i) => {
      const m = matches ? matches[i] : 1;
      if (m === 0) unmatched.push(i);
      else if (m > 1) fanout.push(i);
      else matched.push(i);
    });
    const picked = allocateBuckets([fanout, unmatched, matched], max);
    return { rows: picked, hidden: rows.length - picked.length, total: rows.length };
  }

  return { pickRows, pickJoinSide };
});
