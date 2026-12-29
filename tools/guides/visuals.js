/* The pictures on /sql-visuals (also shown in some guides), written to images/*.svg by tools/build-guides.js.
 * Every row, line and number comes from running the query on SQLite here, so a picture cannot disagree with its SQL.
 * Light card on purpose: people can drop the pictures into notes and slides. */
'use strict';
const { DatabaseSync } = require('node:sqlite');
const DATA = `
CREATE TABLE customers (id INTEGER, name TEXT);
INSERT INTO customers VALUES (1,'Asha'),(2,'Ben'),(3,'Chloe'),(4,'Dev');
CREATE TABLE orders (id INTEGER, customer_id INTEGER, item TEXT, amount INTEGER);
INSERT INTO orders VALUES (1,1,'Lamp',40),(2,1,'Rug',90),(3,2,'Mug',12),(4,3,'Desk',150),(5,3,'Lamp',40),(6,NULL,'Mug',12);
CREATE TABLE newsletter (name TEXT); INSERT INTO newsletter VALUES ('Asha'),('Ben');
CREATE TABLE buyers (name TEXT); INSERT INTO buyers VALUES ('Ben'),('Chloe');
`;
const db = new DatabaseSync(':memory:'); db.exec(DATA);
const run = sql => { const st = db.prepare(sql), cols = st.columns().map(c => c.name); if (new Set(cols).size < cols.length) throw new Error('two columns share a name, so one would hide the other: ' + sql); return { cols, rows: st.all().map(r => cols.map(c => r[c])) }; };
const col = sql => run(sql).rows.map(r => r[0]);

const INK = '#1b2235', MUTE = '#626c86', LINE = '#c6cde0', BLUE = '#4f46e5';
const TINT = ['#dfe3ff', '#ffe0cc', '#d3f1e1', '#ffeab3'], EDGE = ['#4f46e5', '#cc5520', '#12805c', '#a87400'];
const SANS = 'Inter, \'Segoe UI\', Helvetica, Arial, sans-serif', MONO = 'Consolas, \'Courier New\', monospace';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const RH = 34, text = (x, y, s, o = {}) => '<text x="' + x + '" y="' + y + '" font-size="' + (o.size || 18) + '" fill="' + (o.fill || INK) + '"' + (o.bold ? ' font-weight="700"' : '') + (o.mono ? ' font-family="' + MONO + '"' : '') + (o.end ? ' text-anchor="end"' : o.mid ? ' text-anchor="middle"' : '') + (o.pre ? ' xml:space="preserve"' : '') + '>' + esc(s) + '</text>';
const wide = s => String(s).length * 9.8;

