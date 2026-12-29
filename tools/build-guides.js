#!/usr/bin/env node
/* Builds the static guide and information pages.
 *   node tools/build-guides.js
 * Reads tools/guides/content.js and tools/guides/pages.js, runs every SQL example on a real SQLite engine
 * (so the result tables shown on the pages are always the true output), and writes:
 *   guides/index.html, guides/<slug>.html, about.html, privacy.html, terms.html, contact.html, sql-explainer.html, sitemap.xml
 * Needs Node 22+ (node:sqlite). Output uses extensionless URLs, which is how Cloudflare Pages serves .html files.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://sqlvisualstudio.com';
const REPO = 'https://github.com/Anuj-Nagar-0910/sql-visual-explainer';
const AUTHOR = 'Anuj Nagar';
const { GUIDES, SHOP_SQL } = require('./guides/content.js');
const { PAGES } = require('./guides/pages.js');
const ANSWERS = require('./guides/answers.js'), REF = require('./guides/reference.js'), VIS = require('./guides/visuals.js');
const BUILT = process.env.BUILD_DATE || '2026-12-17';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* inline markup: {{code}}  **bold**  [text](url)
 * Code is swapped for numbered placeholders first, so bold and links can wrap code ("**Forgetting {{END}}.**"). */
function inline(s) {
  const codes = [];
  let t = String(s).replace(/\{\{([^}]+)\}\}/g, (m, c) => { codes.push('<code>' + esc(c) + '</code>'); return '\u0000' + (codes.length - 1) + '\u0000'; });
  t = esc(t);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, a, u) => '<a href="' + u + '">' + a + '</a>');
  return t.replace(/\u0000(\d+)\u0000/g, (m, i) => codes[+i]);
}
const plain = s => String(s).replace(/\{\{|\}\}/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const slugify = s => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* SQL highlighting */
const KW = new Set(('select from where group by having order limit offset join inner left right full outer cross on as and or not in is null like between distinct union all ' +
  'case when then else end asc desc create table insert into values update set delete exists with over partition using primary key references default returning begin commit rollback conflict do nothing drop truncate').split(' '));
function highlight(sql) {
  const re = /(--[^\n]*)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z_0-9]*)(\s*\()?|([\s\S])/g;
  let out = '', m;
  while ((m = re.exec(sql))) {
    if (m[1]) out += '<span class="c">' + esc(m[1]) + '</span>';
    else if (m[2]) out += '<span class="s">' + esc(m[2]) + '</span>';
    else if (m[3]) out += '<span class="n">' + m[3] + '</span>';
    else if (m[4]) {
      const w = m[4];
      if (KW.has(w.toLowerCase()) && !m[5]) out += '<span class="k">' + esc(w) + '</span>';
      else if (m[5]) out += '<span class="f">' + esc(w) + '</span>' + esc(m[5]);
      else out += esc(w);
    } else out += esc(m[0]);
  }
  return out;
}

/* run SQL for the real result table */
function runSql(sql, setup, pre) {
  /* foreign keys off, like plain SQLite and the in-browser tool (Node turns them on by default) */
  const db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  db.exec(SHOP_SQL);
  if (setup) db.exec(setup);
  if (pre) db.exec(pre); /* shown above the query: the change whose result the query displays */
  const stmt = db.prepare(sql);
  const rows = stmt.all();
  const cols = rows.length ? Object.keys(rows[0]) : stmt.columns().map(c => c.name);
  db.close();
  return { cols, rows: rows.map(r => cols.map(c => r[c])) };
}
function resultTable(res, label, max) {
  const lim = max || 12;
  const head = '<tr>' + res.cols.map((c, i) => '<th' + (res.rows.some(r => typeof r[i] === 'number') ? ' class="num"' : '') + '>' + esc(c) + '</th>').join('') + '</tr>';
  const body = res.rows.slice(0, lim).map(r => '<tr>' + r.map(v => {
    if (v === null) return '<td class="nul">NULL</td>';
    if (typeof v === 'number') return '<td class="num">' + v + '</td>';
    return '<td>' + esc(v) + '</td>';
  }).join('') + '</tr>').join('');
  const more = res.rows.length > lim ? '<div class="more">' + (res.rows.length - lim) + ' more rows not shown</div>' : '';
  const empty = res.rows.length === 0 ? '<div class="more">No rows returned.</div>' : '';
  return '<div class="res"><div class="rl">' + esc(label || ('Result: ' + res.rows.length + (res.rows.length === 1 ? ' row' : ' rows'))) + '</div><table><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' + more + empty + '</div>';
}

