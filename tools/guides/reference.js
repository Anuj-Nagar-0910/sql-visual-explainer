/* Pages made from the data the app already uses, so visitors and search or AI tools that do not run JavaScript can read it:
 *   /sql-concepts           the 51 lessons (js/data/concepts.js), each with its real result
 *   /sql-practice-problems  the 260 challenges (js/data/challenges.js) with answers
 *   the answers inside interview.html, and /llms.txt
 * Called by tools/build-guides.js. Change the lessons or challenges in js/data, never in the generated pages. */
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function load() {
  global.window = global;
  const req = f => require(path.join(ROOT, f));
  const V = req('js/engine/viz-core.js'), M = req('js/engine/model.js'), D = req('js/engine/dialect.js'), DS = req('js/data/datasets.js');
  const { TOPICS, CONCEPTS } = req('js/data/concepts.js'), { CHALLENGES } = req('js/data/challenges.js');
  const SQL = await req('vendor/sql-wasm.js')({ locateFile: f => path.join(ROOT, 'vendor', f) });
  const E = V.makeEngine(SQL); E.exec(DS.seedFor(DS.ORDER)); const base = E.db.export();
  // The result a visitor sees for this query. Statements that change data show the table afterwards.
  function result(sql) {
    E.replace(base);
    const q = D.toSqlite(sql).sql || sql, r = /^\s*(select|with)/i.test(q) ? E.run(q.replace(/;\s*$/, '')) : { error: 'not a SELECT' };
    if (!r.error) return r;
    const tl = M.buildModel(V.analyze(q, E)).timeline, last = tl[tl.length - 1], d = last && last.view && last.view.data;
    if (!d || !d.rows || last.stage === 'error') throw new Error('no result for: ' + sql);
    const at = d.cols.indexOf('__rid');
    return at < 0 ? d : { cols: d.cols.filter((c, i) => i !== at), rows: d.rows.map(x => x.filter((c, i) => i !== at)), total: d.total };
  }
  return { TOPICS, CONCEPTS, CHALLENGES, DS, result };
}