/* one table.  row(i) may give { tint, edge, drop, note }, off = columns that fade */
function grid(x, y, title, d, o = {}) {
  const row = o.row || (() => ({})), off = o.off || [];
  const w = d.cols.map((c, j) => Math.max(wide(c) * 1.04, ...d.rows.map(r => wide(r[j] === null ? 'NULL' : r[j]))) + 26), W = w.reduce((a, b) => a + b, 0), H = RH * (d.rows.length + 1);
  let s = text(x, y - 11, title, { size: 16, fill: MUTE, bold: true }) + '<rect x="' + x + '" y="' + y + '" width="' + W + '" height="' + H + '" rx="8" fill="#fff" stroke="' + LINE + '" stroke-width="1.5"/>';
  let cx = x; d.cols.forEach((c, j) => { s += text(cx + 13, y + 23, c, { bold: true, fill: off.includes(c) ? '#8a92a8' : BLUE }); cx += w[j]; });
  d.rows.forEach((r, i) => {
    const ry = y + RH * (i + 1), k = row(i) || {}; let rx = x;
    s += '<path d="M' + x + ' ' + ry + 'h' + W + '" stroke="' + LINE + '"/>';
    if (k.tint) s += '<rect x="' + (x + 2) + '" y="' + (ry + 2) + '" width="' + (W - 4) + '" height="' + (RH - 4) + '" rx="5" fill="' + k.tint + '"/>';
    r.forEach((v, j) => { s += text(rx + 13, ry + 23, v === null ? 'NULL' : v, { fill: v === null ? '#b3261e' : k.drop || off.includes(d.cols[j]) ? '#8a92a8' : INK, bold: v === null }); rx += w[j]; });
    if (k.drop) s += '<path d="M' + (x + 8) + ' ' + (ry + RH / 2) + 'H' + (x + W - 8) + '" stroke="#8a92a8" stroke-width="1.6"/>';
    if (k.note) s += text(x + W + 12, ry + 23, k.note, { size: 16, fill: k.noteFill || MUTE, bold: true });
  });
  return { s, x, y, W, H, R: x + W, mid: i => y + RH * (i + 1) + RH / 2 };
}
const link = (x1, y1, x2, y2, c) => '<path d="M' + x1 + ' ' + y1 + 'C' + (x1 + x2) / 2 + ' ' + y1 + ' ' + (x1 + x2) / 2 + ' ' + y2 + ' ' + (x2 - 9) + ' ' + y2 + '" fill="none" stroke="' + c + '" stroke-width="2.4"/><path d="M' + (x2 - 11) + ' ' + (y2 - 6) + 'L' + (x2 - 1) + ' ' + y2 + 'L' + (x2 - 11) + ' ' + (y2 + 6) + 'z" fill="' + c + '"/>';
function card(title, sql, W, H, body, alt) {
  const lines = sql.split('\n');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + Math.round(W) + ' ' + Math.round(H) + '" width="' + Math.round(W) + '" height="' + Math.round(H) + '" role="img" font-family="' + SANS + '"><title>' + esc(alt) + '</title><rect width="100%" height="100%" rx="16" fill="#f3f5fc"/>' +
    text(28, 44, title, { size: 25, bold: true }) + lines.map((l, i) => text(28, 76 + i * 24, l, { mono: true, size: 18, fill: '#37308f', pre: true })).join('') + body + text(W - 28, H - 16, 'sqlvisualstudio.com', { size: 14, fill: MUTE, end: true }) + '</svg>\n';
}
const top = sql => 76 + (sql.split('\n').length - 1) * 24 + 56;
const T = t => run('SELECT * FROM ' + t);
/* one table in, one result out.  map: result row -> list of source row numbers */
function through(title, alt, sql, src, o) {
  const y = top(sql), out = run(sql), used = new Set(o.map.flat()), color = i => { const r = o.map.findIndex(m => m.includes(i)); return r < 0 ? -1 : o.group ? r % 4 : 0; };
  const A = grid(28, y, o.from || 'orders', src, { off: o.off, row: i => used.has(i) ? { tint: TINT[color(i)] } : { drop: true } });
  const B = grid(A.R + (o.gap || 120), y, 'Result', out, { row: i => ({ tint: TINT[o.group ? i % 4 : 0] }) });
  const lines = o.map.map((m, r) => m.map(i => link(A.R, A.mid(i), B.x, B.mid(r), EDGE[o.group ? r % 4 : 0])).join('')).join('');
  return { svg: card(title, sql, Math.max(B.R + 28, 28 + Math.max(...sql.split('\n').map(l => l.length)) * 10.4 + 20), y + Math.max(A.H, B.H) + 48, lines + A.s + B.s, alt), out };
}
const orders = run('SELECT id, item, amount FROM orders'), at = ids => ids.map(id => col('SELECT id FROM orders').indexOf(id));
const byItem = (extra = '') => run('SELECT group_concat(id) FROM orders GROUP BY item ' + extra).rows.map(r => at(String(r[0]).split(',').map(Number)));