/* ---- pictures: worked out from the real data, so they always agree with the example they sit in ---- */
const cellHtml = (v, cls) => '<td' + ((cls = [cls, v === null ? 'nul' : typeof v === 'number' ? 'num' : ''].filter(Boolean).join(' ')) ? ' class="' + cls + '"' : '') + '>' + (v === null ? 'NULL' : esc(v)) + '</td>';
/* What SELECT and WHERE do to one table.  pick: { table, cols: [kept columns], where: 'condition' }
 * Columns that are not selected are faded, rows that fail WHERE are crossed out. */
function pickPicture(p, b) {
  const has = !!p.where, all = runSql('SELECT * FROM ' + p.table, b.setup, b.pre).cols;
  p.cols.forEach(c => { if (!all.includes(c)) throw new Error('picture: no column ' + c + ' in ' + p.table); });
  const test = has ? ', CASE WHEN (' + p.where + ') THEN 1 WHEN NOT (' + p.where + ') THEN 0 END AS keep_' : '';
  const res = runSql('SELECT *' + test + ' FROM ' + p.table, b.setup, b.pre), ki = all.length;
  const kept = has ? res.rows.filter(r => r[ki] === 1).length : res.rows.length;
  if (b.expectRows != null && !p.partial && kept !== b.expectRows) throw new Error('picture and result disagree: ' + kept + ' rows kept, for ' + b.sql);
  const checked = c => has && new RegExp('\\b' + c + '\\b').test(p.where.replace(/'[^']*'/g, ''));
  const head = (has ? '<th>WHERE is</th>' : '') + all.map(c => { const on = p.cols.includes(c); return '<th class="' + (on ? 'on' : 'off') + '">' + esc(c) + '<small>' + (on ? 'kept' : checked(c) ? 'checked only' : 'left out') + '</small></th>'; }).join('');
  const body = res.rows.map(r => {
    const k = has ? r[ki] : 1;
    return '<tr' + (k === 1 ? '' : ' class="drop"') + '>' + (has ? '<td class="why ' + (k === 1 ? 'yes">true' : k === null ? 'maybe">unknown' : 'no">false') + '</td>' : '') + all.map((c, i) => cellHtml(r[i], p.cols.includes(c) ? '' : 'off')).join('') + '</tr>';
  }).join('');
  const off = all.length - p.cols.length;
  const say = (has ? 'WHERE keeps ' + kept + ' of ' + res.rows.length + ' rows (the others are crossed out). ' : '') + 'SELECT keeps ' + p.cols.length + ' of ' + all.length + ' columns' + (off ? ' (the others are faded).' : '.');
  return '<div class="res pic"><div class="rl">What happens to the ' + esc(p.table) + ' table</div><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table><div class="more">' + say + '</div></div>';
}
/* Which rows are read to answer a search.  { table, where, index: [columns] or none, seek: 'the part the index can jump to', covering } */
function readsPicture(b) {
  const id = b.id || 'order_id', idx = b.index, seek = b.seek || b.where;
  const T = runSql('SELECT *, (' + b.where + ') AS hit_, (' + seek + ') AS seek_ FROM ' + b.table), n = T.cols.length - 2;
  const total = T.rows.length, hits = T.rows.filter(r => r[n] === 1).length, read = idx ? T.rows.filter(r => r[n + 1] === 1).length : total;
  let left = '';
  if (idx) {
    const I = runSql('SELECT ' + idx.join(', ') + ', ' + id + ', (' + seek + ') AS seek_ FROM ' + b.table + ' ORDER BY ' + idx.join(', ') + ', ' + id), s = I.cols.length - 1;
    left = '<div class="res"><div class="rl">1. The index, sorted by ' + esc(idx.join(', then ')) + '</div><table><thead><tr>' + I.cols.slice(0, s).map((c, i) => '<th>' + (i === s - 1 ? '→ ' : '') + esc(c) + '</th>').join('') + '<th></th></tr></thead><tbody>' +
      I.rows.map(r => '<tr class="' + (r[s] === 1 ? 'hit' : 'unread') + '">' + r.slice(0, s).map(v => cellHtml(v)).join('') + '<td class="why">' + (r[s] === 1 ? 'found' : '') + '</td></tr>').join('') + '</tbody></table></div>';
  }
  const right = b.covering ? '<div class="res"><div class="rl">2. The ' + esc(b.table) + ' table</div><div class="more">Not opened. Everything the query asks for is already in the index.</div></div>'
    : '<div class="res"><div class="rl">' + (idx ? '2. ' : '') + 'The ' + esc(b.table) + ' table</div><table><thead><tr><th>What happens</th>' + (b.show || T.cols.slice(0, n)).map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      T.rows.map(r => { const rd = idx ? r[n + 1] === 1 : true, ok = r[n] === 1; return '<tr class="' + (ok ? 'hit' : rd ? 'miss' : 'unread') + '"><td class="why">' + (ok ? 'read, match' : rd ? 'read, no match' : 'not read') + '</td>' + (b.show || T.cols.slice(0, n)).map(c => cellHtml(r[T.cols.indexOf(c)])).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  const tally = b.covering ? 'Table rows read: <b>0 of ' + total + '</b>. Rows in the answer: <b>' + hits + '</b>.' : 'Table rows read: <b>' + read + ' of ' + total + '</b>. Rows in the answer: <b>' + hits + '</b>.';
  return '<div class="sqlbox reads"><div class="cap">' + esc(b.cap) + '</div><div class="' + (idx && idx.length === 1 ? 'two' : 'one') + '">' + left + right + '</div><div class="tally">' + tally + '</div></div>';
}
/* EXPLAIN QUERY PLAN: the useful column only, with what each line means */
function planTable(res, b) {
  const alias = {}; b.sql.replace(/\b(?:FROM|JOIN)\s+(\w+)\s+AS\s+(\w+)/gi, (m, t, a) => { alias[a] = t; });
  const di = res.cols.indexOf('detail');
  const mean = d => {
    const m = /^(SCAN|SEARCH) (\w+)/.exec(d), t = m && (alias[m[2]] ? alias[m[2]] + ' (' + m[2] + ')' : m[2]);
    if (/^USE TEMP B-TREE FOR (.+)/.test(d)) return 'Sorts the rows in a temporary list, for ' + RegExp.$1 + '.';
    if (m && m[1] === 'SCAN') return /USING (COVERING )?INDEX (\w+)/.test(d) ? 'Reads every row of ' + t + ', in the order of the index ' + RegExp.$2 + '.' : 'Full table scan: reads every row of ' + t + '.';
    if (m && /PRIMARY KEY/.test(d)) return 'Jumps straight to the row in ' + t + ' by its primary key.';
    if (m && /COVERING INDEX (\w+)/.test(d)) return 'Finds the answer inside the index ' + RegExp.$1 + ' and never opens ' + t + '.';
    if (m && /USING INDEX (\w+)/.test(d)) return 'Uses the index ' + RegExp.$1 + ' to jump to the matching rows of ' + t + '.';
    throw new Error('no plain words for this plan line: ' + d);
  };
  return '<div class="res plan"><div class="rl">' + esc(b.label || 'The plan') + '</div><table><thead><tr><th>SQLite says</th><th>In plain words</th></tr></thead><tbody>' +
    res.rows.map(r => '<tr><td>' + esc(r[di]) + '</td><td class="say">' + esc(mean(r[di])) + '</td></tr>').join('') + '</tbody></table></div>';
}

function renderBlock(b, ctx) {
  switch (b.t) {
    case 'h2': { const id = slugify(b.x); ctx.toc.push([id, plain(b.x)]); return '<h2 id="' + id + '">' + inline(b.x) + '</h2>'; }
    case 'h3': return '<h3>' + inline(b.x) + '</h3>';
    case 'p': return '<p>' + inline(b.x) + '</p>';
    case 'ul': return '<ul>' + b.x.map(i => '<li>' + inline(i) + '</li>').join('') + '</ul>';
    case 'ol': return '<ol>' + b.x.map(i => '<li>' + inline(i) + '</li>').join('') + '</ol>';
    case 'note': case 'warn': case 'tip': return '<div class="' + b.t + '"><b>' + (b.title || { note: 'Note', warn: 'Watch out', tip: 'Tip' }[b.t]) + '</b>' + (Array.isArray(b.x) ? b.x : [b.x]).map(p => '<p>' + inline(p) + '</p>').join('') + '</div>';
    case 'ad': return '<!-- ad slot "' + b.x + '": inactive. Paste the approved ad unit here once AdSense is live. -->';
    case 'table': {
      const head = '<tr>' + b.head.map(h => '<th>' + inline(h) + '</th>').join('') + '</tr>';
      return '<table class="plain"><thead>' + head + '</thead><tbody>' + b.rows.map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    }
    case 'tables': { /* show raw tables from the practice data */
      return b.x.map(name => {
        const res = runSql('SELECT * FROM ' + name);
        return '<div class="sqlbox"><div class="cap">Table: ' + esc(name) + '</div>' + resultTable(res, res.rows.length + ' rows', 20) + '</div>';
      }).join('');
    }
    case 'sql': { /* show + run.  pre: statements run first and shown above.  expectError: the example must fail with this text */
      let res = null, err = null;
      if (!b.noRun) {
        try { res = runSql(b.sql, b.setup, b.pre); } catch (e) { if (b.expectError == null) throw e; err = e.message; }
        if (b.expectError != null && err === null) throw new Error(ctx.slug + ': expected an error but it ran: ' + b.sql);
        if (err !== null && !err.includes(b.expectError)) throw new Error(ctx.slug + ': expected error containing "' + b.expectError + '", got "' + err + '"');
      }
      ctx.queries++;
      if (res && b.expectRows != null && res.rows.length !== b.expectRows) throw new Error(ctx.slug + ': expected ' + b.expectRows + ' rows, got ' + res.rows.length + ' for ' + b.sql);
      return '<div class="sqlbox">' + (b.cap ? '<div class="cap">' + esc(b.cap) + '</div>' : '') + '<pre><code class="nohl">' + highlight(((b.pre ? b.pre.trim() + '\n\n' : '') + b.sql).trim()) + '</code></pre>' + (res && b.pick ? pickPicture(b.pick, b) : '') + (res ? (/^\s*EXPLAIN QUERY PLAN/i.test(b.sql) ? planTable(res, b) : resultTable(res, b.label)) : '') +
        (err !== null ? '<div class="res"><div class="rl">' + esc(b.label || 'Error: SQLite refused this') + '</div><div class="more">' + esc(err) + '</div></div>' : '') + '</div>';
    }
    case 'reads': return readsPicture(b);
    case 'code': return '<div class="sqlbox">' + (b.cap ? '<div class="cap">' + esc(b.cap) + '</div>' : '') + '<pre><code class="nohl">' + highlight(b.x.trim()) + '</code></pre></div>';
    case 'faq': return '<section class="faq" aria-labelledby="faq-h"><h2 id="faq-h">Quick answers</h2>' + b.x.map(([q, a]) => '<h3>' + inline(q) + '</h3><p>' + inline(a) + '</p>').join('') + '</section>';
    default: throw new Error('unknown block ' + b.t);
  }
}
/* the pre>code uses the .nohl class only to stop the inline-code pill style applying */

const SUN = '<svg class="sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON = '<svg class="moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
/* SQLiey, the scroll robot (js/ui/sqliey.js): this button hides or shows it; the script keeps aria-pressed in step */
const BOT_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="sq-face"><path d="M12 3.6V6.5"/><circle cx="12" cy="2.6" r="1" fill="currentColor" stroke="none"/><rect x="4.5" y="6.5" width="15" height="12" rx="3.5"/><circle cx="9.3" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="14.7" cy="12" r="1.3" fill="currentColor" stroke="none"/><path d="M9.6 15.4h4.8M2.5 11v3M21.5 11v3"/></g><path class="sq-slash" d="M3 3l18 18"/></svg>';

function shell({ url, title, desc, body, ld, ogType, noindex, lost }) {
  const full = SITE + url;
  return '<!DOCTYPE html>\n<html lang="en"' + (lost ? ' data-lost' : '') + '>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + esc(title) + '</title>\n<meta name="description" content="' + esc(desc) + '">\n' +
    '<meta name="robots" content="' + (noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large') + '">\n<meta name="theme-color" content="#0b0f19">\n' +
    (lost ? '' : '<link rel="canonical" href="' + full + '">\n') +
    '<meta property="og:type" content="' + (ogType || 'website') + '">\n<meta property="og:url" content="' + full + '">\n<meta property="og:site_name" content="SQL Visual Studio">\n' +
    '<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(desc) + '">\n<meta property="og:image" content="' + SITE + '/og-preview.png">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png">\n<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">\n<link rel="apple-touch-icon" href="/favicon.png">\n' +
    '<link rel="preload" href="/vendor/fonts/hanken-grotesk-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>\n' +
    '<script>(function(){var t="dark";try{t=JSON.parse(localStorage.getItem("sqlve.theme"))==="light"?"light":"dark"}catch(e){}document.documentElement.setAttribute("data-theme",t)})();</script>\n' +
    '<link rel="stylesheet" href="/css/article.css?v=7">\n<link rel="stylesheet" href="/css/sqliey.css?v=1">\n' +
    (ld || []).map(o => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>\n').join('') +
    '</head>\n<body>\n<a class="skip" href="#main">Skip to content</a>\n' +
    '<div class="site">\n  <a class="logo" href="/" aria-label="SQL Visual Studio home"><img src="/favicon.svg" alt="" width="38" height="38"><span><b>SQL Visual Studio</b><small>the SQL Visual Explainer</small></span></a>\n' +
    '  <nav class="modes" aria-label="Modes"><a href="/#/learn">Learn <small>51</small></a><a href="/sql-game"><svg class="lamp" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style="vertical-align: -2px; margin-right: 6px"><path d="M7 .8a6.200 6.200 0 106 8.200A5.600 5.600 0 017 .8z" fill="#f6bf4f" stroke="#b97a10" stroke-width=".8"/></svg>Game</a><a href="/#/visualize">Visualize</a><a href="/#/practice">Practice <small>260</small></a><a href="/interview">Interview</a><a href="/#/build">Build</a><a href="/#/data">Data</a><a href="/guides/"' + (/^\/guides\//.test(url) ? ' aria-current="page"' : '') + '>Guides</a></nav>\n' +
    '  <div class="site-tools"><button class="themebtn" type="button" data-sqliey-toggle aria-pressed="true" aria-label="SQLiey, the scroll robot" title="Hide SQLiey, the scroll robot">' + BOT_ICON + '</button>' +
    '<button class="themebtn" type="button" id="themebtn" aria-label="Switch light or dark" title="Switch light or dark">' + SUN + MOON + '</button></div>\n</div>\n' +
    '<div class="wrap">\n' + body + '\n' + footer() + '\n</div>\n' +
    '<script>document.getElementById("themebtn").addEventListener("click",function(){var d=document.documentElement,n=d.dataset.theme==="light"?"dark":"light";d.dataset.theme=n;try{localStorage.setItem("sqlve.theme",JSON.stringify(n))}catch(e){}});</script>\n' +
    '<script src="/js/ui/sqliey.js?v=2"></script>\n<script src="/js/ui/invite.js?v=1"></script>\n</body>\n</html>\n';
}
function footer() {
  return '<footer class="foot">\n<nav aria-label="Site information"><a href="/learn-sql">Learn SQL</a><a href="/">SQL visualizer</a><a href="/sql-explainer">SQL explainer</a><a href="/sql-visuals">SQL visuals</a><a href="/guides/">Guides</a><a href="/sql-concepts">SQL concepts</a><a href="/sql-practice-problems">Practice problems</a><a href="/sql-game">SQL game</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy policy</a><a href="/terms">Terms of use</a><a href="' + REPO + '">GitHub</a></nav>\n' +
    '<p><strong>SQL Visual Studio</strong> (also called SQL Visual Explainer) is a free tool for learning SQL. Queries run in your browser; nothing you type is sent to a server.</p>\n<p>&copy; 2026 ' + AUTHOR + '. Example data is made up.</p>\n</footer>';
}
function crumbs(items) {
  return '<nav class="crumbs" aria-label="Breadcrumb">' + items.map((it, i) => (it[1] ? '<a href="' + it[1] + '">' + esc(it[0]) + '</a>' : '<span aria-current="page">' + esc(it[0]) + '</span>') + (i < items.length - 1 ? '<span aria-hidden="true">›</span>' : '')).join('') + '</nav>';
}
function crumbLd(items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: SITE + (it[1] || it[2]) })) };
}
const pubLd = { '@type': 'Organization', name: 'SQL Visual Studio', alternateName: 'SQL Visual Explainer', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/favicon.png' } };

function words(html) { return html.replace(/<pre[\s\S]*?<\/pre>/g, ' ').replace(/<table[\s\S]*?<\/table>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length; }

const report = [];
const urls = [{ loc: '/', mod: '2026-12-29', pri: '1.0', freq: 'weekly' }, { loc: '/sql-explainer', mod: '2026-12-29', pri: '0.9', freq: 'monthly' }, { loc: '/interview', mod: '2026-12-29', pri: '0.8', freq: 'monthly' }, { loc: '/sql-game', mod: '2026-12-29', pri: '0.8', freq: 'monthly' }];

/* ---- guides ---- */
for (const g of GUIDES) {
  const ctx = { toc: [], queries: 0, slug: g.slug };
  const blocks = g.blocks.map(b => renderBlock(b, ctx)).join('\n');
  const url = '/guides/' + g.slug, upd = '2026-12-29';
  if (!ANSWERS[g.slug]) throw new Error('no "In short" answer for ' + g.slug);
  const related = g.related.map(s => GUIDES.find(x => x.slug === s)).filter(Boolean);
  const idx = GUIDES.indexOf(g);
  const toc = ctx.toc.length > 2 ? '<nav class="toc" aria-label="On this page"><b>In this guide</b><ol>' + ctx.toc.map(([id, t]) => '<li><a href="#' + id + '">' + esc(t) + '</a></li>').join('') + '</ol></nav>' : '';
  const wc = words(blocks) + words(g.lede);
  const minutes = Math.max(3, Math.round(wc / 200));
  const body = crumbs([['Home', '/'], ['Guides', '/guides/'], [g.short || g.h1, null]]) +
    '\n<article id="main">\n<header class="page-head"><p class="kicker">SQL guide ' + (idx + 1) + ' of ' + GUIDES.length + '</p><h1>' + esc(g.h1) + '</h1>\n<p class="lede">' + inline(g.lede) + '</p>\n<p class="meta"><span>By ' + AUTHOR + '</span><span>Updated ' + upd + '</span><span>' + minutes + ' min read</span><span>Examples run on SQLite</span></p></header>\n' +
    '<div class="note"><b>In short</b><p>' + inline(ANSWERS[g.slug]) + '</p></div>\n' + VIS.guideHtml(g.slug) + toc + '\n<!-- ad slot "after-intro": inactive. Paste the approved ad unit here once AdSense is live. -->\n' + blocks + '\n' +
    '<!-- ad slot "end-of-article": inactive. Paste the approved ad unit here once AdSense is live. -->\n' +
    '<aside class="cta" aria-labelledby="cta-h" data-say="Reading is good. Trying it yourself is even better!"><h2 id="cta-h">' + esc(g.cta.h) + '</h2><p>' + inline(g.cta.p) + '</p><a class="btn" href="' + g.cta.href + '">' + esc(g.cta.label) + '</a>' + (g.cta.href2 ? '<a class="btn ghost" href="' + g.cta.href2 + '">' + esc(g.cta.label2) + '</a>' : '') + '</aside>\n' +
    '<section class="related" aria-labelledby="rel-h" data-say="Want more? These guides go well with this one."><h2 id="rel-h">Keep learning</h2><div class="cards">' + related.map(r => '<a class="card" href="/guides/' + r.slug + '"><b>' + esc(r.short || r.h1) + '</b><span>' + esc(r.card) + '</span></a>').join('') + '</div></section>\n</article>';
  const ld = [{ '@context': 'https://schema.org', '@type': ['Article', 'LearningResource'], headline: g.h1, description: g.desc, abstract: plain(ANSWERS[g.slug]), learningResourceType: 'Guide', educationalLevel: 'Beginner', isAccessibleForFree: true, datePublished: BUILT, dateModified: upd, inLanguage: 'en', image: [...VIS.forGuide(g.slug).map(v => SITE + v.file), SITE + '/og-preview.png'], mainEntityOfPage: SITE + url, author: { '@type': 'Person', name: AUTHOR }, publisher: pubLd, isPartOf: { '@type': 'WebSite', name: 'SQL Visual Studio', alternateName: 'SQL Visual Explainer', url: SITE + '/' } },
    crumbLd([['Home', '/'], ['Guides', '/guides/'], [g.short || g.h1, url]])];
  fs.mkdirSync(path.join(ROOT, 'guides'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'guides', g.slug + '.html'), shell({ url, title: g.title, desc: g.desc, body, ld, ogType: 'article' }));
  report.push([url, wc, ctx.queries, g.title.length, g.desc.length]);
  urls.push({ loc: url, mod: upd, pri: '0.8', freq: 'monthly', img: VIS.forGuide(g.slug).map(v => v.file) });
}

/* ---- guides hub ---- */
{
  const body = crumbs([['Home', '/'], ['Guides', null]]) +
    '\n<article id="main">\n<header class="page-head"><p class="kicker">Free SQL guides</p><h1>Learn SQL, one idea at a time</h1>\n<p class="lede">Short, plain-English guides for people who are new to SQL. Every example is a real query with its real output, and every guide ends with a place to try it yourself in your browser.</p></header>\n' +
    '<p>Not sure where to begin? <a href="/learn-sql">Learn SQL from the beginning</a> gives you a path in six steps. If you prefer pictures, see the <a href="/sql-visuals">SQL visuals</a>.</p>\n' +
    '<h2 id="order">Read them in this order</h2><p>Each guide stands alone, but they build on each other. If you are completely new, start at the top and work down.</p>\n' +
    '<div class="cards">' + GUIDES.map((r, i) => '<a class="card" href="/guides/' + r.slug + '"><div class="step">Guide ' + (i + 1) + '</div><b>' + esc(r.short || r.h1) + '</b><span>' + esc(r.card) + '</span></a>').join('') + '</div>\n' +
    '<!-- ad slot "hub-middle": inactive. Paste the approved ad unit here once AdSense is live. -->\n' +
    '<h2 id="practice">Then practise</h2><p>Reading only gets you so far. These parts of SQL Visual Studio (SQL Visual Explainer) let you run what you learned:</p>\n' +
    '<ul><li><a href="/sql-game">The Query Spellbook</a> is a short SQL game: six rooms in a magic tower, one real query in each.</li><li><a href="/#/visualize">Visualize</a> replays a query step by step in the order the database runs it.</li><li><a href="/#/learn">Learn</a> has 51 short lessons with live examples. You can also read them all on one page: <a href="/sql-concepts">SQL concepts in plain English</a>.</li><li><a href="/#/practice">Practice</a> has 260 graded challenges across five sample databases. Here is <a href="/sql-practice-problems">the full list with answers</a>.</li><li><a href="/interview">Interview</a> has 48 common SQL interview questions with model answers.</li><li><a href="/#/data">Data</a> lets you load your own CSV file and ask questions of it.</li></ul>\n' +
    '<p class="meta"><span>Written by ' + AUTHOR + '</span><span>Updated 2026-12-29</span></p>\n</article>';
  const desc = 'Free beginner SQL guides: SELECT, JOINs, GROUP BY, window functions, CTEs, dates, changing data, keys, indexes, a cheat sheet and more, all with real output.';
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'SQL guides for beginners', description: desc, url: SITE + '/guides/', publisher: pubLd, hasPart: GUIDES.map(g => ({ '@type': 'Article', headline: g.h1, url: SITE + '/guides/' + g.slug })) }, crumbLd([['Home', '/'], ['Guides', '/guides/']])];
  fs.writeFileSync(path.join(ROOT, 'guides', 'index.html'), shell({ url: '/guides/', title: 'SQL Guides for Beginners · SQL Visual Studio', desc, body, ld }));
  urls.splice(1, 0, { loc: '/guides/', mod: '2026-12-29', pri: '0.9', freq: 'weekly' });
  report.push(['/guides/', words(body), 0, 'SQL Guides for Beginners · SQL Visual Studio'.length, desc.length]);
}

/* ---- the SQL pictures ---- */
fs.mkdirSync(path.join(ROOT, 'images'), { recursive: true });
for (const v of VIS.VISUALS) fs.writeFileSync(path.join(ROOT, v.file), v.svg);

/* ---- information pages ---- */
for (const p of PAGES) {
  const ctx = { toc: [], queries: 0, slug: p.slug };
  const blocks = p.blocks.map(b => renderBlock(b, ctx)).join('\n');
  const url = '/' + p.slug;
  const body = crumbs([['Home', '/'], [p.short, null]]) + '\n<article id="main">\n<header class="page-head"><h1>' + esc(p.h1) + '</h1>' + (p.lede ? '\n<p class="lede">' + inline(p.lede) + '</p>' : '') + (p.updated ? '\n<p class="meta"><span>Last updated ' + p.updated + '</span></p>' : '') + '</header>\n' + (p.toc ? '<nav class="toc" aria-label="On this page"><b>On this page</b><ol class="steps">' + ctx.toc.map(([id, t]) => '<li><a href="#' + id + '">' + esc(t) + '</a></li>').join('') + '</ol></nav>\n' : '') + blocks + '\n</article>';
  const ld = [{ '@context': 'https://schema.org', '@type': p.ldType || 'WebPage', name: p.h1, description: p.desc, url: SITE + url, isPartOf: { '@type': 'WebSite', name: 'SQL Visual Studio', alternateName: 'SQL Visual Explainer', url: SITE + '/' } }, crumbLd([['Home', '/'], [p.short, url]])];
  fs.writeFileSync(path.join(ROOT, p.slug + '.html'), shell({ url, title: p.title, desc: p.desc, body, ld }));
  report.push([url, words(blocks), 0, p.title.length, p.desc.length]);
  urls.push({ loc: url, mod: p.updated || BUILT, pri: p.pri || '0.4', freq: p.freq || 'yearly' });
}

(async () => {
/* ---- the lessons, the practice problems and the interview answers as plain pages, and llms.txt ---- */
{
  const L = await REF.load(), H = { esc, highlight, resultTable, plain, inlineText: s => esc(s) };
  const refs = [
    { url: '/sql-visuals', short: 'SQL visuals', type: 'Diagram', title: 'SQL Visuals: 12 Pictures That Explain SQL · SQL Visual Studio', h1: 'SQL visuals: 12 pictures that explain SQL', desc: 'See SQL instead of memorising it. 12 free pictures show what SELECT, WHERE, GROUP BY, joins, UNION, NULL and window functions do to real rows.',
      lede: 'Each picture shows a small table, a query and its result, with lines from the old rows to the new ones. Look at the picture first, then read the query.', body: VIS.page(), img: VIS.VISUALS.map(v => v.file),
      ld: [{ '@context': 'https://schema.org', '@type': 'ImageGallery', name: 'SQL visuals', url: SITE + '/sql-visuals', image: VIS.VISUALS.map(v => ({ '@type': 'ImageObject', contentUrl: SITE + v.file, name: v.h, caption: v.say, creditText: 'SQL Visual Studio', creator: { '@type': 'Person', name: AUTHOR }, copyrightNotice: AUTHOR, license: SITE + '/sql-visuals#use-them', acquireLicensePage: SITE + '/sql-visuals#use-them' })) }] },
    { url: '/sql-concepts', short: 'SQL concepts', title: 'SQL Concepts in Plain English · SQL Visual Studio', h1: L.CONCEPTS.length + ' SQL concepts in plain English', desc: 'Short explanations of ' + L.CONCEPTS.length + ' SQL ideas, from SELECT and NULL to joins and window functions. Each has a common mistake, an example and its result.',
      lede: 'One idea at a time: what it does, the mistake most people make, and a small query with its real result. Use it to look something up, or read it from top to bottom.', body: REF.concepts(L, H) },
    { url: '/sql-practice-problems', short: 'Practice problems', title: L.CHALLENGES.length + ' SQL Practice Problems with Answers · SQL Visual Studio', h1: L.CHALLENGES.length + ' SQL practice problems with answers', desc: L.CHALLENGES.length + ' free SQL practice problems with answers, from easy to hard, on five sample databases. Solve them in your browser and get instant feedback.',
      lede: 'Pick a problem, try it in your browser, and the site tells you at once whether your result is right. Try it yourself before you open the answer. That is where the learning happens.', body: REF.problems(L, H) }
  ];
  for (const p of refs) {
    const body = crumbs([['Home', '/'], [p.short, null]]) + '\n<article id="main">\n<header class="page-head"><h1>' + esc(p.h1) + '</h1>\n<p class="lede">' + esc(p.lede) + '</p>\n<p class="meta"><span>By ' + AUTHOR + '</span><span>Updated 2026-12-29</span></p></header>\n' + p.body + '\n</article>';
    const ld = [{ '@context': 'https://schema.org', '@type': ['CollectionPage', 'LearningResource'], name: p.h1, description: p.desc, url: SITE + p.url, inLanguage: 'en', dateModified: '2026-12-29', learningResourceType: p.type || (p.url === '/sql-concepts' ? 'Reference' : 'Exercise'), educationalLevel: 'Beginner', isAccessibleForFree: true, author: { '@type': 'Person', name: AUTHOR }, publisher: pubLd }, crumbLd([['Home', '/'], [p.short, p.url]]), ...(p.ld || [])];
    fs.writeFileSync(path.join(ROOT, p.url.slice(1) + '.html'), shell({ url: p.url, title: p.title, desc: p.desc, body, ld }));
    report.push([p.url, words(p.body), 0, p.title.length, p.desc.length]);
    urls.splice(3, 0, { loc: p.url, mod: '2026-12-29', pri: '0.9', freq: 'monthly', img: p.img });
  }
  REF.interview(H);
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), REF.llms(SITE, GUIDES, ANSWERS, L, H));
}

/* ---- /sql-explainer: the Visualize tool with its own words around it ---- */
{
  const E = require('./guides/explainer.js');
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const swap = (name, text) => {
    const re = new RegExp('<!-- page:' + name + '\\b[^>]*-->[\\s\\S]*?<!-- /page:' + name + ' -->');
    if (!re.test(html)) throw new Error('index.html has no page:' + name + ' block');
    html = html.replace(re, () => text);
  };
  swap('head', E.head(SITE, esc));
  swap('copy', E.copy(esc));
  html = html.replace('<html lang="en" data-theme="dark">', '<html lang="en" data-theme="dark" data-page="explainer">');
  if (!html.includes('data-page="explainer"')) throw new Error('could not mark the explainer page');
  html = html.replace('<!doctype html>\n', '<!doctype html>\n<!-- Made from index.html by tools/build-guides.js. Do not edit this file. -->\n');
  fs.writeFileSync(path.join(ROOT, 'sql-explainer.html'), html);
  report.push(['/sql-explainer', words(E.copy(esc)), 0, E.title.length, E.desc.length]);
}

/* ---- the page people see when an address does not exist (Cloudflare Pages serves 404.html) ---- */
fs.writeFileSync(path.join(ROOT, '404.html'), shell({ url: '/', title: 'Page not found · SQL Visual Studio', desc: 'This page does not exist on SQL Visual Studio.', noindex: true, lost: true,
  body: '<article id="main">\n<header class="page-head"><h1>We could not find that page</h1>\n<p class="lede">The address may have a typing mistake, or the page may have moved. One of these is probably what you wanted.</p></header>\n<div class="cards">' +
    [['/', 'SQL visualizer', 'Paste a query and watch it run step by step.'], ['/learn-sql', 'Learn SQL', 'Start from the beginning, in six steps.'], ['/guides/', 'Guides', GUIDES.length + ' short guides with real examples.'], ['/sql-practice-problems', 'Practice problems', '260 problems with answers.'], ['/sql-visuals', 'SQL visuals', '12 pictures that explain SQL.'], ['/interview', 'Interview questions', '48 questions with model answers.']].map(c => '<a class="card" href="' + c[0] + '"><b>' + c[1] + '</b><span>' + c[2] + '</span></a>').join('') + '</div>\n</article>' }));

/* ---- sitemap ---- */
const sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
  urls.map(u => '  <url>\n    <loc>' + SITE + u.loc + '</loc>\n    <lastmod>' + u.mod + '</lastmod>\n    <changefreq>' + u.freq + '</changefreq>\n    <priority>' + u.pri + '</priority>\n' + (u.img || []).map(i => '    <image:image><image:loc>' + SITE + i + '</image:loc></image:image>\n').join('') + '  </url>').join('\n') + '\n</urlset>\n';
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sm);

console.log('page'.padEnd(34), 'words', 'sql', 'title', 'desc');
for (const r of report) console.log(r[0].padEnd(34), String(r[1]).padStart(5), String(r[2]).padStart(3), String(r[3]).padStart(5), String(r[4]).padStart(4));
console.log('sitemap urls:', urls.length);
})().catch(e => { console.error(e); process.exit(1); });