function concepts(L, H) {
  const { esc, highlight, resultTable, inlineText } = H;
  const by = L.TOPICS.map(t => [t, L.CONCEPTS.filter(c => c.topic === t.id)]);
  const link = c => '/#/visualize?ds=' + c.ds[0] + '&amp;q=' + Buffer.from(c.sql, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return '<nav class="toc" aria-label="On this page"><b>On this page</b><ol>' + by.map(([t]) => '<li><a href="#' + t.id + '">' + esc(t.title) + '</a></li>').join('') + '</ol></nav>\n' +
    by.map(([t, cs]) => '<h2 id="' + t.id + '">' + esc(t.title) + '</h2>\n<p>' + esc(t.desc) + '</p>\n' + cs.map(c =>
      '<section class="idea" id="' + c.id + '"><h3>' + esc(c.title) + '</h3>\n<p>' + inlineText(c.tagline) + '</p>\n<p><strong>Watch out:</strong> ' + inlineText(c.trap) + '</p>\n' +
      '<div class="sqlbox"><pre><code>' + highlight(c.sql) + '</code></pre>' + resultTable(L.result(c.sql), null, 5) + '</div>\n' +
      '<p class="go"><a href="' + link(c) + '">Watch this query run</a> <a href="/#/learn/' + c.id + '">Open the lesson</a></p></section>').join('\n')).join('\n');
}

function problems(L, H) {
  const { esc, highlight } = H, tracks = [...new Set(L.CHALLENGES.map(c => c.track))];
  const db = L.DS.ORDER.map(k => L.DS.DATASETS[k]);
  return '<nav class="toc" aria-label="On this page"><b>On this page</b><ol><li><a href="#databases">The five sample databases</a></li>' + tracks.map(t => '<li><a href="#' + slug(t) + '">' + esc(t) + '</a> (' + L.CHALLENGES.filter(c => c.track === t).length + ')</li>').join('') + '</ol></nav>\n' +
    '<h2 id="databases">The five sample databases</h2>\n<p>Every problem uses one of these. All the data is made up. You can see the tables and how they connect on the <a href="/#/data">Data</a> screen.</p>\n<ul>' +
    db.map(d => '<li><strong>' + esc(d.label) + ':</strong> ' + d.tables.map(t => '<code>' + esc(t) + '</code>').join(', ') + '</li>').join('') + '</ul>\n' +
    tracks.map(t => '<h2 id="' + slug(t) + '">' + esc(t) + '</h2>\n' + (t === 'Bug Hunts' ? '<p>Each of these starts with a query that is wrong. Your job is to find the mistake and fix it.</p>\n' : '') +
      L.CHALLENGES.filter(c => c.track === t).map(c => '<section class="idea" id="' + c.id + '"><h3>' + esc(c.title) + '</h3>\n<p class="meta"><span>' + (c.difficulty === 'Bug Hunt' ? 'Fix the query' : esc(c.difficulty)) + '</span><span>' + c.ds.map(d => esc(L.DS.DATASETS[d].label)).join(', ') + '</span></p>\n<p>' + esc(c.goal) + '</p>\n' +
        (t === 'Bug Hunts' ? '<pre><code>' + highlight(c.starter.trim()) + '</code></pre>\n' : '') +
        '<details><summary>Show the answer</summary><pre><code>' + highlight(c.solution) + '</code></pre></details>\n<p class="go"><a href="/#/practice/' + c.id + '">Solve it in your browser</a></p></section>').join('\n')).join('\n');
}

/* interview.html keeps its answers in a script. This writes them as text too, in the part shown before the script starts. */
function interview(H) {
  const { esc } = H, f = path.join(ROOT, 'interview.html');
  let t = fs.readFileSync(f, 'utf8'); const nl = /\r\n/.test(t); t = t.replace(/\r\n/g, '\n');
  const row = t.split('\n').find(x => x.startsWith('const D = ')), D = JSON.parse(row.trim().replace(/^const D = /, '').replace(/;$/, ''));
  const topics = JSON.parse(t.match(/const GORDER = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const text = topics.map(g => '<h2>' + esc(g) + '</h2>\n' + D.Q.filter(q => q.g === g).map(q => '<h3>' + esc(q.t) + '</h3>\n<p>' + esc(q.say) + '</p>\n<ul>' + q.at.filter(a => a.w !== 'x').map(a => '<li><b>' + esc(a.l) + ':</b> ' + esc(a.t) + '</li>').join('') + '</ul>' + (q.sql && q.sql[0] ? '\n<pre><code>' + esc(q.sql[0].q) + '</code></pre>' : '')).join('\n')).join('\n');
  const re = /<!-- answers:start[^>]*-->[\s\S]*?<!-- answers:end -->/;
  if (!re.test(t)) throw new Error('interview.html has no answers block');
  t = t.replace(re, () => '<!-- answers:start (written by tools/build-guides.js) -->\n' + text + '\n<!-- answers:end -->');
  fs.writeFileSync(f, nl ? t.replace(/\n/g, '\r\n') : t);
  return D.Q.length;
}

function llms(SITE, GUIDES, ANSWERS, L, H) {
  const list = GUIDES.map(g => '- [' + g.h1 + '](' + SITE + '/guides/' + g.slug + '): ' + H.plain(ANSWERS[g.slug])).join('\n');
  return `# SQL Visual Studio (also called SQL Visual Explainer)

> A free website for learning SQL by watching queries run. You paste a query and see, step by step and in the order SQL runs, which rows each clause keeps or drops. It runs in the browser. There is no sign-up.

It is made for beginners, for people who practise SQL on their own, and for anyone who needs to understand a query they did not write.

What it does:
- Shows the real rows after every step: FROM, JOIN, WHERE, GROUP BY, HAVING, window functions, SELECT, DISTINCT, ORDER BY, LIMIT.
- Uses a real SQLite database inside the browser. Queries and files are not sent to a server.
- Has ${L.CONCEPTS.length} short lessons, ${L.CHALLENGES.length} graded problems, 48 interview questions and ${GUIDES.length} written guides.
- Every SQL example in the guides is run when the page is built, so the results shown are real output.

What it does not do:
- It does not connect to your own MySQL, PostgreSQL or SQL Server database. You can load a CSV, SQL or SQLite file instead.
- It is not Microsoft Visual Studio or SQL Server Management Studio, and it is not related to them.
- Some features that exist in only one database are not supported.

## Tools

- [SQL visualizer](${SITE}/): write a query and watch each step change the rows
- [SQL Explainer](${SITE}/sql-explainer): paste a query and see what each part does
- [The Query Spellbook](${SITE}/sql-game): a short SQL game for beginners. Six rooms teach SELECT, WHERE, ORDER BY, GROUP BY, JOIN and IS NULL
- [Practice](${SITE}/#/practice): graded problems with instant feedback
- [Query builder](${SITE}/#/build): build a query by clicking
- [Data](${SITE}/#/data): the sample databases, or your own CSV file

## Reference

- [Learn SQL from the beginning](${SITE}/learn-sql): a path in six steps, from the first query to interview practice
- [SQL visuals](${SITE}/sql-visuals): 12 pictures of what each part of a query does to real rows. Free to reuse with a link
- [SQL concepts in plain English](${SITE}/sql-concepts): ${L.CONCEPTS.length} ideas, each with a common mistake, an example and its result
- [SQL practice problems with answers](${SITE}/sql-practice-problems): ${L.CHALLENGES.length} problems on five sample databases
- [SQL interview questions with answers](${SITE}/interview): 48 questions with model answers

## Guides

${list}

## About

- [About this site](${SITE}/about): who makes it and how the content is checked
- [Privacy](${SITE}/privacy)
`;
}
module.exports = { load, concepts, problems, interview, llms };