function join(kind) {
  const left = kind === 'LEFT', sql = 'SELECT customers.name, orders.item\nFROM customers\n' + kind + ' JOIN orders ON orders.customer_id = customers.id';
  const y = top(sql), C = T('customers'), O = run('SELECT id, customer_id, item FROM orders'), pairs = run('SELECT customers.id AS c, orders.id AS o FROM customers ' + kind + ' JOIN orders ON orders.customer_id = customers.id').rows, out = run(sql);
  const ci = id => C.rows.findIndex(r => r[0] === id), oi = id => O.rows.findIndex(r => r[0] === id), usedC = new Set(pairs.map(p => p[0])), usedO = new Set(pairs.map(p => p[1]));
  const a = grid(28, y, 'customers', C, { row: i => usedC.has(C.rows[i][0]) ? { tint: TINT[i] } : { drop: true } });
  const b = grid(a.R + 84, y, 'orders', O, { row: i => usedO.has(O.rows[i][0]) ? { tint: TINT[ci(O.rows[i][1])] } : { drop: true } });
  const c = grid(b.R + 84, y, 'Result', out, { row: i => ({ tint: TINT[ci(pairs[i][0])] }) });
  const lines = pairs.map((p, r) => { const k = ci(p[0]), e = EDGE[k]; if (p[1] === null) { const yb = y + b.H + 16; return '<path d="M' + a.R + ' ' + a.mid(k) + 'C' + (a.R + 50) + ' ' + a.mid(k) + ' ' + (a.R + 34) + ' ' + yb + ' ' + (b.x + 10) + ' ' + yb + 'H' + (b.R - 10) + '" fill="none" stroke="' + e + '" stroke-width="2.4"/>' + link(b.R - 10, yb, c.x, c.mid(r), e); } return link(a.R, a.mid(k), b.x, b.mid(oi(p[1])), e) + link(b.R, b.mid(oi(p[1])), c.x, c.mid(r), e); }).join('');
  const alt = left ? 'LEFT JOIN picture: all 4 customers are in the result. Dev has no order, so the item is NULL.' : 'INNER JOIN picture: lines connect customers to their orders. Dev has no order and one order has no customer, so both are left out.';
  return { svg: card(kind + ' JOIN', sql, c.R + 28, y + Math.max(b.H + (left ? 24 : 0), c.H) + 48, lines + a.s + b.s + c.s, alt), alt };
}
function union() {
  const sql = 'SELECT name FROM newsletter\nUNION\nSELECT name FROM buyers', y = top(sql), A = T('newsletter'), B = T('buyers'), out = run(sql), all = run(sql.replace('UNION', 'UNION ALL'));
  const tint = n => ({ tint: TINT[out.rows.findIndex(r => r[0] === n)] }), edge = n => EDGE[out.rows.findIndex(r => r[0] === n)];
  const a = grid(28, y, 'newsletter', A, { row: i => tint(A.rows[i][0]) }), b = grid(28, y + a.H + 48, 'buyers', B, { row: i => tint(B.rows[i][0]) });
  const c = grid(270, y, 'UNION: ' + out.rows.length + ' rows', out, { row: i => tint(out.rows[i][0]) }), d = grid(500, y, 'UNION ALL: ' + all.rows.length + ' rows', all, { row: i => tint(all.rows[i][0]) });
  const lines = [[a, A], [b, B]].map(([g, t]) => t.rows.map((r, i) => link(g.R, g.mid(i), c.x, c.mid(out.rows.findIndex(x => x[0] === r[0])), edge(r[0]))).join('')).join('');
  return card('UNION and UNION ALL', sql, 700, b.y + b.H + 48, lines + a.s + b.s + c.s + d.s, 'UNION picture: Ben is in both lists. UNION shows Ben once, UNION ALL shows Ben twice.');
}
function windowPic() {
  const sql = 'SELECT id, item, amount,\n       SUM(amount) OVER (PARTITION BY item) AS item_total\nFROM orders ORDER BY id', y = top(sql), out = run(sql), items = col('SELECT item FROM orders GROUP BY item'), k = v => items.indexOf(v) % 4;
  const a = grid(28, y, 'orders', orders, { row: i => ({ tint: TINT[k(orders.rows[i][1])] }) }), b = grid(a.R + 100, y, 'Result: every row is still here', out, { row: i => ({ tint: TINT[k(out.rows[i][1])] }) });
  return card('Window function', sql, Math.max(b.R + 28, 640), y + b.H + 48, orders.rows.map((r, i) => link(a.R, a.mid(i), b.x, b.mid(i), EDGE[k(r[1])])).join('') + a.s + b.s, 'Window function picture: all 6 orders stay, and each one gets the total for its item. The two lamps both show 80.');
}
function nullPic() {
  const sql = 'SELECT * FROM orders WHERE customer_id <> 3', y = top(sql), src = run('SELECT id, customer_id, item FROM orders'), res = col('SELECT customer_id <> 3 FROM orders');
  const a = grid(28, y, 'orders', src, { row: i => res[i] === 1 ? { tint: TINT[2], note: 'true: kept', noteFill: '#12805c' } : res[i] === 0 ? { drop: true, note: 'false: dropped' } : { drop: true, note: 'unknown: dropped', noteFill: '#b3261e' } });
  return card('NULL in WHERE', sql, 580, y + a.H + 78, a.s + text(28, y + a.H + 32, 'To keep it, add: OR customer_id IS NULL', { size: 17, fill: INK }), 'NULL picture: the order with no customer is dropped, because comparing NULL with 3 is unknown, not true.');
}
function order() {
  const sql = "SELECT item, COUNT(*) AS sold\nFROM orders\nWHERE amount < 100\nGROUP BY item\nHAVING COUNT(*) > 1\nORDER BY item\nLIMIT 1", y = top(sql) - 6, n = q => run(q).rows.length;
  const f = 'SELECT item, COUNT(*) FROM orders WHERE amount < 100 GROUP BY item', h = f + ' HAVING COUNT(*) > 1';
  const steps = [['FROM', 'read the table', n('SELECT * FROM orders'), 'rows'], ['WHERE', 'drop rows', n('SELECT * FROM orders WHERE amount < 100'), 'rows'], ['GROUP BY', 'make piles', n(f), 'groups'], ['HAVING', 'drop piles', n(h), 'groups'], ['SELECT', 'pick the columns', n(h), 'rows'], ['ORDER BY', 'sort', n(h + ' ORDER BY item'), 'rows'], ['LIMIT', 'keep the first ones', n(sql), 'row']];
  const body = text(28, y - 8, 'The order it really runs in', { size: 16, fill: MUTE, bold: true }) + steps.map((s, i) => { const yy = y + 6 + i * 44; return '<circle cx="44" cy="' + (yy + 17) + '" r="15" fill="' + BLUE + '"/>' + text(44, yy + 23, i + 1, { fill: '#fff', bold: true, mid: true }) + text(72, yy + 23, s[0], { bold: true, fill: '#37308f' }) + text(178, yy + 23, s[1]) + '<rect x="350" y="' + (yy + 3) + '" width="' + s[2] * 38 + '" height="28" rx="6" fill="' + (s[3] === 'groups' ? TINT[3] : TINT[0]) + '" stroke="' + (s[3] === 'groups' ? EDGE[3] : EDGE[0]) + '"/>' + text(350 + s[2] * 38 + 12, yy + 23, s[2] + ' ' + s[3], { fill: MUTE }); }).join('');
  return card('The order SQL runs in', sql, 690, y + steps.length * 44 + 48, body, 'Order of execution picture: FROM reads 6 rows, WHERE leaves 5, GROUP BY makes 3 groups, HAVING leaves 2, then SELECT, ORDER BY and LIMIT, which leaves 1 row.');
}

