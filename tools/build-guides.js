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
      return '<div class="sqlbox">' + (b.cap ? '<div class="cap">' + esc(b.cap) + '</div>' : '') + '<pre><code class="nohl">' + highlight(((b.pre ? b.pre.trim() + '\n\n' : '') + b.sql).trim()) + '</code></pre>' + (res ? resultTable(res, b.label) : '') +
        (err !== null ? '<div class="res"><div class="rl">' + esc(b.label || 'Error: SQLite refused this') + '</div><div class="more">' + esc(err) + '</div></div>' : '') + '</div>';
    }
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

function shell({ url, title, desc, body, ld, ogType, noindex }) {
  const full = SITE + url;
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + esc(title) + '</title>\n<meta name="description" content="' + esc(desc) + '">\n' +
    '<meta name="robots" content="' + (noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large') + '">\n<meta name="theme-color" content="#0b0f19">\n' +
    '<link rel="canonical" href="' + full + '">\n' +
    '<meta property="og:type" content="' + (ogType || 'website') + '">\n<meta property="og:url" content="' + full + '">\n<meta property="og:site_name" content="SQL Visual Studio">\n' +
    '<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(desc) + '">\n<meta property="og:image" content="' + SITE + '/og-preview.png">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png">\n<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">\n<link rel="apple-touch-icon" href="/favicon.png">\n' +
    '<link rel="preload" href="/vendor/fonts/hanken-grotesk-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>\n' +
    '<script>(function(){var t="dark";try{t=JSON.parse(localStorage.getItem("sqlve.theme"))==="light"?"light":"dark"}catch(e){}document.documentElement.setAttribute("data-theme",t)})();</script>\n' +
    '<link rel="stylesheet" href="/css/article.css?v=3">\n<link rel="stylesheet" href="/css/sqliey.css?v=1">\n' +
    (ld || []).map(o => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>\n').join('') +
    '</head>\n<body>\n<a class="skip" href="#main">Skip to content</a>\n' +
    '<div class="site">\n  <a class="logo" href="/" aria-label="SQL Visual Studio home"><img src="/favicon.svg" alt="" width="38" height="38"><span><b>SQL Visual Studio</b><small>the SQL Visual Explainer</small></span></a>\n' +
    '  <nav class="modes" aria-label="Modes"><a href="/#/learn">Learn <small>51</small></a><a href="/#/visualize">Visualize</a><a href="/#/practice">Practice <small>260</small></a><a href="/interview">Interview</a><a href="/#/build">Build</a><a href="/#/data">Data</a><a href="/guides/"' + (/^\/guides\//.test(url) ? ' aria-current="page"' : '') + '>Guides</a></nav>\n' +
    '  <div class="site-tools"><button class="themebtn" type="button" data-sqliey-toggle aria-pressed="true" aria-label="SQLiey, the scroll robot" title="Hide SQLiey, the scroll robot">' + BOT_ICON + '</button>' +
    '<button class="themebtn" type="button" id="themebtn" aria-label="Switch light or dark" title="Switch light or dark">' + SUN + MOON + '</button></div>\n</div>\n' +
    '<div class="wrap">\n' + body + '\n' + footer() + '\n</div>\n' +
    '<script>document.getElementById("themebtn").addEventListener("click",function(){var d=document.documentElement,n=d.dataset.theme==="light"?"dark":"light";d.dataset.theme=n;try{localStorage.setItem("sqlve.theme",JSON.stringify(n))}catch(e){}});</script>\n' +
    '<script src="/js/ui/sqliey.js?v=1"></script>\n</body>\n</html>\n';
}
function footer() {
  return '<footer class="foot">\n<nav aria-label="Site information"><a href="/guides/">Guides</a><a href="/sql-explainer">SQL Explainer</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy policy</a><a href="/terms">Terms of use</a><a href="' + REPO + '">GitHub</a></nav>\n' +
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
const urls = [{ loc: '/', mod: '2026-12-29', pri: '1.0', freq: 'weekly' }, { loc: '/sql-explainer', mod: '2026-12-29', pri: '0.9', freq: 'monthly' }, { loc: '/interview', mod: '2026-12-29', pri: '0.8', freq: 'monthly' }];

/* ---- guides ---- */
for (const g of GUIDES) {
  const ctx = { toc: [], queries: 0, slug: g.slug };
  const blocks = g.blocks.map(b => renderBlock(b, ctx)).join('\n');
  const url = '/guides/' + g.slug;
  const related = g.related.map(s => GUIDES.find(x => x.slug === s)).filter(Boolean);
  const idx = GUIDES.indexOf(g);
  const toc = ctx.toc.length > 2 ? '<nav class="toc" aria-label="On this page"><b>In this guide</b><ol>' + ctx.toc.map(([id, t]) => '<li><a href="#' + id + '">' + esc(t) + '</a></li>').join('') + '</ol></nav>' : '';
  const wc = words(blocks) + words(g.lede);
  const minutes = Math.max(3, Math.round(wc / 200));
  const body = crumbs([['Home', '/'], ['Guides', '/guides/'], [g.short || g.h1, null]]) +
    '\n<article id="main">\n<header class="page-head"><p class="kicker">SQL guide ' + (idx + 1) + ' of ' + GUIDES.length + '</p><h1>' + esc(g.h1) + '</h1>\n<p class="lede">' + inline(g.lede) + '</p>\n<p class="meta"><span>By ' + AUTHOR + '</span><span>Updated ' + BUILT + '</span><span>' + minutes + ' min read</span><span>Examples run on SQLite</span></p></header>\n' +
    toc + '\n<!-- ad slot "after-intro": inactive. Paste the approved ad unit here once AdSense is live. -->\n' + blocks + '\n' +
    '<!-- ad slot "end-of-article": inactive. Paste the approved ad unit here once AdSense is live. -->\n' +
    '<aside class="cta" aria-labelledby="cta-h" data-say="Reading is good. Trying it yourself is even better!"><h2 id="cta-h">' + esc(g.cta.h) + '</h2><p>' + inline(g.cta.p) + '</p><a class="btn" href="' + g.cta.href + '">' + esc(g.cta.label) + '</a>' + (g.cta.href2 ? '<a class="btn ghost" href="' + g.cta.href2 + '">' + esc(g.cta.label2) + '</a>' : '') + '</aside>\n' +
    '<section class="related" aria-labelledby="rel-h" data-say="Want more? These guides go well with this one."><h2 id="rel-h">Keep learning</h2><div class="cards">' + related.map(r => '<a class="card" href="/guides/' + r.slug + '"><b>' + esc(r.short || r.h1) + '</b><span>' + esc(r.card) + '</span></a>').join('') + '</div></section>\n</article>';
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, datePublished: BUILT, dateModified: BUILT, inLanguage: 'en', image: SITE + '/og-preview.png', mainEntityOfPage: SITE + url, author: { '@type': 'Person', name: AUTHOR }, publisher: pubLd, isPartOf: { '@type': 'WebSite', name: 'SQL Visual Studio', alternateName: 'SQL Visual Explainer', url: SITE + '/' } },
    crumbLd([['Home', '/'], ['Guides', '/guides/'], [g.short || g.h1, url]])];
  fs.mkdirSync(path.join(ROOT, 'guides'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'guides', g.slug + '.html'), shell({ url, title: g.title, desc: g.desc, body, ld, ogType: 'article' }));
  report.push([url, wc, ctx.queries, g.title.length, g.desc.length]);
  urls.push({ loc: url, mod: BUILT, pri: '0.8', freq: 'monthly' });
}

/* ---- guides hub ---- */
{
  const body = crumbs([['Home', '/'], ['Guides', null]]) +
    '\n<article id="main">\n<header class="page-head"><p class="kicker">Free SQL guides</p><h1>Learn SQL, one idea at a time</h1>\n<p class="lede">Short, plain-English guides for people who are new to SQL. Every example is a real query with its real output, and every guide ends with a place to try it yourself in your browser.</p></header>\n' +
    '<h2 id="order">Read them in this order</h2><p>Each guide stands alone, but they build on each other. If you are completely new, start at the top and work down.</p>\n' +
    '<div class="cards">' + GUIDES.map((r, i) => '<a class="card" href="/guides/' + r.slug + '"><div class="step">Guide ' + (i + 1) + '</div><b>' + esc(r.short || r.h1) + '</b><span>' + esc(r.card) + '</span></a>').join('') + '</div>\n' +
    '<!-- ad slot "hub-middle": inactive. Paste the approved ad unit here once AdSense is live. -->\n' +
    '<h2 id="practice">Then practise</h2><p>Reading only gets you so far. These parts of SQL Visual Studio (SQL Visual Explainer) let you run what you learned:</p>\n' +
    '<ul><li><a href="/#/visualize">Visualize</a> replays a query step by step in the order the database runs it.</li><li><a href="/#/learn">Learn</a> has 51 short lessons with live examples.</li><li><a href="/#/practice">Practice</a> has 260 graded challenges across five sample databases.</li><li><a href="/interview">Interview</a> has 48 common SQL interview questions with model answers.</li><li><a href="/#/data">Data</a> lets you load your own CSV file and ask questions of it.</li></ul>\n' +
    '<p class="meta"><span>Written by ' + AUTHOR + '</span><span>Updated ' + BUILT + '</span></p>\n</article>';
  const desc = 'Free beginner SQL guides: SELECT, JOINs, GROUP BY, window functions, CTEs, dates, changing data, keys, indexes, a cheat sheet and more, all with real output.';
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'SQL guides for beginners', description: desc, url: SITE + '/guides/', publisher: pubLd, hasPart: GUIDES.map(g => ({ '@type': 'Article', headline: g.h1, url: SITE + '/guides/' + g.slug })) }, crumbLd([['Home', '/'], ['Guides', '/guides/']])];
  fs.writeFileSync(path.join(ROOT, 'guides', 'index.html'), shell({ url: '/guides/', title: 'SQL Guides for Beginners · SQL Visual Studio', desc, body, ld }));
  urls.splice(1, 0, { loc: '/guides/', mod: BUILT, pri: '0.9', freq: 'weekly' });
  report.push(['/guides/', words(body), 0, 'SQL Guides for Beginners · SQL Visual Studio'.length, desc.length]);
}

