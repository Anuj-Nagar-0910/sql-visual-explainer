/* Words and page details for /sql-explainer. The page itself is made from index.html by tools/build-guides.js,
 * so it opens the same Visualize tool with this text around it.
 * The numbers in the worked example are real: run EXAMPLE on the HR sample database to check them. */
'use strict';
const title = 'SQL Explainer: See What a Query Does, Step by Step';
const h1 = 'SQL Explainer';
const desc = 'Free SQL explainer for beginners. Paste a query and see what each clause does, in the order it runs, with the rows it keeps and drops. No sign-up.';

const EXAMPLE = 'SELECT dept_id, COUNT(*) AS people\nFROM employees\nWHERE salary > 60000\nGROUP BY dept_id\nHAVING COUNT(*) > 1\nORDER BY people DESC;';

const FAQ = [
  ['Can I use my own query?', 'Yes. Paste it in the box and press Explain query. If your tables are not loaded here, you still get every step explained, without the rows. To see the rows too, add your own data on the Data screen.'],
  ['Is my SQL sent anywhere?', 'No. The query is read and run inside your browser by a real SQLite database.'],
  ['Is this the same as the EXPLAIN command?', 'No. EXPLAIN shows how a database plans to find the rows, which helps with slow queries. This page shows what the query means.'],
  ['Does it work with MySQL, PostgreSQL or SQL Server?', 'The usual SELECT queries work, because they look the same in every database. Some words that only one database uses are changed to the SQLite way before the query runs, and a few are not supported.']
];

function head(SITE, esc) {
  const url = SITE + '/sql-explainer', t = esc(title), d = esc(desc);
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: h1, item: url }] };
  return [
    '<title>' + t + '</title>',
    '<meta name="description" content="' + d + '">',
    '<meta name="robots" content="index, follow">',
    '<meta name="theme-color" content="#0b0f19">',
    '<link rel="canonical" href="' + url + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:site_name" content="SQL Visual Studio">',
    '<meta property="og:title" content="' + t + '">',
    '<meta property="og:description" content="' + d + '">',
    '<meta property="og:image" content="' + SITE + '/og-preview.png">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + t + '">',
    '<meta name="twitter:description" content="' + d + '">',
    '<meta name="twitter:image" content="' + SITE + '/og-preview.png">',
    '<script type="application/ld+json">' + JSON.stringify(faq) + '</script>',
    '<script type="application/ld+json">' + JSON.stringify(crumbs) + '</script>'
  ].join('\n  ');
}

function copy(esc) {
  return `<main id="seo" class="seo">
    <p class="seo-brand"><img src="favicon.svg" alt="" width="40" height="40"> <strong>SQL Visual Studio</strong> <span>the SQL Visual Explainer</span></p>
    <h1>${h1}</h1>
    <p>Paste a query. See what each part does, in the order it runs.</p>
    <noscript><p class="seo-note">Please turn on JavaScript to use the explainer.</p></noscript>
  </main>
  <!-- Stays under the tool. -->
  <section id="svs-copy" class="svs-copy" aria-label="About the SQL explainer">
    <h2>What is a SQL explainer?</h2>
    <p>A SQL explainer tells you what a query does, so you do not have to work it out alone. Most explainers give you a paragraph of text. This one also shows the rows: which ones are kept, which are dropped, and what the table looks like after every step.</p>
    <h2>Why the steps are not in the order you wrote them</h2>
    <p>You write SELECT first, but the database starts with FROM. It filters rows with WHERE, makes groups, and only then picks the columns. Seeing that order explains many beginner errors, such as why WHERE cannot use a name you made in SELECT. The guide to <a href="/guides/sql-order-of-execution">SQL order of execution</a> goes through it slowly.</p>
    <h2>An example: a query explained in plain English</h2>
    <pre><code>${esc(EXAMPLE)}</code></pre>
    <ol>
      <li><b>FROM</b> reads the employees table: 12 rows.</li>
      <li><b>WHERE</b> keeps people who earn more than 60000: 9 rows are left. One person has no salary saved (NULL), so that row is dropped too.</li>
      <li><b>GROUP BY</b> puts those 9 people into one group per department: 3 groups.</li>
      <li><b>HAVING</b> keeps groups with more than one person: 2 groups.</li>
      <li><b>SELECT</b> shows the department number and the count for each group.</li>
      <li><b>ORDER BY</b> puts the biggest group first. Here both groups have 4 people.</li>
    </ol>
    <p>In one sentence: which departments have more than one person earning over 60000, and how many?</p>
    <h2>How to read a query you did not write</h2>
    <ol>
      <li>Find FROM and the JOINs. They tell you which tables are used.</li>
      <li>Read WHERE. It tells you which rows matter.</li>
      <li>Look for GROUP BY. If it is there, each result row is a group, not a single record.</li>
      <li>Read SELECT last. It is only the list of what to show.</li>
    </ol>
    <h2>Questions</h2>
    ${FAQ.map(([q, a]) => '<h3>' + esc(q) + '</h3><p>' + esc(a).replace('Data screen', '<a href="./#/data">Data screen</a>') + '</p>').join('\n    ')}
    <p>Want to write queries as well as read them? Try the <a href="./#/practice">260 practice challenges</a>, the <a href="/learn-sql">beginner path</a>, the <a href="/sql-visuals">SQL pictures</a> or the <a href="./">main SQL Visual Studio page</a>.</p>
  </section>`;
}
module.exports = { title, h1, desc, head, copy, EXAMPLE };