const inner = join('INNER'), left = join('LEFT');
const A = {
  select: 'SELECT picture: only the item and amount columns are in the result. All 6 rows stay.',
  where: 'WHERE picture: 4 of 6 orders have an amount above 30 and are kept. The other 2 are crossed out.',
  order: 'ORDER BY and LIMIT picture: the orders are sorted from the largest amount down, and the first 3 are kept.',
  distinct: 'DISTINCT picture: 6 orders become 4 different items, because Lamp and Mug appear twice.',
  group: 'GROUP BY picture: 6 orders become 4 groups, one for each item, and COUNT gives the size of each group.',
  having: 'HAVING picture: of the 4 item groups, only Lamp and Mug have more than one order, so only they stay.'
};
const s1 = 'SELECT item, amount\nFROM orders', s2 = 'SELECT item, amount\nFROM orders\nWHERE amount > 30', s3 = 'SELECT item, amount\nFROM orders\nORDER BY amount DESC, id\nLIMIT 3', s4 = 'SELECT DISTINCT item\nFROM orders\nORDER BY item', s5 = 'SELECT item, COUNT(*) AS sold\nFROM orders\nGROUP BY item', s6 = s5 + '\nHAVING COUNT(*) > 1';
const ids = q => at(col(q)).map(i => [i]);
const VISUALS = [
  { id: 'order-of-execution', h: 'The order SQL runs in', svg: order(), say: 'You write SELECT first, but SQL starts with FROM. Each step passes its result on to the next one.', guide: 'sql-order-of-execution', gt: 'SQL order of execution' },
  { id: 'select', h: 'SELECT: choose the columns', svg: through('SELECT', A.select, s1, orders, { map: ids('SELECT id FROM orders'), off: ['id'] }).svg, say: 'SELECT decides which columns you see. It does not remove any rows.', guide: 'sql-select-where', gt: 'SELECT and WHERE' },
  { id: 'where', h: 'WHERE: choose the rows', svg: through('WHERE', A.where, s2, orders, { map: ids('SELECT id FROM orders WHERE amount > 30'), off: ['id'] }).svg, say: 'WHERE tests every row. Rows that pass go on, and the others are dropped.', guide: 'sql-select-where', gt: 'SELECT and WHERE' },
  { id: 'null', h: 'NULL: why a row can disappear', svg: nullPic(), say: 'NULL means the value is not known. Any comparison with it is also not known, so WHERE drops the row. That surprises almost everyone.', guide: 'sql-null', gt: 'NULL in SQL' },
  { id: 'order-by-limit', h: 'ORDER BY and LIMIT: sort, then cut', svg: through('ORDER BY and LIMIT', A.order, s3, orders, { map: ids('SELECT id FROM orders ORDER BY amount DESC, id LIMIT 3'), off: ['id'], gap: 150 }).svg, say: 'ORDER BY sorts the rows, and LIMIT keeps the first few. Without ORDER BY, you cannot be sure which rows LIMIT gives you.', guide: 'sql-select-where', gt: 'SELECT and WHERE, with sorting and limits' },
  { id: 'distinct', h: 'DISTINCT: each value once', svg: through('DISTINCT', A.distinct, s4, orders, { map: byItem('ORDER BY item'), group: true, off: ['id', 'amount'] }).svg, say: 'DISTINCT removes rows that are exact copies of each other in the result.', guide: 'sql-distinct-duplicates', gt: 'DISTINCT and duplicates' },
  { id: 'group-by', h: 'GROUP BY: make piles', svg: through('GROUP BY', A.group, s5, orders, { map: byItem(), group: true, off: ['id', 'amount'] }).svg, say: 'GROUP BY puts rows with the same value into one pile, and COUNT or SUM gives one answer for each pile.', guide: 'sql-group-by-having', gt: 'GROUP BY and HAVING' },
  { id: 'having', h: 'HAVING: choose the piles', svg: through('HAVING', A.having, s6, orders, { map: byItem('HAVING COUNT(*) > 1'), group: true, off: ['id', 'amount'] }).svg, say: 'WHERE tests single rows before grouping. HAVING tests whole groups after it.', guide: 'sql-group-by-having', gt: 'GROUP BY and HAVING' },
  { id: 'inner-join', h: 'INNER JOIN: only the matches', svg: inner.svg, say: 'INNER JOIN connects rows from two tables where the values match. Rows without a partner are left out, on both sides.', guide: 'sql-joins', gt: 'SQL JOINs' },
  { id: 'left-join', h: 'LEFT JOIN: keep everyone on the left', svg: left.svg, say: 'LEFT JOIN keeps every row from the first table. If there is no match, the missing part is filled with NULL.', guide: 'sql-joins', gt: 'SQL JOINs' },
  { id: 'union', h: 'UNION: stack two results', svg: union(), say: 'A join puts tables side by side. UNION puts one result under the other and removes copies. UNION ALL keeps the copies.', guide: 'sql-union-intersect-except', gt: 'UNION, INTERSECT and EXCEPT' },
  { id: 'window-function', h: 'Window functions: total without losing rows', svg: windowPic(), say: 'GROUP BY turns many rows into one. A window function keeps every row and writes the group total next to it.', guide: 'sql-window-functions', gt: 'SQL window functions' }
].map(v => Object.assign(v, { file: '/images/sql-' + v.id + '.svg', alt: /<title>([^<]*)/.exec(v.svg)[1], w: +/width="(\d+)"/.exec(v.svg)[1], ht: +/height="(\d+)" role/.exec(v.svg)[1] }));