/* ---- information pages ---- */
for (const p of PAGES) {
  const ctx = { toc: [], queries: 0, slug: p.slug };
  const blocks = p.blocks.map(b => renderBlock(b, ctx)).join('\n');
  const url = '/' + p.slug;
  const body = crumbs([['Home', '/'], [p.short, null]]) + '\n<article id="main">\n<header class="page-head"><h1>' + esc(p.h1) + '</h1>' + (p.lede ? '\n<p class="lede">' + inline(p.lede) + '</p>' : '') + (p.updated ? '\n<p class="meta"><span>Last updated ' + p.updated + '</span></p>' : '') + '</header>\n' + blocks + '\n</article>';
  const ld = [{ '@context': 'https://schema.org', '@type': p.ldType || 'WebPage', name: p.h1, description: p.desc, url: SITE + url, isPartOf: { '@type': 'WebSite', name: 'SQL Visual Studio', alternateName: 'SQL Visual Explainer', url: SITE + '/' } }, crumbLd([['Home', '/'], [p.short, url]])];
  fs.writeFileSync(path.join(ROOT, p.slug + '.html'), shell({ url, title: p.title, desc: p.desc, body, ld }));
  report.push([url, words(blocks), 0, p.title.length, p.desc.length]);
  urls.push({ loc: url, mod: p.updated || BUILT, pri: p.pri || '0.4', freq: 'yearly' });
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

/* ---- sitemap ---- */
const sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => '  <url>\n    <loc>' + SITE + u.loc + '</loc>\n    <lastmod>' + u.mod + '</lastmod>\n    <changefreq>' + u.freq + '</changefreq>\n    <priority>' + u.pri + '</priority>\n  </url>').join('\n') + '\n</urlset>\n';
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sm);

console.log('page'.padEnd(34), 'words', 'sql', 'title', 'desc');
for (const r of report) console.log(r[0].padEnd(34), String(r[1]).padStart(5), String(r[2]).padStart(3), String(r[3]).padStart(5), String(r[4]).padStart(4));
console.log('sitemap urls:', urls.length);