const img = (v, lazy) => '<a class="shot" href="' + v.file + '"><img src="' + v.file + '" alt="' + v.alt + '" width="' + v.w + '" height="' + v.ht + '"' + (lazy ? ' loading="lazy"' : '') + (v.w > 600 ? ' class="big"' : '') + '></a>' + (v.w > 600 ? '<p class="swipe">Swipe the picture sideways to see all of it.</p>' : '');
const page = () => '<nav class="toc" aria-label="On this page"><b>On this page</b><ol>' + VISUALS.map(v => '<li><a href="#' + v.id + '">' + esc(v.h) + '</a></li>').join('') + '</ol></nav>\n' +
  '<p>All the pictures use the same small shop: 4 customers and 6 orders. A line shows where each row goes. A crossed-out row is dropped.</p>\n' +
  VISUALS.map((v, i) => '<section class="idea" id="' + v.id + '"><h2>' + esc(v.h) + '</h2>\n<p>' + esc(v.say) + '</p>\n' + img(v, i > 0) + '\n<p class="go"><a href="/guides/' + v.guide + '">Read the guide: ' + esc(v.gt) + '</a></p></section>').join('\n') +
  '\n<h2 id="your-query">Make a picture of your own query</h2>\n<p>These pictures show one small example each. To see your own query move step by step, paste it into the <a href="/">SQL visualizer</a>. To have each part explained, use the <a href="/sql-explainer">SQL explainer</a>.</p>\n' +
  '<h2 id="use-them">Can I use these pictures?</h2>\n<p>Yes. You can use them for free in notes, slides, lessons and blog posts. Please add a link to this page, so that your readers can find the rest. Open a picture to save it.</p>\n';
/* which guides show which picture near the top */
const IN_GUIDE = { 'sql-joins': ['inner-join', 'left-join'], 'sql-group-by-having': ['group-by'], 'sql-order-of-execution': ['order-of-execution'], 'sql-window-functions': ['window-function'], 'sql-union-intersect-except': ['union'], 'sql-null': ['null'], 'sql-distinct-duplicates': ['distinct'] };
const forGuide = slug => (IN_GUIDE[slug] || []).map(id => VISUALS.find(v => v.id === id));
const guideHtml = slug => { const vs = forGuide(slug); return vs.length ? '<div class="shots" id="in-a-picture">' + vs.map(v => img(v, true)).join('\n') + '<p class="cap">A small example in ' + (vs.length === 1 ? 'a picture' : 'pictures') + '. See <a href="/sql-visuals">all 12 SQL visuals</a>.</p></div>\n' : ''; };
module.exports = { VISUALS, page, forGuide, guideHtml };
