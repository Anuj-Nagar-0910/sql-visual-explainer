/* Content for the beginner guides. Inline markup: {{code}}  **bold**  [text](url)
 * Block types: h2 h3 p ul ol note warn tip table tables sql code reads faq ad  (see tools/build-guides.js)
 * A sql block can carry pick: { table, cols, where }, which draws the table with the kept columns and rows marked.
 * A reads block draws which rows a full table scan or an index search has to read.
 * Every {t:'sql'} block is executed on SQLite while building, so the result tables are the true output. */
'use strict';

const SHOP_SQL = `
CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT, email TEXT);
INSERT INTO customers VALUES
 (1,'Asha','Delhi','asha@example.com'),
 (2,'Ben','Leeds','ben@example.com'),
 (3,'Chen','Austin',NULL),
 (4,'Dara','Delhi','dara@example.com'),
 (5,'Eli',NULL,NULL);
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(customer_id), order_date TEXT, amount REAL, status TEXT);
INSERT INTO orders VALUES
 (101,1,'2026-01-05',120,'paid'),
 (102,1,'2026-02-11',80,'paid'),
 (103,2,'2026-02-14',45.5,'refunded'),
 (104,3,'2026-03-02',200,'paid'),
 (105,4,'2026-03-09',60,'pending'),
 (106,2,'2026-03-20',95,'paid'),
 (107,1,'2026-03-28',NULL,'pending');
`;

/* A small made-up staff table, used only by the CTE guide's org-chart examples (passed as a block's setup). */
const STAFF_SQL = `
CREATE TABLE staff (staff_id INTEGER PRIMARY KEY, name TEXT, role TEXT, manager_id INTEGER);
INSERT INTO staff VALUES
 (1,'Maya','Owner',NULL),
 (2,'Ravi','Shop manager',1),
 (3,'Lena','Online lead',1),
 (4,'Tom','Sales assistant',2),
 (5,'Priya','Sales assistant',2),
 (6,'Sam','Web developer',3);
`;

/* Made-up newsletter sign-ups with repeats (exact, different capitals, a trailing space). Used by the duplicates guide. */
const SIGNUPS_SQL = `
CREATE TABLE signups (signup_id INTEGER PRIMARY KEY, email TEXT, signed_up TEXT);
INSERT INTO signups VALUES
 (1,'asha@example.com','2026-01-03'),
 (2,'ben@example.com','2026-01-04'),
 (3,'asha@example.com','2026-01-09'),
 (4,'chen@example.com','2026-01-11'),
 (5,'Ben@Example.com','2026-01-15'),
 (6,'dara@example.com','2026-01-20'),
 (7,'asha@example.com','2026-02-02'),
 (8,'dara@example.com ','2026-02-05');
`;

/* A messy, made-up contacts list for the string functions guide. The phone numbers use ranges set aside for fiction. */
const CONTACTS_SQL = `
CREATE TABLE contacts (contact_id INTEGER PRIMARY KEY, full_name TEXT, phone TEXT);
INSERT INTO contacts VALUES
 (1,'  maya rao ','+44 20 7946 0001'),
 (2,'RAVI KUMAR','0113 496 0000'),
 (3,'lena Ortiz','(512) 555-0123');
`;

/* 100,000 made-up website visits over 1,000 customers (customer 7 has 100), built with a recursive CTE.
 * Used by the indexes guide to show a scan against an index search on a table of some size. */
const VISITS_SQL = `
CREATE TABLE visits (visit_id INTEGER PRIMARY KEY, customer_id INTEGER, page TEXT);
WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 100000)
INSERT INTO visits SELECT x, x % 1000, '/page/' || (x % 50) FROM n;
`;

/* Loads a CSV from the repo the way the sqlite3 command-line tool's ".import --csv" does when the table does
 * not exist yet: column names from the first line, every value stored as TEXT. Used by the install guide. */
function csvAsImported(table, file) {
  const text = require('fs').readFileSync(require('path').join(__dirname, '..', '..', file), 'utf8').trim();
  const rows = text.split(/\r?\n/).map(line => {
    const out = []; let cur = '', q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === ',' && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  });
  const lit = s => "'" + s.replace(/'/g, "''") + "'";
  return 'CREATE TABLE ' + table + ' (' + rows[0].map(c => '"' + c + '" TEXT').join(', ') + ');\n' +
    'INSERT INTO ' + table + ' VALUES\n' + rows.slice(1).map(r => '(' + r.map(lit).join(',') + ')').join(',\n') + ';';
}
/* Loads a CSV the way the Data screen in SQL Visual Studio does (js/pages.js, csvToSql): column names are trimmed
 * and lower-cased with other characters turned into _, a column becomes INTEGER if every filled value is a whole
 * number, REAL if every filled value is a number, otherwise TEXT, and empty fields become NULL. Used by the CSV guide. */
function csvAsDataScreen(table, file) {
  const text = require('fs').readFileSync(require('path').join(__dirname, '..', '..', file), 'utf8').trim();
  const rows = text.split(/\r?\n/).map(line => {
    const out = []; let cur = '', q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === ',' && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  });
  const head = rows[0].map((h, i) => (h.trim().replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1') || 'col' + (i + 1)).toLowerCase());
  const body = rows.slice(1);
  const types = head.map((_, ci) => {
    const vals = body.map(r => r[ci]).filter(v => v != null && v !== '');
    if (vals.length && vals.every(v => /^-?\d+$/.test(v))) return 'INTEGER';
    if (vals.length && vals.every(v => /^-?\d*\.?\d+(e-?\d+)?$/i.test(v))) return 'REAL';
    return 'TEXT';
  });
  const lit = (v, t) => (v == null || v === '') ? 'NULL' : (t === 'TEXT' ? "'" + v.replace(/'/g, "''") + "'" : String(Number(v)));
  return 'CREATE TABLE ' + table + ' (' + head.map((h, i) => h + ' ' + types[i]).join(', ') + ');\n' +
    'INSERT INTO ' + table + ' VALUES\n' + body.map(r => '(' + head.map((_, ci) => lit(r[ci], types[ci])).join(', ') + ')').join(',\n') + ';';
}

const SALES_CSV_SQL = csvAsImported('sales', 'examples/sample-sales.csv');
const SALES_TYPED_SQL = csvAsDataScreen('sample_sales', 'examples/sample-sales.csv');
/* The clean-up step of the CSV guide, shown on the page and reused as setup by the later examples, so they cannot drift apart. */
const SALES_CLEAN_SQL = `
UPDATE sample_sales
SET region = 'East'
WHERE region IS NULL AND city = 'Kolkata';

CREATE VIEW sales AS
SELECT order_id, order_date, customer, region, city, product, category, quantity, unit_price,
       COALESCE(discount, 0) AS discount,
       quantity * unit_price * (1 - COALESCE(discount, 0)) AS revenue
FROM sample_sales
WHERE status IN ('delivered', 'shipped');
`;

/* A second small list used by the set operations guide: people who signed up to the shop's mailing list. */
const SUBSCRIBERS_SQL = `
CREATE TABLE subscribers (name TEXT, email TEXT);
INSERT INTO subscribers VALUES
 ('Asha','asha@example.com'),
 ('Ben','ben@example.com'),
 ('Fay','fay@example.com'),
 ('Gus','gus@example.com');
`;

/* Two of the sample databases built into SQL Visual Studio (js/data/datasets.js), used by the top N per group guide.
 * Taken from the app's own file, so a reader who pastes a query into Visualize gets exactly the rows shown. */
const SAMPLE_DATASETS = require('../../js/data/datasets.js').DATASETS;
const HR_SQL = SAMPLE_DATASETS.hr.sql;
const FINTECH_SQL = SAMPLE_DATASETS.fintech.sql;

const GUIDES = [
/* ------------------------------------------------------------------ 1 */
{
  slug: 'what-is-sql',
  updated: '2026-12-29',
  short: 'What is SQL?',
  title: 'What Is SQL? A Beginner\'s Guide · SQL Visual Studio',
  h1: 'What is SQL? A plain-English guide for beginners',
  desc: 'SQL is the language for asking questions of a database. Learn what tables, rows and columns are, what SELECT does, and run your first query.',
  card: 'Tables, rows, columns and your very first query.',
  lede: 'SQL (Structured Query Language, said "sequel" or "S-Q-L") is the standard language for working with data stored in tables. If you have ever filtered or sorted a spreadsheet, you already understand the idea. SQL is how you do it when there are too many rows to scroll through.',
  related: ['sql-select-where', 'sql-joins', 'sql-group-by-having'],
  cta: { h: 'Run your first query now', p: 'SQL Visual Studio runs a real SQLite database inside your browser tab, so you can try everything in this guide without installing anything. Open **Visualize**, press **Watch it run**, and see each step of a query happen.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/learn', label2: 'Browse the 51 lessons' },
  blocks: [
    { t: 'h2', x: 'Databases, tables, rows and columns' },
    { t: 'p', x: 'A **database** is an organised collection of data. In the most common kind, a **relational database**, the data lives in **tables**. A table looks like a spreadsheet sheet: each **column** holds one kind of fact (a name, a city, a date) and each **row** is one thing described by those facts (one customer, one order).' },
    { t: 'p', x: 'Here is a small table called {{customers}}. We will use it, and a second table called {{orders}}, in all of these guides. The data is made up.' },
    { t: 'tables', x: ['customers'] },
    { t: 'p', x: 'Notice three things. Every row has a {{customer_id}}, a number that is different for every customer. That is the **primary key**, and it lets other tables point at exactly one customer. Some cells say {{NULL}}, which means "no value is recorded". And the table has no particular order: a table is a set of rows, not a list.' },

    { t: 'h2', x: 'What SQL does' },
    { t: 'p', x: 'SQL is **declarative**. You describe the result you want, and the database works out the steps. You never write a loop over the rows. You write something like "give me the names of customers in Delhi" and the database decides how to find them.' },
    { t: 'p', x: 'Most SQL you will write falls into a few jobs:' },
    { t: 'ul', x: [
      '**Reading data** with {{SELECT}}. This is by far the most common, and the focus of these guides.',
      '**Adding data** with {{INSERT}}.',
      '**Changing data** with {{UPDATE}}.',
      '**Removing data** with {{DELETE}}.',
      '**Defining the structure** (creating or changing tables) with statements such as {{CREATE TABLE}}.'
    ] },
    { t: 'note', x: 'Analysts, developers, testers, data scientists and product managers all read data with {{SELECT}}. You can get a long way without ever changing a single row.' },

    { t: 'h2', x: 'Your first query' },
    { t: 'p', x: 'A query is a question. This one asks for two columns from the {{customers}} table:' },
    { t: 'sql', sql: 'SELECT name, city\nFROM customers;', expectRows: 5, pick: { table: 'customers', cols: ['name', 'city'] } },
    { t: 'p', x: 'Read it like a sentence: **select** these columns **from** that table. {{FROM}} names the table to read. {{SELECT}} lists the columns you want back, so {{customer_id}} and {{email}} are left out of the result. They are still in the table; you just did not ask for them. The semicolon marks the end of the statement.' },
    { t: 'p', x: 'To get every column, use a star:' },
    { t: 'sql', sql: 'SELECT *\nFROM customers;', expectRows: 5 },
    { t: 'p', x: '{{SELECT *}} is handy for looking around. When you write queries other people will rely on, name the columns you need instead. It is clearer and it keeps the result small.' },

    { t: 'h2', x: 'Filtering and sorting in one step' },
    { t: 'p', x: 'Add {{WHERE}} to keep only the rows that match a condition, and {{ORDER BY}} to sort what is left:' },
    { t: 'sql', sql: "SELECT name, email\nFROM customers\nWHERE city = 'Delhi'\nORDER BY name;", expectRows: 2, pick: { table: 'customers', cols: ['name', 'email'], where: "city = 'Delhi'" } },
    { t: 'p', x: 'Two people are in Delhi, so two rows stay. Eli has no city recorded, so the answer for Eli is "unknown", and only rows that are definitely true are kept. Notice that {{city}} was used to choose the rows but is not in the result, because it is not listed after {{SELECT}}.' },
    { t: 'p', x: 'Text values go in **single quotes**, so Delhi is written {{\'Delhi\'}}. Column and table names do not take quotes. The next guide, [SQL SELECT and WHERE explained](/guides/sql-select-where), goes through filtering in detail.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'SQL, MySQL, PostgreSQL and SQLite: what is the difference?' },
    { t: 'p', x: '**SQL** is the language. **MySQL**, **PostgreSQL**, **SQLite**, **SQL Server** and **Oracle** are database programs that understand it. They all share the same core: {{SELECT}}, {{WHERE}}, {{JOIN}}, {{GROUP BY}} and so on work the same way in each. They differ in the details, such as the names of date functions, how text is joined together, and how {{LIMIT}} is written. Those differences are called **dialects**. [Where did SQL come from?](/guides/history-of-sql) tells the story of how that happened, and [which database to learn first](/guides/which-database-should-i-learn) compares the four most common ones.' },
    { t: 'p', x: 'SQL Visual Studio (also called SQL Visual Explainer) uses SQLite, a small database that runs inside your browser. What you learn on it carries over to the others. Whenever a behaviour differs between databases, the guides say so. For a one-page summary of everything, keep the [SQL cheat sheet](/guides/sql-cheat-sheet) handy.' },

    { t: 'h2', x: 'Mistakes beginners make in the first week' },
    { t: 'ul', x: [
      '**Using double quotes for text.** Use single quotes for text values. Double quotes are for names of tables and columns in standard SQL.',
      '**Forgetting that a table has no built-in order.** If order matters, say so with {{ORDER BY}}.',
      '**Writing {{= NULL}}.** Missing values need {{IS NULL}}. The [guide to NULL](/guides/sql-null) explains why.',
      '**Expecting the query to run top to bottom.** SQL runs its clauses in a different order from how you write them. See [the order SQL runs your query](/guides/sql-order-of-execution).'
    ] },

    { t: 'faq', x: [
      ['Is SQL a programming language?', 'It is a language for programming a database, but not a general-purpose one like Python or JavaScript. You describe the data you want rather than the steps to get it. Many people call it a query language.'],
      ['Do I need to install anything to learn SQL?', 'No. You can practise in your browser here. For real projects you would later install or connect to a database such as PostgreSQL, MySQL or SQLite, but the SQL you write is mostly the same. When you are ready, [installing SQLite](/guides/install-sqlite) takes a few minutes.'],
      ['Is SQL case sensitive?', 'Keywords such as {{SELECT}} and {{from}} are not case sensitive. Writing them in capitals is a convention that makes queries easier to read. Whether the text you compare is case sensitive depends on the database: in SQLite, {{\'Delhi\' = \'delhi\'}} is false, while MySQL treats them as equal by default.'],
      ['How long does it take to learn SQL?', 'Reading data with {{SELECT}}, {{WHERE}} and {{ORDER BY}} can be picked up in a few short sessions. Joins and grouping take longer because they need practice before they feel natural, which is why this site has hundreds of exercises.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 2 */
{
  slug: 'sql-select-where',
  updated: '2026-12-29',
  short: 'SELECT and WHERE',
  title: 'SQL SELECT and WHERE Explained · SQL Visual Studio',
  h1: 'SQL SELECT and WHERE explained with examples',
  desc: 'How to pick columns with SELECT and filter rows with WHERE, AND, OR, IN, BETWEEN and LIKE, with real queries and their output, plus the mistakes beginners make.',
  card: 'Choose columns, filter rows, sort and limit results.',
  lede: '{{SELECT}} chooses which columns you see. {{WHERE}} chooses which rows you see. Almost every SQL query you will ever write is built from these two, so it is worth getting them completely comfortable.',
  related: ['what-is-sql', 'sql-null', 'sql-order-of-execution'],
  cta: { h: 'Practise filtering with live feedback', p: 'The **Practice** screen has graded challenges that start with exactly this: picking columns and filtering rows. Each one checks your answer against the expected result.', href: '/#/practice', label: 'Open Practice', href2: '/#/visualize', label2: 'Watch a WHERE run in Visualize' },
  blocks: [
    { t: 'p', x: 'The examples use two small tables, {{customers}} and {{orders}}. Here is {{orders}}; you saw {{customers}} in [the first guide](/guides/what-is-sql).' },
    { t: 'tables', x: ['orders'] },

    { t: 'h2', x: 'SELECT: choosing columns' },
    { t: 'p', x: 'List the columns after {{SELECT}}, separated by commas. The result has only those columns, in the order you wrote them.' },
    { t: 'sql', sql: 'SELECT order_id, status, amount\nFROM orders;', expectRows: 7, pick: { table: 'orders', cols: ['order_id', 'status', 'amount'] } },
    { t: 'p', x: 'The table has five columns and you asked for three, so {{customer_id}} and {{order_date}} are not in the result. All seven rows are still there: {{SELECT}} on its own never removes rows.' },
    { t: 'p', x: 'You can rename a column in the result with {{AS}}. This is called an **alias**, and it changes only the heading, not the table:' },
    { t: 'sql', sql: 'SELECT order_id, amount AS order_total\nFROM orders;', expectRows: 7 },
    { t: 'p', x: 'You can also calculate new columns. Here each amount is shown with a 10% discount:' },
    { t: 'sql', sql: 'SELECT order_id, amount, amount * 0.9 AS discounted\nFROM orders;', expectRows: 7 },
    { t: 'p', x: 'Order 107 has no amount ({{NULL}}), and any arithmetic with {{NULL}} gives {{NULL}}. That is not a bug. See the [guide to NULL](/guides/sql-null).' },

    { t: 'h2', x: 'WHERE: choosing rows' },
    { t: 'p', x: '{{WHERE}} is followed by a condition. The database keeps only the rows for which the condition is true.' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nWHERE amount > 90;', expectRows: 3, pick: { table: 'orders', cols: ['order_id', 'amount'], where: 'amount > 90' } },
    { t: 'p', x: 'The database tests every row. Three are above 90. Order 107 has no amount, so "is it above 90?" has no answer. That counts as unknown, not true, and the row is dropped with the others.' },
    { t: 'p', x: 'The comparison operators are {{=}}, {{<>}} (not equal, also written {{!=}} in most databases), {{<}}, {{<=}}, {{>}} and {{>=}}. Note that SQL uses a single {{=}} for "equals", not two.' },
    { t: 'p', x: 'Text and dates are compared the same way. Text goes in single quotes:' },
    { t: 'sql', sql: "SELECT order_id, status\nFROM orders\nWHERE status = 'paid';", expectRows: 4 },

    { t: 'h2', x: 'Combining conditions with AND, OR and NOT' },
    { t: 'p', x: '{{AND}} requires both conditions. {{OR}} requires at least one. {{NOT}} reverses a condition.' },
    { t: 'sql', sql: "SELECT order_id, status, amount\nFROM orders\nWHERE status = 'paid' AND amount >= 100;", expectRows: 2 },
    { t: 'p', x: 'Four orders are paid, but only 101 (120) and 104 (200) are also 100 or more.' },
    { t: 'warn', title: 'AND binds tighter than OR', x: ['When you mix {{AND}} and {{OR}}, SQL works out the {{AND}} parts first, like multiplication before addition. Always add brackets so the meaning is obvious. These two queries differ only by brackets, and they return different rows:'] },
    { t: 'sql', cap: 'Without brackets: pending, OR (refunded AND over 50)', sql: "SELECT order_id, status, amount\nFROM orders\nWHERE status = 'pending'\n   OR status = 'refunded' AND amount > 50;", expectRows: 2 },
    { t: 'sql', cap: 'With brackets: (pending OR refunded) AND over 50', sql: "SELECT order_id, status, amount\nFROM orders\nWHERE (status = 'pending' OR status = 'refunded')\n  AND amount > 50;", expectRows: 1 },
    { t: 'p', x: 'In the first query, every pending order is kept whatever its amount, so 107 gets in with no amount at all. The "over 50" test applies only to refunded orders, and order 103 (45.5) fails it. In the second query, the "over 50" test applies to both, so 107 (no amount) and 103 (45.5) are dropped and only 105 is left.' },

    { t: 'h2', x: 'IN, BETWEEN and LIKE' },
    { t: 'p', x: 'Three shortcuts make filters shorter and easier to read.' },
    { t: 'h3', x: 'IN: match any value from a list' },
    { t: 'sql', sql: "SELECT order_id, status\nFROM orders\nWHERE status IN ('paid', 'refunded');", expectRows: 5 },
    { t: 'p', x: 'This is a shorter way to write {{status = \'paid\' OR status = \'refunded\'}}. The two pending orders are left out.' },
    { t: 'h3', x: 'BETWEEN: a range, including both ends' },
    { t: 'sql', sql: "SELECT order_id, order_date\nFROM orders\nWHERE order_date BETWEEN '2026-02-01' AND '2026-02-28';", expectRows: 2 },
    { t: 'p', x: 'Two orders fall in February. An order on 1 February or on 28 February would be kept too, because both ends count.' },
    { t: 'p', x: 'Dates written as {{\'YYYY-MM-DD\'}} sort and compare correctly, which is one reason that format is recommended. The [date functions guide](/guides/sql-date-functions) goes further, including a trap with {{BETWEEN}} and times.' },
    { t: 'h3', x: 'LIKE: match a pattern in text' },
    { t: 'p', x: 'In a {{LIKE}} pattern, {{%}} stands for any run of characters (including none) and {{_}} for exactly one character. The [string functions guide](/guides/sql-string-functions) has more ways to search and change text.' },
    { t: 'sql', sql: "SELECT name\nFROM customers\nWHERE name LIKE '%a';", expectRows: 2 },
    { t: 'p', x: '{{\'%a\'}} means "anything, then an a at the very end". Asha and Dara end in a. Ben, Chen and Eli do not.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'ORDER BY and LIMIT: sorting and cutting the result' },
    { t: 'p', x: 'Without {{ORDER BY}}, the database may return rows in any order, and that order can change. Add {{ORDER BY}} whenever order matters. {{DESC}} means largest first. {{LIMIT}} keeps only the first few rows.' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nORDER BY amount DESC\nLIMIT 3;', expectRows: 3 },
    { t: 'p', x: 'All seven orders are sorted first: 200, 120, 95, 80, 60, 45.5, then the one with no amount. {{LIMIT 3}} then keeps the first three and drops the other four.' },
    { t: 'note', x: '{{LIMIT}} works in SQLite, PostgreSQL and MySQL. SQL Server writes {{SELECT TOP 3 ...}} and Oracle uses {{FETCH FIRST 3 ROWS ONLY}}.' },

    { t: 'h2', x: 'Common mistakes with SELECT and WHERE' },
    { t: 'ul', x: [
      '**Double quotes around text.** {{WHERE status = "paid"}} may work in some databases by accident and fails in others. Use single quotes.',
      '**Forgetting brackets around {{OR}}.** See the two queries above.',
      '**Comparing with NULL using {{=}}.** {{WHERE amount = NULL}} never matches anything. Use {{WHERE amount IS NULL}}.',
      '**Using a column alias in {{WHERE}}.** The alias does not exist yet when {{WHERE}} runs. See [the order SQL runs your query](/guides/sql-order-of-execution).',
      '**Filtering with {{WHERE}} on an aggregate such as {{COUNT(*) > 1}}.** That belongs in {{HAVING}}, covered in [GROUP BY and HAVING](/guides/sql-group-by-having).'
    ] },

    { t: 'faq', x: [
      ['What is the difference between SELECT and WHERE?', '{{SELECT}} chooses columns. {{WHERE}} chooses rows. A query can use both: {{SELECT name FROM customers WHERE city = \'Delhi\'}} returns only the name column, and only for customers in Delhi.'],
      ['Can I use SELECT without WHERE?', 'Yes. Without {{WHERE}}, the query returns every row in the table.'],
      ['Is WHERE case sensitive?', 'The keyword is not. The text you compare may be, depending on the database. In SQLite {{=}} on text is case sensitive, while {{LIKE}} ignores case for plain English letters.'],
      ['How do I filter on two conditions?', 'Join them with {{AND}} (both must be true) or {{OR}} (either may be true), and use brackets when you mix the two.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 3 */
{
  slug: 'sql-joins',
  updated: '2026-12-29',
  short: 'SQL JOINs',
  title: 'SQL JOINs Explained: INNER vs LEFT · SQL Visual Studio',
  h1: 'SQL JOINs explained: INNER JOIN and LEFT JOIN with examples',
  desc: 'SQL JOINs combine tables. See INNER JOIN vs LEFT JOIN with real output, how to find rows with no match, and the ON vs WHERE mistake that drops rows.',
  card: 'Combine tables with INNER and LEFT JOIN, and avoid the classic traps.',
  lede: 'Real data is split across tables so that nothing is stored twice. A **join** puts the pieces back together for one query. Once joins make sense, most of SQL does.',
  related: ['sql-group-by-having', 'sql-null', 'sql-order-of-execution'],
  cta: { h: 'See a join happen row by row', p: 'Joins are much easier to understand when you can watch them. In **Visualize**, step through a join and see exactly which rows match, which are dropped and which are kept.', href: '/#/visualize', label: 'Watch a JOIN run', href2: '/#/data', label2: 'See the tables as an ER diagram' },
  blocks: [
    { t: 'h2', x: 'Why we need joins' },
    { t: 'p', x: 'Our shop keeps customers and orders in separate tables. An order does not repeat the customer\'s name and city; it stores only a {{customer_id}}. That number is a **[foreign key](/guides/sql-primary-foreign-keys)**: it points to a row in {{customers}}. If a customer moves city, we change one row instead of hunting through every order.' },
    { t: 'tables', x: ['customers', 'orders'] },
    { t: 'p', x: 'To show an order next to the name of the person who placed it, we join the tables on the matching id.' },

    { t: 'h2', x: 'INNER JOIN: only the rows that match' },
    { t: 'sql', sql: 'SELECT c.name, o.order_id, o.amount\nFROM customers AS c\nINNER JOIN orders AS o\n  ON o.customer_id = c.customer_id\nORDER BY o.order_id;', expectRows: 7 },
    { t: 'p', x: 'Reading it step by step:' },
    { t: 'ul', x: [
      '{{FROM customers AS c}} starts with the customers table. {{c}} is a short alias so we can write {{c.name}} instead of {{customers.name}}.',
      '{{INNER JOIN orders AS o}} brings in the orders table.',
      '{{ON o.customer_id = c.customer_id}} is the matching rule: pair each order with the customer whose id equals the order\'s {{customer_id}}.',
      'Prefix each column with its table alias so there is never any doubt which table it came from.'
    ] },
    { t: 'p', x: 'Seven orders gave seven rows. Notice who is missing: **Eli** has no orders, so there is no match for Eli, and an inner join leaves Eli out. That is exactly what "inner" means: keep only rows with a partner on both sides.' },

    { t: 'h2', x: 'LEFT JOIN: keep everything from the left table' },
    { t: 'p', x: 'A {{LEFT JOIN}} keeps **every** row of the left table (the one written before the word JOIN). When there is no match on the right, the right-hand columns are filled with {{NULL}}.' },
    { t: 'sql', sql: 'SELECT c.name, o.order_id\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.customer_id\nORDER BY c.customer_id, o.order_id;', expectRows: 8 },
    { t: 'p', x: 'Eli now appears, with {{NULL}} where the order would be. Asha appears three times because Asha has three orders: a join produces one row per matching pair.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Finding rows with no match' },
    { t: 'p', x: 'A very common question is "which customers have never ordered?" Use a {{LEFT JOIN}} and keep only the rows where the right side came back empty:' },
    { t: 'sql', sql: 'SELECT c.name\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.order_id IS NULL;', expectRows: 1 },
    { t: 'p', x: 'We test a column that can never be empty for a real order (its primary key), so {{NULL}} can only mean "no match". The same question can also be asked with {{NOT EXISTS}} ([subqueries](/guides/sql-subqueries)) or {{EXCEPT}} ([set operations](/guides/sql-union-intersect-except)).' },

    { t: 'h2', x: 'The mistake that quietly turns a LEFT JOIN into an INNER JOIN' },
    { t: 'p', x: 'Suppose you want every customer, with only their **paid** orders. It is tempting to filter in {{WHERE}}:' },
    { t: 'sql', cap: 'Filter in WHERE: customers without a paid order vanish', sql: "SELECT c.name, o.order_id\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.status = 'paid'\nORDER BY c.customer_id, o.order_id;", expectRows: 4 },
    { t: 'p', x: 'To see why, look at the eight rows the {{LEFT JOIN}} made, before {{WHERE}} ran:' },
    { t: 'sql', sql: 'SELECT c.name, o.order_id, o.status\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.customer_id\nORDER BY c.customer_id, o.order_id;', expectRows: 8, label: 'Before WHERE: 8 rows' },
    { t: 'p', x: 'Dara and Eli are gone. Their rows had {{NULL}} (or a non-paid status) in {{o.status}}, and {{WHERE}} removes any row where the condition is not true. The {{LEFT JOIN}} did its job and {{WHERE}} then undid it. Move the condition into {{ON}}, where it only controls which orders count as matches:' },
    { t: 'sql', cap: 'Filter in ON: every customer stays', sql: "SELECT c.name, o.order_id\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.customer_id\n AND o.status = 'paid'\nORDER BY c.customer_id, o.order_id;", expectRows: 6 },
    { t: 'tip', x: 'Rule of thumb: for an outer join, conditions about **which rows may match** go in {{ON}}. Conditions about **which final rows to keep** go in {{WHERE}}.' },

    { t: 'h2', x: 'Which join should I use?' },
    { t: 'table', head: ['Join type', 'Keeps unmatched rows from the left table?', 'Keeps unmatched rows from the right table?', 'Typical use'], rows: [
      ['INNER JOIN', 'No', 'No', 'Only things that exist on both sides, such as orders with their customers.'],
      ['LEFT JOIN', 'Yes', 'No', 'Everything from the main table, with optional extra details. Finding rows with no match.'],
      ['RIGHT JOIN', 'No', 'Yes', 'The mirror of LEFT JOIN. Most people just swap the table order and use LEFT JOIN.'],
      ['FULL OUTER JOIN', 'Yes', 'Yes', 'Comparing two lists and finding what is in one but not the other.'],
      ['CROSS JOIN', 'Not applicable', 'Not applicable', 'Every combination of rows from both tables, for example sizes times colours.']
    ] },
    { t: 'note', x: 'Plain {{JOIN}} means {{INNER JOIN}}. {{RIGHT JOIN}} and {{FULL JOIN}} need SQLite 3.39 or newer; MySQL has no {{FULL JOIN}} at all. If you are unsure, an {{INNER JOIN}} or {{LEFT JOIN}} will cover almost every real query.' },

    { t: 'h2', x: 'Other things to watch for' },
    { t: 'ul', x: [
      '**Row multiplication.** Joining a customer to their orders gives one row per order. If you then add up a customer-level number, it is counted once per order. Aggregate carefully, as shown in [GROUP BY and HAVING](/guides/sql-group-by-having).',
      '**Ambiguous column names.** If both tables have a column called {{id}}, you must write {{c.id}} or {{o.id}}. Get into the habit of always prefixing.',
      '**Joining on the wrong column.** Join a foreign key to the primary key it points at. Joining on names or other text columns tends to produce wrong matches.',
      '**Forgetting the ON clause.** In some databases this silently produces a cross join with every combination of rows.'
    ] },

    { t: 'faq', x: [
      ['What is the difference between INNER JOIN and LEFT JOIN?', 'An {{INNER JOIN}} returns only rows that have a match in both tables. A {{LEFT JOIN}} returns every row from the left table, and fills in {{NULL}} for the right-hand columns when there is no match.'],
      ['Is JOIN the same as INNER JOIN?', 'Yes. {{JOIN}} on its own means {{INNER JOIN}}. Writing {{INNER}} is optional, but some people include it to be explicit.'],
      ['Can I join more than two tables?', 'Yes. Add another {{JOIN ... ON ...}} for each extra table. The result of the first join becomes the input to the next.'],
      ['What is a self join?', 'A table joined to itself, using two different aliases. A classic example is an {{employees}} table where each row stores its manager\'s employee id.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 4 */
{
  slug: 'sql-group-by-having',
  updated: '2026-12-29',
  short: 'GROUP BY and HAVING',
  title: 'SQL GROUP BY and HAVING Explained · SQL Visual Studio',
  h1: 'SQL GROUP BY, COUNT, SUM and HAVING explained',
  desc: 'Summarise data with COUNT, SUM and AVG and group it with GROUP BY. Learn the difference between WHERE and HAVING, and why COUNT(*) and COUNT(column) can differ.',
  card: 'Count, total and average by group, and filter the groups.',
  lede: 'So far each query returned individual rows. {{GROUP BY}} lets you ask questions about **groups** instead: how many orders per customer, what total per status, which city has the most customers.',
  related: ['sql-joins', 'sql-window-functions', 'sql-order-of-execution'],
  cta: { h: 'Group data you can see', p: 'In **Visualize**, step through a {{GROUP BY}} and watch the rows being sorted into groups before each summary is calculated. Then try the **Grouping** track in Practice.', href: '/#/visualize', label: 'Watch a GROUP BY run', href2: '/#/practice', label2: 'Open Practice' },
  blocks: [
    { t: 'p', x: 'We use the same {{orders}} table as before:' },
    { t: 'tables', x: ['orders'] },

    { t: 'h2', x: 'Aggregate functions: one answer from many rows' },
    { t: 'p', x: 'An **aggregate function** takes many rows and returns a single value. The common ones are {{COUNT}}, {{SUM}}, {{AVG}}, {{MIN}} and {{MAX}}.' },
    { t: 'sql', sql: 'SELECT COUNT(*)            AS orders_total,\n       COUNT(amount)       AS orders_with_amount,\n       SUM(amount)         AS revenue,\n       ROUND(AVG(amount), 2) AS average_order,\n       MIN(amount)         AS smallest,\n       MAX(amount)         AS largest\nFROM orders;', expectRows: 1 },
    { t: 'p', x: 'Look at the first two numbers. {{COUNT(*)}} counts rows: 7. {{COUNT(amount)}} counts only rows where {{amount}} is **not NULL**: 6. Order 107 has no amount, so it is skipped by {{COUNT(amount)}}, {{SUM}}, {{AVG}}, {{MIN}} and {{MAX}} alike. That is why the average is 600.5 divided by 6, not by 7.' },

    { t: 'h2', x: 'GROUP BY: one answer per group' },
    { t: 'p', x: 'Add {{GROUP BY}} and the aggregate is calculated separately for each distinct value of the column you name.' },
    { t: 'sql', sql: 'SELECT status,\n       COUNT(*)    AS orders,\n       SUM(amount) AS revenue\nFROM orders\nGROUP BY status\nORDER BY status;', expectRows: 3 },
    { t: 'p', x: 'Where do those numbers come from? First the database sorts the seven rows into piles, one per status:' },
    { t: 'sql', sql: 'SELECT status, order_id, amount\nFROM orders\nORDER BY status, order_id;', expectRows: 7, label: 'The 7 rows, sorted into 3 piles' },
    { t: 'p', x: 'Then it squashes each pile into one row. The paid pile has 4 rows, and 120 + 80 + 200 + 95 makes 495. The pending pile has 2 rows, but only one has an amount, so its total is 60. The refunded pile is a single row. Every row in the result stands for a **group**, not an order.' },
    { t: 'warn', title: 'The golden rule', x: ['Every column in {{SELECT}} must either be named in {{GROUP BY}} or be inside an aggregate function. Otherwise the database has no way to know which value of that column to show for the group. PostgreSQL, SQL Server and Oracle stop with an error. (PostgreSQL makes one exception: if you group by a table\'s primary key, you may show that table\'s other columns.) SQLite and older MySQL quietly pick an arbitrary row, which is worse because the mistake stays hidden.'] },

    { t: 'h2', x: 'Grouping after a join' },
    { t: 'p', x: 'Most real questions combine a join with a grouping. How many orders, and how much money, per customer?' },
    { t: 'sql', sql: 'SELECT c.name,\n       COUNT(o.order_id) AS orders,\n       SUM(o.amount)     AS revenue\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.name\nORDER BY revenue DESC;', expectRows: 5 },
    { t: 'p', x: 'Two details worth copying. We used a {{LEFT JOIN}} so Eli, who has no orders, still appears (with 0 orders). And we counted {{o.order_id}} rather than {{*}}: for Eli the joined row exists but {{o.order_id}} is {{NULL}}, so {{COUNT(o.order_id)}} correctly gives 0, while {{COUNT(*)}} would wrongly give 1.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'WHERE versus HAVING' },
    { t: 'p', x: 'Both filter, but at different moments:' },
    { t: 'ul', x: [
      '{{WHERE}} filters **rows**, before grouping happens. It cannot use aggregates.',
      '{{HAVING}} filters **groups**, after the aggregates have been calculated.'
    ] },
    { t: 'p', x: 'Which customers have more than one paid order?' },
    { t: 'sql', sql: "SELECT c.name, COUNT(*) AS paid_orders\nFROM customers AS c\nJOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.customer_id, c.name\nHAVING COUNT(*) > 1;", expectRows: 1 },
    { t: 'p', x: '{{WHERE o.status = \'paid\'}} throws away the unpaid orders first. The remaining rows are grouped by customer. Then {{HAVING COUNT(*) > 1}} keeps only the groups with more than one row. Only Asha qualifies. The same grouping and counting is how you [find duplicate rows](/guides/sql-distinct-duplicates) in a table.' },
    { t: 'tip', x: 'If a condition does not involve an aggregate, put it in {{WHERE}}. It is faster, because fewer rows reach the grouping step, and it is easier to read.' },

    { t: 'h2', x: 'Grouping by more than one column, and counting distinct values' },
    { t: 'sql', sql: 'SELECT customer_id, status, COUNT(*) AS orders\nFROM orders\nGROUP BY customer_id, status\nORDER BY customer_id, status;', expectRows: 6 },
    { t: 'p', x: 'Each unique **pair** of customer and status becomes its own group. To count unique values rather than rows, use {{COUNT(DISTINCT ...)}}:' },
    { t: 'sql', sql: 'SELECT COUNT(DISTINCT customer_id) AS customers_who_ordered\nFROM orders;', expectRows: 1 },
    { t: 'p', x: 'To count only some of the rows in each group, such as paid orders per customer, put a {{CASE}} inside {{SUM}}. The [CASE guide](/guides/sql-case-when) shows how.' },

    { t: 'h2', x: 'Common GROUP BY mistakes' },
    { t: 'ul', x: [
      '**Using an aggregate in {{WHERE}}.** {{WHERE COUNT(*) > 1}} is an error. Use {{HAVING}}.',
      '**Selecting an ungrouped column.** See the golden rule above.',
      '**Grouping by a name when two people share it.** Group by the id as well, as we did with {{c.customer_id, c.name}}.',
      '**Using {{COUNT(*)}} after a {{LEFT JOIN}}.** It counts the empty match as a row. Count a column from the right-hand table.',
      '**Forgetting that {{NULL}} values are ignored** by {{SUM}} and {{AVG}}. If that matters, use {{COALESCE}} to turn them into 0 first. See [the NULL guide](/guides/sql-null).'
    ] },

    { t: 'faq', x: [
      ['What does GROUP BY do in SQL?', 'It sorts rows into groups that share the same value in the columns you name, so that aggregate functions such as {{COUNT}} and {{SUM}} produce one result per group instead of one for the whole table.'],
      ['What is the difference between WHERE and HAVING?', '{{WHERE}} filters individual rows before they are grouped. {{HAVING}} filters whole groups after the aggregates are calculated, so it is the only one that can use {{COUNT}}, {{SUM}} and similar.'],
      ['What is the difference between COUNT(*) and COUNT(column)?', '{{COUNT(*)}} counts rows. {{COUNT(column)}} counts rows where that column is not {{NULL}}. They are equal only when the column has no missing values.'],
      ['Can I sort by an aggregate?', 'Yes. Give the aggregate an alias in {{SELECT}} and use it in {{ORDER BY}}, as in {{ORDER BY revenue DESC}} above.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 5 */
{
  slug: 'sql-null',
  updated: '2026-12-29',
  short: 'NULL in SQL',
  title: 'SQL NULL Explained: IS NULL and COALESCE · SQL Visual Studio',
  h1: 'NULL in SQL: IS NULL, COALESCE and the traps to avoid',
  desc: 'NULL means unknown, not zero. Learn why = NULL never matches, how IS NULL and COALESCE work, why NOT IN can return nothing, and how NULLs sort and count.',
  card: 'Why = NULL never works, and how to handle missing values.',
  lede: '{{NULL}} is the most misunderstood word in SQL. It does not mean zero, and it does not mean an empty string. It means **there is no known value here**. That one idea explains every strange NULL behaviour you will meet.',
  related: ['sql-select-where', 'sql-group-by-having', 'sql-joins'],
  cta: { h: 'Spot NULL problems before they bite', p: 'SQL Visual Studio\'s **Visualize** screen can flag common query flaws, such as a {{NOT IN}} list that contains {{NULL}}. Paste a query and see what it finds. You can also load your own CSV in **Data** to see where your real data has gaps.', href: '/#/visualize', label: 'Check a query in Visualize', href2: '/#/data', label2: 'Open Data' },
  blocks: [
    { t: 'p', x: 'We use the same tables as in the other guides. Look at the {{city}} and {{email}} columns of {{customers}}: Chen has no email, and Eli has neither a city nor an email.' },
    { t: 'tables', x: ['customers'] },

    { t: 'h2', x: 'NULL is not zero and not empty text' },
    { t: 'p', x: 'A cell holding 0 says "the value is zero". A cell holding empty text says "the value is a string with nothing in it". A {{NULL}} cell says "we do not know the value" or "it does not apply". These are three different facts, and SQL treats them differently. Order 107 in our shop has a {{NULL}} amount because the price was not confirmed yet, which is very different from a free order.' },

    { t: 'h2', x: 'Why = NULL never matches' },
    { t: 'p', x: 'Because {{NULL}} means unknown, comparing anything to it gives an unknown answer, not true or false. Even comparing {{NULL}} to {{NULL}} is unknown: two unknowns might or might not be the same thing.' },
    { t: 'sql', sql: 'SELECT NULL = NULL AS equals_null,\n       NULL IS NULL AS is_null,\n       1 + NULL     AS arithmetic,\n       5 > NULL     AS comparison;', expectRows: 1 },
    { t: 'p', x: '{{WHERE}} keeps a row only if its condition is **true**. "Unknown" is not true, so the row is dropped. That is why this finds nobody:' },
    { t: 'sql', cap: 'Wrong: matches nothing', sql: 'SELECT name\nFROM customers\nWHERE email = NULL;', expectRows: 0, pick: { table: 'customers', cols: ['name'], where: 'email = NULL' } },
    { t: 'p', x: 'The fix is the special test {{IS NULL}}, or {{IS NOT NULL}} for the opposite:' },
    { t: 'sql', cap: 'Right', sql: 'SELECT name\nFROM customers\nWHERE email IS NULL;', expectRows: 2 },

    { t: 'h2', x: 'The silent trap: not-equal drops NULL rows too' },
    { t: 'p', x: 'This one catches experienced people. Who is **not** in Delhi?' },
    { t: 'sql', sql: "SELECT name, city\nFROM customers\nWHERE city <> 'Delhi';", expectRows: 2, pick: { table: 'customers', cols: ['name', 'city'], where: "city <> 'Delhi'" } },
    { t: 'p', x: 'Eli is missing. Eli\'s city is unknown, so {{city <> \'Delhi\'}} is unknown, and the row is dropped. If you want people whose city is anything other than Delhi, **including** people with no city, say so explicitly:' },
    { t: 'sql', sql: "SELECT name, city\nFROM customers\nWHERE city <> 'Delhi'\n   OR city IS NULL;", expectRows: 3 },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Replacing NULL with COALESCE' },
    { t: 'p', x: '{{COALESCE}} takes a list of values and returns the first one that is not {{NULL}}. It is the everyday tool for showing a friendly default:' },
    { t: 'sql', sql: "SELECT name,\n       COALESCE(city, 'Unknown')  AS city,\n       COALESCE(email, 'no email') AS email\nFROM customers;", expectRows: 5 },
    { t: 'p', x: 'It is also how you make arithmetic safe. {{COALESCE(amount, 0)}} treats a missing amount as 0 so that it does not turn a whole calculation into {{NULL}}. Be careful that 0 really is the right default for your question.' },
    { t: 'note', x: 'SQLite also has {{IFNULL(a, b)}}, MySQL has {{IFNULL}}, SQL Server has {{ISNULL}} and Oracle has {{NVL}}. {{COALESCE}} is part of the SQL standard and works in all of them, so prefer it.' },

    { t: 'h2', x: 'How NULL behaves in counts and totals' },
    { t: 'p', x: 'Aggregate functions skip {{NULL}} values, except {{COUNT(*)}}, which counts rows.' },
    { t: 'sql', sql: 'SELECT COUNT(*)     AS customers,\n       COUNT(city)  AS with_a_city,\n       COUNT(email) AS with_an_email\nFROM customers;', expectRows: 1 },
    { t: 'p', x: 'Five customers, but only four have a city and three have an email. This is useful: {{COUNT(column)}} is a quick way to measure how complete your data is. More in [GROUP BY and HAVING](/guides/sql-group-by-having).' },

    { t: 'h2', x: 'NOT IN and NULL: the query that returns nothing' },
    { t: 'p', x: '{{x NOT IN (1, 2, NULL)}} means "x is not 1, and not 2, and not NULL". The last part is unknown for every x, so the whole thing is never true:' },
    { t: 'sql', sql: 'SELECT 5 NOT IN (1, 2, 3)    AS without_null,\n       5 NOT IN (1, 2, NULL) AS with_null;', expectRows: 1 },
    { t: 'p', x: 'In real queries this happens when a subquery returns a {{NULL}} that you did not expect, and the whole {{NOT IN}} filter suddenly returns zero rows. The safer pattern is {{NOT EXISTS}}, shown in [the subqueries guide](/guides/sql-subqueries), or a {{LEFT JOIN}} with {{IS NULL}} as shown in [the JOINs guide](/guides/sql-joins).' },

    { t: 'h2', x: 'Where do NULLs sort?' },
    { t: 'p', x: 'The SQL standard does not say whether {{NULL}} sorts first or last, so databases differ. SQLite and MySQL treat {{NULL}} as smaller than any value, so it comes **first** when sorting ascending. PostgreSQL and Oracle treat it as larger, so it comes **last**.' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nORDER BY amount;', expectRows: 7 },
    { t: 'p', x: 'To control it, many databases (including SQLite 3.30+ and PostgreSQL) accept {{NULLS FIRST}} or {{NULLS LAST}} after the sort column:' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nORDER BY amount DESC NULLS LAST;', expectRows: 7 },

    { t: 'h2', x: 'A short NULL checklist' },
    { t: 'ul', x: [
      'Test for missing values with {{IS NULL}} and {{IS NOT NULL}}, never with {{=}} or {{<>}}.',
      'If a column must always have a value, declare it {{NOT NULL}} when you [create the table](/guides/sql-create-table), and the database will refuse rows without one.',
      'When you filter with {{<>}} or {{NOT IN}}, ask yourself what should happen to rows with {{NULL}}.',
      'Use {{COALESCE}} to supply a default, but only when the default is true to the meaning of the data.',
      'Remember that {{SUM}}, {{AVG}}, {{MIN}}, {{MAX}} and {{COUNT(column)}} all skip {{NULL}}.',
      'When joining with {{LEFT JOIN}}, {{NULL}} on the right means "no match".'
    ] },

    { t: 'faq', x: [
      ['What does NULL mean in SQL?', 'It means no value is known, or the value does not apply. It is not zero, not an empty string and not the text "NULL".'],
      ['Why does WHERE column = NULL return no rows?', 'Comparing anything to {{NULL}} gives unknown, and {{WHERE}} keeps only rows where the condition is true. Use {{IS NULL}} instead.'],
      ['How do I replace NULL with a default value?', 'Use {{COALESCE(column, default)}}. It returns the first value in the list that is not {{NULL}}.'],
      ['Does COUNT count NULL?', '{{COUNT(*)}} counts every row. {{COUNT(column)}} skips rows where the column is {{NULL}}.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 6 */
{
  slug: 'sql-order-of-execution',
  updated: '2026-12-29',
  short: 'Order of execution',
  title: 'SQL Order of Execution Explained · SQL Visual Studio',
  h1: 'SQL order of execution: how a query really runs',
  desc: 'SQL does not run in the order you write it. See the real order, from FROM to LIMIT, with every step shown, and why WHERE cannot use an alias.',
  card: 'The order SQL really runs in, and why it explains most beginner errors.',
  lede: 'You write {{SELECT}} first, but the database does not run it first. SQL has a **logical order of execution** that is quite different from the order on the page, and learning it clears up a whole family of confusing errors.',
  related: ['sql-select-where', 'sql-group-by-having', 'sql-joins'],
  cta: { h: 'Watch the order happen', p: 'This is exactly what **Visualize** was built for. Paste any query, press **Watch it run**, and it replays your query in the true order: FROM, JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT, showing the rows left after every step.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/learn', label2: 'Read the lessons' },
  blocks: [
    { t: 'h2', x: 'Written order versus running order' },
    { t: 'p', x: 'This is the order you **write** the clauses:' },
    { t: 'code', x: 'SELECT ...\nFROM ...\nJOIN ... ON ...\nWHERE ...\nGROUP BY ...\nHAVING ...\nORDER BY ...\nLIMIT ...' },
    { t: 'p', x: 'This is the order the database **logically processes** them:' },
    { t: 'table', head: ['Step', 'Clause', 'What happens'], rows: [
      ['1', '{{FROM}} and {{JOIN}}', 'Find the tables, combine them using the {{ON}} rules. The result is one big set of rows.'],
      ['2', '{{WHERE}}', 'Throw away rows that do not satisfy the condition.'],
      ['3', '{{GROUP BY}}', 'Sort the remaining rows into groups.'],
      ['4', '{{HAVING}}', 'Throw away whole groups that do not satisfy the condition.'],
      ['5', '{{SELECT}}', 'Calculate the output columns, including aliases and window functions.'],
      ['6', '{{DISTINCT}}', 'Remove duplicate rows from the output, if requested.'],
      ['7', '{{ORDER BY}}', 'Sort the output.'],
      ['8', '{{LIMIT}} / {{OFFSET}}', 'Keep only the requested slice of rows.']
    ] },
    { t: 'note', x: 'This is the **logical** order, meaning the order that decides what a query means. A real database is free to run steps in a different physical order for speed, as long as the answer is the same.' },

    { t: 'h2', x: 'Following one query through every step' },
    { t: 'p', x: 'Here is a query that uses most of the clauses. It asks: among **paid** orders, which customers have spent more than 100 in total, biggest spender first, showing only the top one?' },
    { t: 'sql', sql: "SELECT c.name,\n       COUNT(*)      AS paid_orders,\n       SUM(o.amount) AS total\nFROM customers AS c\nJOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.name\nHAVING SUM(o.amount) > 100\nORDER BY total DESC, c.name\nLIMIT 1;", expectRows: 1 },
    { t: 'p', x: 'Now let us pause after each step and look at what the database is holding.' },
    { t: 'h3', x: 'Step 1: FROM and JOIN' },
    { t: 'p', x: 'Customers and orders are matched up. Seven orders, each paired with its customer (Eli has no orders and an inner join leaves Eli out). {{SELECT}} has not run yet, so each row still holds all nine columns of the two tables. To keep it readable, we show only the four that this query uses:' },
    { t: 'sql', sql: 'SELECT c.name, o.order_id, o.status, o.amount\nFROM customers AS c\nJOIN orders AS o\n  ON o.customer_id = c.customer_id\nORDER BY o.order_id;', expectRows: 7 },
    { t: 'h3', x: 'Step 2: WHERE' },
    { t: 'p', x: 'Only paid orders survive. The pending and refunded ones are gone before grouping even starts:' },
    { t: 'sql', sql: "SELECT c.name, o.order_id, o.status, o.amount\nFROM customers AS c\nJOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.status = 'paid'\nORDER BY o.order_id;", expectRows: 4 },
    { t: 'h3', x: 'Step 3: GROUP BY, with the aggregates calculated' },
    { t: 'p', x: 'The four rows are sorted into three groups, one per customer, and the aggregates are worked out for each:' },
    { t: 'sql', sql: "SELECT c.name, COUNT(*) AS paid_orders, SUM(o.amount) AS total\nFROM customers AS c\nJOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.name\nORDER BY c.name;", expectRows: 3 },
    { t: 'h3', x: 'Step 4: HAVING' },
    { t: 'p', x: 'Ben\'s group totals 95, which is not above 100, so the whole group is discarded. Asha and Chen both total 200:' },
    { t: 'sql', sql: "SELECT c.name, COUNT(*) AS paid_orders, SUM(o.amount) AS total\nFROM customers AS c\nJOIN orders AS o\n  ON o.customer_id = c.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.name\nHAVING SUM(o.amount) > 100\nORDER BY c.name;", expectRows: 2 },
    { t: 'h3', x: 'Step 5: SELECT' },
    { t: 'p', x: 'Now the output columns are picked: the name, the count and the total. Everything else, such as the order dates and the status, is left behind. The names {{paid_orders}} and {{total}} exist from this moment on, not before. (Our queries for steps 3 and 4 had to include a {{SELECT}} to show you anything, so the table looks the same as the one above.) Step 6, {{DISTINCT}}, is not used here.' },
    { t: 'h3', x: 'Step 7: ORDER BY' },
    { t: 'p', x: 'The two rows are sorted by {{total}}, largest first. Asha and Chen both have 200, so the second sort column, the name, decides:' },
    { t: 'sql', sql: `SELECT c.name,
       COUNT(*)      AS paid_orders,
       SUM(o.amount) AS total
FROM customers AS c
JOIN orders AS o
  ON o.customer_id = c.customer_id
WHERE o.status = 'paid'
GROUP BY c.name
HAVING SUM(o.amount) > 100
ORDER BY total DESC, c.name;`, expectRows: 2 },
    { t: 'h3', x: 'Step 8: LIMIT' },
    { t: 'p', x: '{{LIMIT 1}} keeps the first row and drops Chen\'s. That is the final answer:' },
    { t: 'sql', sql: `SELECT c.name,
       COUNT(*)      AS paid_orders,
       SUM(o.amount) AS total
FROM customers AS c
JOIN orders AS o
  ON o.customer_id = c.customer_id
WHERE o.status = 'paid'
GROUP BY c.name
HAVING SUM(o.amount) > 100
ORDER BY total DESC, c.name
LIMIT 1;`, expectRows: 1 },

    { t: 'h2', x: 'What the order explains' },
    { t: 'h3', x: 'Why you cannot use a SELECT alias in WHERE' },
    { t: 'p', x: '{{WHERE}} runs at step 2. Aliases are created at step 5. When {{WHERE}} runs, the alias does not exist yet. Most databases reject this outright. PostgreSQL says the column does not exist, and SQL Server, MySQL and Oracle give similar errors. SQLite happens to allow it as a convenience, which is a trap if you later move your query to another database. Repeat the expression instead:' },
    { t: 'code', cap: 'Fails in most databases', x: 'SELECT amount * 0.9 AS discounted\nFROM orders\nWHERE discounted > 50;' },
    { t: 'code', cap: 'Works everywhere', x: 'SELECT amount * 0.9 AS discounted\nFROM orders\nWHERE amount * 0.9 > 50;' },
    { t: 'h3', x: 'Why you can use an alias in ORDER BY' },
    { t: 'p', x: '{{ORDER BY}} runs at step 7, after the alias exists at step 5. That is why {{ORDER BY total DESC}} worked in the query above.' },
    { t: 'h3', x: 'Why WHERE cannot use COUNT or SUM' },
    { t: 'p', x: 'The groups do not exist at step 2, so there is nothing to count yet. Conditions on aggregates must wait for {{HAVING}} at step 4. See [GROUP BY and HAVING](/guides/sql-group-by-having).' },
    { t: 'h3', x: 'Why a LEFT JOIN with a WHERE condition loses rows' },
    { t: 'p', x: 'The join at step 1 keeps the unmatched rows with {{NULL}} on the right. {{WHERE}} at step 2 then removes any row whose condition is not true, including those. The [JOINs guide](/guides/sql-joins) shows this and the fix.' },
    { t: 'h3', x: 'Why window functions cannot be filtered in WHERE' },
    { t: 'p', x: 'Window functions such as {{ROW_NUMBER() OVER (...)}} are calculated when the output columns are produced, after {{WHERE}}, {{GROUP BY}} and {{HAVING}}. To filter on a window result, calculate it in a subquery or a [common table expression](/guides/sql-cte-with) ({{WITH}}) and filter in the outer query. Some databases also offer {{QUALIFY}} for this. The [window functions guide](/guides/sql-window-functions) shows the pattern step by step.' },

    { t: 'faq', x: [
      ['What is the order of execution of a SQL query?', 'FROM and JOIN, then WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, and finally LIMIT or OFFSET.'],
      ['Why can\'t I use a column alias in the WHERE clause?', 'Because {{WHERE}} runs before {{SELECT}}, so the alias has not been created yet. Repeat the expression, or put the calculation in a subquery and filter in the outer query.'],
      ['Is HAVING executed before SELECT?', 'Yes. {{HAVING}} filters groups at step 4, before the {{SELECT}} list is produced at step 5. That is why {{HAVING}} usually repeats the aggregate expression.'],
      ['Does the optimizer really run queries in this order?', 'Not literally. Databases rearrange work to be fast, for example filtering early. The logical order is the contract that defines what the query means, and any real plan must give the same answer.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 7 */
{
  slug: 'sql-window-functions',
  updated: '2026-12-29',
  short: 'Window functions',
  title: 'SQL Window Functions for Beginners · SQL Visual Studio',
  h1: 'SQL window functions explained: totals, ranks and running sums',
  desc: 'Window functions keep every row and add a total, rank or running sum beside it. Learn OVER, PARTITION BY, ROW_NUMBER vs RANK, LAG and top N per group.',
  card: 'Keep every row and add totals, ranks and running sums beside it.',
  lede: '{{GROUP BY}} answers questions about groups, but it squashes each group into a single row. A **window function** does the same kind of maths and leaves every row where it is, with the answer written beside it. It is the tool for running totals, rankings and "compared with last time".',
  related: ['sql-group-by-having', 'sql-order-of-execution', 'sql-cte-with'],
  cta: { h: 'Practise window functions', p: 'Paste any query from this guide into **Visualize** and step through it on a real database in your browser. Then try the **Windows & CTEs** track in Practice, where each challenge checks your answer.', href: '/#/practice', label: 'Open Practice', href2: '/#/visualize', label2: 'Open Visualize' },
  blocks: [
    { t: 'h2', x: 'The problem GROUP BY cannot solve' },
    { t: 'p', x: 'Suppose you want to list every order and, beside it, the total that customer has spent. {{GROUP BY}} gets you the totals, but only one row per customer. The individual orders are gone:' },
    { t: 'sql', sql: 'SELECT customer_id, SUM(amount) AS customer_total\nFROM orders\nGROUP BY customer_id;', expectRows: 4 },
    { t: 'p', x: 'A window function gives you both. Read this query slowly. Every part of it is explained below.' },
    { t: 'sql', sql: 'SELECT order_id, customer_id, amount,\n       SUM(amount) OVER (PARTITION BY customer_id) AS customer_total\nFROM orders\nORDER BY customer_id, order_id;', expectRows: 7 },
    { t: 'p', x: 'Seven orders went in and seven rows came out. Each row keeps its own {{amount}} and gains a {{customer_total}}. All three of Asha\'s orders show 200: 120 plus 80, with the missing amount on order 107 skipped, because {{SUM}} always skips {{NULL}}.' },

    { t: 'h2', x: 'What OVER means: the rows this row can see' },
    { t: 'p', x: 'The word {{OVER}} is what turns an ordinary function into a window function. Picture each row looking out of a window at some of the other rows. The function is worked out over the rows it can see, and the answer is written on that row only. Nothing is merged and nothing is removed.' },
    { t: 'p', x: 'Empty brackets, {{OVER ()}}, mean the window is the whole result: every row sees every row. That is handy for comparing one row with the overall total:' },
    { t: 'sql', sql: 'SELECT order_id, amount,\n       SUM(amount) OVER () AS all_orders,\n       ROUND(100.0 * amount / SUM(amount) OVER (), 1) AS percent_of_all\nFROM orders\nORDER BY order_id;', expectRows: 7 },
    { t: 'p', x: 'Every row sees the same total, 600.5, so each order can work out its own share. Chen\'s order of 200 is a third of all the money taken. Order 107 has no amount, so its share is {{NULL}} too.' },
    { t: 'note', x: 'A window function never filters rows. It only adds a column. If you get fewer rows than you expected, look for the cause elsewhere, usually in {{WHERE}}.' },

    { t: 'h2', x: 'PARTITION BY: a separate window for each group' },
    { t: 'p', x: '{{PARTITION BY}} splits the rows into groups, just as {{GROUP BY}} does, but it keeps the rows instead of squashing them. Each row can now see only the rows in its own group. That is what the first window query did: {{PARTITION BY customer_id}} meant "add up the orders of this row\'s customer only".' },
    { t: 'p', x: 'You can partition by any column. Here each order is compared with the average for its status:' },
    { t: 'sql', sql: 'SELECT order_id, status, amount,\n       ROUND(AVG(amount) OVER (PARTITION BY status), 2) AS status_average\nFROM orders\nORDER BY status, order_id;', expectRows: 7 },
    { t: 'p', x: 'Paid orders average 123.75, so order 102 at 80 is a small paid order and order 104 at 200 is a big one. You can read that straight off each row, without a second query.' },
    { t: 'tip', x: 'One way to remember it: {{GROUP BY}} turns each group into one row. {{PARTITION BY}} lets every row know about its group.' },

    { t: 'h2', x: 'Running totals: add ORDER BY inside OVER' },
    { t: 'p', x: 'Put {{ORDER BY}} inside the brackets and the window changes shape. Now each row sees the rows that come **before it in that order, plus itself**. Add those up and you get a running total:' },
    { t: 'sql', sql: 'SELECT order_id, order_date, amount,\n       SUM(amount) OVER (ORDER BY order_date) AS running_total\nFROM orders\nORDER BY order_date;', expectRows: 7 },
    { t: 'p', x: 'Read the last column from top to bottom: 120, then 120 plus 80 makes 200, then 245.5, and so on, until the last row shows the full 600.5. Order 107 has no amount, so the running total simply stays where it was.' },
    { t: 'p', x: 'Combine both ideas and the total starts again for each customer:' },
    { t: 'sql', sql: 'SELECT customer_id, order_id, order_date, amount,\n       SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS running_total\nFROM orders\nORDER BY customer_id, order_date;', expectRows: 7 },
    { t: 'note', title: 'A short word on frames', x: [
      'The rows a window can see are called its **frame**. With {{ORDER BY}} and no other instruction, the frame runs from the first row up to the current row. Rows with exactly the same {{ORDER BY}} value are treated as one step, so tied rows get the same running total.',
      'You can set the frame yourself. {{ROWS BETWEEN 2 PRECEDING AND CURRENT ROW}} looks at this row and the two before it, which gives a three-row moving average. Most beginners do not need frames for a while, so it is fine to skip this until you do.'
    ] },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Numbering and ranking: ROW_NUMBER, RANK and DENSE_RANK' },
    { t: 'p', x: 'Three functions give each row a position in a list. They only behave differently when there is a tie. To see that clearly, here is a small extra table: the five customers held a quiz night, and Ben and Chen tied on 88 points.' },
    { t: 'sql', setup: "CREATE TABLE quiz (player TEXT, points INTEGER);\nINSERT INTO quiz VALUES ('Asha',92),('Ben',88),('Chen',88),('Dara',75),('Eli',70);", sql: 'SELECT player, points,\n       ROW_NUMBER() OVER (ORDER BY points DESC, player) AS row_num,\n       RANK()       OVER (ORDER BY points DESC)         AS rank_num,\n       DENSE_RANK() OVER (ORDER BY points DESC)         AS dense_num\nFROM quiz\nORDER BY points DESC, player;', expectRows: 5 },
    { t: 'table', head: ['Function', 'What tied rows get', 'After a tie', 'Good for'], rows: [
      ['{{ROW_NUMBER()}}', 'Different numbers. One of them has to come first.', 'Carries on: 1, 2, 3, 4, 5', 'Picking exactly one row per group, paging through results'],
      ['{{RANK()}}', 'The same number', 'Skips: 1, 2, 2, 4, 5. Two silver medals, so no bronze.', 'Sports-style league tables'],
      ['{{DENSE_RANK()}}', 'The same number', 'No gap: 1, 2, 2, 3, 4', 'Asking for "the top 3 different scores"']
    ] },
    { t: 'p', x: 'Look at how {{ROW_NUMBER}} was written. Ben and Chen tied, so we added {{player}} as a tie-breaker inside {{OVER}}. Without it, the database may put either of them first, and the choice can change from one run to the next.' },
    { t: 'p', x: 'Ties happen in real data too. You can rank the result of a {{GROUP BY}}, because the window is worked out after the grouping. Here customers are ranked by how much they spent:' },
    { t: 'sql', sql: 'SELECT customer_id,\n       SUM(amount) AS spent,\n       RANK() OVER (ORDER BY SUM(amount) DESC) AS spend_rank\nFROM orders\nGROUP BY customer_id\nORDER BY spend_rank, customer_id;', expectRows: 4 },
    { t: 'p', x: 'Asha and Chen both spent 200, so both are ranked 1, and Ben is ranked 3.' },

    { t: 'h2', x: 'Looking at neighbours: LAG and LEAD' },
    { t: 'p', x: '{{LAG}} reads a value from the row before this one, in the order you give inside {{OVER}}. {{LEAD}} reads from the row after. Together they answer "compared with last time" questions:' },
    { t: 'sql', sql: 'SELECT order_id, order_date, amount,\n       LAG(amount) OVER (ORDER BY order_date)          AS previous_amount,\n       amount - LAG(amount) OVER (ORDER BY order_date) AS change\nFROM orders\nORDER BY order_date;', expectRows: 7 },
    { t: 'p', x: 'The first row has no row before it, so {{previous_amount}} is {{NULL}}. You can supply a default: {{LAG(amount, 1, 0)}} means "one row back, or 0 if there is none". The second argument is how many rows to step back.' },
    { t: 'p', x: 'Add {{PARTITION BY}} and each customer is compared only with their own earlier orders. This query shows how many days passed since that customer\'s previous order:' },
    { t: 'sql', sql: 'SELECT customer_id, order_id, order_date,\n       LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date) AS previous_order,\n       julianday(order_date)\n         - julianday(LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date)) AS days_between\nFROM orders\nORDER BY customer_id, order_date;', expectRows: 7 },
    { t: 'p', x: 'Asha waited 37 days between the first and second orders, then 45. Chen and Dara have only one order each, so there is nothing to compare. The {{julianday}} trick for date differences is explained in the [date functions guide](/guides/sql-date-functions).' },

    { t: 'h2', x: 'Top 1 per group: number the rows first, then filter' },
    { t: 'p', x: 'A very common task is to find each customer\'s biggest order. The natural first try is to filter on the window function in {{WHERE}}:' },
    { t: 'sql', cap: 'Fails: a window function is not allowed in WHERE', sql: 'SELECT customer_id, order_id, amount\nFROM orders\nWHERE ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC) = 1;', expectError: 'misuse of window function' },
    { t: 'p', x: 'It fails because {{WHERE}} runs before window functions are worked out. [The order SQL runs your query](/guides/sql-order-of-execution) shows why. The fix is to number the rows first, inside a {{WITH}} block (a common table expression, or CTE), and filter in the outer query:' },
    { t: 'sql', sql: 'WITH numbered AS (\n  SELECT customer_id, order_id, amount,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS row_num\n  FROM orders\n)\nSELECT customer_id, order_id, amount\nFROM numbered\nWHERE row_num = 1\nORDER BY customer_id;', expectRows: 4 },
    { t: 'p', x: 'For the top three per customer, change {{row_num = 1}} to {{row_num <= 3}}. Use {{RANK}} instead of {{ROW_NUMBER}} if two tied orders should both count as the top one. The [CTE guide](/guides/sql-cte-with) explains {{WITH}} properly, and the [top N per group guide](/guides/sql-top-n-per-group) covers ties, NULLs and three other ways to write this query.' },
    { t: 'warn', title: 'NULL can win in other databases', x: ['SQLite treats {{NULL}} as the smallest value, so {{ORDER BY amount DESC}} puts Asha\'s order 107 (no amount) last, and order 101 wins. PostgreSQL and Oracle treat {{NULL}} as the largest value, so the same query there would put order 107 first and call it Asha\'s biggest order. Add {{NULLS LAST}} after {{DESC}} in databases that support it, or leave the {{NULL}} rows out with {{WHERE amount IS NOT NULL}}. More in [NULL in SQL](/guides/sql-null).'] },

    { t: 'h2', x: 'Window functions in other databases' },
    { t: 'p', x: 'Window functions are part of the SQL standard. Everything in this guide except {{julianday}} ({{OVER}}, {{PARTITION BY}}, {{ROW_NUMBER}}, {{RANK}}, {{DENSE_RANK}}, {{LAG}} and {{LEAD}}) is written the same way in all the major databases. The main difference is how new your version needs to be:' },
    { t: 'table', head: ['Database', 'Window functions available from'], rows: [
      ['SQLite', 'Version 3.25.0, released in September 2018'],
      ['PostgreSQL', 'Version 8.4, released in 2009'],
      ['MySQL', 'Version 8.0. MySQL 5.7 and older have no window functions.'],
      ['SQL Server', '2005 for {{ROW_NUMBER}}, {{RANK}} and {{OVER (PARTITION BY ...)}}. 2012 for running totals ({{ORDER BY}} inside {{OVER}} with {{SUM}}), frames, and {{LAG}} and {{LEAD}}.']
    ] },
    { t: 'p', x: 'To check your version, run {{SELECT sqlite_version();}} in SQLite, {{SELECT version();}} in PostgreSQL or MySQL, or {{SELECT @@VERSION;}} in SQL Server. SQL Visual Studio (SQL Visual Explainer) runs a recent SQLite inside your browser, so every example here works there.' },

    { t: 'h2', x: 'Common mistakes with window functions' },
    { t: 'ul', x: [
      '**Filtering on a window result in {{WHERE}}.** It runs too early. Work the value out in a CTE or subquery and filter outside, as shown above.',
      '**Leaving {{ORDER BY}} out of {{OVER}}.** {{SUM(amount) OVER (PARTITION BY customer_id)}} puts the full customer total on every row, not a running total. The {{ORDER BY}} inside the brackets is what makes the total run.',
      '**Mixing up the two ORDER BYs.** The one inside {{OVER}} decides how the window is worked out. The one at the end of the query decides how the result is shown. They can differ, and the result is only sorted if you add the outer one.',
      '**Expecting {{ROW_NUMBER}} to treat ties fairly.** It always hands out different numbers. Add a tie-breaker column, or use {{RANK}}.',
      '**Naming a column {{rank}}.** SQLite allows it, but {{RANK}} is a reserved word in MySQL 8, so the query breaks there. Use a name such as {{rank_num}}.',
      '**Forgetting about {{NULL}}.** {{SUM}} and {{AVG}} skip it, and it sorts differently from one database to another. See [NULL in SQL](/guides/sql-null).'
    ] },

    { t: 'faq', x: [
      ['What is the difference between GROUP BY and a window function?', '{{GROUP BY}} returns one row per group. A window function returns every row and adds the group\'s result beside it. Use {{GROUP BY}} for a summary, and a window function when you need the detail and the summary side by side.'],
      ['What is the difference between RANK and DENSE_RANK?', 'Both give tied rows the same number. After a tie, {{RANK}} skips numbers (1, 2, 2, 4) and {{DENSE_RANK}} does not (1, 2, 2, 3).'],
      ['Can I use a window function in WHERE?', 'No. Window functions are worked out after {{WHERE}}, {{GROUP BY}} and {{HAVING}}. Calculate the value in a CTE or subquery, then filter in the outer query.'],
      ['Can I use a window function with GROUP BY?', 'Yes. The grouping happens first, then the window function runs over the grouped rows. {{RANK() OVER (ORDER BY SUM(amount) DESC)}} ranks customers by total spend, as shown above.'],
      ['Do window functions work in SQLite?', 'Yes, from version 3.25.0, released in September 2018. If an older copy rejects {{OVER}}, upgrade it.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 8 */
{
  slug: 'sql-cte-with',
  updated: '2026-12-29',
  short: 'CTEs (WITH)',
  title: 'SQL CTEs Explained: How to Use WITH · SQL Visual Studio',
  h1: 'SQL CTEs explained: write readable queries with WITH',
  desc: 'A CTE names one step of a query with WITH, so long queries read top to bottom. Learn chained CTEs, recursive queries, org charts and the common mistakes.',
  card: 'Name each step with WITH, and write your first recursive query.',
  lede: 'Long queries tend to grow inwards: a query inside a query inside a query, read from the middle out. A **common table expression**, or **CTE**, lets you pull each step out, give it a name, and write the steps from top to bottom, like a recipe.',
  related: ['sql-subqueries', 'sql-window-functions', 'sql-group-by-having'],
  cta: { h: 'Build a query one step at a time', p: 'Paste any query from this guide into **Visualize** to run it on a real SQLite database in your browser and step through it. Then try the **Windows & CTEs** track in Practice, where each challenge checks your answer.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/practice', label2: 'Practise CTEs' },
  blocks: [
    { t: 'h2', x: 'What a CTE is' },
    { t: 'p', x: 'A CTE is a **named, temporary result** that you define at the top of a query with the word {{WITH}}. The rest of the query can then use that name as if it were a table. Here the name is {{paid}}, and it holds the total of each customer\'s paid orders:' },
    { t: 'sql', sql: "WITH paid AS (\n  SELECT customer_id, SUM(amount) AS total\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY customer_id\n)\nSELECT c.name, p.total\nFROM customers AS c\nJOIN paid AS p ON p.customer_id = c.customer_id\nORDER BY p.total DESC, c.name;", expectRows: 3 },
    { t: 'p', x: 'Read it in two parts. The query in brackets after {{WITH paid AS}} is an ordinary query. Run it on its own and you see exactly what {{paid}} holds:' },
    { t: 'sql', sql: `SELECT customer_id, SUM(amount) AS total
FROM orders
WHERE status = 'paid'
GROUP BY customer_id;`, expectRows: 3, label: 'What paid holds: 3 rows' },
    { t: 'p', x: 'That result gets the name {{paid}}. The main query underneath joins {{customers}} to {{paid}} exactly as it would join a real table. Ben shows 95, because Ben\'s refunded order of 45.5 is not paid and the CTE filtered it out.' },
    { t: 'note', x: 'A CTE exists only while this one statement runs. Nothing is saved in the database, and the next query you run cannot see {{paid}}.' },

    { t: 'h2', x: 'Why bother? The same query without a CTE' },
    { t: 'p', x: 'Now a harder question: which customers have paid more than the average customer? Without a CTE, the "paid totals" query has to be written out twice, once to show the totals and once again inside the average:' },
    { t: 'sql', cap: 'Nested version: read it from the middle out', sql: "SELECT c.name, t.total\nFROM customers AS c\nJOIN (SELECT customer_id, SUM(amount) AS total\n      FROM orders\n      WHERE status = 'paid'\n      GROUP BY customer_id) AS t\n  ON t.customer_id = c.customer_id\nWHERE t.total > (\n  SELECT AVG(total)\n  FROM (SELECT customer_id, SUM(amount) AS total\n        FROM orders\n        WHERE status = 'paid'\n        GROUP BY customer_id) AS t2\n)\nORDER BY c.name;", expectRows: 2 },
    { t: 'p', x: 'It works, but it is hard to read and easy to break. If the rule for "paid" ever changes, you have to remember to change it in two places. With a CTE, the totals are worked out once, named once, and used twice:' },
    { t: 'sql', cap: 'CTE version: read it from top to bottom', sql: "WITH paid AS (\n  SELECT customer_id, SUM(amount) AS total\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY customer_id\n)\nSELECT c.name, p.total\nFROM paid AS p\nJOIN customers AS c ON c.customer_id = p.customer_id\nWHERE p.total > (SELECT AVG(total) FROM paid)\nORDER BY c.name;", expectRows: 2 },
    { t: 'p', x: 'Same answer: the average paid total is 165, and Asha and Chen are above it with 200 each. But now each idea has its own name. That is the real point of a CTE. It is **a way to make a query readable**, not a way to make it faster.' },

    { t: 'h2', x: 'Several CTEs in a row' },
    { t: 'p', x: 'You can define more than one CTE. Write {{WITH}} once and separate the CTEs with commas. Each one can use the ones above it, so a long question becomes a short list of steps. This query has three: total paid revenue per month, put the month before beside each month, then work out the change.' },
    { t: 'sql', sql: "WITH monthly AS (\n  SELECT strftime('%Y-%m', order_date) AS month,\n         SUM(amount) AS revenue\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY month\n),\ncompared AS (\n  SELECT month, revenue,\n         LAG(revenue) OVER (ORDER BY month) AS previous\n  FROM monthly\n)\nSELECT month, revenue, previous,\n       revenue - previous AS change\nFROM compared\nORDER BY month;", expectRows: 3 },
    { t: 'p', x: 'Read each step on its own. {{monthly}} groups the paid orders by month ({{strftime}} is explained in the [date functions guide](/guides/sql-date-functions)):' },
    { t: 'sql', sql: `SELECT strftime('%Y-%m', order_date) AS month,
       SUM(amount) AS revenue
FROM orders
WHERE status = 'paid'
GROUP BY month;`, expectRows: 3, label: 'What monthly holds: 3 rows' },
    { t: 'p', x: ' {{compared}} uses {{LAG}} from the [window functions guide](/guides/sql-window-functions) to fetch the month before. The final {{SELECT}} only has to subtract. March was the best month, 215 up on February.' },
    { t: 'tip', title: 'Debug one step at a time', x: 'When a long query gives a strange answer, change the final line to {{SELECT * FROM monthly}}, or whichever step you doubt, and look at what that step really produces. Named steps make this easy. Nested brackets make it painful.' },

    { t: 'h2', x: 'CTE, subquery or view?' },
    { t: 'p', x: 'All three let one query use the result of another. The difference is mostly where the query is written and how long it lasts:' },
    { t: 'table', head: ['', 'Where it is written', 'How long it lasts', 'Best for'], rows: [
      ['CTE ({{WITH}})', 'At the top of the query', 'One statement', 'Breaking a long query into named steps, or using the same result twice'],
      ['Subquery', 'Inside the query, in brackets', 'One statement', 'A small one-off piece, such as {{WHERE amount > (SELECT AVG(amount) FROM orders)}}'],
      ['View ({{CREATE VIEW}})', 'Saved in the database', 'Until someone drops it', 'A query that many reports or many people need again and again']
    ] },
    { t: 'p', x: 'There is no wrong choice. A short subquery is often clearer than a CTE. Once a query has more than one level of brackets, a CTE usually reads better. The [subqueries guide](/guides/sql-subqueries) covers the other side.' },
    { t: 'note', title: 'Are CTEs faster?', x: 'Usually not, and usually not slower either. Some databases fold a CTE into the main query, and some work it out once and reuse the result. PostgreSQL, for example, always did the second before version 12, and since then folds simple CTEs into the main query. Choose a CTE because it makes the query easier to read.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Recursive CTEs: a query that uses its own result' },
    { t: 'p', x: 'A **recursive** CTE refers to itself. That sounds strange, so start with the smallest possible example, counting from 1 to 5:' },
    { t: 'sql', sql: 'WITH RECURSIVE n(x) AS (\n  SELECT 1\n  UNION ALL\n  SELECT x + 1 FROM n WHERE x < 5\n)\nSELECT x FROM n;', expectRows: 5 },
    { t: 'p', x: 'The {{n(x)}} after {{WITH RECURSIVE}} names the CTE {{n}} and its one column {{x}}. Inside, a recursive CTE always has two parts joined by {{UNION ALL}}:' },
    { t: 'ol', x: [
      '**The starting row.** {{SELECT 1}} makes the first row: 1.',
      '**The repeating step.** {{SELECT x + 1 FROM n WHERE x < 5}} reads the rows made in the previous round and makes the next ones. Round one turns 1 into 2, round two turns 2 into 3, and so on.',
      '**The stop.** Once {{x}} reaches 5, {{WHERE x < 5}} lets nothing through. No new rows appear, so the recursion ends.'
    ] },
    { t: 'p', x: 'Without that stop, the query would count for ever. Getting the stop right is the most important part of any recursive query.' },

    { t: 'h3', x: 'Walking an org chart' },
    { t: 'p', x: 'Counting is a toy. The real use is data that points at itself, such as a tree. Here is a small, made-up {{staff}} table for the shop. Each person\'s {{manager_id}} points at another row of the same table:' },
    { t: 'sql', setup: STAFF_SQL, sql: 'SELECT * FROM staff;', expectRows: 6 },
    { t: 'p', x: 'This query lists everyone under the owner, how many levels down they are, and the chain of managers above them:' },
    { t: 'sql', setup: STAFF_SQL, sql: "WITH RECURSIVE chart AS (\n  SELECT staff_id, name, role, 0 AS level, name AS chain\n  FROM staff\n  WHERE manager_id IS NULL\n  UNION ALL\n  SELECT s.staff_id, s.name, s.role, c.level + 1,\n         c.chain || ' > ' || s.name\n  FROM staff AS s\n  JOIN chart AS c ON s.manager_id = c.staff_id\n)\nSELECT level, name, role, chain\nFROM chart\nORDER BY chain;", expectRows: 6 },
    { t: 'p', x: 'The starting row is the one person with no manager: Maya, at level 0. Each round then finds the people whose manager was found in the round before, adds 1 to the level, and adds their name to the chain. Round one finds Ravi and Lena. Round two finds Tom, Priya and Sam. Round three finds nobody, so the query stops by itself. Sorting by {{chain}} puts everyone straight after their manager, like an indented list.' },
    { t: 'note', title: 'In other databases', x: [
      '{{||}} joins text in SQLite, PostgreSQL and Oracle. In MySQL it means OR by default, so write {{CONCAT(c.chain, \' > \', s.name)}} instead. {{CONCAT}} also works in PostgreSQL and SQL Server.',
      'MySQL and SQL Server decide how long the {{chain}} text may be from the starting row, so a growing chain can be cut short or rejected. Widen it in the starting row: {{CAST(name AS CHAR(200))}} in MySQL, {{CAST(name AS VARCHAR(200))}} in SQL Server.'
    ] },

    { t: 'h3', x: 'Filling the gaps: a row for every month' },
    { t: 'p', x: 'Another everyday use is to make a list your data does not have. The shop had no orders in April, so grouping orders by month simply leaves April out. A recursive CTE can make every month first, and a {{LEFT JOIN}} then fills in the counts:' },
    { t: 'sql', sql: "WITH RECURSIVE months(month_start) AS (\n  SELECT '2026-01-01'\n  UNION ALL\n  SELECT date(month_start, '+1 month')\n  FROM months\n  WHERE month_start < '2026-04-01'\n)\nSELECT strftime('%Y-%m', m.month_start) AS month,\n       COUNT(o.order_id) AS orders\nFROM months AS m\nLEFT JOIN orders AS o\n  ON strftime('%Y-%m', o.order_date) = strftime('%Y-%m', m.month_start)\nGROUP BY m.month_start\nORDER BY m.month_start;", expectRows: 4 },
    { t: 'p', x: "April now appears with 0 orders. That matters on a chart: a missing month makes it look as if nothing was recorded, when really the month was skipped. {{date(month_start, '+1 month')}} is how SQLite adds a month, and other databases spell it differently, as the [date functions guide](/guides/sql-date-functions) shows. PostgreSQL also has a built-in {{generate_series}} function that makes lists like this without recursion." },

    { t: 'h2', x: 'RECURSIVE: when you need the word' },
    { t: 'p', x: 'The SQL standard says a recursive CTE must start with {{WITH RECURSIVE}}. Databases do not all agree, and they also differ in how they protect you from a query that never stops:' },
    { t: 'table', head: ['Database', 'WITH available from', 'The word RECURSIVE', 'Built-in limit on rounds'], rows: [
      ['SQLite', 'Version 3.8.3 (2014)', 'Allowed, but not required', 'None. Your stop condition must work. A {{LIMIT}} inside the CTE also stops it.'],
      ['PostgreSQL', 'Version 8.4 (2009)', 'Required when a CTE refers to itself', 'None. Your stop condition must work.'],
      ['MySQL', 'Version 8.0', 'Required when a CTE refers to itself', '1,000 levels by default ({{cte_max_recursion_depth}})'],
      ['SQL Server', '2005', 'Not used. Write plain {{WITH}}.', '100 levels by default. Change it with {{OPTION (MAXRECURSION n)}}.']
    ] },
    { t: 'p', x: 'So the habit that travels best is: write {{WITH RECURSIVE}} for a recursive CTE everywhere except SQL Server, where you leave the word out.' },

    { t: 'h2', x: 'Common mistakes with CTEs' },
    { t: 'ul', x: [
      '**Expecting a CTE to last.** It exists for one statement only. Run another query and the name is gone. If many queries need the same result, create a view.',
      '**A semicolon after the CTE.** The main query must follow the closing bracket directly. A semicolon there ends the statement before the main query starts.',
      '**A comma after the last CTE.** Commas go between CTEs, never between the last CTE and the main {{SELECT}}.',
      '**Writing {{WITH}} once per CTE.** For several CTEs, write {{WITH}} only at the very start and separate them with commas.',
      '**Forgetting {{RECURSIVE}} in PostgreSQL or MySQL.** The query fails because the CTE cannot see its own name. SQLite lets it pass, which hides the problem until you move the query.',
      '**No way to stop.** Make sure the repeating step eventually returns no rows. If the data might contain a loop, for example two people recorded as each other\'s manager, also stop at a maximum depth with a condition such as {{WHERE c.level < 10}}.'
    ] },

    { t: 'faq', x: [
      ['What does CTE stand for?', 'Common table expression. It is a named, temporary result defined with {{WITH}} at the start of a query.'],
      ['Is a CTE better than a subquery?', 'Not better, but easier to read when a query has several steps or uses the same result twice. For a short one-off value, a subquery is fine. Speed is usually about the same.'],
      ['Is a CTE saved in the database?', 'No. It disappears when the statement finishes. A view is the saved version of the same idea.'],
      ['Do I always need the word RECURSIVE?', 'In PostgreSQL and MySQL, yes, for a CTE that refers to itself. SQLite accepts the query without it, and SQL Server does not use the word at all.'],
      ['When should I use a recursive CTE?', 'When rows point at other rows in the same table, such as staff and managers, categories and sub-categories, or replies to replies. It is also handy for making lists your data lacks, such as every month in a range.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 9 */
{
  slug: 'sql-subqueries',
  updated: '2026-12-29',
  short: 'Subqueries',
  title: 'SQL Subqueries Explained: IN, EXISTS · SQL Visual Studio',
  h1: 'SQL subqueries explained: IN, EXISTS and correlated queries',
  desc: 'A subquery is a query inside a query. Learn scalar subqueries, IN, EXISTS and NOT EXISTS, correlated subqueries, subqueries in FROM, and when to use a join.',
  card: 'A query inside a query: one value, a list, a table or a yes / no check.',
  lede: 'Some questions need the answer to another question first. "Which orders are above average?" needs the average before it can start. A **subquery** is a query in brackets that answers that first question, so the main query can use the answer.',
  related: ['sql-cte-with', 'sql-joins', 'sql-null'],
  cta: { h: 'Practise queries inside queries', p: 'Paste any query from this guide into **Visualize** and run it on a real SQLite database in your browser. The **Joins** track in Practice then has challenges you can solve with a join, a subquery or both.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/practice', label2: 'Open Practice' },
  blocks: [
    { t: 'h2', x: 'The shapes a subquery can take' },
    { t: 'p', x: 'A subquery is any {{SELECT}} written in brackets inside another statement. What you can do with it depends on the shape of its result:' },
    { t: 'table', head: ['What the subquery returns', 'Usual name', 'Where it goes', 'Example'], rows: [
      ['One row, one column', 'Scalar subquery', 'Anywhere a single value fits, such as {{WHERE}} or {{SELECT}}', '{{(SELECT AVG(amount) FROM orders)}}'],
      ['One column, many rows', 'List subquery', 'After {{IN}} or {{NOT IN}}', '{{(SELECT customer_id FROM orders)}}'],
      ['Many rows and columns', 'Derived table', 'In {{FROM}}, like a table', '{{(SELECT ... GROUP BY ...) AS t}}'],
      ['Any rows at all?', 'EXISTS test', 'After {{EXISTS}} or {{NOT EXISTS}}', '{{EXISTS (SELECT 1 FROM orders WHERE ...)}}']
    ] },
    { t: 'p', x: 'We will meet each one in turn, using the usual {{customers}} and {{orders}} tables from the other guides.' },

    { t: 'h2', x: 'Scalar subquery: compare each row with one number' },
    { t: 'p', x: 'Which orders are bigger than the average order? You cannot write {{WHERE amount > AVG(amount)}}, because {{WHERE}} looks at one row at a time and an average needs all of them. Work the average out in a subquery instead:' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nWHERE amount > (SELECT AVG(amount) FROM orders)\nORDER BY order_id;', expectRows: 2 },
    { t: 'p', x: 'The database works out the inner query once, gets about 100.08, and uses that number as if you had typed it in. Orders 101 and 104 are above it. Order 107 has no amount, so its comparison is unknown and it is left out, as the [NULL guide](/guides/sql-null) explains.' },
    { t: 'p', x: 'A scalar subquery also works in the {{SELECT}} list. Here every order is shown with its distance from the average:' },
    { t: 'sql', sql: 'SELECT order_id, amount,\n       ROUND(amount - (SELECT AVG(amount) FROM orders), 2) AS vs_average\nFROM orders\nORDER BY order_id;', expectRows: 7 },
    { t: 'tip', x: 'The [window functions guide](/guides/sql-window-functions) shows another way to put an average beside every row: {{AVG(amount) OVER ()}}.' },

    { t: 'h2', x: 'IN with a subquery: match any value in a list' },
    { t: 'p', x: 'Which customers have placed at least one paid order? The subquery builds a list of customer ids, and {{IN}} checks each customer against it:' },
    { t: 'sql', sql: "SELECT name\nFROM customers\nWHERE customer_id IN (\n  SELECT customer_id FROM orders WHERE status = 'paid'\n)\nORDER BY name;", expectRows: 3 },
    { t: 'p', x: 'Run the inner query on its own to see the list:' },
    { t: 'sql', sql: `SELECT customer_id FROM orders WHERE status = 'paid';`, expectRows: 4, label: 'The list that IN checks against: 4 rows' },
    { t: 'p', x: 'Asha\'s id (1) is there twice, because Asha has two paid orders. That does not matter. {{IN}} only asks "is this id somewhere in the list?", so each customer appears once. A join would have listed Asha twice.' },

    { t: 'h2', x: 'EXISTS and NOT EXISTS: is there at least one?' },
    { t: 'p', x: '{{EXISTS}} asks a yes-or-no question: does this subquery return at least one row? It does not care what the rows contain, which is why people write {{SELECT 1}} inside it. Its most common use is finding things with no match. Which customers have never ordered?' },
    { t: 'sql', sql: 'SELECT name\nFROM customers AS c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders AS o\n  WHERE o.customer_id = c.customer_id\n);', expectRows: 1 },
    { t: 'p', x: 'Look at {{o.customer_id = c.customer_id}} inside the brackets. The subquery mentions {{c}}, a table from the **outer** query, so it is checked again for every customer. For Asha it finds orders, so {{NOT EXISTS}} is false and Asha is dropped. For Eli it finds none, so {{NOT EXISTS}} is true and Eli is kept.' },
    { t: 'warn', title: 'Why not NOT IN?', x: 'You could write {{WHERE customer_id NOT IN (SELECT customer_id FROM orders)}}, and with our data it gives the same answer. But if the subquery ever returns a {{NULL}}, {{NOT IN}} returns no rows at all. To see it happen, the next two queries first add an order that has no customer recorded.' },
    { t: 'sql', cap: 'Add one order with no customer, and NOT IN finds nobody', setup: "INSERT INTO orders VALUES (108, NULL, '2026-03-30', 30, 'pending');", sql: 'SELECT name\nFROM customers\nWHERE customer_id NOT IN (SELECT customer_id FROM orders);', expectRows: 0 },
    { t: 'sql', cap: 'Same data: NOT EXISTS still finds Eli', setup: "INSERT INTO orders VALUES (108, NULL, '2026-03-30', 30, 'pending');", sql: 'SELECT name\nFROM customers AS c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders AS o\n  WHERE o.customer_id = c.customer_id\n);', expectRows: 1 },
    { t: 'p', x: 'The [NULL guide](/guides/sql-null) explains why {{NOT IN}} behaves like this. The short rule: for "not in the other table", reach for {{NOT EXISTS}}.' },

    { t: 'h2', x: 'Correlated subqueries: a fresh answer for every row' },
    { t: 'p', x: 'A subquery that refers to the outer query, like the {{NOT EXISTS}} one above, is called **correlated**. It can return a value too. Which orders were bigger than **that customer\'s own** average?' },
    { t: 'sql', sql: 'SELECT order_id, customer_id, amount\nFROM orders AS o\nWHERE amount > (\n  SELECT AVG(amount) FROM orders\n  WHERE customer_id = o.customer_id\n)\nORDER BY order_id;', expectRows: 2 },
    { t: 'p', x: 'Here is each customer\'s own average, which is what the inner query works out:' },
    { t: 'sql', sql: `SELECT customer_id, AVG(amount) AS own_average
FROM orders
GROUP BY customer_id;`, expectRows: 4 },
    { t: 'p', x: 'Read it from the outside in. For order 101, {{o.customer_id}} is 1, so the inner query works out Asha\'s average: 100. The order is 120, which is above it, so order 101 is kept. For order 106 the inner query uses Ben\'s orders instead, whose average is 70.25. Chen and Dara have one order each, and a single order can never be above its own average.' },
    { t: 'note', x: 'In principle a correlated subquery runs once for every outer row. In practice, databases are good at rewriting it into something faster, so do not avoid it for speed alone. Write the clearest query first.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'A subquery in FROM: the derived table' },
    { t: 'p', x: 'A subquery that returns a whole table can sit in {{FROM}}, and the outer query treats it like any other table. This is handy for "summarise, then summarise again". On average, how many orders does each ordering customer have?' },
    { t: 'sql', sql: 'SELECT ROUND(AVG(order_count), 2) AS avg_orders_per_customer\nFROM (\n  SELECT customer_id, COUNT(*) AS order_count\n  FROM orders\n  GROUP BY customer_id\n) AS per_customer;', expectRows: 1 },
    { t: 'p', x: 'The inner query makes one row per customer with a count:' },
    { t: 'sql', sql: `SELECT customer_id, COUNT(*) AS order_count
FROM orders
GROUP BY customer_id;`, expectRows: 4, label: 'What per_customer holds: 4 rows' },
    { t: 'p', x: 'The outer query averages those counts: 7 orders shared by 4 customers is 1.75. The name after the closing bracket, {{AS per_customer}}, is the derived table\'s alias.' },
    { t: 'warn', title: 'Always give it a name', x: 'The SQL standard requires an alias for a subquery in {{FROM}}, and MySQL and SQL Server stop with an error without one. SQLite, and PostgreSQL from version 16, let you leave it out. Writing it costs nothing and keeps your query working everywhere.' },
    { t: 'p', x: 'Once a derived table grows, or you need the same one twice, a [CTE](/guides/sql-cte-with) usually reads better. It is the same idea, with the name moved to the top.' },

    { t: 'h2', x: 'Subquery or join?' },
    { t: 'p', x: 'Many questions can be answered either way. A few rules of thumb:' },
    { t: 'ul', x: [
      '**Need columns from the other table in the result?** Use a [join](/guides/sql-joins). A subquery in {{WHERE}} only filters. It cannot add the other table\'s columns to the result.',
      '**Only checking whether a match exists?** Use {{EXISTS}} or {{IN}}. They never repeat rows, while a join returns one row per match.',
      '**Looking for rows with no match?** Use {{NOT EXISTS}}, or a {{LEFT JOIN}} with {{IS NULL}}. Avoid {{NOT IN}} unless the list can never contain {{NULL}}.',
      '**Comparing with a total or an average?** Use a scalar subquery, or a window function.'
    ] },
    { t: 'p', x: 'Do not worry much about speed here. Modern databases often turn {{IN}}, {{EXISTS}} and joins into the same plan. Pick the version that says what you mean.' },

    { t: 'h2', x: 'Common mistakes with subqueries' },
    { t: 'ul', x: [
      '**A scalar subquery that returns more than one row.** PostgreSQL, MySQL and SQL Server stop with an error. SQLite quietly uses the first row and ignores the rest, which can give a wrong answer with no warning. Make sure the inner query can only return one row, for example by using an aggregate such as {{MAX}}.',
      '**{{NOT IN}} with a list that contains {{NULL}}.** It returns nothing. Use {{NOT EXISTS}}.',
      '**No alias on a subquery in {{FROM}}.** MySQL and SQL Server need one.',
      '**Forgetting to link back to the outer row.** {{EXISTS (SELECT 1 FROM orders)}} with no condition that mentions the outer table gives the same answer for every row: true, as long as the orders table is not empty.',
      '**Using {{=}} when the subquery returns a list.** {{WHERE customer_id = (SELECT customer_id FROM orders)}} expects a single value. Use {{IN}} when you expect several.',
      '**Nesting too deep.** Three levels of brackets are hard to read and hard to fix. Move the inner steps into a [CTE](/guides/sql-cte-with).'
    ] },

    { t: 'faq', x: [
      ['What is a subquery in SQL?', 'A {{SELECT}} written in brackets inside another statement. Its result is used as a single value, a list, a table, or a yes-or-no test with {{EXISTS}}.'],
      ['What is a correlated subquery?', 'A subquery that refers to a column of the outer query, so its answer can be different for each outer row. The {{NOT EXISTS}} example and the "above that customer\'s own average" example above are both correlated.'],
      ['What is the difference between IN and EXISTS?', '{{IN}} compares a value with a list that the subquery returns. {{EXISTS}} only checks whether the subquery returns any row. They usually agree, but {{NOT IN}} returns nothing when the list contains {{NULL}}, and {{NOT EXISTS}} does not have that problem.'],
      ['Is a subquery slower than a join?', 'Not necessarily. Databases often rewrite one into the other. Write the clearest version, and only change it if a real query turns out to be slow.'],
      ['Can a subquery return more than one column?', 'In {{FROM}}, yes. A subquery used as a single value, or after {{IN}}, should return one column.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 10 */
{
  slug: 'sql-date-functions',
  short: 'Date functions',
  title: 'SQL Date Functions for Beginners · SQL Visual Studio',
  h1: 'SQL date functions: group by month, add days and count the days between',
  desc: 'Work with dates in SQL: get the month, add days, count the days between two dates and group by month, plus the same tasks in PostgreSQL, MySQL and SQL Server.',
  card: 'Group by month, add days and count the days between, in every database.',
  lede: 'Dates look simple until you try to do sums with them. How many days between two orders? Which month was this? What date is 30 days later? SQL can answer all of these, but every database spells the answer a little differently. This guide shows SQLite first, then the same tasks side by side in PostgreSQL, MySQL and SQL Server.',
  related: ['sql-group-by-having', 'sql-select-where', 'sql-window-functions'],
  cta: { h: 'Practise with real dates', p: 'The **Date & Time** lessons in Learn walk through these functions with live examples, and the **Date & Time** track in Practice has graded challenges. Everything runs on SQLite in your browser.', href: '/#/learn', label: 'Open Learn', href2: '/#/practice', label2: 'Open Practice' },
  blocks: [
    { t: 'h2', x: 'How SQLite stores dates' },
    { t: 'p', x: 'SQLite has no special date type. Its documentation says so directly. Our {{orders}} table keeps each {{order_date}} as ordinary text, such as {{2026-02-11}}. The date functions read that text, do the maths, and hand text back.' },
    { t: 'p', x: 'This works because of the format: **year, month, day**, with dashes between them and leading zeros ({{2026-02-11}}, never {{2026-2-11}}). It is the international ISO 8601 format, and text written this way sorts in date order. Other formats do not. Compare a day-first date with an ISO date:' },
    { t: 'sql', sql: "SELECT '05/01/2026' < '28/12/2025' AS day_first_says,\n       '2026-01-05' < '2025-12-28' AS iso_says;", expectRows: 1 },
    { t: 'p', x: 'Both lines ask "is 5 January 2026 earlier than 28 December 2025?" The correct answer is no (0). The day-first text says yes (1), because text is compared character by character and "0" comes before "2". The ISO text gets it right.' },
    { t: 'note', x: 'PostgreSQL, MySQL and SQL Server have real {{DATE}} types, and you should use them there. The ideas in this guide are the same. Only the function names change.' },

    { t: 'h2', x: 'Reading parts of a date with strftime' },
    { t: 'p', x: '{{strftime(format, date)}} pulls pieces out of a date. In the format, {{%Y}} means the four-digit year, {{%m}} the month, {{%d}} the day and {{%w}} the day of the week, where 0 is Sunday:' },
    { t: 'sql', sql: "SELECT order_id, order_date,\n       strftime('%Y', order_date)    AS year,\n       strftime('%m', order_date)    AS month,\n       strftime('%Y-%m', order_date) AS year_month,\n       strftime('%w', order_date)    AS weekday\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: "The answers are text with leading zeros: the month is {{'02'}}, not 2. If you need a number for maths, convert it with {{CAST(strftime('%m', order_date) AS INTEGER)}}. To turn the weekday number into a name, use a [CASE expression](/guides/sql-case-when)." },

    { t: 'h2', x: 'Adding and subtracting time' },
    { t: 'p', x: "The {{date()}} function takes a date followed by any number of **modifiers**, applied from left to right. A modifier is a short instruction in quotes, such as {{'+30 days'}}, {{'-1 month'}} or {{'start of month'}}:" },
    { t: 'sql', sql: "SELECT order_id, order_date,\n       date(order_date, '+30 days')       AS due_date,\n       date(order_date, 'start of month') AS month_start,\n       date(order_date, 'start of month', '+1 month', '-1 day') AS month_end\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: 'Read the last column as a little recipe: go to the start of the month, jump forward one month, then step back one day. That always lands on the last day of the order\'s month, whether the month has 28, 30 or 31 days.' },
    { t: 'warn', title: 'Adding a month to the 31st', x: 'What is one month after 31 January? There is no 31 February, so every database has to choose. By default, SQLite rolls the spare days over into March:' },
    { t: 'sql', sql: "SELECT date('2026-01-31', '+1 month')          AS sqlite_default,\n       date('2026-01-31', '+1 month', 'floor') AS with_floor;", expectRows: 1 },
    { t: 'p', x: "PostgreSQL, MySQL and SQL Server all choose the last day of the month instead: 28 February. Recent SQLite versions accept a {{'floor'}} modifier straight after the month shift to do the same. If your query adds months to dates near the end of a month, test it on a 31st." },

    { t: 'h2', x: 'Counting the days between two dates with julianday' },
    { t: 'p', x: '{{julianday()}} turns a date into a plain number: the count of days since a fixed starting point thousands of years ago. The number itself is not interesting, but subtracting one from another gives the days in between. This is the method the SQLite documentation recommends:' },
    { t: 'sql', sql: "SELECT order_id, order_date,\n       CAST(julianday('2026-04-01') - julianday(order_date) AS INTEGER) AS days_before_april\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: "{{CAST(... AS INTEGER)}} drops any part of a day, which appears when the values include a time. We used the fixed date 1 April 2026 instead of today, so the numbers on this page never change. In your own queries, {{julianday('now')}} gives the current moment. Be aware that {{'now'}} is in **UTC**, not your local time, so close to midnight SQLite's \"today\" can be a different date from yours." },

    { t: 'h2', x: 'Group by month: the most common date task' },
    { t: 'p', x: 'How many orders, and how much money, each month? Turn each date into its year and month, then group by that:' },
    { t: 'sql', sql: "SELECT strftime('%Y-%m', order_date) AS month,\n       COUNT(*)    AS orders,\n       SUM(amount) AS revenue\nFROM orders\nGROUP BY month\nORDER BY month;", expectRows: 3 },
    { t: 'p', x: "Keep the year in the label. Grouping by {{strftime('%m', order_date)}} alone would put January 2026 and January 2027 in the same group. Also notice that a month with no orders would not appear at all, because there are no rows to group. The [CTE guide](/guides/sql-cte-with) shows how to make a row for every month so empty months show 0. Grouping itself is covered in [GROUP BY and HAVING](/guides/sql-group-by-having)." },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Filtering a date range safely' },
    { t: 'p', x: 'Because the dates are in {{YYYY-MM-DD}} form, ordinary comparisons work. The safest way to say "everything in March" is: **from the first day, up to but not including the first day of the next month**.' },
    { t: 'sql', sql: "SELECT order_id, order_date\nFROM orders\nWHERE order_date >= '2026-03-01'\n  AND order_date <  '2026-04-01'\nORDER BY order_date;", expectRows: 4 },
    { t: 'p', x: "Why not {{BETWEEN '2026-03-01' AND '2026-03-31'}}? It works for plain dates, but it goes wrong as soon as the values include a time, which is very common. Here is a small extra table of website visits with times:" },
    { t: 'sql', cap: 'BETWEEN misses the last day after midnight', setup: "CREATE TABLE visits (visit_id INTEGER, visited_at TEXT);\nINSERT INTO visits VALUES (1,'2026-03-30 09:15:00'),(2,'2026-03-31 08:00:00'),(3,'2026-03-31 17:45:00'),(4,'2026-04-01 00:10:00');", sql: "SELECT visit_id, visited_at\nFROM visits\nWHERE visited_at BETWEEN '2026-03-01' AND '2026-03-31';", expectRows: 1 },
    { t: 'p', x: "Both visits on 31 March are missing, because {{'2026-03-31 08:00:00'}} comes after {{'2026-03-31'}}. The half-open range catches them and still leaves out April:" },
    { t: 'sql', cap: 'From the 1st, up to but not including the next 1st', setup: "CREATE TABLE visits (visit_id INTEGER, visited_at TEXT);\nINSERT INTO visits VALUES (1,'2026-03-30 09:15:00'),(2,'2026-03-31 08:00:00'),(3,'2026-03-31 17:45:00'),(4,'2026-04-01 00:10:00');", sql: "SELECT visit_id, visited_at\nFROM visits\nWHERE visited_at >= '2026-03-01'\n  AND visited_at <  '2026-04-01';", expectRows: 3 },

    { t: 'h2', x: 'The same tasks in PostgreSQL, MySQL and SQL Server' },
    { t: 'p', x: 'This is where databases differ most. Each cell below was checked against that database\'s official documentation. {{d}}, {{d1}} and {{d2}} stand for date columns.' },
    { t: 'table', head: ['Task', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['Year as a number', "{{CAST(strftime('%Y', d) AS INTEGER)}}", '{{EXTRACT(YEAR FROM d)}}', '{{YEAR(d)}}', '{{YEAR(d)}}'],
      ['Year and month as text', "{{strftime('%Y-%m', d)}}", "{{to_char(d, 'YYYY-MM')}}", "{{DATE_FORMAT(d, '%Y-%m')}}", "{{FORMAT(d, 'yyyy-MM')}}"],
      ['Add 30 days', "{{date(d, '+30 days')}}", '{{d + 30}}', '{{DATE_ADD(d, INTERVAL 30 DAY)}}', '{{DATEADD(day, 30, d)}}'],
      ['Days from d1 to d2', '{{julianday(d2) - julianday(d1)}}', '{{d2 - d1}}', '{{DATEDIFF(d2, d1)}}', '{{DATEDIFF(day, d1, d2)}}'],
      ['First day of the month', "{{date(d, 'start of month')}}", "{{date_trunc('month', d)}} (gives a timestamp)", "{{DATE_FORMAT(d, '%Y-%m-01')}}", '{{DATETRUNC(month, d)}} in SQL Server 2022 and later, or {{DATEFROMPARTS(YEAR(d), MONTH(d), 1)}}'],
      ['Last day of the month', "{{date(d, 'start of month', '+1 month', '-1 day')}}", "{{(date_trunc('month', d) + interval '1 month')::date - 1}}", '{{LAST_DAY(d)}}', '{{EOMONTH(d)}}'],
      ['Today', "{{date('now')}} (UTC)", '{{CURRENT_DATE}}', '{{CURDATE()}}', '{{CONVERT(date, GETDATE())}}']
    ] },
    { t: 'p', x: "Two traps hide in that table. First, **DATEDIFF takes its dates in opposite orders**: MySQL is {{DATEDIFF(later, earlier)}}, while SQL Server is {{DATEDIFF(day, earlier, later)}}. Second, SQL Server's {{DATEDIFF}} counts **boundaries crossed**, so {{DATEDIFF(year, '2025-12-31', '2026-01-01')}} is 1, even though only one day passed." },

    { t: 'h2', x: 'Common mistakes with dates' },
    { t: 'ul', x: [
      '**Storing dates as day-first or month-first text.** It does not sort or compare correctly, as the first example showed. Store {{YYYY-MM-DD}}, or use a real date type.',
      '**Using {{BETWEEN}} on values that include a time.** The last day is cut short. Use {{>=}} the start and {{<}} the next start.',
      '**Grouping by month without the year.** Different years land in the same group. Group by year and month together.',
      "**Using {{'now'}} in examples, tests or saved reports.** The answer changes every day. Build a query against a fixed date, then switch to the current date when it works.",
      "**Ignoring time zones.** SQLite's {{'now'}} is UTC. Server databases use the server's clock and settings. Decide which time zone your data is in and store it consistently.",
      '**Expecting {{strftime}} to return a number.** It returns text. Convert it before doing arithmetic or comparing it with a number.',
      '**Copying a date function from another database.** SQLite has no {{DATEDIFF}}, and MySQL and SQL Server use different arguments for theirs. Check the table above.'
    ] },

    { t: 'faq', x: [
      ['Does SQLite have a DATE data type?', 'No. Store dates as {{YYYY-MM-DD}} text and use the date functions to work with them. The text sorts in date order, so comparisons and {{ORDER BY}} work as expected.'],
      ['How do I get the month from a date in SQL?', "{{strftime('%m', d)}} in SQLite (as text), {{EXTRACT(MONTH FROM d)}} in PostgreSQL, and {{MONTH(d)}} in MySQL and SQL Server."],
      ['How do I find the number of days between two dates?', 'In SQLite, subtract two {{julianday()}} values. In PostgreSQL, subtract one date from the other. MySQL has {{DATEDIFF(later, earlier)}} and SQL Server has {{DATEDIFF(day, earlier, later)}}.'],
      ['How do I group by week?', "In recent SQLite versions, {{strftime('%G-W%V', d)}} gives the ISO 8601 week, such as 2026-W11. Week numbering rules differ between databases and countries, so check which definition your reports need."],
      ['Why does my date query show a different day from my clock?', "Probably time zones. SQLite's {{'now'}} is in UTC. Add the {{'localtime'}} modifier, as in {{date('now', 'localtime')}}, to use your computer's local time."]
    ] }
  ]
},

/* ------------------------------------------------------------------ 11 */
{
  slug: 'history-of-sql',
  short: 'History of SQL',
  title: 'Where Did SQL Come From? A Short History · SQL Visual Studio',
  h1: 'Where did SQL come from? A short history for beginners',
  desc: 'Where SQL came from: Codd\'s 1970 idea, IBM\'s SEQUEL, the first commercial databases and the standards. Plus where to download SQLite and other databases.',
  card: 'From a 1970 research paper to the databases you use today.',
  lede: 'Every time you filter a spreadsheet, check a bank balance or search an online shop, there is a good chance a SQL query ran somewhere behind the scenes. SQL is one of the oldest tools in computing that people still use every day. Yet nobody planned it as a grand project. It started with one research paper in 1970 and a small team at IBM, and it spread because it solved a problem that kept costing people time.',
  related: ['what-is-sql', 'sql-select-where', 'install-sqlite'],
  cta: { h: 'Try the 50-year-old language in a minute', p: 'Open **Visualize**, pick an example, press **Watch it run**, and see each step of a query happen on a real database in your browser. Then read the guides in order, starting with [SELECT and WHERE](/guides/sql-select-where).', href: '/#/visualize', label: 'Open Visualize', href2: '/guides/', label2: 'All guides' },
  blocks: [
    { t: 'p', x: 'This is that story, in about five minutes. And because this is a SQL site, part of the timeline is a SQL table you can query.' },

    { t: 'h2', x: 'Before SQL: data you had to chase by hand' },
    { t: 'p', x: 'In the 1960s, computers stored business data in files and in early databases that worked like chains of linked records. To get an answer, a programmer wrote code that **followed the links**: start here, jump to that record, follow the pointer to the next one. If the way the data was stored changed, the programs that read it often had to be rewritten.' },
    { t: 'p', x: 'It was a bit like finding a library book by being told "go down the second corridor, turn left at the third shelf, and count seven books along". Fine, until someone moves the shelves.' },

    { t: 'h2', x: '1970: Edgar Codd has a simpler idea' },
    { t: 'p', x: 'Edgar F. "Ted" Codd was a mathematician at IBM\'s research laboratory in San Jose, California. In June 1970 he published a paper in the journal Communications of the ACM called **"A Relational Model of Data for Large Shared Data Banks"**.' },
    { t: 'p', x: 'His idea was to store data as simple **tables** (he called them relations) and let people ask for what they want without saying how to find it. You say "the customers in Delhi" and the system works out the route. If the storage underneath changes, your question still works.' },
    { t: 'p', x: 'If you have read [What is SQL?](/guides/what-is-sql), this is the idea you already know: tables, rows and columns, and a language that describes the result you want. Codd\'s paper described the model and a mathematical way to ask questions. It did not hand ordinary people an easy language. That came next.' },

    { t: 'h2', x: '1974: IBM builds a language people can read' },
    { t: 'p', x: 'In 1973 IBM started a research project called **System R**, to prove that a relational database could work well in practice and not just look elegant on paper. Part of that project was a query language. Two IBM researchers, **Donald Chamberlin and Raymond Boyce**, designed it, and in 1974 they published a paper about it called **"SEQUEL: A Structured English Query Language"**.' },
    { t: 'p', x: 'The goal was a language that read like an English instruction: select these things, from this table, where this is true. A language that analysts, not only programmers, could read.' },
    { t: 'p', x: 'IBM was not alone. At about the same time, a team at the University of California, Berkeley built another relational system, called **Ingres**, with its own language, **QUEL**. Several research groups were proving Codd right at once, and in time the industry settled on SQL.' },

    { t: 'h2', x: 'How SEQUEL became SQL' },
    { t: 'p', x: 'The name SEQUEL did not last. It turned out to be a trademark already held by another company, widely reported to be a British engineering firm, so IBM shortened it to **SQL**.' },
    { t: 'p', x: 'That is why you hear two pronunciations today: "sequel", from the original name, and the letters "S-Q-L". Both are common and both are understood. Oracle\'s own documentation, for example, says SQL is still pronounced "sequel".' },

    { t: 'h2', x: '1979 to 1983: from research to products' },
    { t: 'p', x: 'Meanwhile, a small California start-up moved first.' },
    { t: 'ul', x: [
      '**1977:** Larry Ellison, Bob Miner and Ed Oates founded a company called Software Development Laboratories. It was soon renamed Relational Software, Inc., and later took the name of its product: Oracle.',
      '**1979:** Relational Software released **Oracle Version 2**. Oracle\'s documentation calls it "the first commercially available implementation of SQL".',
      '**1981:** IBM released its own SQL product, **SQL/DS**.',
      '**1983:** IBM shipped **DB2**, which became one of the most influential database products of its time.'
    ] },
    { t: 'p', x: 'Once several competing companies supported SQL, learning it was worth the time. It worked across products, and that is what made it spread.' },

    { t: 'h2', x: '1986 onward: a standard' },
    { t: 'p', x: 'When many companies sell their own version of a language, the versions drift apart. To stop that, SQL was standardised: first by ANSI, the American national standards body, in **1986**, and then by ISO, the international body, in **1987**.' },
    { t: 'p', x: 'The standard has been revised many times since, and each version added things that learners now take for granted:' },
    { t: 'table', head: ['Year', 'Standard', 'What it is known for'], rows: [
      ['1986 / 1987', 'SQL-86', 'The first standard (ANSI in 1986, ISO in 1987)'],
      ['1989', 'SQL-89', 'A small revision'],
      ['1992', 'SQL-92', 'A major revision that most databases still follow closely'],
      ['1999', 'SQL:1999', 'Recursive queries ({{WITH RECURSIVE}}, see the [CTE guide](/guides/sql-cte-with)), plus grouping extras such as {{ROLLUP}}. Names switched to a colon.'],
      ['2003', 'SQL:2003', 'Window functions (see the [window functions guide](/guides/sql-window-functions))'],
      ['2016', 'SQL:2016', 'JSON support'],
      ['2023', 'SQL:2023', 'Querying data as graphs (SQL/PGQ), plus a JSON data type']
    ] },
    { t: 'ad', x: 'mid-article' },
    { t: 'p', x: 'No database follows the standard perfectly, and each adds its own extras. These differences are called **dialects**, and they are why a date function in one database can look different in another. Our guides point out the differences where they matter, for example in the [date functions guide](/guides/sql-date-functions).' },

    { t: 'h2', x: 'The history, as a SQL query' },
    { t: 'p', x: 'Here are some of the milestones above, stored in a small table called {{milestones}}. A plain {{SELECT}} reads them back in order:' },
    { t: 'sql', setup: "CREATE TABLE milestones (year INTEGER, event TEXT);\nINSERT INTO milestones VALUES\n (1970,'Codd publishes the relational model'),\n (1974,'Chamberlin and Boyce publish SEQUEL'),\n (1979,'Oracle Version 2 goes on sale'),\n (1983,'IBM ships DB2'),\n (1986,'First SQL standard (ANSI)'),\n (1992,'SQL-92 standard'),\n (1996,'POSTGRES project becomes PostgreSQL'),\n (2000,'SQLite project starts'),\n (2003,'Window functions arrive in SQL:2003'),\n (2023,'SQL:2023 standard');", sql: 'SELECT year, event\nFROM milestones\nORDER BY year;', expectRows: 10 },
    { t: 'p', x: 'And because it is a table, you can ask it questions. How many of these milestones fall in each decade? Dividing a whole number by 10 and multiplying by 10 again rounds the year down to its decade:' },
    { t: 'sql', setup: "CREATE TABLE milestones (year INTEGER, event TEXT);\nINSERT INTO milestones VALUES\n (1970,'Codd publishes the relational model'),\n (1974,'Chamberlin and Boyce publish SEQUEL'),\n (1979,'Oracle Version 2 goes on sale'),\n (1983,'IBM ships DB2'),\n (1986,'First SQL standard (ANSI)'),\n (1992,'SQL-92 standard'),\n (1996,'POSTGRES project becomes PostgreSQL'),\n (2000,'SQLite project starts'),\n (2003,'Window functions arrive in SQL:2003'),\n (2023,'SQL:2023 standard');", sql: 'SELECT (year / 10) * 10 AS decade,\n       COUNT(*) AS milestones\nFROM milestones\nGROUP BY decade\nORDER BY decade;', expectRows: 5 },
    { t: 'p', x: 'The 1970s come out on top, which fits the story: the idea, the language and the first product all arrived within ten years. {{GROUP BY}} is explained in [GROUP BY and HAVING](/guides/sql-group-by-having).' },

    { t: 'h2', x: 'The databases you will meet today' },
    { t: 'p', x: 'Thanks to the standard, the same core SQL runs on very different products:' },
    { t: 'ul', x: [
      '**SQLite** was started by D. Richard Hipp in 2000. It is not a separate server you run. It is a small library that keeps a whole database in a single file, and its code is in the **public domain**. Its own website calls it the most widely deployed database engine, because it is built into phones, browsers and countless apps. It is also what runs inside your browser tab when you use SQL Visual Studio (also called SQL Visual Explainer).',
      '**PostgreSQL** grew out of the POSTGRES research project at the University of California, Berkeley, led by Professor Michael Stonebraker. It took its current name in 1996. It is open source and popular for serious applications.',
      '**MySQL** began in Sweden in the mid-1990s and became one of the most widely used databases behind websites. Sun Microsystems bought the company behind MySQL in 2008, and Oracle bought Sun in 2010, so Oracle owns MySQL today.',
      '**MariaDB** is a community-led offshoot of MySQL.',
      '**Microsoft SQL Server** and **Oracle Database** are long-standing commercial databases. Both offer free editions for learning.'
    ] },

    { t: 'h2', x: 'Common myths about SQL' },
    { t: 'ul', x: [
      '**"Oracle invented SQL."** The language was designed at IBM. Oracle\'s company was the first to sell a SQL database.',
      '**"SQL is a product."** SQL is a language. MySQL, PostgreSQL, SQLite and SQL Server are products that understand it.',
      '**"Learning SQL on one database is wasted on another."** The core, {{SELECT}}, {{WHERE}}, {{JOIN}} and {{GROUP BY}}, is the same everywhere. Only details such as date functions change.',
      '**"SQL is old, so it must be on its way out."** It is old because it works. The standard still gets new features, most recently in 2023.'
    ] },

    { t: 'h2', x: 'Why SQL is still here' },
    { t: 'p', x: 'Most programming trends from the 1970s have vanished. SQL has not. A few reasons it has lasted:' },
    { t: 'ul', x: [
      '**You say what, not how.** The same query keeps working when the data grows or the storage changes.',
      '**It is readable.** A first query looks almost like a sentence. See [SELECT and WHERE](/guides/sql-select-where).',
      '**It is a standard.** Skills carry from one database to another.',
      '**Data kept its shape.** Business data still fits naturally into tables. See [SQL JOINs](/guides/sql-joins) for how those tables connect.'
    ] },

    { t: 'h2', x: 'Where to download SQLite and other databases' },
    { t: 'p', x: 'You do not need to install anything to learn SQL. You can run every example in our guides in your browser with [Visualize](/#/visualize) or [Practice](/#/practice). If you want a database on your own computer, these are the official pages. Our guide to [installing SQLite](/guides/install-sqlite) walks through the easiest one step by step.' },
    { t: 'table', head: ['Database', 'Good for', 'Official page'], rows: [
      ['SQLite', 'The easiest start: one file, no server', '[sqlite.org/download.html](https://www.sqlite.org/download.html)'],
      ['DB Browser for SQLite', 'A free, point-and-click window for SQLite files (a separate project, not part of SQLite)', '[sqlitebrowser.org/dl](https://sqlitebrowser.org/dl/)'],
      ['PostgreSQL', 'Learning a full-featured open-source server', '[postgresql.org/download](https://www.postgresql.org/download/)'],
      ['MySQL Community Server', 'Websites and web tutorials', '[dev.mysql.com/downloads/mysql](https://dev.mysql.com/downloads/mysql/)'],
      ['MariaDB', 'An open-source alternative to MySQL', '[mariadb.org/download](https://mariadb.org/download/)'],
      ['Microsoft SQL Server', 'Windows and business settings (choose the free Express or Developer edition)', '[microsoft.com/sql-server/sql-server-downloads](https://www.microsoft.com/en-us/sql-server/sql-server-downloads)'],
      ['Oracle Database Free', 'Trying Oracle\'s database without a licence', '[oracle.com/database/free](https://www.oracle.com/database/free/)']
    ] },
    { t: 'p', x: 'Always download from the official page, and read the licence for your use.' },

    { t: 'h2', x: 'Sources and further reading' },
    { t: 'ul', x: [
      'E. F. Codd, ["A Relational Model of Data for Large Shared Data Banks"](https://doi.org/10.1145/362384.362685), Communications of the ACM, 1970',
      'IBM, [The relational database](https://www.ibm.com/history/relational-database)',
      'Oracle, [History of SQL](https://docs.oracle.com/database/122/SQLRF/History-of-SQL.htm)',
      'SQLite, [About SQLite](https://www.sqlite.org/about.html) and [Most widely deployed SQL database engine](https://www.sqlite.org/mostdeployed.html)',
      'PostgreSQL, [A brief history of PostgreSQL](https://www.postgresql.org/docs/current/history.html)'
    ] },

    { t: 'faq', x: [
      ['Who invented SQL?', 'Donald Chamberlin and Raymond Boyce designed the language at IBM in the early 1970s. It builds on the relational model that Edgar Codd described in 1970.'],
      ['Is SQL the same as SEQUEL?', 'SEQUEL was the original name of the language. It was shortened to SQL because of a trademark conflict.'],
      ['How do you pronounce SQL?', 'Both "sequel" and "S-Q-L" are common, and people will understand either.'],
      ['Is SQL older than the World Wide Web?', 'Yes. SQL dates from the 1970s. The Web arrived in the early 1990s.'],
      ['Is SQL still worth learning?', 'Yes. Tables of data are everywhere, and SQL is still the standard way to ask questions of them.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 12 */
{
  slug: 'sql-case-when',
  updated: '2026-12-29',
  short: 'CASE expressions',
  title: 'SQL CASE WHEN Explained with Examples · SQL Visual Studio',
  h1: 'SQL CASE WHEN explained: if / else logic inside a query',
  desc: 'CASE is how SQL does if / else. Learn searched and simple CASE, how to sort values into buckets, conditional counts with SUM, custom sorting and the NULL traps.',
  card: 'Write if / else in SQL: labels, buckets and conditional counts.',
  lede: 'Spreadsheets have {{IF}}. Programming languages have {{if}} and {{else}}. SQL has {{CASE}}: an expression that checks conditions in order and returns the value for the first one that is true. It is how you add labels, sort values into buckets and count only the rows you care about.',
  related: ['sql-null', 'sql-group-by-having', 'sql-select-where'],
  cta: { h: 'Practise CASE on live data', p: 'Paste any query from this guide into **Visualize** and change the rules to see how the labels move. The **Expressions & Types** lessons in Learn cover {{CASE}} with more examples.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/learn', label2: 'Open Learn' },
  blocks: [
    { t: 'h2', x: 'Your first CASE' },
    { t: 'p', x: 'Label every order as small, medium or large, and say so when the amount is missing:' },
    { t: 'sql', sql: "SELECT order_id, amount,\n       CASE WHEN amount IS NULL THEN 'unknown'\n            WHEN amount >= 100  THEN 'large'\n            WHEN amount >= 60   THEN 'medium'\n            ELSE 'small'\n       END AS size\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: 'Read it like a list of questions, top to bottom. Is the amount missing? Then "unknown". If not, is it 100 or more? Then "large". If not, is it 60 or more? Then "medium". If nothing matched, {{ELSE}} gives "small". The whole thing, from {{CASE}} to {{END}}, is a single value, so it gets an alias like any other column.' },
    { t: 'ul', x: [
      '{{CASE}} starts the expression and {{END}} finishes it.',
      'Each {{WHEN condition THEN value}} is one rule.',
      '{{ELSE value}} is the fallback when no rule matched. It is optional.'
    ] },

    { t: 'h2', x: 'The first true WHEN wins' },
    { t: 'p', x: 'The database stops at the first {{WHEN}} that is true and ignores the rest. So the order of the rules matters. Here are the same rules in a careless order:' },
    { t: 'sql', cap: 'Wrong order: nothing can ever be large', sql: "SELECT order_id, amount,\n       CASE WHEN amount >= 60  THEN 'medium'\n            WHEN amount >= 100 THEN 'large'\n            ELSE 'small'\n       END AS size\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: 'Every amount of 100 or more is also 60 or more, so it stops at "medium" and never reaches the "large" rule. There is a second problem: order 107, with no amount, is now called "small". Comparing {{NULL}} with anything is never true, so it fell straight through to {{ELSE}}. That is why the first query checked {{IS NULL}} before anything else.' },
    { t: 'tip', x: 'Put the narrowest rule first, or write ranges that cannot overlap, such as {{amount >= 60 AND amount < 100}}. Then the order no longer matters.' },

    { t: 'h2', x: 'No ELSE means NULL' },
    { t: 'p', x: 'If no {{WHEN}} is true and there is no {{ELSE}}, the result is {{NULL}}:' },
    { t: 'sql', sql: "SELECT order_id, status,\n       CASE WHEN status = 'paid' THEN 'counts as revenue' END AS note\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: 'Sometimes that is exactly what you want. Often it is a surprise. Write an {{ELSE}} whenever an empty value would confuse the reader.' },

    { t: 'h2', x: 'The short form: simple CASE' },
    { t: 'p', x: 'When every rule compares the same column with a fixed value, you can write the column once, straight after {{CASE}}:' },
    { t: 'sql', sql: "SELECT order_id, status,\n       CASE status\n         WHEN 'paid'     THEN 'Money in'\n         WHEN 'refunded' THEN 'Money back'\n         WHEN 'pending'  THEN 'Waiting'\n         ELSE 'Other'\n       END AS label\nFROM orders\nORDER BY order_id;", expectRows: 7 },
    { t: 'p', x: 'This is called a **simple CASE**. The longer form, with a full condition after each {{WHEN}}, is a **searched CASE**. The searched form can do everything the simple one can, plus ranges, {{IS NULL}} and conditions on several columns.' },
    { t: 'warn', title: 'Simple CASE cannot find NULL', x: "A simple CASE compares with {{=}}, and {{NULL = NULL}} is not true. So {{CASE city WHEN NULL THEN 'no city' ...}} never matches. Use the searched form instead:" },
    { t: 'sql', sql: "SELECT name,\n       CASE city WHEN NULL THEN 'no city' ELSE city END      AS simple_form,\n       CASE WHEN city IS NULL THEN 'no city' ELSE city END AS searched_form\nFROM customers\nORDER BY customer_id;", expectRows: 5 },
    { t: 'p', x: "Look at Eli's row: the simple form missed the missing city, and the searched form caught it. For this particular job there is an even shorter way, {{COALESCE(city, 'no city')}}, explained in the [NULL guide](/guides/sql-null)." },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Sorting values into buckets' },
    { t: 'p', x: '{{CASE}} is an expression, so you can group by it. Count the orders in each size bucket:' },
    { t: 'sql', sql: "SELECT CASE WHEN amount IS NULL THEN 'unknown'\n            WHEN amount >= 100  THEN 'large'\n            WHEN amount >= 60   THEN 'medium'\n            ELSE 'small'\n       END AS size,\n       COUNT(*) AS orders\nFROM orders\nGROUP BY size\nORDER BY orders DESC, size;", expectRows: 4 },
    { t: 'p', x: 'Grouping by the alias {{size}} works in SQLite, PostgreSQL and MySQL. SQL Server does not allow a {{SELECT}} alias in {{GROUP BY}}, so there you repeat the whole {{CASE}} expression in the {{GROUP BY}}. The [order of execution guide](/guides/sql-order-of-execution) explains why aliases are tricky.' },

    { t: 'h2', x: 'Counting with CASE inside SUM' },
    { t: 'p', x: 'This is the trick that makes {{CASE}} a favourite. Put it inside an aggregate and you can count or add up only some of the rows, several different ways at once:' },
    { t: 'sql', sql: "SELECT COUNT(*) AS all_orders,\n       SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END)          AS paid_orders,\n       SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END)     AS paid_revenue,\n       SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END) AS refunded\nFROM orders;", expectRows: 1 },
    { t: 'p', x: 'For each row, the {{CASE}} gives 1 or 0 (or the amount or 0), and {{SUM}} adds them up. Without the {{SUM}} you can see the values it adds:' },
    { t: 'sql', sql: `SELECT order_id, status, amount,
       CASE WHEN status = 'paid' THEN 1 ELSE 0 END      AS paid_flag,
       CASE WHEN status = 'paid' THEN amount ELSE 0 END AS paid_amount
FROM orders
ORDER BY order_id;`, expectRows: 7 },
    { t: 'p', x: 'Add up {{paid_flag}} and you get 4. Add up {{paid_amount}} and you get 495. Add {{GROUP BY}} and you get a small report with one row per customer:' },
    { t: 'sql', sql: "SELECT c.name,\n       COUNT(o.order_id) AS orders,\n       SUM(CASE WHEN o.status = 'paid'    THEN 1 ELSE 0 END) AS paid,\n       SUM(CASE WHEN o.status = 'pending' THEN 1 ELSE 0 END) AS pending\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.name\nORDER BY c.customer_id;", expectRows: 5 },
    { t: 'p', x: 'The statuses used to be values in rows. Now each one has its own column. This is often called a **pivot**. Eli has no orders at all, and the {{LEFT JOIN}} keeps Eli in the report with zeros. See [GROUP BY and HAVING](/guides/sql-group-by-having) for more on grouping.' },
    { t: 'note', x: "SQLite and PostgreSQL also accept {{COUNT(*) FILTER (WHERE status = 'paid')}}, which says the same thing more directly. The {{CASE}} version works in every database." },

    { t: 'h2', x: 'Choosing your own sort order' },
    { t: 'p', x: 'A {{CASE}} in {{ORDER BY}} lets you sort by your own rules instead of alphabetically. Show pending orders first, because they need attention, then paid, then everything else:' },
    { t: 'sql', sql: "SELECT order_id, status, amount\nFROM orders\nORDER BY CASE status\n           WHEN 'pending' THEN 1\n           WHEN 'paid'    THEN 2\n           ELSE 3\n         END,\n         order_id;", expectRows: 7 },

    { t: 'h2', x: 'CASE in other databases' },
    { t: 'p', x: '{{CASE}} is part of the SQL standard and works the same way in SQLite, PostgreSQL, MySQL, SQL Server and Oracle. Some databases also have a shorter "if" function. These are handy, but they do not carry over from one database to another:' },
    { t: 'table', head: ['Database', 'Shorter form', 'Example'], rows: [
      ['SQLite', '{{iif()}}, from version 3.32.0', "{{iif(amount >= 100, 'large', 'small')}}"],
      ['MySQL', '{{IF()}}', "{{IF(amount >= 100, 'large', 'small')}}"],
      ['SQL Server', '{{IIF()}}', "{{IIF(amount >= 100, 'large', 'small')}}"],
      ['PostgreSQL', 'None', 'Use {{CASE}}'],
      ['Oracle', '{{DECODE()}}, for simple equality checks only', "{{DECODE(status, 'paid', 'Money in', 'Other')}}"]
    ] },
    { t: 'p', x: 'If you learn only one, learn {{CASE}}.' },

    { t: 'h2', x: 'Common mistakes with CASE' },
    { t: 'ul', x: [
      '**Forgetting {{END}}.** Every {{CASE}} needs one, even a short one. It is the most common syntax error with {{CASE}}.',
      '**Rules in the wrong order.** The first true {{WHEN}} wins, so put narrow rules before broad ones.',
      '**Forgetting {{NULL}}.** A {{NULL}} value fails every comparison and falls through to {{ELSE}}. Test {{IS NULL}} first if missing values need their own label.',
      '**{{WHEN NULL}} in a simple CASE.** It never matches. Use the searched form with {{IS NULL}}.',
      '**Mixing types in the results.** Make every {{THEN}} and the {{ELSE}} return the same kind of value. SQLite mixes text and numbers without complaint, but PostgreSQL rejects the query, and SQL Server tries to convert everything to one type and can fail while the query runs.',
      '**Forgetting that {{CASE}} returns a value, not an action.** It cannot run a different query or skip a row. To leave rows out, filter with {{WHERE}}.'
    ] },

    { t: 'faq', x: [
      ['Is there an IF statement in SQL?', 'Inside a query, use {{CASE}}. Some databases add short forms ({{iif}} in SQLite, {{IIF}} in SQL Server, {{IF}} in MySQL), but {{CASE}} is the standard way to choose a value in a query.'],
      ['What is the difference between a simple CASE and a searched CASE?', 'A simple CASE compares one value with a list of fixed values: {{CASE status WHEN \'paid\' THEN ...}}. A searched CASE has a full condition after each {{WHEN}}: {{CASE WHEN amount >= 100 THEN ...}}. The searched form is more flexible.'],
      ['Can I use CASE in WHERE, GROUP BY or ORDER BY?', 'Yes. {{CASE}} is an expression, so it can go anywhere a value can, as the bucket and sorting examples above show.'],
      ['Does CASE stop at the first match?', 'Yes. Once a {{WHEN}} is true, the later ones are not checked.'],
      ['What does CASE return when nothing matches?', 'The {{ELSE}} value, or {{NULL}} if there is no {{ELSE}}.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 13 */
{
  slug: 'sql-union-intersect-except',
  short: 'UNION, INTERSECT, EXCEPT',
  title: 'SQL UNION, INTERSECT and EXCEPT · SQL Visual Studio',
  h1: 'SQL UNION, INTERSECT and EXCEPT explained with examples',
  desc: 'Stack query results with UNION and UNION ALL, keep rows found in both with INTERSECT, and rows in one but not the other with EXCEPT. Rules, examples and traps.',
  card: 'Stack, match and subtract whole query results.',
  lede: 'A join puts two tables side by side. **Set operations** stack the results of two queries on top of each other instead. You can keep everything from both ({{UNION}}), only what appears in both ({{INTERSECT}}), or what is in the first but not the second ({{EXCEPT}}).',
  related: ['sql-joins', 'sql-subqueries', 'sql-null'],
  cta: { h: 'Combine results yourself', p: 'Paste any query from this guide into **Visualize** and run it on a real SQLite database in your browser. The **Set Ops & DML** lessons in Learn have more examples.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/learn', label2: 'Open Learn' },
  blocks: [
    { t: 'h2', x: 'Two lists of people' },
    { t: 'p', x: 'Besides the usual {{customers}} table, imagine the shop also ran a stall at a local market and collected a mailing list. That list lives in a second small table, {{subscribers}}. Some people are on both lists, some only on one:' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT name, email FROM subscribers;', expectRows: 4 },
    { t: 'p', x: 'Asha and Ben are customers and subscribers. Fay and Gus only subscribed. Dara is a customer who never subscribed. Chen and Eli are customers with no email at all. Every example below adds this table first.' },

    { t: 'h2', x: 'UNION: everything from both, without repeats' },
    { t: 'p', x: 'Who can the shop email? Everyone with an email address on either list:' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT email FROM customers WHERE email IS NOT NULL\nUNION\nSELECT email FROM subscribers\nORDER BY email;', expectRows: 5 },
    { t: 'p', x: 'The first query finds three emails and the second finds four, which makes seven rows. {{UNION}} removed the repeats, so Asha and Ben appear once each and the result has five rows. That is exactly what a mailing tool needs: nobody gets the same email twice.' },

    { t: 'h2', x: 'UNION ALL: everything, repeats included' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT email FROM customers WHERE email IS NOT NULL\nUNION ALL\nSELECT email FROM subscribers\nORDER BY email;', expectRows: 7 },
    { t: 'p', x: '{{UNION ALL}} simply stacks the two results: all seven rows, with Asha and Ben twice. Because it skips the work of finding and removing repeats, it is also faster. Use {{UNION ALL}} when you know there are no repeats, or when you want to keep them, for example to count them.' },
    { t: 'tip', x: 'A handy pattern is to add a label column so you can tell where each row came from: {{SELECT name, \'customer\' AS source FROM customers UNION ALL SELECT name, \'subscriber\' FROM subscribers}}.' },

    { t: 'h2', x: 'INTERSECT: only rows found in both' },
    { t: 'p', x: 'Which customers are also subscribers?' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT email FROM customers\nINTERSECT\nSELECT email FROM subscribers\nORDER BY email;', expectRows: 2 },
    { t: 'p', x: 'A row is kept only if it appears in both results. Asha and Ben are on both lists.' },

    { t: 'h2', x: 'EXCEPT: in the first, but not in the second' },
    { t: 'p', x: 'Which subscribers have never bought anything? Those are the people to send a welcome discount:' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT email FROM subscribers\nEXCEPT\nSELECT email FROM customers\nORDER BY email;', expectRows: 2 },
    { t: 'p', x: 'Turn it around and the question changes: customers who never subscribed.' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT email FROM customers WHERE email IS NOT NULL\nEXCEPT\nSELECT email FROM subscribers\nORDER BY email;', expectRows: 1 },
    { t: 'p', x: 'Unlike {{UNION}} and {{INTERSECT}}, the order of the two queries matters for {{EXCEPT}}. Read it as "first list, minus second list".' },
    { t: 'p', x: '{{EXCEPT}} is also a third way to find customers who never ordered, next to {{NOT EXISTS}} in the [subqueries guide](/guides/sql-subqueries) and the {{LEFT JOIN}} pattern in the [JOINs guide](/guides/sql-joins):' },
    { t: 'sql', sql: 'SELECT customer_id FROM customers\nEXCEPT\nSELECT customer_id FROM orders;', expectRows: 1 },
    { t: 'p', x: 'Customer 5 is Eli. The difference is that {{EXCEPT}} can only return the columns that both queries share, so to show Eli\'s name you would still need a join or a subquery.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'The rules every set operation follows' },
    { t: 'ul', x: [
      '**Same number of columns.** Both queries must return the same number of columns, matched by position, not by name.',
      '**Compatible types.** Each pair of columns should hold the same kind of value. SQLite is relaxed about this. PostgreSQL and SQL Server will refuse, or try to convert, if you stack text on numbers.',
      '**Names come from the first query.** The result\'s column names are the ones in the first {{SELECT}}.',
      '**One ORDER BY, at the very end.** It sorts the whole combined result. An {{ORDER BY}} inside the first query is an error.'
    ] },
    { t: 'p', x: 'Here are both lists of names stacked, with a label column. Notice the column names come from the first query, and the single {{ORDER BY}} sorts everything:' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: "SELECT name, 'customer' AS source FROM customers\nUNION ALL\nSELECT name, 'subscriber' FROM subscribers\nORDER BY name, source;", expectRows: 9 },

    { t: 'h2', x: 'How set operations treat NULL' },
    { t: 'p', x: 'Elsewhere in SQL, {{NULL = NULL}} is not true. Set operations are different: when they look for repeats, two {{NULL}} values count as the same. Leave out the {{WHERE email IS NOT NULL}} filter and watch what happens to Chen\'s and Eli\'s missing emails:' },
    { t: 'sql', setup: SUBSCRIBERS_SQL, sql: 'SELECT email FROM customers\nUNION\nSELECT email FROM subscribers\nORDER BY email;', expectRows: 6 },
    { t: 'p', x: 'The two {{NULL}} values were treated as repeats and merged into one row. The same rule applies to {{INTERSECT}}, {{EXCEPT}} and {{DISTINCT}}. More about {{NULL}} in the [NULL guide](/guides/sql-null).' },

    { t: 'h2', x: 'Set operations in other databases' },
    { t: 'table', head: ['Database', 'UNION and UNION ALL', 'INTERSECT and EXCEPT', 'INTERSECT ALL and EXCEPT ALL'], rows: [
      ['SQLite', 'Yes', 'Yes', 'No'],
      ['PostgreSQL', 'Yes', 'Yes', 'Yes'],
      ['MySQL', 'Yes', 'From version 8.0.31', 'From version 8.0.31'],
      ['SQL Server', 'Yes', 'Yes', 'No'],
      ['Oracle', 'Yes', '{{INTERSECT}} yes. Use {{MINUS}} for {{EXCEPT}}, or {{EXCEPT}} from version 21c.', 'From version 21c']
    ] },
    { t: 'p', x: 'If a database you use has no {{INTERSECT}} or {{EXCEPT}}, you can get the same answer with {{EXISTS}} and {{NOT EXISTS}}, which work everywhere.' },

    { t: 'h2', x: 'Common mistakes with set operations' },
    { t: 'ul', x: [
      '**Using {{UNION}} when you meant {{UNION ALL}}.** {{UNION}} quietly removes repeats, so totals or counts come out too small.',
      '**Different numbers of columns.** The query fails. Add a placeholder such as {{NULL AS email}} to the shorter side.',
      '**Columns in a different order.** Columns are matched by position, so names can end up under the wrong heading without any error.',
      '**{{ORDER BY}} in the middle.** Sort once, at the end of the whole statement.',
      '**Mixing {{INTERSECT}} with {{UNION}} or {{EXCEPT}} in one statement.** Databases disagree about which runs first. Split the steps into [CTEs](/guides/sql-cte-with) so the order is obvious.',
      '**Expecting {{EXCEPT}} to compare one column.** It compares whole rows. Two rows count as the same only if every column matches.'
    ] },

    { t: 'faq', x: [
      ['What is the difference between UNION and UNION ALL?', '{{UNION}} removes repeated rows from the combined result. {{UNION ALL}} keeps every row and is faster.'],
      ['What is the difference between UNION and JOIN?', 'A join puts columns from two tables side by side, matching rows on a condition. {{UNION}} stacks the rows of two queries on top of each other, and needs no matching condition.'],
      ['Does MySQL support EXCEPT and INTERSECT?', 'Yes, from MySQL 8.0.31. Older versions need {{NOT EXISTS}} or {{EXISTS}} instead.'],
      ['Is EXCEPT the same as MINUS?', 'Yes. {{MINUS}} is Oracle\'s traditional name for {{EXCEPT}}. Oracle 21c and later accept both.'],
      ['Can I use ORDER BY with UNION?', 'Yes, once, at the very end. It sorts the whole combined result.']
    ] }
  ]
},

/* ------------------------------------------------------------------ 14 */
{
  slug: 'install-sqlite',
  short: 'Install SQLite',
  title: 'Install SQLite and Practise SQL Locally · SQL Visual Studio',
  h1: 'Install SQLite and practise SQL on your own computer',
  desc: 'Get SQLite on Windows, macOS or Linux, open a database file, run your first query, import a CSV file, and try DB Browser for SQLite, a point-and-click tool.',
  card: 'Run SQLite on your own computer and load a CSV file into it.',
  lede: 'You never need to install anything to use SQL Visual Studio: a real SQLite database already runs in your browser. But sooner or later you may want a database of your own, on your own computer. SQLite is the easiest place to start. There is no server to set up, no account and no password. A whole database is one ordinary file.',
  related: ['what-is-sql', 'sql-select-where', 'history-of-sql'],
  cta: { h: 'Or load your CSV right here', p: 'Not ready to install anything? The **Data** screen in SQL Visual Studio loads your own CSV, SQL or SQLite file straight into the browser. The file never leaves your computer.', href: '/#/data', label: 'Open Data', href2: '/#/practice', label2: 'Open Practice' },
  blocks: [
    { t: 'h2', x: 'Why install SQLite at all?' },
    { t: 'ul', x: [
      'To keep your own data in a file that stays on your computer.',
      'To learn the command-line tool that many real projects use.',
      'To use the same database from your own programs. Python, for example, includes a {{sqlite3}} module in its standard library.',
      'To keep practising when you are offline.'
    ] },
    { t: 'p', x: 'If none of that matters yet, keep practising in the browser. Everything you learn carries over, because it is the same SQLite engine.' },

    { t: 'h2', x: 'Step 1: get the sqlite3 program' },
    { t: 'h3', x: 'Windows' },
    { t: 'ol', x: [
      'Open the official download page, [sqlite.org/download.html](https://www.sqlite.org/download.html).',
      'In the Windows section, download the zip file whose name starts with {{sqlite-tools-win-x64}}. It contains the command-line program, {{sqlite3.exe}}.',
      'Unzip it into a folder you can find again, such as {{C:\\sqlite}}.',
      'Open that folder in File Explorer, click the address bar, type {{cmd}} and press Enter. A Command Prompt window opens in that folder.'
    ] },
    { t: 'note', x: 'You can also double-click {{sqlite3.exe}}. The SQLite documentation explains that it then uses a temporary in-memory database, which is deleted when you close the window. That is fine for a quick experiment, but nothing is saved until you open a file, as in step 2.' },
    { t: 'h3', x: 'macOS' },
    { t: 'p', x: 'macOS already includes {{sqlite3}}. Open **Terminal** and type {{sqlite3 -version}}. If it prints a version number, you are ready. The built-in copy may be older than the newest release, which is fine for learning.' },
    { t: 'h3', x: 'Linux' },
    { t: 'p', x: 'Most distributions have a package. On Debian or Ubuntu, run {{sudo apt install sqlite3}}. Then check it with {{sqlite3 -version}}.' },

    { t: 'h2', x: 'Step 2: open or create a database file' },
    { t: 'p', x: 'In the terminal, type {{sqlite3}} followed by a file name. If the file does not exist yet, SQLite creates it for you:' },
    { t: 'code', x: 'sqlite3 shop.db' },
    { t: 'p', x: 'The prompt changes to {{sqlite>}}. You can now type SQL statements, each ending with a semicolon, or **dot commands**. Dot commands start with a full stop, control the program itself, and do not need a semicolon. These are the ones you will use most:' },
    { t: 'table', head: ['Dot command', 'What it does'], rows: [
      ['{{.help}}', 'Lists every dot command'],
      ['{{.tables}}', 'Lists the tables in the database'],
      ['{{.schema customers}}', 'Shows the {{CREATE TABLE}} statement for a table'],
      ['{{.headers on}}', 'Shows column names above results'],
      ['{{.mode column}}', 'Lines results up in neat columns'],
      ['{{.open other.db}}', 'Opens a different database file'],
      ['{{.import --csv file.csv name}}', 'Loads a CSV file into a table'],
      ['{{.quit}}', 'Leaves SQLite']
    ] },

    { t: 'h2', x: 'Step 3: your first table and query' },
    { t: 'p', x: 'Type these lines at the {{sqlite>}} prompt. They create the same {{customers}} table used in all our guides:' },
    { t: 'code', x: ".headers on\n.mode column\nCREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT, email TEXT);\nINSERT INTO customers VALUES\n (1,'Asha','Delhi','asha@example.com'),\n (2,'Ben','Leeds','ben@example.com'),\n (3,'Chen','Austin',NULL),\n (4,'Dara','Delhi','dara@example.com'),\n (5,'Eli',NULL,NULL);" },
    { t: 'p', x: 'Now ask it a question. You should see the same two rows that appear here:' },
    { t: 'sql', sql: "SELECT name, city\nFROM customers\nWHERE city = 'Delhi';", expectRows: 2 },
    { t: 'p', x: 'The table is saved in {{shop.db}} straight away. Type {{.quit}}, start {{sqlite3 shop.db}} again, and {{.tables}} still lists {{customers}}. If filtering is new to you, read [SELECT and WHERE](/guides/sql-select-where) next.' },

    { t: 'h2', x: 'Step 4: import a CSV file' },
    { t: 'p', x: 'SQL Visual Studio has a sample file of 60 made-up orders. [Download sample-sales.csv](/examples/sample-sales.csv) and save it in the same folder as {{shop.db}}. Then, at the {{sqlite>}} prompt:' },
    { t: 'code', x: '.import --csv sample-sales.csv sales\n.tables' },
    { t: 'p', x: 'Because there was no table called {{sales}} yet, SQLite created one and used the first line of the file for the column names. Check that every row arrived:' },
    { t: 'sql', setup: SALES_CSV_SQL, sql: 'SELECT COUNT(*) AS orders\nFROM sales;', expectRows: 1 },
    { t: 'h3', x: 'The catch: every column arrives as text' },
    { t: 'p', x: 'The import does not guess what kind of data each column holds. Every value is stored as text, and text sorts character by character. Ask for the three most expensive items and see what happens:' },
    { t: 'sql', cap: 'Sorted as text: wrong', setup: SALES_CSV_SQL, sql: 'SELECT product, unit_price\nFROM sales\nORDER BY unit_price DESC\nLIMIT 3;', expectRows: 3 },
    { t: 'p', x: 'Those are not the most expensive items. The monitors cost over 11,000, but as text "11342.64" starts with "1", and "1" sorts below "8". Convert the text to a number with {{CAST}} and the answer is right:' },
    { t: 'sql', cap: 'Sorted as numbers: right', setup: SALES_CSV_SQL, sql: 'SELECT product, unit_price\nFROM sales\nORDER BY CAST(unit_price AS REAL) DESC\nLIMIT 3;', expectRows: 3 },
    { t: 'p', x: 'With the conversion in place, the data is ready for real questions. Here is the revenue for each region:' },
    { t: 'sql', setup: SALES_CSV_SQL, sql: 'SELECT region,\n       COUNT(*) AS orders,\n       ROUND(SUM(CAST(quantity AS INTEGER) * CAST(unit_price AS REAL)), 2) AS revenue\nFROM sales\nGROUP BY region\nORDER BY revenue DESC;', expectRows: 5 },
    { t: 'p', x: 'Four regions were expected, but there is a fifth row with a blank name. Two orders in the file (1017 and 1044) have nothing in the region column. A CSV file has no way to say {{NULL}}, so the import stored empty text instead. {{NULLIF(region, \'\')}} turns empty text into a real {{NULL}}, and [COALESCE](/guides/sql-null) then gives it a label:' },
    { t: 'sql', setup: SALES_CSV_SQL, sql: "SELECT COALESCE(NULLIF(region, ''), 'unknown') AS region,\n       COUNT(*) AS orders\nFROM sales\nGROUP BY 1\nORDER BY orders DESC;", expectRows: 5 },
    { t: 'p', x: 'Real data is rarely perfectly clean, and imported files are where the gaps show up first. It is worth checking each column for blanks before you trust a total. The [CSV analysis guide](/guides/sql-analyze-csv) checks and cleans this same file step by step, then answers real questions with it.' },
    { t: 'p', x: 'The long-term fix is to create the table yourself, with the right types, before importing. When the table already exists, SQLite treats every line of the file as data, including the heading line, so tell it to skip that line:' },
    { t: 'code', x: 'CREATE TABLE sales (\n  order_id INTEGER, order_date TEXT, customer TEXT, region TEXT, city TEXT,\n  product TEXT, category TEXT, quantity INTEGER, unit_price REAL,\n  discount REAL, payment_method TEXT, status TEXT\n);\n.import --csv --skip 1 sample-sales.csv sales' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Step 5 (optional): a point-and-click tool' },
    { t: 'p', x: '**DB Browser for SQLite** is a free program that opens SQLite files in a window. You can browse tables like a spreadsheet and run SQL in a separate tab. It is a separate project, not part of SQLite. Download it from its official page, [sqlitebrowser.org/dl](https://sqlitebrowser.org/dl/), which has versions for Windows, macOS and Linux, then open the {{shop.db}} file you made above.' },
    { t: 'p', x: 'Graphical tools are comfortable, but it is worth knowing the command line too. It is the same everywhere, it is easy to script, and every answer you find online about SQLite will assume it.' },

    { t: 'h2', x: 'SQLite next to other databases' },
    { t: 'p', x: 'SQLite is a library that reads and writes a file. PostgreSQL, MySQL and SQL Server are servers: programs that run all the time, accept connections from many users, and need an account and password. That makes them a bigger first step. The SQL you write is mostly the same, and our guides point out the differences. [Where did SQL come from?](/guides/history-of-sql) lists the official download page for each.' },

    { t: 'h2', x: 'Common mistakes when starting out' },
    { t: 'ul', x: [
      '**Typing SQL at the wrong prompt.** SQL goes after {{sqlite>}}, not at the normal Command Prompt or Terminal prompt.',
      '**Forgetting the semicolon.** Without it, SQLite waits for more and shows a continuation prompt, {{...>}}. Type {{;}} and press Enter.',
      '**Losing your work after double-clicking {{sqlite3.exe}}.** That starts a temporary database. Run {{.open shop.db}} before creating tables.',
      '**Running the import from the wrong folder.** {{.import}} looks for the file in the folder where you started {{sqlite3}}. Start it in the folder that holds the CSV, or give the full path.',
      '**Trusting imported numbers.** They arrive as text. Use {{CAST}}, or create the table with types before importing.',
      '**Downloading from an unofficial site.** Get SQLite from sqlite.org and DB Browser for SQLite from sqlitebrowser.org.'
    ] },

    { t: 'faq', x: [
      ['Is SQLite free?', 'Yes. Its code is in the public domain, so it is free for any use, personal or commercial.'],
      ['Does SQLite need a server?', 'No. It is a library that reads and writes an ordinary file. There is nothing to start or stop, and no user name or password.'],
      ['Is the SQLite on my computer the same as the one in SQL Visual Studio?', 'Yes, it is the same engine. SQL Visual Studio (SQL Visual Explainer) runs SQLite built for the browser, so queries that work here work in the sqlite3 program too, as long as both versions support the features you use.'],
      ['Where is my database stored?', 'In the file you named, in the folder where you started {{sqlite3}}. You can copy or back it up like any other file.'],
      ['How do I see which version I have?', 'Run {{sqlite3 -version}} in the terminal, or {{SELECT sqlite_version();}} at the {{sqlite>}} prompt.']
    ] }
  ]
},
{
  slug: 'sql-insert-update-delete',
  short: 'INSERT, UPDATE, DELETE',
  title: 'SQL INSERT, UPDATE and DELETE Explained · SQL Visual Studio',
  h1: 'INSERT, UPDATE and DELETE: changing data safely',
  desc: 'Add, change and remove rows with INSERT, UPDATE and DELETE. Check the rows with SELECT first, undo with ROLLBACK, and avoid the missing WHERE mistake.',
  card: 'Add, change and remove rows without losing data you meant to keep.',
  lede: 'Every guide so far has only read data. A SELECT can never hurt anything: run it a hundred times and the table is the same. INSERT, UPDATE and DELETE are different. They change what is stored, and a small slip can change every row at once. This guide shows all three on the same shop data, and the one habit that keeps you safe: look at the rows with SELECT before you change them.',
  related: ['sql-select-where', 'sql-null', 'sql-subqueries'],
  cta: { h: 'Practise where nothing can break', p: 'The database in SQL Visual Studio lives inside your browser tab, so a wrong UPDATE or DELETE there harms nothing. Open **Learn** and find the **Set Ops & DML** group for lessons on changing data, then try your own statements.', href: '/#/learn', label: 'Open Learn', href2: '/#/practice', label2: 'Open Practice' },
  blocks: [
    { t: 'p', x: 'Every example below starts from the same two tables. Each example runs on a fresh copy, so a change in one example does not carry over to the next.' },
    { t: 'tables', x: ['customers', 'orders'] },

    { t: 'h2', x: 'Three statements that change data' },
    { t: 'table', head: ['Statement', 'What it does', 'Needs a WHERE?'], rows: [
      ['{{INSERT}}', 'Adds new rows', 'No. It never touches existing rows.'],
      ['{{UPDATE}}', 'Changes values in rows that are already there', 'Almost always. Without one, every row changes.'],
      ['{{DELETE}}', 'Removes rows', 'Almost always. Without one, every row goes.']
    ] },
    { t: 'p', x: 'All three work on one table at a time. None of them shows a result table on its own. To see what happened, you run a SELECT afterwards. That is what every example on this page does: the change is shown first, then the SELECT, then the real result.' },

    { t: 'h2', x: 'INSERT: add a new row' },
    { t: 'p', x: 'Write the table name, the columns you are filling in brackets, then {{VALUES}} with the values in the same order. Text goes in single quotes. Numbers do not.' },
    { t: 'sql', cap: 'Add one customer, then look at the table', pre: `INSERT INTO customers (customer_id, name, city, email)
VALUES (6, 'Fay', 'Pune', 'fay@example.com');`, sql: `SELECT * FROM customers;`, expectRows: 6 },
    { t: 'p', x: 'Fay is now row 6. Listing the columns is optional in SQL, but always do it. It makes the statement easy to read, and it keeps working if someone adds a column to the table later.' },
    { t: 'h3', x: 'Columns you leave out become NULL' },
    { t: 'p', x: 'You do not have to fill every column. Any column you leave out gets its default value, which is [NULL](/guides/sql-null) unless the table says otherwise.' },
    { t: 'sql', pre: `INSERT INTO customers (customer_id, name)
VALUES (6, 'Fay');`, sql: `SELECT * FROM customers WHERE customer_id = 6;`, expectRows: 1 },
    { t: 'h3', x: 'Several rows in one statement' },
    { t: 'p', x: 'Put a comma between each bracketed row. This is quicker to write and quicker to run than one INSERT per row.' },
    { t: 'sql', pre: `INSERT INTO customers (customer_id, name, city)
VALUES (6, 'Fay', 'Pune'),
       (7, 'Gus', 'Leeds');`, sql: `SELECT * FROM customers WHERE customer_id > 5;`, expectRows: 2 },
    { t: 'h3', x: 'Let the database choose the id' },
    { t: 'p', x: 'In SQLite, a column declared {{INTEGER PRIMARY KEY}} fills itself in if you leave it out. SQLite usually picks one more than the largest id already in the table. The {{RETURNING}} clause at the end hands back the new row, so you can see the id it chose without a second query.' },
    { t: 'sql', sql: `INSERT INTO customers (name, city)
VALUES ('Fay', 'Pune')
RETURNING customer_id, name, city;`, expectRows: 1, label: 'Returned by the INSERT: 1 row' },
    { t: 'note', x: 'SQLite has supported {{RETURNING}} since version 3.35.0, and PostgreSQL has it too. MySQL has no {{RETURNING}}, so run a SELECT afterwards. SQL Server uses an {{OUTPUT}} clause instead. There is a full comparison near the end of this page.' },
    { t: 'h3', x: 'Copy rows from a query' },
    { t: 'p', x: 'Instead of {{VALUES}}, an INSERT can take its rows from a SELECT. Here a new table collects the large orders. The first statement creates the table; the [CREATE TABLE guide](/guides/sql-create-table) covers that properly.' },
    { t: 'sql', pre: `CREATE TABLE big_orders (order_id INTEGER, amount REAL);

INSERT INTO big_orders (order_id, amount)
SELECT order_id, amount FROM orders WHERE amount >= 100;`, sql: `SELECT * FROM big_orders;`, expectRows: 2 },

    { t: 'h2', x: 'The safe habit: SELECT first' },
    { t: 'p', x: 'An UPDATE or DELETE changes exactly the rows its {{WHERE}} clause matches. So before you run one, run a SELECT with the **same** WHERE and read the rows it returns. If they are the rows you meant, swap SELECT for UPDATE or DELETE and keep the WHERE exactly as it is.' },
    { t: 'ol', x: [
      'Write {{SELECT * FROM orders WHERE ...}} and run it.',
      'Count the rows. Are they the right ones? Are there more than you expected?',
      'Change only the first line: {{SELECT *}} becomes {{UPDATE orders SET ...}} or {{DELETE}}.',
      'Run it, then run the SELECT again to check the result.'
    ] },
    { t: 'p', x: 'This takes ten seconds and catches most mistakes, including the worst one: a WHERE that matches far more rows than you thought. If WHERE itself is new to you, read [SELECT and WHERE](/guides/sql-select-where) first.' },

    { t: 'h2', x: 'UPDATE: change rows that already exist' },
    { t: 'p', x: 'Order 107 has no amount yet. Suppose it turns out to be 35. Step one is to look at the row:' },
    { t: 'sql', cap: 'Step 1: look first', sql: `SELECT * FROM orders WHERE order_id = 107;`, expectRows: 1, label: 'The rows the UPDATE will change: 1 row' },
    { t: 'p', x: 'One row, the right one. Now the UPDATE, with the same WHERE. {{SET}} names the column and its new value.' },
    { t: 'sql', cap: 'Step 2: change it, then check', pre: `UPDATE orders
SET amount = 35
WHERE order_id = 107;`, sql: `SELECT * FROM orders WHERE order_id = 107;`, expectRows: 1 },
    { t: 'h3', x: 'Several columns at once' },
    { t: 'p', x: 'Separate each column with a comma inside one {{SET}}.' },
    { t: 'sql', pre: `UPDATE orders
SET amount = 35, status = 'paid'
WHERE order_id = 107;`, sql: `SELECT * FROM orders WHERE order_id = 107;`, expectRows: 1 },
    { t: 'h3', x: 'Using the old value' },
    { t: 'p', x: 'The new value can be worked out from the old one. Here every pending order gets 5 added for delivery. Look closely at the result:' },
    { t: 'sql', pre: `UPDATE orders
SET amount = amount + 5
WHERE status = 'pending';`, sql: `SELECT * FROM orders WHERE status = 'pending';`, expectRows: 2 },
    { t: 'p', x: 'Order 105 went from 60 to 65. Order 107 is still NULL, because NULL plus 5 is NULL: if you do not know the amount, you do not know the amount plus 5 either. The UPDATE did not fail. It quietly left a NULL behind.' },
    { t: 'h3', x: 'How many rows changed?' },
    { t: 'p', x: 'After a change, SQLite\'s {{changes()}} function tells you how many rows the last INSERT, UPDATE or DELETE touched. Compare it with the count from your look-first SELECT.' },
    { t: 'sql', pre: `UPDATE orders
SET status = 'paid'
WHERE status = 'pending';`, sql: `SELECT changes() AS rows_changed;`, expectRows: 1 },
    { t: 'h3', x: 'The NULL trap' },
    { t: 'p', x: 'Say you want to put the text {{none}} in every missing email. Testing with {{= NULL}} looks right, but nothing is ever equal to NULL, so the WHERE matches no rows:' },
    { t: 'sql', pre: `UPDATE customers
SET email = 'none'
WHERE email = NULL;`, sql: `SELECT changes() AS rows_changed;`, expectRows: 1, label: 'Nothing changed: 0 rows' },
    { t: 'p', x: 'No error, no warning, and nothing changed. Write {{WHERE email IS NULL}} instead, which matches Chen and Eli. The [NULL guide](/guides/sql-null) explains why.' },
    { t: 'h3', x: 'Choosing rows with another table' },
    { t: 'p', x: 'An UPDATE changes one table, but its WHERE can look at another table through a [subquery](/guides/sql-subqueries). Here every order from a customer in Leeds goes back to pending:' },
    { t: 'sql', pre: `UPDATE orders
SET status = 'pending'
WHERE customer_id IN (SELECT customer_id FROM customers WHERE city = 'Leeds');`, sql: `SELECT order_id, customer_id, status FROM orders WHERE customer_id = 2;`, expectRows: 2 },
    { t: 'warn', title: 'UPDATE with no WHERE changes every row', x: [
      'Leave out the WHERE and the UPDATE applies to the whole table. There is no "are you sure?" question.',
      'Here someone meant to mark one order as paid. Order 103, which was refunded, is now paid as well. So is every other order.'
    ] },
    { t: 'sql', pre: `UPDATE orders
SET status = 'paid';`, sql: `SELECT order_id, status FROM orders;`, expectRows: 7, label: 'Every order is now paid: 7 rows' },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'DELETE: remove rows' },
    { t: 'p', x: 'DELETE needs no column list, because it removes whole rows. The look-first habit matters most here, because a deleted row is gone. Suppose refunded orders should be removed:' },
    { t: 'sql', cap: 'Step 1: look first', sql: `SELECT * FROM orders WHERE status = 'refunded';`, expectRows: 1, label: 'The rows the DELETE will remove: 1 row' },
    { t: 'sql', cap: 'Step 2: delete, then check', pre: `DELETE FROM orders
WHERE status = 'refunded';`, sql: `SELECT * FROM orders;`, expectRows: 6 },
    { t: 'p', x: 'Order 103 is gone, and the other six are untouched.' },
    { t: 'warn', title: 'DELETE with no WHERE empties the table', x: 'The table itself stays, with its columns, but every row is removed.' },
    { t: 'sql', pre: `DELETE FROM orders;`, sql: `SELECT COUNT(*) AS orders_left FROM orders;`, expectRows: 1 },
    { t: 'p', x: 'Sometimes that is what you want, for example to clear out test data. SQLite has no separate command for it: it is not in SQLite\'s list of SQL statements, and trying it gives an error. Other databases, such as PostgreSQL, have {{TRUNCATE}} for this.' },
    { t: 'sql', sql: `TRUNCATE TABLE orders;`, expectError: 'syntax error', label: 'Error: SQLite has no TRUNCATE' },
    { t: 'p', x: 'Do not confuse DELETE with {{DROP TABLE}}. DELETE removes rows and keeps the empty table. DROP TABLE removes the table itself, columns and all.' },

    { t: 'h2', x: 'An undo button: transactions' },
    { t: 'p', x: 'Normally a database saves each statement the moment it finishes. This is called **autocommit**. SQLite, PostgreSQL and MySQL all work this way by default, and SQL Server usually does too. So once an UPDATE or DELETE has run, there is no undo.' },
    { t: 'p', x: 'A **transaction** changes that. Type {{BEGIN}} first. Your changes then stay provisional until you decide: {{COMMIT}} saves them, {{ROLLBACK}} throws them away. Here the whole orders table is deleted, and then the delete is rolled back:' },
    { t: 'sql', pre: `BEGIN;
DELETE FROM orders;
ROLLBACK;`, sql: `SELECT COUNT(*) AS orders_left FROM orders;`, expectRows: 1, label: 'All 7 orders are back: 1 row' },
    { t: 'p', x: 'And here a change is kept with COMMIT:' },
    { t: 'sql', pre: `BEGIN;
UPDATE orders SET status = 'paid' WHERE order_id = 105;
COMMIT;`, sql: `SELECT order_id, status FROM orders WHERE order_id = 105;`, expectRows: 1 },
    { t: 'tip', title: 'A safe routine for real data', x: 'Type BEGIN. Run your UPDATE or DELETE. Run a SELECT to check the result. If it looks right, COMMIT. If anything looks wrong, ROLLBACK and nothing has changed.' },

    { t: 'h2', x: 'When the database says no' },
    { t: 'p', x: 'Some mistakes are caught for you. The database refuses the statement, shows an error and changes nothing. These are the three you will meet first. Each error below is the real message from SQLite.' },
    { t: 'h3', x: 'The id is already taken' },
    { t: 'p', x: 'Each {{customer_id}} must be unique, because it is the primary key. Customer 2 already exists:' },
    { t: 'sql', sql: `INSERT INTO customers (customer_id, name, city)
VALUES (2, 'Ben', 'York');`, expectError: 'UNIQUE constraint failed: customers.customer_id' },
    { t: 'h3', x: 'A required column is missing' },
    { t: 'p', x: 'The {{name}} column was created as {{NOT NULL}}, so every customer must have one:' },
    { t: 'sql', sql: `INSERT INTO customers (customer_id, city)
VALUES (6, 'Pune');`, expectError: 'NOT NULL constraint failed: customers.name' },
    { t: 'h3', x: 'The values do not match the columns' },
    { t: 'p', x: 'Without a column list, you must give a value for every column, in table order. The customers table has four columns, and this gives three:' },
    { t: 'sql', sql: `INSERT INTO customers
VALUES (6, 'Fay', 'Pune');`, expectError: 'table customers has 4 columns but 3 values were supplied' },

    { t: 'h2', x: 'Insert, or update if it already exists' },
    { t: 'p', x: 'Back to the first error. Often you want this: add the row if it is new, and update it if it is already there. That is called an **upsert**. In SQLite you add {{ON CONFLICT}} to the INSERT and say what to do instead. {{excluded}} means the row you tried to insert.' },
    { t: 'sql', pre: `INSERT INTO customers (customer_id, name, city)
VALUES (2, 'Ben', 'York')
ON CONFLICT (customer_id) DO UPDATE SET city = excluded.city;`, sql: `SELECT * FROM customers WHERE customer_id = 2;`, expectRows: 1 },
    { t: 'p', x: 'Ben\'s city changed from Leeds to York, and his email was left alone. Write {{DO NOTHING}} instead of {{DO UPDATE ...}} to skip rows that already exist. SQLite added this in version 3.24.0.' },

    { t: 'h2', x: 'INSERT, UPDATE and DELETE in other databases' },
    { t: 'p', x: 'The three statements themselves, with the forms shown on this page, work the same way in all four databases. The extras differ:' },
    { t: 'table', head: ['Task', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['See the rows you changed', '{{RETURNING}}', '{{RETURNING}}', 'None: run a SELECT after', '{{OUTPUT}} clause'],
      ['Insert, or update if it exists', '{{ON CONFLICT ... DO UPDATE}}', '{{ON CONFLICT ... DO UPDATE}}', '{{ON DUPLICATE KEY UPDATE}}', '{{MERGE}}'],
      ['How many rows changed', '{{changes()}}', 'Shown after the statement, for example {{UPDATE 2}}', '{{ROW_COUNT()}}', '{{@@ROWCOUNT}}'],
      ['Many rows in one INSERT', 'Yes', 'Yes', 'Yes', 'Yes, up to 1,000 rows per VALUES list'],
      ['Saves each statement straight away (autocommit)', 'Yes', 'Yes', 'Yes', 'Usually (the default mode for most connections)']
    ] },
    { t: 'p', x: 'Sources: the SQLite, PostgreSQL, MySQL 8.4 and Microsoft SQL Server documentation for each statement.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**No WHERE on an UPDATE or DELETE.** Every row changes. Always run the SELECT with the same WHERE first.',
      '**Testing for NULL with {{=}}.** {{WHERE email = NULL}} matches nothing, so nothing changes, and there is no error. Use {{IS NULL}}.',
      '**Running the same update twice.** {{SET amount = amount + 5}} adds 5 each time it runs. Run it twice and you have added 10.',
      '**Leaving out the column list.** The INSERT then depends on the order of the table\'s columns, and breaks or puts values in the wrong place when the table changes.',
      '**Text in double quotes.** Put text values in single quotes: {{\'Pune\'}}. In standard SQL, double quotes are for the names of tables and columns.',
      '**Forgetting COMMIT after BEGIN.** Until you COMMIT, the change is not saved, and you can still ROLLBACK. Finish every transaction one way or the other.'
    ] },

    { t: 'faq', x: [
      ['Can I undo a DELETE?', 'Only if you started a transaction with BEGIN and have not committed yet: then ROLLBACK brings the rows back. Once the change is saved, the only way back is a backup.'],
      ['What is the difference between DELETE and DROP TABLE?', 'DELETE removes rows and keeps the table, ready for new rows. DROP TABLE removes the table itself, including its columns.'],
      ['Why did my UPDATE change 0 rows?', 'Its WHERE matched nothing. Run the same WHERE in a SELECT to see why. Common causes are a comparison with {{= NULL}}, different capital letters, and extra spaces in text.'],
      ['Can one UPDATE change two tables?', 'No. Each UPDATE changes one table. It can still use other tables to decide which rows to change, through a subquery in its WHERE.'],
      ['Is it safe to practise these here?', 'Yes. SQL Visual Studio (SQL Visual Explainer) runs SQLite inside your browser tab, so whatever you change stays on your own screen and touches no real system.']
    ] }
  ]
},
{
  slug: 'sql-create-table',
  short: 'CREATE TABLE',
  title: 'SQL CREATE TABLE Explained for Beginners · SQL Visual Studio',
  h1: 'CREATE TABLE: columns, data types and constraints',
  desc: 'Create your own tables in SQL. Choose a type for each column, then add NOT NULL, UNIQUE, CHECK and DEFAULT rules so bad data is refused before it gets in.',
  card: 'Design a table: column types, and rules that keep bad data out.',
  lede: 'Every table in the earlier guides already existed. This guide shows how to make your own. A {{CREATE TABLE}} statement names the table, lists its columns, gives each column a type, and adds rules called **constraints**. A good set of rules is like a bouncer at the door: wrong or missing values are refused before they ever reach your data.',
  related: ['sql-insert-update-delete', 'sql-primary-foreign-keys', 'sql-null'],
  cta: { h: 'Build a table in your browser', p: 'Open the **Data** screen in SQL Visual Studio, choose **Import**, and paste a CREATE TABLE statement with a few INSERTs. Your table appears under **Your data**, with a diagram and an instant analysis. Nothing leaves your browser.', href: '/#/data', label: 'Open Data', href2: '/#/learn', label2: 'Open Learn' },
  blocks: [
    { t: 'h2', x: 'Your first table' },
    { t: 'p', x: 'Here is a small product list for the shop. The statement is shown first, then a SELECT to look at the new table.' },
    { t: 'sql', cap: 'Create a table, add three rows, look at it', pre: `CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  price      REAL,
  in_stock   INTEGER
);

INSERT INTO products (product_id, name, price, in_stock)
VALUES (1, 'Mug', 8.5, 1),
       (2, 'Notebook', 4, 1),
       (3, 'Desk lamp', 31, 0);`, sql: `SELECT * FROM products;`, expectRows: 3 },
    { t: 'p', x: 'Read it one line at a time:' },
    { t: 'ul', x: [
      '{{CREATE TABLE products}} names the new table. Names are usually lower case, with underscores between words.',
      'Each line inside the brackets is one column: a name, then a type, then any rules.',
      '{{INTEGER PRIMARY KEY}} makes {{product_id}} the id of each row. The [primary and foreign keys](/guides/sql-primary-foreign-keys) guide covers keys in detail.',
      '{{NOT NULL}} means every product must have a name.',
      'Commas go **between** columns. There is no comma after the last one.'
    ] },

    { t: 'h2', x: 'Choosing a data type' },
    { t: 'p', x: 'The type says what kind of value a column holds. Choosing well makes sorting, maths and comparisons work the way you expect. These are the types a beginner needs:' },
    { t: 'table', head: ['You want to store', 'Type to use', 'Notes'], rows: [
      ['Whole numbers: ids, counts, quantities', '{{INTEGER}}', 'No decimal point.'],
      ['Prices and money', '{{DECIMAL(10,2)}} in most databases', 'SQLite has no exact decimal type. Use {{REAL}}, or store whole cents in an {{INTEGER}}.'],
      ['Measurements: weights, distances', '{{REAL}}', 'Fast, but approximate. See the box below.'],
      ['Text: names, emails, codes', '{{TEXT}} or {{VARCHAR(n)}}', '{{n}} is the longest length allowed, in databases that enforce it.'],
      ['Dates', '{{DATE}}', 'SQLite has no date type. Store dates as {{\'2026-01-05\'}} text, as the [date functions](/guides/sql-date-functions) guide explains.'],
      ['Yes or no', '{{BOOLEAN}}', 'SQLite stores {{1}} for true and {{0}} for false.']
    ] },
    { t: 'warn', title: 'Why money should not be REAL', x: 'A {{REAL}} number is stored in binary, and most decimals cannot be stored exactly. The difference is tiny, but it is enough to make a simple comparison fail:' },
    { t: 'sql', sql: `SELECT 0.1 + 0.2 AS total,
       0.1 + 0.2 = 0.3 AS is_equal;`, expectRows: 1 },
    { t: 'p', x: '{{is_equal}} is {{0}}, which means false. For money, use an exact type such as {{DECIMAL}} where the database has one, or store whole cents (for example {{850}} for 8.50) in an {{INTEGER}} and divide by 100 when you show it.' },

    { t: 'h3', x: 'SQLite is relaxed about types' },
    { t: 'p', x: 'Most databases refuse a value that does not fit the column type. SQLite is unusual: the type is more of a preference, which SQLite calls a column\'s **affinity**. It converts a value when it can, and stores it as it is when it cannot. The length in {{VARCHAR(3)}} is ignored altogether.' },
    { t: 'sql', pre: `CREATE TABLE loose (qty INTEGER, code VARCHAR(3));

INSERT INTO loose VALUES ('42', 'ABCDEF');
INSERT INTO loose VALUES ('lots', 'XY');`, sql: `SELECT qty, typeof(qty) AS qty_type, code
FROM loose;`, expectRows: 2 },
    { t: 'p', x: 'The text {{\'42\'}} became the number 42. The word {{lots}} could not become a number, so it was stored as text, inside an INTEGER column. And {{ABCDEF}} kept all six letters even though the column says 3. PostgreSQL would refuse that value with an error, because its {{varchar(n)}} does check the length.' },

    { t: 'h3', x: 'STRICT tables: make SQLite check types' },
    { t: 'p', x: 'Since version 3.37.0, SQLite can check types properly. Add the word {{STRICT}} after the closing bracket. A value that cannot be stored as the column\'s type is then refused:' },
    { t: 'sql', pre: `CREATE TABLE stock (
  product_id INTEGER PRIMARY KEY,
  qty        INTEGER NOT NULL
) STRICT;`, sql: `INSERT INTO stock VALUES (1, 'lots');`, expectError: 'cannot store TEXT value in INTEGER column stock.qty' },
    { t: 'p', x: 'A STRICT table only accepts six type names: {{INT}}, {{INTEGER}}, {{REAL}}, {{TEXT}}, {{BLOB}} and {{ANY}}. So dates go in a {{TEXT}} column:' },
    { t: 'sql', sql: `CREATE TABLE events (happened DATE) STRICT;`, expectError: 'unknown datatype for events.happened: "DATE"' },

    { t: 'h3', x: 'Numbers stored as text sort wrongly' },
    { t: 'p', x: 'This is the type mistake you will meet most. Text is sorted letter by letter, so {{\'100\'}} comes before {{\'9\'}}, because 1 comes before 9. Here are the same three prices in a TEXT column, sorted:' },
    { t: 'sql', pre: `CREATE TABLE prices_as_text (price TEXT);
INSERT INTO prices_as_text VALUES ('9'), ('10'), ('100');`, sql: `SELECT price FROM prices_as_text ORDER BY price;`, expectRows: 3 },
    { t: 'p', x: 'Declare the column {{REAL}} or {{INTEGER}} and the same values sort as 9, 10, 100. The [install SQLite guide](/guides/install-sqlite) shows the same trap after a CSV import.' },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Constraints: rules that protect your data' },
    { t: 'p', x: 'A constraint is a rule the database checks on every INSERT and UPDATE. If a row breaks a rule, the whole statement is refused and nothing changes. Each error below is the real message from SQLite.' },

    { t: 'h3', x: 'NOT NULL: a value is required' },
    { t: 'p', x: 'Without NOT NULL, any column can be left empty, which stores [NULL](/guides/sql-null). Add NOT NULL to columns that must always be filled in:' },
    { t: 'sql', pre: `CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  price      REAL
);`, sql: `INSERT INTO products (product_id, price) VALUES (1, 8.5);`, expectError: 'NOT NULL constraint failed: products.name' },

    { t: 'h3', x: 'UNIQUE: no two rows the same' },
    { t: 'p', x: 'UNIQUE stops two rows having the same value in a column. Email addresses are the usual example:' },
    { t: 'sql', pre: `CREATE TABLE members (
  member_id INTEGER PRIMARY KEY,
  email     TEXT UNIQUE
);
INSERT INTO members VALUES (1, 'asha@example.com');`, sql: `INSERT INTO members VALUES (2, 'asha@example.com');`, expectError: 'UNIQUE constraint failed: members.email' },
    { t: 'p', x: 'One surprise: UNIQUE allows any number of NULLs, because one unknown value is not "equal" to another. Two members with no email are allowed:' },
    { t: 'sql', pre: `CREATE TABLE members (
  member_id INTEGER PRIMARY KEY,
  email     TEXT UNIQUE
);
INSERT INTO members VALUES (1, NULL), (2, NULL);`, sql: `SELECT * FROM members;`, expectRows: 2 },
    { t: 'p', x: 'If every member must have exactly one different email, use {{NOT NULL UNIQUE}} together.' },

    { t: 'h3', x: 'CHECK: any rule you can write' },
    { t: 'p', x: 'CHECK takes a condition, written like a WHERE clause. A row is refused when the condition is false. Prices must be above zero:' },
    { t: 'sql', pre: `CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  price      REAL CHECK (price > 0)
);`, sql: `INSERT INTO products VALUES (1, 'Mug', -5);`, expectError: 'CHECK constraint failed: price > 0' },
    { t: 'p', x: 'CHECK is also a good way to allow only a fixed list of values:' },
    { t: 'sql', pre: `CREATE TABLE shipments (
  shipment_id INTEGER PRIMARY KEY,
  status      TEXT NOT NULL CHECK (status IN ('packed', 'sent', 'delivered'))
);`, sql: `INSERT INTO shipments VALUES (1, 'lost');`, expectError: "CHECK constraint failed: status IN ('packed', 'sent', 'delivered')" },
    { t: 'note', title: 'CHECK lets NULL through', x: 'A CHECK refuses a row only when its condition is **false**. With a NULL price, {{price > 0}} is unknown, not false, so the row is accepted. Add NOT NULL as well if the value is required.' },

    { t: 'h3', x: 'DEFAULT: a value when none is given' },
    { t: 'p', x: 'A DEFAULT fills in a column you leave out of an INSERT. New orders start as pending:' },
    { t: 'sql', pre: `CREATE TABLE web_orders (
  order_id INTEGER PRIMARY KEY,
  status   TEXT NOT NULL DEFAULT 'pending',
  amount   REAL
);
INSERT INTO web_orders (order_id, amount) VALUES (1, 25);`, sql: `SELECT * FROM web_orders;`, expectRows: 1 },

    { t: 'h3', x: 'Giving a rule a name' },
    { t: 'p', x: 'Write {{CONSTRAINT}} and a name before a rule. The name then appears in the error, which makes it much easier to see which rule a row broke when a table has many:' },
    { t: 'sql', pre: `CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  price      REAL,
  CONSTRAINT price_must_be_positive CHECK (price > 0)
);`, sql: `INSERT INTO products VALUES (1, -5);`, expectError: 'CHECK constraint failed: price_must_be_positive' },

    { t: 'h2', x: 'Changing a table later' },
    { t: 'p', x: '{{ALTER TABLE}} changes a table that already has data. SQLite supports four changes: rename the table, rename a column, add a column, and drop a column. Adding a column is the most common. Existing rows get NULL, or the column\'s DEFAULT:' },
    { t: 'sql', pre: `ALTER TABLE customers ADD COLUMN phone TEXT;`, sql: `SELECT * FROM customers WHERE customer_id <= 2;`, expectRows: 2 },
    { t: 'p', x: 'Other databases allow more, such as changing a column\'s type. In SQLite, the usual way to make a bigger change is to create a new table with the shape you want, copy the rows across with [INSERT ... SELECT](/guides/sql-insert-update-delete), and then drop the old table.' },

    { t: 'h2', x: 'Creating a table that already exists' },
    { t: 'p', x: 'Creating a table whose name is already taken is an error:' },
    { t: 'sql', sql: `CREATE TABLE customers (customer_id INTEGER);`, expectError: 'table customers already exists' },
    { t: 'p', x: 'Write {{CREATE TABLE IF NOT EXISTS}} in a script you may run more than once: if the table is already there, nothing happens and there is no error. The opposite is {{DROP TABLE IF EXISTS}}, which removes a table and all its rows, and does not complain if it is missing.' },
    { t: 'warn', x: '{{DROP TABLE}} deletes the table and every row in it. There is no undo outside a transaction. Check the table name twice.' },

    { t: 'h2', x: 'CREATE TABLE in other databases' },
    { t: 'p', x: 'The shape of CREATE TABLE is the same everywhere. The type names and the way to make an automatic id differ:' },
    { t: 'table', head: ['Need', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['Whole number', '{{INTEGER}}', '{{integer}}', '{{INT}}', '{{int}}'],
      ['Exact decimal (money)', 'None: {{REAL}} or whole cents', '{{numeric(10,2)}}', '{{DECIMAL(10,2)}}', '{{decimal(10,2)}}'],
      ['Text with a length limit', '{{TEXT}} (a length is ignored)', '{{varchar(n)}}', '{{VARCHAR(n)}}', '{{nvarchar(n)}} or {{varchar(n)}}'],
      ['Date', '{{TEXT}} in {{YYYY-MM-DD}} form', '{{date}}', '{{DATE}}', '{{date}}'],
      ['Yes or no', '{{INTEGER}} 0 or 1', '{{boolean}}', '{{BOOLEAN}} (the same as {{TINYINT(1)}})', '{{bit}}'],
      ['Automatic id', '{{INTEGER PRIMARY KEY}}', '{{GENERATED ALWAYS AS IDENTITY}}', '{{AUTO_INCREMENT}}', '{{IDENTITY(1,1)}}']
    ] },
    { t: 'p', x: 'Sources: the SQLite, PostgreSQL, MySQL 8.4 and Microsoft SQL Server documentation on data types and CREATE TABLE.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**A comma after the last column.** {{price REAL,)}} is a syntax error. Commas go between columns only.',
      '**Numbers in a TEXT column.** They sort as text ({{100}} before {{9}}) and compare wrongly. Use INTEGER or REAL.',
      '**Money in REAL.** Small rounding errors appear. Use DECIMAL where it exists, or whole cents in an INTEGER.',
      '**Trusting VARCHAR(n) in SQLite.** The length is not checked. Use {{CHECK (length(code) <= 3)}} or a STRICT table with your own CHECK.',
      '**Forgetting NOT NULL.** Without it, any column can be left empty. Decide for every column whether a value is required.',
      '**Expecting CHECK to stop NULL.** It does not. Add NOT NULL as well.'
    ] },

    { t: 'faq', x: [
      ['Do I have to give every column a type in SQLite?', 'No. SQLite even accepts a column with no type at all. But always give one: it documents what the column holds, and other databases require it.'],
      ['What is the difference between TEXT and VARCHAR?', 'In SQLite there is none: both are text, and the length is ignored. In PostgreSQL, MySQL and SQL Server, {{VARCHAR(n)}} sets a maximum length.'],
      ['Can I change a column\'s type later?', 'Not directly in SQLite. Create a new table, copy the rows across, and drop the old one. Other databases have {{ALTER TABLE ... ALTER COLUMN}} or a similar command.'],
      ['How do I see how a table was created?', 'In SQLite, run {{SELECT sql FROM sqlite_schema WHERE name = \'customers\';}}. It shows the original CREATE TABLE statement.'],
      ['Where can I practise this?', 'On the Data screen of SQL Visual Studio (SQL Visual Explainer): paste your CREATE TABLE and INSERT statements and the table appears straight away, with its own analysis.']
    ] }
  ]
},
{
  slug: 'sql-primary-foreign-keys',
  short: 'Primary and foreign keys',
  title: 'SQL Primary and Foreign Keys Explained · SQL Visual Studio',
  h1: 'Primary keys, foreign keys and ER diagrams',
  desc: 'What primary and foreign keys are, how they link tables, why SQLite needs PRAGMA foreign_keys = ON, and how to read the crow\'s foot lines in an ER diagram.',
  card: 'How tables point at each other, and how to read an ER diagram.',
  lede: 'Keys are how a database keeps track of who is who. A **primary key** gives every row its own id. A **foreign key** is a column that points at a primary key in another table, which is how an order knows which customer placed it. Get the keys right and [JOINs](/guides/sql-joins) become easy. Get them wrong and you end up with orders that belong to nobody.',
  related: ['sql-joins', 'sql-create-table', 'sql-insert-update-delete'],
  cta: { h: 'See the keys drawn for you', p: 'The **Data** screen in SQL Visual Studio draws an ER diagram for every sample database, with crow\'s foot lines between the keys. Load your own tables and it draws those too.', href: '/#/data', label: 'Open Data', href2: '/#/learn', label2: 'Open Learn' },
  blocks: [
    { t: 'p', x: 'The shop data has two tables. Look at {{customer_id}}: it appears in both.' },
    { t: 'tables', x: ['customers', 'orders'] },
    { t: 'p', x: 'In {{customers}}, {{customer_id}} is the primary key: each customer has a different one. In {{orders}}, {{customer_id}} is a foreign key: it says which customer each order belongs to. Orders 101, 102 and 107 all point at customer 1, Asha.' },

    { t: 'h2', x: 'Primary key: one id per row' },
    { t: 'p', x: 'A primary key is a column, or a group of columns, whose value is different in every row and never missing. It lets you point at exactly one row, even if two customers have the same name. Here is how the two tables were created:' },
    { t: 'sql', sql: `SELECT name, sql FROM sqlite_schema WHERE type = 'table';`, expectRows: 2, label: 'How the shop tables were created: 2 rows' },
    { t: 'p', x: 'Both use {{INTEGER PRIMARY KEY}}. In SQLite that type is special: leave the column out of an INSERT and SQLite fills in the next number for you. A second row with the same id is refused:' },
    { t: 'sql', sql: `INSERT INTO customers (customer_id, name) VALUES (1, 'Fay');`, expectError: 'UNIQUE constraint failed: customers.customer_id' },
    { t: 'h3', x: 'Keys made of two columns' },
    { t: 'p', x: 'Sometimes no single column is unique, but a pair is. Suppose an order can contain several products, each on its own line. The same product can appear in many orders, and one order has many products, but a product appears only once per order. So the key is the pair {{(order_id, product)}}:' },
    { t: 'sql', pre: `CREATE TABLE order_items (
  order_id INTEGER REFERENCES orders (order_id),
  product  TEXT,
  qty      INTEGER,
  PRIMARY KEY (order_id, product)
);
INSERT INTO order_items VALUES (101, 'Mug', 2);`, sql: `INSERT INTO order_items VALUES (101, 'Mug', 1);`, expectError: 'UNIQUE constraint failed: order_items.order_id, order_items.product' },
    { t: 'h3', x: 'An SQLite trap: NULL in a primary key' },
    { t: 'p', x: 'The SQL standard says a primary key can never be NULL. Because of a bug in early versions, which it keeps for compatibility, SQLite allows NULL in a primary key that is not an {{INTEGER PRIMARY KEY}}. Two rows with no code at all are accepted:' },
    { t: 'sql', pre: `CREATE TABLE coupons (code TEXT PRIMARY KEY, percent_off INTEGER);
INSERT INTO coupons VALUES (NULL, 10), (NULL, 20);`, sql: `SELECT * FROM coupons;`, expectRows: 2 },
    { t: 'p', x: 'Write {{code TEXT NOT NULL PRIMARY KEY}} to close the gap. STRICT tables and {{WITHOUT ROWID}} tables enforce it for you.' },

    { t: 'h2', x: 'Foreign key: a column that points at another table' },
    { t: 'p', x: 'The orders table says {{customer_id INTEGER REFERENCES customers(customer_id)}}. That is a foreign key. It promises that every {{customer_id}} in orders matches a real customer, so you never have an order from a customer who does not exist.' },
    { t: 'p', x: 'The table with the primary key ({{customers}}) is called the **parent**. The table that points at it ({{orders}}) is the **child**. One parent row can have many child rows.' },

    { t: 'h3', x: 'SQLite does not check foreign keys unless you ask' },
    { t: 'p', x: 'This surprises almost everyone. For backwards compatibility, SQLite switches foreign key checking **off** by default, and you have to switch it on separately for each connection. With it off, an order for customer 99, who does not exist, goes straight in:' },
    { t: 'sql', pre: `INSERT INTO orders VALUES (108, 99, '2026-04-01', 30, 'paid');`, sql: `SELECT o.order_id, o.customer_id, c.name
FROM orders AS o
LEFT JOIN customers AS c ON c.customer_id = o.customer_id
WHERE c.customer_id IS NULL;`, expectRows: 1, label: 'An order that belongs to nobody: 1 row' },
    { t: 'p', x: 'The [LEFT JOIN](/guides/sql-joins) found the problem: order 108 points at no customer. Now switch checking on with {{PRAGMA foreign_keys = ON}} and try the same INSERT:' },
    { t: 'sql', pre: `PRAGMA foreign_keys = ON;`, sql: `INSERT INTO orders VALUES (108, 99, '2026-04-01', 30, 'paid');`, expectError: 'FOREIGN KEY constraint failed' },
    { t: 'tip', title: 'Make it a habit', x: 'Run {{PRAGMA foreign_keys = ON;}} at the start of every SQLite session where you change data. It lasts until you close the connection. The SQLite in SQL Visual Studio and the sqlite3 command-line tool both start with it off.' },
    { t: 'p', x: 'Switching checks on does not look at rows that are already wrong. To find those, {{PRAGMA foreign_key_check}} lists every child row whose parent is missing:' },
    { t: 'sql', pre: `INSERT INTO orders VALUES (108, 99, '2026-04-01', 30, 'paid');`, sql: `PRAGMA foreign_key_check;`, expectRows: 1 },
    { t: 'p', x: 'It reports the child table, the row\'s id (108) and the parent table it should match.' },

    { t: 'ad', x: 'mid-article' },

    { t: 'h3', x: 'Deleting a parent that still has children' },
    { t: 'p', x: 'With checks on, the rule works in the other direction too. Asha has three orders, so deleting her would leave three orders pointing at nobody. SQLite refuses:' },
    { t: 'sql', pre: `PRAGMA foreign_keys = ON;`, sql: `DELETE FROM customers WHERE customer_id = 1;`, expectError: 'FOREIGN KEY constraint failed' },
    { t: 'p', x: 'You can tell the database what to do instead, by adding {{ON DELETE}} to the foreign key. This example uses two new tables, product categories and products:' },
    { t: 'sql', cap: 'ON DELETE CASCADE: delete the children too', pre: `PRAGMA foreign_keys = ON;
CREATE TABLE categories (category_id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE products (
  product_id  INTEGER PRIMARY KEY,
  name        TEXT,
  category_id INTEGER REFERENCES categories (category_id) ON DELETE CASCADE
);
INSERT INTO categories VALUES (1, 'Kitchen'), (2, 'Office');
INSERT INTO products VALUES (10, 'Mug', 1), (11, 'Teapot', 1), (12, 'Stapler', 2);

DELETE FROM categories WHERE category_id = 1;`, sql: `SELECT * FROM products;`, expectRows: 1 },
    { t: 'p', x: 'Deleting the Kitchen category deleted its two products as well. With {{ON DELETE SET NULL}} instead, the products would stay, with an empty {{category_id}}:' },
    { t: 'sql', cap: 'ON DELETE SET NULL: keep the children, clear the link', pre: `PRAGMA foreign_keys = ON;
CREATE TABLE categories (category_id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE products (
  product_id  INTEGER PRIMARY KEY,
  name        TEXT,
  category_id INTEGER REFERENCES categories (category_id) ON DELETE SET NULL
);
INSERT INTO categories VALUES (1, 'Kitchen'), (2, 'Office');
INSERT INTO products VALUES (10, 'Mug', 1), (11, 'Teapot', 1), (12, 'Stapler', 2);

DELETE FROM categories WHERE category_id = 1;`, sql: `SELECT * FROM products;`, expectRows: 3 },
    { t: 'table', head: ['ON DELETE ...', 'What happens to the child rows'], rows: [
      ['{{NO ACTION}} (the default)', 'The delete is refused while children exist, as with Asha above.'],
      ['{{RESTRICT}}', 'Refused, like NO ACTION. The two differ only in when the check happens, which matters in advanced cases.'],
      ['{{CASCADE}}', 'The children are deleted too. Powerful, so use it with care.'],
      ['{{SET NULL}}', 'The children stay, and their foreign key becomes NULL.'],
      ['{{SET DEFAULT}}', 'The children stay, and their foreign key gets the column\'s DEFAULT value.']
    ] },
    { t: 'p', x: '{{ON UPDATE}} works the same way, for when a parent\'s id changes.' },

    { t: 'h2', x: 'Index your foreign keys' },
    { t: 'p', x: 'A primary key is indexed automatically, so looking up a customer by id is fast. A foreign key column is a different matter. Whenever a parent row is deleted, and in most joins, the database must find the matching child rows. Without an index on {{orders.customer_id}}, it reads every order to find them. SQLite\'s own documentation recommends an index on the child column of each foreign key in real systems:' },
    { t: 'code', x: `CREATE INDEX idx_orders_customer ON orders (customer_id);` },
    { t: 'p', x: 'PostgreSQL and SQL Server do not create this index for you either. MySQL (with its default InnoDB engine) creates one automatically if it does not exist. The [indexes guide](/guides/sql-indexes-explain) shows how to check whether a query uses one.' },

    { t: 'h2', x: 'Reading an ER diagram' },
    { t: 'p', x: 'An **ER diagram** (entity relationship diagram) is a picture of the tables and the keys between them. Each table is a box listing its columns, with the primary key marked (often {{PK}}) and foreign keys marked {{FK}}. A line joins each foreign key to the primary key it points at.' },
    { t: 'p', x: 'The ends of each line show **how many** rows can be on that side. The most common style is **crow\'s foot** notation, named after the three-pronged "many" symbol:' },
    { t: 'table', head: ['Line end', 'Means'], rows: [
      ['A short bar across the line, |', 'One'],
      ['A circle, O', 'Zero, which makes that side optional'],
      ['Three prongs, the crow\'s foot', 'Many'],
      ['Two bars, ||', 'Exactly one'],
      ['A circle and a crow\'s foot', 'Zero or many'],
      ['A bar and a crow\'s foot', 'One or many']
    ] },
    { t: 'p', x: 'Between customers and orders, the customers end has two bars: each order belongs to exactly one customer. The orders end has a circle and a crow\'s foot: a customer can have zero or many orders. Eli is the "zero": a customer with no orders at all.' },
    { t: 'p', x: 'One detail is worth noticing. The sample {{orders.customer_id}} is allowed to be NULL. Strictly, then, the customers end should be "zero or one", because an order could have no customer. Adding NOT NULL to the foreign key is what makes it "exactly one". Diagrams are only as accurate as the rules in the tables.' },

    { t: 'h3', x: 'The three kinds of relationship' },
    { t: 'ul', x: [
      '**One to many.** One customer, many orders. The foreign key goes on the "many" side. This is the most common kind by far.',
      '**Many to many.** One order has many products, and one product appears in many orders. You cannot store that with a single foreign key. Add a table in the middle, like {{order_items}} above, with a foreign key to each side.',
      '**One to one.** One customer, at most one loyalty card. A foreign key that is also UNIQUE. Often the two tables could be one.'
    ] },

    { t: 'h2', x: 'Keys in other databases' },
    { t: 'table', head: ['', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['Foreign keys checked', 'Only after {{PRAGMA foreign_keys = ON}}, per connection', 'Yes', 'Yes, with the default InnoDB engine', 'Yes'],
      ['Index created on a foreign key', 'No', 'No', 'Yes, if none exists', 'No'],
      ['Automatic id', '{{INTEGER PRIMARY KEY}}', '{{GENERATED ALWAYS AS IDENTITY}}', '{{AUTO_INCREMENT}}', '{{IDENTITY(1,1)}}']
    ] },
    { t: 'p', x: 'Sources: SQLite\'s foreign key and CREATE TABLE pages, PostgreSQL\'s constraints chapter, MySQL 8.4\'s foreign key and InnoDB pages, and Microsoft\'s page on primary and foreign key constraints.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Assuming SQLite checks foreign keys.** It does not until you run {{PRAGMA foreign_keys = ON}}, in every new connection.',
      '**Using a name as a key.** Names change and repeat. Use an id that means nothing and never changes.',
      '**A foreign key with a different type from the key it points at.** Keep both INTEGER, or both TEXT.',
      '**CASCADE everywhere.** One careless DELETE then removes far more than you expected. Use it only where the children truly cannot exist alone.',
      '**No index on the foreign key column.** Joins and deletes get slower as the child table grows.',
      '**Forgetting NOT NULL on a text primary key in SQLite.** NULL ids slip in.'
    ] },

    { t: 'faq', x: [
      ['Can a table have two primary keys?', 'No. It has at most one primary key, but that key can be made of several columns. For other columns that must be unique, use UNIQUE.'],
      ['Does every table need a primary key?', 'Almost always, yes. Without one there is no reliable way to point at one row, to update it, or to link another table to it.'],
      ['Can a foreign key be NULL?', 'Yes, unless you add NOT NULL. A NULL foreign key means the row is not linked to anything, which may be fine, for example a product with no category yet.'],
      ['Can a table point at itself?', 'Yes. A staff table can have {{manager_id REFERENCES staff(staff_id)}}. The [CTE guide](/guides/sql-cte-with) walks such an org chart.'],
      ['Where can I see ER diagrams for practice data?', 'On the Data screen of SQL Visual Studio (SQL Visual Explainer). Each sample database has one, drawn with crow\'s foot lines.']
    ] }
  ]
},
{
  slug: 'sql-distinct-duplicates',
  short: 'DISTINCT and duplicates',
  title: 'SQL DISTINCT and How to Find Duplicates · SQL Visual Studio',
  h1: 'DISTINCT, and how to find and remove duplicates',
  desc: 'Remove repeated values from a result with DISTINCT, count distinct values, find duplicate rows with GROUP BY and HAVING, and delete the extra copies safely.',
  card: 'Hide repeats in a result, then find and clean real duplicates.',
  lede: 'Duplicates come in two kinds. Sometimes a **result** repeats a value, like the same city listed twice, and you only want each one once. That is what {{DISTINCT}} is for. Other times the **table itself** holds the same thing twice, like a customer who signed up two times. That is a data problem, and DISTINCT only hides it. This guide covers both.',
  related: ['sql-group-by-having', 'sql-window-functions', 'sql-insert-update-delete'],
  cta: { h: 'Practise finding repeats', p: 'The **Practice** screen in SQL Visual Studio has graded challenges on grouping and counting, which is most of what finding duplicates takes. Every answer runs on a real database in your browser.', href: '/#/practice', label: 'Open Practice', href2: '/#/visualize', label2: 'Open Visualize' },
  blocks: [
    { t: 'h2', x: 'DISTINCT: each value once' },
    { t: 'p', x: 'Ask for every customer\'s city and you get five rows, with Delhi twice:' },
    { t: 'sql', sql: `SELECT city FROM customers;`, expectRows: 5 },
    { t: 'p', x: 'Add {{DISTINCT}} straight after {{SELECT}} and repeated rows are dropped from the result:' },
    { t: 'sql', sql: `SELECT DISTINCT city FROM customers;`, expectRows: 4 },
    { t: 'p', x: 'Two things to notice. Delhi now appears once. And the missing city, Eli\'s [NULL](/guides/sql-null), is kept as one row: for DISTINCT, all NULLs count as the same.' },
    { t: 'h3', x: 'DISTINCT looks at the whole row' },
    { t: 'p', x: 'With several columns, DISTINCT removes only rows where **every** column repeats. Customer 1 has two paid orders and one pending, so two different rows remain for that customer:' },
    { t: 'sql', sql: `SELECT DISTINCT customer_id, status
FROM orders
ORDER BY customer_id;`, expectRows: 6 },
    { t: 'p', x: 'A common surprise is expecting {{DISTINCT customer_id, status}} to give one row per customer. It cannot: DISTINCT is not a function of one column, even if you write brackets around it. For one row per customer, use [GROUP BY](/guides/sql-group-by-having).' },
    { t: 'h3', x: 'COUNT(DISTINCT ...)' },
    { t: 'p', x: 'Inside {{COUNT}}, DISTINCT counts the different values. Compare the three counts:' },
    { t: 'sql', sql: `SELECT COUNT(*)             AS customers,
       COUNT(city)          AS with_a_city,
       COUNT(DISTINCT city) AS different_cities
FROM customers;`, expectRows: 1 },
    { t: 'p', x: 'Five customers, four with a city, three different cities. {{COUNT(DISTINCT city)}} ignores NULL, just as {{COUNT(city)}} does.' },
    { t: 'h3', x: 'When DISTINCT hides a problem' },
    { t: 'p', x: 'Join customers to orders and each customer appears once per order:' },
    { t: 'sql', sql: `SELECT c.name
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.customer_id;`, expectRows: 7 },
    { t: 'p', x: 'Adding DISTINCT shrinks this to four names, and it is tempting to stop there. But if you find yourself reaching for DISTINCT after a [JOIN](/guides/sql-joins), ask why the rows repeat. Often the real question is "which customers have at least one order?", and {{WHERE EXISTS}} answers it directly without making and then throwing away extra rows. The [subqueries guide](/guides/sql-subqueries) shows how.' },

    { t: 'h2', x: 'Finding duplicate rows in a table' },
    { t: 'p', x: 'Now the second kind: the same thing stored twice. This newsletter sign-up list has a problem. Some people signed up more than once:' },
    { t: 'sql', setup: SIGNUPS_SQL, sql: `SELECT * FROM signups;`, expectRows: 8 },
    { t: 'p', x: 'To find repeats, group by the column that should be unique and keep the groups with more than one row. {{HAVING}} filters groups, the way WHERE filters rows:' },
    { t: 'sql', setup: SIGNUPS_SQL, sql: `SELECT email, COUNT(*) AS copies
FROM signups
GROUP BY email
HAVING COUNT(*) > 1;`, expectRows: 1 },
    { t: 'p', x: 'Asha signed up three times. But look at the table again: {{ben@example.com}} and {{Ben@Example.com}} are the same person, and so are the two Dara rows. Why did they not show up?' },
    { t: 'h3', x: 'Near-duplicates: capitals and spaces' },
    { t: 'p', x: 'To SQLite, {{Ben}} and {{ben}} are different text, and so is an email with a space on the end. The space is invisible in a table. Putting square brackets around the value and counting its characters shows it:' },
    { t: 'sql', setup: SIGNUPS_SQL, sql: `SELECT signup_id,
       '[' || email || ']' AS email_shown,
       LENGTH(email)       AS characters
FROM signups
WHERE email LIKE 'dara%';`, expectRows: 2 },
    { t: 'p', x: 'The fix is to compare a cleaned-up version of the value: {{TRIM}} removes spaces at both ends and {{LOWER}} turns capitals into small letters. The [string functions guide](/guides/sql-string-functions) covers both. Group by the cleaned value and all three people with repeats appear:' },
    { t: 'sql', setup: SIGNUPS_SQL, sql: `SELECT LOWER(TRIM(email)) AS clean_email,
       COUNT(*)           AS copies
FROM signups
GROUP BY LOWER(TRIM(email))
HAVING COUNT(*) > 1;`, expectRows: 3 },
    { t: 'h3', x: 'Seeing every copy' },
    { t: 'p', x: 'The grouped result tells you which emails repeat, but not which rows they are. Feed it into a [subquery](/guides/sql-subqueries) to list the rows themselves:' },
    { t: 'sql', setup: SIGNUPS_SQL, sql: `SELECT *
FROM signups
WHERE LOWER(TRIM(email)) IN (
  SELECT LOWER(TRIM(email))
  FROM signups
  GROUP BY LOWER(TRIM(email))
  HAVING COUNT(*) > 1
)
ORDER BY LOWER(TRIM(email)), signup_id;`, expectRows: 7 },
    { t: 'h3', x: 'Numbering the copies' },
    { t: 'p', x: 'A [window function](/guides/sql-window-functions) can number each copy within its group. The first sign-up gets 1, the next 2, and so on. Every row numbered 2 or higher is an extra copy:' },
    { t: 'sql', setup: SIGNUPS_SQL, sql: `SELECT signup_id, email,
       ROW_NUMBER() OVER (
         PARTITION BY LOWER(TRIM(email))
         ORDER BY signup_id
       ) AS copy_no
FROM signups;`, expectRows: 8 },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Removing the extra copies safely' },
    { t: 'p', x: 'Decide first which copy to keep. Here it is the earliest sign-up, which has the smallest {{signup_id}} in each group. Then follow the habit from the [INSERT, UPDATE and DELETE guide](/guides/sql-insert-update-delete): run a SELECT with the same WHERE before you delete anything.' },
    { t: 'sql', cap: 'Step 1: look at the rows that will go', setup: SIGNUPS_SQL, sql: `SELECT *
FROM signups
WHERE signup_id NOT IN (
  SELECT MIN(signup_id)
  FROM signups
  GROUP BY LOWER(TRIM(email))
);`, expectRows: 4, label: 'The extra copies: 4 rows' },
    { t: 'p', x: 'Four extra copies: two of Asha\'s, one of Ben\'s and one of Dara\'s. Exactly what we want gone. Now swap SELECT * for DELETE:' },
    { t: 'sql', cap: 'Step 2: delete them, then check', setup: SIGNUPS_SQL, pre: `DELETE FROM signups
WHERE signup_id NOT IN (
  SELECT MIN(signup_id)
  FROM signups
  GROUP BY LOWER(TRIM(email))
);`, sql: `SELECT * FROM signups;`, expectRows: 4 },
    { t: 'p', x: 'One row per person remains. To keep the **latest** sign-up instead, use {{MAX(signup_id)}} in place of MIN. On real data, run the DELETE inside {{BEGIN}} and check before you {{COMMIT}}, so you can still roll back.' },
    { t: 'h3', x: 'Stop it happening again' },
    { t: 'p', x: 'Cleaning up once is not enough if the next sign-up form adds another copy. A **unique index** makes the database refuse duplicates. Because the problem here is capitals and spaces, the index is built on the cleaned value. SQLite accepts a unique index on an expression like this:' },
    { t: 'sql', setup: SIGNUPS_SQL, pre: `DELETE FROM signups
WHERE signup_id NOT IN (
  SELECT MIN(signup_id) FROM signups GROUP BY LOWER(TRIM(email))
);
CREATE UNIQUE INDEX idx_signups_email ON signups (LOWER(TRIM(email)));`, sql: `INSERT INTO signups (email, signed_up)
VALUES ('ASHA@example.com', '2026-03-01');`, expectError: "UNIQUE constraint failed: index 'idx_signups_email'" },
    { t: 'p', x: 'The index must be created **after** the clean-up, because it cannot be built while duplicates are still in the table. For a plain column, {{UNIQUE}} in [CREATE TABLE](/guides/sql-create-table) does the same job.' },

    { t: 'h2', x: 'Other places duplicates are removed' },
    { t: 'ul', x: [
      '**UNION** combines two results and removes duplicate rows. **UNION ALL** keeps them all and is faster. See [set operations](/guides/sql-union-intersect-except).',
      '**GROUP BY** gives one row per group, so grouping by a column has the same effect as DISTINCT on it, plus the ability to count or add up each group.',
      '**SUM(DISTINCT ...)** and **AVG(DISTINCT ...)** exist too, but they skip repeated **values**, not repeated rows. Two different orders of 95 would be added once. That is rarely what you want.'
    ] },

    { t: 'h2', x: 'Duplicates in other databases' },
    { t: 'table', head: ['', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['{{Ben}} and {{ben}} by default', 'Different', 'Different (deterministic collation)', 'The same (default collation {{utf8mb4_0900_ai_ci}} ignores case)', 'Set at install from the server\'s locale; for US English, the same'],
      ['One row per group, picking which', 'ROW_NUMBER() or MIN/MAX', '{{DISTINCT ON (...)}}, or ROW_NUMBER()', 'ROW_NUMBER()', 'ROW_NUMBER()']
    ] },
    { t: 'p', x: 'The first row matters most. A query that finds three duplicate groups in SQLite can find a different number in MySQL or SQL Server, because those usually treat capital and small letters as equal. One more MySQL difference: it does not allow the clean-up DELETE above as written. Its manual says "You cannot delete from a table and select from the same table in a subquery", so in MySQL the rows to keep have to be found another way. Sources: PostgreSQL\'s collation and SELECT pages, MySQL 8.4\'s character set and DELETE pages, and Microsoft\'s collation page.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Using DISTINCT to hide a bad join.** The repeats come from the join. Fix the query, often with EXISTS or GROUP BY.',
      '**Expecting DISTINCT to apply to one column.** It always applies to the whole row of the result.',
      '**Missing near-duplicates.** Capitals and trailing spaces make the same value look different. Compare {{LOWER(TRIM(...))}}.',
      '**Deleting without looking first.** Run the SELECT with the same WHERE and read the rows before deleting.',
      '**Deleting every copy.** Keep one per group with MIN or MAX, not none.',
      '**Cleaning up but not preventing.** Add a UNIQUE constraint or index once the data is clean.'
    ] },

    { t: 'faq', x: [
      ['Is DISTINCT slow?', 'It has to compare rows to find repeats, so on large results it costs time. On small results you will not notice. If you only need it because of a join, rewriting the query is usually faster.'],
      ['Does DISTINCT sort the result?', 'Not reliably. The order you get is not promised. Add ORDER BY whenever the order matters.'],
      ['What is the difference between DISTINCT and GROUP BY?', 'For removing repeats they can give the same rows. GROUP BY also lets you count, add up or average each group. Use DISTINCT for a plain list of different values.'],
      ['How do I find rows where several columns repeat?', 'Group by all of those columns: {{GROUP BY email, signed_up HAVING COUNT(*) > 1}}.'],
      ['Where can I practise?', 'On the Practice screen of SQL Visual Studio (SQL Visual Explainer), in the grouping challenges, or by loading your own CSV on the Data screen and hunting for repeats.']
    ] }
  ]
},
{
  slug: 'sql-string-functions',
  short: 'String functions',
  title: 'SQL String Functions for Beginners · SQL Visual Studio',
  h1: 'SQL string functions: cleaning, cutting and joining text',
  desc: 'Work with text in SQL: LENGTH, UPPER, LOWER, TRIM, SUBSTR, INSTR, REPLACE, LIKE, and joining text with || or CONCAT, plus a table for other databases.',
  card: 'Clean up, cut apart, search and join text values.',
  lede: 'Real data is full of text, and text is messy: extra spaces, odd capitals, a first and last name in one column, phone numbers written five different ways. **String functions** fix that. A string is simply a piece of text. This guide shows the functions you will use most, on the shop\'s customers and a small, deliberately messy contacts list.',
  related: ['sql-select-where', 'sql-distinct-duplicates', 'sql-null'],
  cta: { h: 'Try them on your own text', p: 'Open **Visualize** in SQL Visual Studio and try any function on this page against the sample tables, or load your own CSV on the **Data** screen and clean it up.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/data', label2: 'Open Data' },
  blocks: [
    { t: 'h2', x: 'Length and capitals' },
    { t: 'p', x: '{{LENGTH}} counts the characters in a value. {{UPPER}} and {{LOWER}} change capitals:' },
    { t: 'sql', sql: `SELECT name, LENGTH(name) AS letters, UPPER(name) AS shouting, LOWER(name) AS quiet
FROM customers;`, expectRows: 5 },
    { t: 'p', x: 'None of these change the table. Like every function in a SELECT, they work on a copy of the value, just for this result. To store the new value, use them in an [UPDATE](/guides/sql-insert-update-delete).' },
    { t: 'note', title: 'Only plain letters, by default', x: 'SQLite\'s built-in UPPER and LOWER only change the 26 plain English letters. {{UPPER(\'café\')}} gives {{CAFé}}: the {{é}} is left alone. PostgreSQL follows the language rules set for the database, so it changes accented letters too.' },

    { t: 'h2', x: 'TRIM: remove spaces at the ends' },
    { t: 'p', x: 'Spaces at the start or end of a value are invisible, but they make {{\'Pune\'}} and {{\'Pune \'}} different. Square brackets show where the value really starts and ends:' },
    { t: 'sql', sql: `SELECT '[' || TRIM('  Pune  ')  || ']' AS trim_both,
       '[' || LTRIM('  Pune  ') || ']' AS trim_left,
       '[' || RTRIM('  Pune  ') || ']' AS trim_right;`, expectRows: 1 },
    { t: 'p', x: 'TRIM only touches the ends. Spaces in the middle, as in {{\'New  Delhi\'}}, stay.' },

    { t: 'h2', x: 'SUBSTR: cut out part of a value' },
    { t: 'p', x: '{{SUBSTR(text, start, length)}} returns part of a value. Positions start at **1**, not 0. Leave out the length to take everything to the end. A negative start counts back from the end:' },
    { t: 'sql', sql: `SELECT SUBSTR('Visual', 1, 3)     AS first_three,
       SUBSTR('2026-01-05', 6, 2) AS month,
       SUBSTR('2026-01-05', -2)   AS day;`, expectRows: 1 },
    { t: 'p', x: '{{SUBSTRING}} is another name for the same function in SQLite from version 3.34. For dates, the [date functions](/guides/sql-date-functions) are usually clearer than cutting text.' },

    { t: 'h2', x: 'INSTR: find where something is' },
    { t: 'p', x: '{{INSTR(text, what)}} gives the position of the first match, counting from 1, or **0** if it is not there:' },
    { t: 'sql', sql: `SELECT INSTR('asha@example.com', '@') AS at_sign,
       INSTR('asha@example.com', '#') AS hash_sign;`, expectRows: 1 },
    { t: 'p', x: 'INSTR and SUBSTR together can split a value. Everything before the {{@}} is the user name, everything after it is the domain:' },
    { t: 'sql', sql: `SELECT email,
       SUBSTR(email, 1, INSTR(email, '@') - 1) AS user_name,
       SUBSTR(email, INSTR(email, '@') + 1)    AS domain
FROM customers;`, expectRows: 5 },
    { t: 'p', x: 'Chen and Eli have no email, so every column built from it is [NULL](/guides/sql-null) too: a function given NULL almost always returns NULL.' },

    { t: 'h2', x: 'REPLACE: swap one piece of text for another' },
    { t: 'p', x: '{{REPLACE(text, find, with)}} replaces **every** match, not just the first:' },
    { t: 'sql', sql: `SELECT REPLACE('2026-01-05', '-', '/') AS slashes,
       REPLACE('Paid', 'paid', 'PAID')  AS no_match;`, expectRows: 1 },
    { t: 'p', x: 'The second column did not change, because REPLACE matches capitals exactly: {{paid}} is not {{Paid}}. INSTR is exact in the same way.' },

    { t: 'h2', x: 'Joining text together' },
    { t: 'p', x: 'In SQLite and PostgreSQL, two bars {{||}} join text. Spaces and punctuation have to be added as their own pieces:' },
    { t: 'sql', sql: `SELECT name || ' (' || city || ')' AS label
FROM customers;`, expectRows: 5 },
    { t: 'p', x: 'Eli\'s label is NULL, not "Eli". When any piece is NULL, the whole joined value is NULL. Wrap pieces that may be missing in {{COALESCE}}, which uses the first value that is not NULL:' },
    { t: 'sql', sql: `SELECT name || ' (' || COALESCE(city, 'no city') || ')' AS label
FROM customers;`, expectRows: 5 },
    { t: 'h3', x: 'CONCAT and CONCAT_WS' },
    { t: 'p', x: 'Newer versions of SQLite, and the other main databases, also have functions for this. {{CONCAT}} joins its arguments. SQLite, PostgreSQL and SQL Server treat a NULL argument as empty text, but in MySQL a single NULL makes the whole result NULL. {{CONCAT_WS}} puts a separator between the pieces ("WS" means "with separator") and simply skips NULLs, in all four databases:' },
    { t: 'sql', sql: `SELECT CONCAT(name, ' (', city, ')')        AS with_concat,
       CONCAT_WS(', ', name, city, email)     AS with_separator
FROM customers;`, expectRows: 5 },
    { t: 'p', x: 'Look at Eli: CONCAT gives {{Eli ()}}, with empty brackets, while CONCAT_WS gives just {{Eli}}. If your SQLite says "no such function: CONCAT", it is an older version: use {{||}}.' },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Searching text with LIKE' },
    { t: 'p', x: 'LIKE matches a pattern. {{%}} stands for any number of characters, including none, and {{_}} stands for exactly one. The [SELECT and WHERE guide](/guides/sql-select-where) introduced it; here are two more uses:' },
    { t: 'sql', cap: 'Names that are exactly three letters', sql: `SELECT name FROM customers WHERE name LIKE '___';`, expectRows: 2 },
    { t: 'sql', cap: 'Emails that end with a domain', sql: `SELECT name, email FROM customers WHERE email LIKE '%@example.com';`, expectRows: 3 },
    { t: 'p', x: 'In SQLite, LIKE ignores capitals for plain English letters: {{\'a%\'}} matches Asha. If you need an exact-case match, {{GLOB}} is SQLite\'s case-sensitive version, with {{*}} and {{?}} in place of {{%}} and {{_}}.' },

    { t: 'h2', x: 'Putting it together: cleaning a messy list' },
    { t: 'p', x: 'Here is a contacts list typed in by three different people. The brackets show the stray spaces:' },
    { t: 'sql', setup: CONTACTS_SQL, sql: `SELECT contact_id, '[' || full_name || ']' AS full_name, phone
FROM contacts;`, expectRows: 3 },
    { t: 'h3', x: 'Tidy the names' },
    { t: 'p', x: 'Trim the spaces, then make the first letter a capital and the rest small. Functions can be placed inside each other; the innermost one runs first:' },
    { t: 'sql', setup: CONTACTS_SQL, sql: `SELECT contact_id,
       UPPER(SUBSTR(TRIM(full_name), 1, 1)) ||
       LOWER(SUBSTR(TRIM(full_name), 2)) AS tidy_name
FROM contacts;`, expectRows: 3 },
    { t: 'p', x: 'Better, but not perfect: "Maya rao" should be "Maya Rao". Capitalising every word is hard in plain SQL. For jobs like that, fix the few odd rows by hand with an UPDATE, or clean the data before it is loaded.' },
    { t: 'h3', x: 'Keep only the digits of a phone number' },
    { t: 'p', x: 'Nested REPLACE calls remove one unwanted character each:' },
    { t: 'sql', setup: CONTACTS_SQL, sql: `SELECT phone,
       REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
         phone, ' ', ''), '-', ''), '(', ''), ')', ''), '+', '') AS digits_only
FROM contacts;`, expectRows: 3 },
    { t: 'h3', x: 'The first word only' },
    { t: 'p', x: 'Everything before the first space is the first name:' },
    { t: 'sql', setup: CONTACTS_SQL, sql: `SELECT TRIM(full_name) AS name,
       SUBSTR(TRIM(full_name), 1, INSTR(TRIM(full_name), ' ') - 1) AS first_name
FROM contacts;`, expectRows: 3 },
    { t: 'p', x: 'This only works when there **is** a space. For a one-word name, INSTR returns 0 and the result is empty, so real code would check for that with [CASE](/guides/sql-case-when).' },

    { t: 'h2', x: 'Formatting numbers as text' },
    { t: 'p', x: 'SQLite\'s {{format}} (also called {{printf}}) turns a value into text using a pattern. {{%.2f}} means "a number with two decimal places", handy for prices:' },
    { t: 'sql', sql: `SELECT order_id, amount, format('%.2f', amount) AS shown
FROM orders
WHERE order_id IN (101, 103);`, expectRows: 2 },
    { t: 'p', x: 'The result is text, good for showing, not for sums. Keep the number for any further maths.' },

    { t: 'h2', x: 'String functions in other databases' },
    { t: 'p', x: 'Text functions differ more between databases than almost anything else. The same job, in each:' },
    { t: 'table', head: ['Job', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['Number of characters', '{{LENGTH(s)}}', '{{length(s)}}', '{{CHAR_LENGTH(s)}}. {{LENGTH}} counts bytes.', '{{LEN(s)}}, which ignores trailing spaces'],
      ['Position of {{@}}', '{{INSTR(s, \'@\')}}', '{{strpos(s, \'@\')}} or {{position(\'@\' in s)}}', '{{INSTR(s, \'@\')}} or {{LOCATE(\'@\', s)}}', '{{CHARINDEX(\'@\', s)}}: what to find comes first'],
      ['Part of a value', '{{SUBSTR(s, 1, 3)}}', '{{substr(s, 1, 3)}} or {{substring(...)}}', '{{SUBSTRING(s, 1, 3)}}', '{{SUBSTRING(s, 1, 3)}}; the length is required in SQL Server 2022 and earlier'],
      ['Join text', '{{a || b}} or {{CONCAT(a, b)}}', '{{a || b}} or {{concat(a, b)}}', '{{CONCAT(a, b)}}, which gives NULL if any piece is NULL. {{||}} means OR by default.', '{{a + b}} or {{CONCAT(a, b)}}'],
      ['Join with a separator', '{{CONCAT_WS}}', '{{concat_ws}}', '{{CONCAT_WS}}', '{{CONCAT_WS}} (SQL Server 2017 and later)'],
      ['Trim spaces', '{{TRIM(s)}}', '{{trim(s)}}', '{{TRIM(s)}}', '{{TRIM(s)}} (SQL Server 2017 and later)'],
      ['Match ignoring capitals', '{{LIKE}} (plain letters)', '{{ILIKE}}', '{{LIKE}} with the default collation', 'Depends on the collation; usually {{LIKE}}']
    ] },
    { t: 'p', x: 'Two rows cause most of the bugs when moving between databases. In MySQL, {{LENGTH(\'café\')}} counts bytes, not letters, so use {{CHAR_LENGTH}}. And in SQL Server, {{CHARINDEX}} takes the arguments the other way round from INSTR. Sources: the string function pages of the SQLite, PostgreSQL, MySQL 8.4 and Microsoft SQL Server documentation, and MySQL\'s SQL mode page for {{||}}.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Counting positions from 0.** SQL text positions start at 1.',
      '**Joining text that may be NULL.** One NULL piece makes the whole result NULL with {{||}}. Use COALESCE, or CONCAT_WS.',
      '**Forgetting that REPLACE and INSTR care about capitals.** Use {{LOWER()}} on both sides when capitals should not matter.',
      '**Using {{||}} in MySQL.** By default it means OR, not joining text. Use CONCAT.',
      '**Cleaning text in every query.** If names always need TRIM, clean the stored data once with an UPDATE instead.',
      '**Wrapping a searched column in a function.** {{WHERE UPPER(status) = \'PAID\'}} stops a normal index on {{status}} being used. See [why queries are slow](/guides/sql-indexes-explain).'
    ] },

    { t: 'faq', x: [
      ['How do I make a search ignore capitals?', 'In SQLite, LIKE already does for plain letters. For an exact comparison, compare LOWER of both sides: {{WHERE LOWER(email) = LOWER(\'Ben@Example.com\')}}.'],
      ['How do I split text on a comma?', 'For one split, use INSTR to find the comma and SUBSTR on each side. Splitting into many parts is awkward in SQLite; a recursive [CTE](/guides/sql-cte-with) can do it, but cleaning the data before loading is usually easier.'],
      ['How do I pad a number with zeros, like 007?', 'In SQLite, {{format(\'%03d\', 7)}} gives {{007}}.'],
      ['Why does LENGTH give NULL?', 'Because the value is NULL. A missing value has no length. Use {{COALESCE(LENGTH(email), 0)}} to get 0 instead.'],
      ['Where can I try these?', 'In Visualize, in SQL Visual Studio (SQL Visual Explainer). Each query runs on a real SQLite database in your browser, against the same kind of sample data.']
    ] }
  ]
},
{
  slug: 'sql-indexes-explain',
  updated: '2026-12-29',
  short: 'Indexes and EXPLAIN',
  title: 'SQL Indexes and EXPLAIN QUERY PLAN · SQL Visual Studio',
  h1: 'Why is my query slow? Indexes and EXPLAIN QUERY PLAN',
  desc: 'Learn what a full table scan is, how an index lets the database jump straight to the rows it needs, and how to read SQLite\'s EXPLAIN QUERY PLAN output.',
  card: 'Full scans, indexes, and how to see what a query really does.',
  lede: 'A query that takes no time on ten rows can crawl on ten million. Usually the reason is simple: the database is reading **every row** to find the few you asked for. An **index** fixes that, the same way the index at the back of a book saves you reading every page to find one word. This guide shows how to see what a query is doing with {{EXPLAIN QUERY PLAN}}, and when an index helps.',
  related: ['sql-order-of-execution', 'sql-primary-foreign-keys', 'sql-joins'],
  cta: { h: 'See the plan for any query', p: 'In SQL Visual Studio, **Visualize** shows the query plan for the query you run, next to a step-by-step replay and performance checks. Try the examples on this page and watch SCAN turn into SEARCH.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/learn', label2: 'Open Learn' },
  blocks: [
    { t: 'h2', x: 'The question: which orders are Ben\'s?' },
    { t: 'p', x: 'Ben is customer 2, so this is a plain filter:' },
    { t: 'sql', sql: 'SELECT *\nFROM orders\nWHERE customer_id = 2;', expectRows: 2 },
    { t: 'p', x: 'Two rows come back. But how did the database find them among all the others? There are two ways, and the difference between them is what this guide is about.' },

    { t: 'h2', x: 'Full table scan: read every row' },
    { t: 'p', x: 'The {{orders}} table is stored in order of {{order_id}}, not by customer. So Ben\'s orders could be anywhere. The database starts at the first row, checks its {{customer_id}}, moves to the next row, and carries on to the very last one. Even after it has found two, it cannot stop, because there might be a third further down. This is a **full table scan**.' },
    { t: 'reads', cap: 'Full table scan for customer 2', table: 'orders', where: 'customer_id = 2', show: ['order_id', 'customer_id', 'amount'] },
    { t: 'p', x: 'Seven rows were read to return two. On a table this small, that takes no time. With seven million orders, the database would read all seven million to return the same two rows. That is the slow query.' },

    { t: 'h2', x: 'Index search: jump to the matching rows' },
    { t: 'p', x: 'An **index** is a second, smaller list that the database keeps beside the table. It holds one column (or a few), **sorted**, and each entry points to the row it came from. You create one with {{CREATE INDEX}}, giving it a name, the table and the column:' },
    { t: 'code', x: 'CREATE INDEX idx_orders_customer ON orders (customer_id);' },
    { t: 'p', x: 'Now the same question is answered in two short steps. First look in the index, then open only the rows it points to:' },
    { t: 'reads', cap: 'Index search for customer 2', table: 'orders', where: 'customer_id = 2', index: ['customer_id'], show: ['order_id', 'customer_id', 'amount'] },
    { t: 'ol', x: [
      'The index is sorted, so all the 2s sit together. The database jumps to the first 2.',
      'It reads the entries for customer 2, which point to orders 103 and 106. When the number changes to 3, it stops. There cannot be another 2 further down.',
      'It opens those two rows in the table. The other five are never read.'
    ] },
    { t: 'h3', x: 'How can it jump?' },
    { t: 'p', x: 'Think of finding a word in a paper dictionary. You open it near the middle, see that your word comes later, and ignore the whole first half. Then you do the same again with what is left. Each look throws away half of the pages. A sorted list of 100,000 values needs only about 17 looks this way. A real index is a tree that needs even fewer, but the idea is the same. It works only because the list is sorted. In an unsorted list, one look tells you nothing about the other rows.' },
    { t: 'h3', x: 'The two side by side' },
    { t: 'table', head: ['', 'Full table scan', 'Index search'], rows: [
      ['What it reads', 'Every row in the table', 'A few index entries, then only the rows they point to'],
      ['Rows read in our example', '7 of 7', '2 of 7'],
      ['When the table grows', 'Takes longer and longer', 'Stays quick, as long as few rows match'],
      ['What it needs', 'Nothing', 'An index on the column you search'],
      ['Best when', 'The table is small, or you want most of its rows', 'The table is large and you want a few rows'],
      ['SQLite calls it', '{{SCAN}}', '{{SEARCH ... USING INDEX}}'],
      ['Other names you may hear', 'Sequential scan', 'Index lookup, index seek']
    ] },

    { t: 'h2', x: 'Ask the database which one it will use' },
    { t: 'p', x: 'You do not have to guess. Put {{EXPLAIN QUERY PLAN}} in front of a SELECT. SQLite does not run the query. It tells you how it would run it. The answer has a few columns, and the only one you need is called {{detail}}. This page shows that column, with its meaning beside it:' },
    { t: 'sql', sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 2;`, expectRows: 1, label: 'Without an index' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_customer ON orders (customer_id);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 2;`, expectRows: 1, label: 'With an index' },
    { t: 'p', x: 'Reading the second line piece by piece:' },
    { t: 'ul', x: [
      '{{SEARCH orders}} means only some of the rows in {{orders}} are read. {{SCAN}} would mean all of them.',
      '{{USING INDEX idx_orders_customer}} names the index it used.',
      '{{(customer_id=?)}} is the condition it looked up in the index. The question mark stands for the value, here 2.'
    ] },
    { t: 'p', x: 'The query and its result are exactly the same as before. Only the route to the answer changed.' },
    { t: 'tip', x: 'A common naming habit is {{idx_}} + table + column, as above. The name is only for you; the database picks the index by itself.' },
    { t: 'h3', x: 'Primary keys are already quick to search' },
    { t: 'p', x: 'You never need to index a primary key yourself. The {{orders}} table is stored in {{order_id}} order, so SQLite can jump inside the table itself. Looking up order 104 reads one row:' },
    { t: 'sql', sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE order_id = 104;`, expectRows: 1 },
    { t: 'h3', x: 'A covering index' },
    { t: 'p', x: 'Sometimes the index already holds every column the query asks for. Suppose you only want the order numbers, not the dates or amounts. In SQLite, each index entry stores the row\'s {{order_id}}, because that is how it points to the row. So the database can answer from the index and never open the table:' },
    { t: 'reads', cap: 'Covering index: order numbers for customer 2', table: 'orders', where: 'customer_id = 2', index: ['customer_id'], covering: true },
    { t: 'sql', pre: `CREATE INDEX idx_orders_customer ON orders (customer_id);`, sql: `EXPLAIN QUERY PLAN
SELECT order_id FROM orders WHERE customer_id = 2;`, expectRows: 1 },

    { t: 'h2', x: 'How big is the difference?' },
    { t: 'p', x: 'Seven rows are too few to feel any speed. So this example builds a table of 100,000 website visits, spread over 1,000 customers, inside the query\'s setup:' },
    { t: 'sql', setup: VISITS_SQL, sql: `SELECT COUNT(*) AS visits,
       COUNT(DISTINCT customer_id) AS customers
FROM visits;`, expectRows: 1 },
    { t: 'p', x: 'Customer 7 has 100 of those visits. Without an index, finding them means a SCAN of all 100,000 rows:' },
    { t: 'sql', setup: VISITS_SQL, sql: `EXPLAIN QUERY PLAN
SELECT * FROM visits WHERE customer_id = 7;`, expectRows: 1 },
    { t: 'p', x: 'With an index, SQLite goes straight to those 100 rows and never looks at the other 99,900:' },
    { t: 'sql', setup: VISITS_SQL, pre: `CREATE INDEX idx_visits_customer ON visits (customer_id);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM visits WHERE customer_id = 7;`, expectRows: 1 },
    { t: 'table', head: ['', 'Full table scan', 'Index search'], rows: [
      ['Table rows read', '100,000', '100'],
      ['Rows in the answer', '100', '100']
    ] },
    { t: 'p', x: 'Reading 100 rows instead of 100,000 is a thousand times less work. That gap is why one index can turn a query that takes minutes into one that feels instant on a large table. The exact time depends on the computer and the data, so this guide shows the plan rather than a stopwatch.' },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'When an index cannot be used' },
    { t: 'p', x: 'An index only helps when the database can use its sorted order. These are the common ways to accidentally stop that.' },
    { t: 'h3', x: '1. Wrapping the column in a function' },
    { t: 'p', x: 'The index on {{status}} stores {{paid}}, {{pending}} and so on. It does not store {{LOWER(status)}}, so SQLite has to work that out for every row:' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_status ON orders (status);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE LOWER(status) = 'paid';`, expectRows: 1 },
    { t: 'p', x: 'Compare the plain column and the index is used again: {{WHERE status = \'paid\'}}. If you really do need to search on the function, SQLite (since version 3.9.0) can index the expression itself:' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_lower_status ON orders (LOWER(status));`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE LOWER(status) = 'paid';`, expectRows: 1 },
    { t: 'h3', x: '2. A wildcard at the start of LIKE' },
    { t: 'p', x: 'An index is sorted by the start of each value. {{LIKE \'%sha\'}} asks about the end. Look at the names in sorted order, the way the index keeps them:' },
    { t: 'sql', sql: `SELECT name FROM customers ORDER BY name;`, expectRows: 5, label: 'The index on name, in its sorted order' },
    { t: 'p', x: 'Names that **start** with "As" are all next to each other. Names that **end** in "sha" could be anywhere: Asha is at the top, but a Natasha would be near the bottom. So every name has to be checked:' },
    { t: 'sql', pre: `CREATE INDEX idx_customers_name ON customers (name);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM customers WHERE name LIKE '%sha';`, expectRows: 1 },
    { t: 'p', x: 'A pattern with a fixed start, such as {{\'As%\'}}, can use an index, but in SQLite only an index that ignores capitals, because SQLite\'s LIKE ignores capitals too. Such an index is created with {{COLLATE NOCASE}}:' },
    { t: 'sql', pre: `CREATE INDEX idx_customers_name_nocase ON customers (name COLLATE NOCASE);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM customers WHERE name LIKE 'As%';`, expectRows: 1 },
    { t: 'h3', x: '3. Skipping the first column of a two-column index' },
    { t: 'p', x: 'An index on {{(customer_id, order_date)}} is sorted by customer first, then by date within each customer, like a phone book sorted by surname, then first name. It helps when you know the customer. It cannot help to find a date on its own, just as a phone book cannot find everyone called Ben. Here is that index in its sorted order:' },
    { t: 'sql', sql: `SELECT customer_id, order_date, order_id
FROM orders
ORDER BY customer_id, order_date;`, expectRows: 7, label: 'The index on (customer_id, order_date)' },
    { t: 'p', x: 'Look down the {{order_date}} column. It starts again for every customer, so {{2026-03-20}} could be in any of the groups. A search for a date alone has to read everything:' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_cust_date ON orders (customer_id, order_date);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE order_date = '2026-03-20';`, expectRows: 1, label: 'Date only: a full table scan' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_cust_date ON orders (customer_id, order_date);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders
WHERE customer_id = 2 AND order_date >= '2026-03-01';`, expectRows: 1, label: 'Customer and date: the index is used' },
    { t: 'reads', cap: 'Customer 2, from 1 March: one jump, one row', table: 'orders', where: "customer_id = 2 AND order_date >= '2026-03-01'", index: ['customer_id', 'order_date'], show: ['order_id', 'customer_id', 'order_date'] },

    { t: 'h2', x: 'Sorting and grouping' },
    { t: 'p', x: 'Indexes help ORDER BY and GROUP BY too. Without one, SQLite builds a temporary sorted structure first, shown as {{USE TEMP B-TREE}}:' },
    { t: 'sql', sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders ORDER BY order_date;`, expectRows: 2 },
    { t: 'p', x: 'With an index on {{order_date}}, the rows can be read in index order, so the extra sorting step disappears:' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_date ON orders (order_date);`, sql: `EXPLAIN QUERY PLAN
SELECT * FROM orders ORDER BY order_date;`, expectRows: 1 },
    { t: 'p', x: 'The plan still says SCAN, because every order is returned, but there is no separate sort. The [order of execution](/guides/sql-order-of-execution) guide explains where ORDER BY happens in a query.' },

    { t: 'h2', x: 'Joins' },
    { t: 'p', x: 'A plan for a [JOIN](/guides/sql-joins) has one line per table:' },
    { t: 'sql', sql: `EXPLAIN QUERY PLAN
SELECT c.name, o.amount
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.customer_id;`, expectRows: 2 },
    { t: 'p', x: 'Read it top to bottom: SQLite reads all seven orders ({{o}}), and for each one it jumps to the matching customer ({{c}}) by primary key. That is seven rows read and seven quick jumps, instead of comparing every order with every customer. Now filter on the customers side, and add an index on the foreign key {{orders.customer_id}}:' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_customer ON orders (customer_id);`, sql: `EXPLAIN QUERY PLAN
SELECT c.name, o.amount
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.customer_id
WHERE c.city = 'Delhi';`, expectRows: 2 },
    { t: 'p', x: 'Now SQLite reads the five customers first. Only Asha and Dara are in Delhi, so it uses the new index just twice, once for each of them, and opens only their four orders. This is why the [keys guide](/guides/sql-primary-foreign-keys) recommends indexing foreign key columns.' },

    { t: 'h2', x: 'Indexes have a cost' },
    { t: 'p', x: 'If indexes make reads faster, why not index every column? Because each index is extra data that has to be kept up to date:' },
    { t: 'ul', x: [
      'Every INSERT, UPDATE and DELETE must also update every index on the table, so writes get slower with each index you add.',
      'Each index takes extra space, because it stores its own sorted copy of the columns.',
      'On small tables, a scan is already fast, so an index makes little difference.'
    ] },
    { t: 'p', x: 'A sensible rule: index the columns you often search with WHERE, join on, or sort by, on tables that are large. Check the plan before and after, and drop an index that is never used with {{DROP INDEX idx_name;}}.' },
    { t: 'p', x: 'To list the indexes in a SQLite database:' },
    { t: 'sql', pre: `CREATE INDEX idx_orders_customer ON orders (customer_id);`, sql: `SELECT name, tbl_name FROM sqlite_schema WHERE type = 'index';`, expectRows: 1 },
    { t: 'p', x: 'One more use: a **unique** index, {{CREATE UNIQUE INDEX}}, also refuses duplicate values. The [duplicates guide](/guides/sql-distinct-duplicates) uses one to stop the same email being added twice.' },

    { t: 'h2', x: 'Query plans in other databases' },
    { t: 'p', x: '{{CREATE INDEX name ON table (column)}} looks much the same everywhere. Seeing the plan differs:' },
    { t: 'table', head: ['Database', 'How to see the plan', 'A full scan looks like'], rows: [
      ['SQLite', '{{EXPLAIN QUERY PLAN SELECT ...}}', '{{SCAN table}}'],
      ['PostgreSQL', '{{EXPLAIN SELECT ...}}', '{{Seq Scan on table}}; an index shows as {{Index Scan}}'],
      ['MySQL', '{{EXPLAIN SELECT ...}}', '{{ALL}} in the {{type}} column'],
      ['SQL Server', 'In SQL Server Management Studio, Query menu, then Display Estimated Execution Plan; or {{SET SHOWPLAN_XML ON}}', 'A scan operator in the plan']
    ] },
    { t: 'p', x: 'Sources: SQLite\'s EXPLAIN QUERY PLAN, CREATE INDEX and expression index pages; PostgreSQL\'s "Using EXPLAIN"; MySQL 8.4\'s EXPLAIN output format; Microsoft\'s page on displaying the estimated execution plan.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Guessing instead of looking.** Run EXPLAIN QUERY PLAN before and after adding an index. Let the plan tell you.',
      '**A function on the searched column.** {{WHERE LOWER(email) = ...}} or {{WHERE amount + 0 > 50}} cannot use a plain index on that column.',
      '**A leading wildcard.** {{LIKE \'%text\'}} always reads every row.',
      '**The wrong column first in a two-column index.** Put the column you always filter on first.',
      '**Indexing everything.** Every index slows down writes and uses space. Index what your queries actually search.',
      '**Forgetting the foreign key columns.** They are not indexed automatically in SQLite, PostgreSQL or SQL Server.'
    ] },

    { t: 'faq', x: [
      ['What is a full table scan?', 'The database reads every row of the table and checks each one. SQLite shows it as {{SCAN}}. It happens when no index fits the search.'],
      ['Is a full table scan always bad?', 'No. On a small table it is instant, and when you want most of the rows, reading them all is the right way. It is a problem when a large table is read from end to end to find a handful of rows.'],
      ['Does an index change the result of a query?', 'No. The same rows come back. An index only changes how quickly the database finds them, and sometimes the order of rows when you have not written an ORDER BY.'],
      ['How many indexes should a table have?', 'There is no fixed number. Start with the primary key, add indexes for columns you often filter or join on in large tables, and check each one with the query plan.'],
      ['Why did SQLite ignore my index?', 'Usually one of the cases above: a function on the column, a leading wildcard, or the wrong first column. On a tiny table, a scan may simply be cheaper.'],
      ['What does EXPLAIN without QUERY PLAN do in SQLite?', 'It shows the low-level instructions SQLite\'s engine runs, which is mainly useful to SQLite\'s own developers. For tuning queries, use EXPLAIN QUERY PLAN.'],
      ['Can I see plans in SQL Visual Studio?', 'Yes. Visualize in SQL Visual Studio (SQL Visual Explainer) has a query plan view for the query you run, plus performance checks.']
    ] }
  ]
},
{
  slug: 'sql-analyze-csv',
  short: 'Analyze a CSV with SQL',
  title: 'How to Analyze a CSV File with SQL · SQL Visual Studio',
  h1: 'How to analyze a CSV file with SQL: a worked example',
  desc: 'A step-by-step walkthrough: load a sales CSV, check it for gaps, clean it, then answer real business questions with GROUP BY, dates and window functions.',
  card: 'Load a real CSV, check it, clean it, and answer questions with SQL.',
  lede: 'The other guides teach one idea at a time on a tiny shop. This one puts them together on a real-looking file: 60 orders from a made-up store, January to June 2025, as a CSV, the kind of file you get when you export a spreadsheet. We will load it, look at it, find what is wrong with it, fix that, and then answer the questions a manager would actually ask. Every query and every number below is real output.',
  related: ['install-sqlite', 'sql-group-by-having', 'sql-window-functions'],
  cta: { h: 'Follow along in your browser', p: 'Download [the sample CSV](/examples/sample-sales.csv), then open the **Data** screen in SQL Visual Studio and import it. It becomes the table {{sample_sales}}, and every query on this page will give you the same results.', href: '/#/data', label: 'Open Data', href2: '/examples/sample-sales.csv', label2: 'Download the CSV' },
  blocks: [
    { t: 'h2', x: 'Step 1: load the file' },
    { t: 'p', x: 'The file is [sample-sales.csv](/examples/sample-sales.csv). In SQL Visual Studio, open the **Data** screen, choose **Import**, and pick the file. It stays in your browser. The Data screen turns it into a table named after the file, {{sample_sales}}, and does three useful things while loading it:' },
    { t: 'ul', x: [
      'It gives each column a type: INTEGER if every value is a whole number, REAL if every value is a number, otherwise TEXT.',
      'It turns empty cells into [NULL](/guides/sql-null), so a missing value really counts as missing.',
      'It reads quoted values correctly, so a product called {{"Desk Lamp, LED"}} stays one value even though it contains a comma.'
    ] },
    { t: 'p', x: 'The SQLite command-line tool loads CSV files differently: every column becomes text and empty cells become empty text. The [install SQLite guide](/guides/install-sqlite) shows how to deal with that. On this page, the table is loaded the way the Data screen does it. Here are the columns it ended up with:' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT name, type FROM pragma_table_info('sample_sales');`, expectRows: 12, label: 'The 12 columns and their types' },
    { t: 'p', x: '{{quantity}} is a whole number, {{unit_price}} and {{discount}} are decimals, and the rest is text, including {{order_date}}, which is how SQLite stores dates.' },

    { t: 'h2', x: 'Step 2: take a first look' },
    { t: 'p', x: 'Never start with the big question. First see what a few rows look like:' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT * FROM sample_sales LIMIT 5;`, expectRows: 5 },
    { t: 'p', x: 'Then get the size and the shape: how many rows, how many customers, which dates.' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT COUNT(*)                 AS orders,
       COUNT(DISTINCT customer) AS customers,
       MIN(order_date)          AS first_order,
       MAX(order_date)          AS last_order
FROM sample_sales;`, expectRows: 1 },
    { t: 'p', x: 'Sixty orders from 13 customers, over six months. Before adding anything up, check what the {{status}} column holds, because not every order is a sale:' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT status, COUNT(*) AS orders
FROM sample_sales
GROUP BY status
ORDER BY orders DESC;`, expectRows: 4 },
    { t: 'p', x: 'Cancelled orders never happened and returned orders were refunded, so neither should count as revenue. That is a decision about the business, not about SQL, and it changes every total below. Write such decisions down.' },

    { t: 'h2', x: 'Step 3: check for problems' },
    { t: 'p', x: 'Real files have gaps. {{COUNT(*)}} counts rows, while {{COUNT(column)}} counts only the filled-in values, so the difference is the number of missing ones:' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT COUNT(*) - COUNT(region)         AS no_region,
       COUNT(*) - COUNT(discount)       AS no_discount,
       COUNT(*) - COUNT(payment_method) AS no_payment
FROM sample_sales;`, expectRows: 1 },
    { t: 'p', x: 'Three gaps. Each needs a different answer, so look at each.' },
    { t: 'h3', x: 'Missing regions' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT order_id, city, region
FROM sample_sales
WHERE region IS NULL;`, expectRows: 2 },
    { t: 'p', x: 'Both are from Kolkata. Does the rest of the file say which region Kolkata is in?' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT region, GROUP_CONCAT(DISTINCT city) AS cities
FROM sample_sales
GROUP BY region;`, expectRows: 5 },
    { t: 'p', x: 'Every other Kolkata order is in **East**. So the two blanks can safely be filled in. When the data cannot tell you, do not guess: leave the value missing, or label it "Unknown".' },
    { t: 'h3', x: 'Missing discounts' },
    { t: 'p', x: 'A blank discount almost certainly means "no discount". But left as NULL, it breaks the revenue sum, because any sum with NULL in it is NULL:' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT order_id, quantity, unit_price, discount,
       quantity * unit_price * (1 - discount) AS revenue
FROM sample_sales
WHERE discount IS NULL;`, expectRows: 4, label: 'Four orders with no revenue at all' },
    { t: 'p', x: '{{COALESCE(discount, 0)}} treats a missing discount as 0, and fixes it.' },
    { t: 'h3', x: 'Missing payment methods, and other checks' },
    { t: 'p', x: 'Three orders have no payment method. Nothing in the file says what it was, and none of our questions need it, so leave those alone. Two more quick checks are worth doing on any file: that the id column has no repeats, and that numbers fall in a sensible range.' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT order_id, COUNT(*) AS copies
FROM sample_sales
GROUP BY order_id
HAVING COUNT(*) > 1;`, expectRows: 0, label: 'Repeated order ids' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT MIN(quantity), MAX(quantity), MIN(unit_price), MAX(unit_price)
FROM sample_sales;`, expectRows: 1 },
    { t: 'p', x: 'No repeated ids, and no zero, negative or wildly large values. The [duplicates guide](/guides/sql-distinct-duplicates) covers what to do when a file does have repeats.' },

    { t: 'h2', x: 'Step 4: clean once, then reuse' },
    { t: 'p', x: 'Rather than repeat the same fixes in every query, do them once. First fill in the two regions, using the look-first habit from the [INSERT, UPDATE and DELETE guide](/guides/sql-insert-update-delete): the SELECT above showed exactly these two rows. Then create a **view**: a saved SELECT that you can query as if it were a table. This one keeps only real sales, treats a missing discount as 0, and works out the revenue of each order:' },
    { t: 'sql', setup: SALES_TYPED_SQL, pre: SALES_CLEAN_SQL, sql: `SELECT COUNT(*) AS sales, ROUND(SUM(revenue), 2) AS total_revenue
FROM sales;`, expectRows: 1 },
    { t: 'p', x: 'Fifty sales. Every question from here on is a short query on {{sales}}. A view stores no data of its own: it runs its SELECT each time, so it always reflects the current table.' },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Step 5: answer the questions' },
    { t: 'h3', x: 'Which region sells the most?' },
    { t: 'sql', setup: SALES_TYPED_SQL + SALES_CLEAN_SQL, sql: `SELECT region,
       COUNT(*)               AS sales,
       ROUND(SUM(revenue), 2) AS revenue
FROM sales
GROUP BY region
ORDER BY revenue DESC;`, expectRows: 4 },
    { t: 'p', x: 'North brings in about half of all revenue. The two Kolkata orders now count towards East instead of a blank group. [GROUP BY](/guides/sql-group-by-having) does the work here: one row per region, with the totals for that region.' },
    { t: 'h3', x: 'How did sales change month by month?' },
    { t: 'p', x: '{{strftime(\'%Y-%m\', order_date)}} turns each date into its month, as the [date functions guide](/guides/sql-date-functions) explains:' },
    { t: 'sql', setup: SALES_TYPED_SQL + SALES_CLEAN_SQL, sql: `SELECT strftime('%Y-%m', order_date) AS month,
       COUNT(*)               AS sales,
       ROUND(SUM(revenue), 2) AS revenue
FROM sales
GROUP BY month
ORDER BY month;`, expectRows: 6 },
    { t: 'p', x: 'January was the best month by far, then February fell to less than half. A question worth asking the business: what happened in January? A few large orders, or something else? SQL finds the pattern; people explain it.' },
    { t: 'h3', x: 'What are the best-selling products?' },
    { t: 'sql', setup: SALES_TYPED_SQL + SALES_CLEAN_SQL, sql: `SELECT product,
       SUM(quantity)          AS units,
       ROUND(SUM(revenue), 2) AS revenue
FROM sales
GROUP BY product
ORDER BY revenue DESC
LIMIT 5;`, expectRows: 5 },
    { t: 'p', x: 'Notice the difference between units and revenue. Backpacks sold 15 units, far more than anything else here, but the monitor tops the list with only 3, because it costs so much more. "Best-selling" means different things depending on which column you sort by.' },
    { t: 'h3', x: 'Which category has the most returns?' },
    { t: 'p', x: 'This question needs the returned orders, so it uses the original table, not the view. In SQLite a comparison such as {{status = \'returned\'}} gives 1 or 0, so summing it counts the matches:' },
    { t: 'sql', setup: SALES_TYPED_SQL, sql: `SELECT category,
       COUNT(*)                   AS orders,
       SUM(status = 'returned')   AS returned,
       ROUND(100.0 * SUM(status = 'returned') / COUNT(*), 1) AS return_pct
FROM sample_sales
GROUP BY category
ORDER BY return_pct DESC;`, expectRows: 5 },
    { t: 'p', x: 'Furniture comes back most often. With only 12 furniture orders, 2 returns is a small number, so treat it as a hint to watch, not a conclusion. The {{100.0}} matters: written as {{100}}, SQLite would divide whole numbers and drop the decimals. In other databases, write {{SUM(CASE WHEN status = \'returned\' THEN 1 ELSE 0 END)}}, as the [CASE guide](/guides/sql-case-when) shows.' },
    { t: 'h3', x: 'Who are the best customers?' },
    { t: 'sql', setup: SALES_TYPED_SQL + SALES_CLEAN_SQL, sql: `SELECT customer,
       COUNT(*)               AS sales,
       ROUND(SUM(revenue), 2) AS spent
FROM sales
GROUP BY customer
ORDER BY spent DESC
LIMIT 5;`, expectRows: 5 },
    { t: 'h3', x: 'What is the top product in each region?' },
    { t: 'p', x: 'This is the "top one per group" question. A [window function](/guides/sql-window-functions) numbers the products within each region, best first, and the outer query keeps number 1:' },
    { t: 'sql', setup: SALES_TYPED_SQL + SALES_CLEAN_SQL, sql: `SELECT region, product, revenue
FROM (
  SELECT region, product,
         ROUND(SUM(revenue), 2) AS revenue,
         ROW_NUMBER() OVER (
           PARTITION BY region
           ORDER BY SUM(revenue) DESC
         ) AS rank_in_region
  FROM sales
  GROUP BY region, product
)
WHERE rank_in_region = 1
ORDER BY revenue DESC;`, expectRows: 4 },
    { t: 'h3', x: 'What does an average sale look like?' },
    { t: 'sql', setup: SALES_TYPED_SQL + SALES_CLEAN_SQL, sql: `SELECT ROUND(AVG(revenue), 2) AS average_sale,
       ROUND(MIN(revenue), 2) AS smallest,
       ROUND(MAX(revenue), 2) AS largest
FROM sales;`, expectRows: 1 },
    { t: 'p', x: 'The average sale is about 3,300, but sales range from under 500 to over 10,000. When the spread is that wide, an average hides a lot. Group by category, or look at the largest orders, before reporting one number.' },

    { t: 'h2', x: 'What to take away' },
    { t: 'ol', x: [
      '**Look before you sum.** A first look and a count of missing values took four short queries and found every problem in the file.',
      '**Decide what counts.** Excluding cancelled and returned orders changed every total.',
      '**Fix with evidence.** The regions were filled in because the data showed Kolkata is East. The payment methods were not, because nothing did.',
      '**Clean once.** A view keeps the fixes in one place, so each question is a short query.',
      '**Read results with care.** Small groups and wide ranges can mislead. SQL gives exact answers to the question you asked, so make sure it was the right question.'
    ] },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Adding up before checking status.** Cancelled and refunded orders inflate the totals.',
      '**Letting NULL into a calculation.** One missing discount turned a whole order\'s revenue into NULL. Use COALESCE where a blank has a clear meaning.',
      '**Numbers loaded as text.** If a CSV is imported with every column as text, sums and sorting go wrong. Check the column types first.',
      '**Filling gaps by guessing.** Only fill a missing value when the data itself shows what it should be.',
      '**Integer division.** {{1 / 4}} is 0 in SQLite. Write {{1.0 / 4}} or multiply by {{100.0}} for percentages.',
      '**Changing the only copy.** Keep the original file. Fixes made with UPDATE change the table, so you can always load the file again if something goes wrong.'
    ] },

    { t: 'faq', x: [
      ['Is SQL better than a spreadsheet for this?', 'For 60 rows, a spreadsheet is fine. SQL pays off as the file grows, when the same questions need answering every month, or when you need to combine several files. And each query is a written record of exactly how a number was worked out.'],
      ['Does my file leave my computer?', 'Not on the Data screen of SQL Visual Studio. The file is read by your browser and loaded into SQLite running in the same browser tab.'],
      ['What if my CSV uses semicolons or tabs?', 'The Data screen detects tab-separated files automatically. For semicolons, save the file again from your spreadsheet program with commas.'],
      ['How do I save the cleaned result?', 'In SQLite on your computer, {{CREATE TABLE sales_2025 AS SELECT * FROM sales;}} stores the view\'s rows as a real table. The [install SQLite guide](/guides/install-sqlite) shows how to keep a database file.'],
      ['Can I use my own file?', 'Yes. Import any CSV on the Data screen of SQL Visual Studio (SQL Visual Explainer). It creates the table and opens an automatic analysis of every column.']
    ] }
  ]
},
{
  slug: 'sql-cheat-sheet',
  short: 'SQL cheat sheet',
  title: 'SQL Cheat Sheet for Beginners · SQL Visual Studio',
  h1: 'SQL cheat sheet: the statements you will use most',
  desc: 'A one-page SQL cheat sheet with a tested example for each common task: SELECT, WHERE, JOIN, GROUP BY, window functions, CTEs, INSERT, UPDATE and DELETE.',
  card: 'Every everyday SQL statement on one page, each with a real example.',
  lede: 'This page is for coming back to. Each section shows one everyday task, a short example that really runs, and a link to the full guide when you want the details. Every example uses the same two small tables, {{customers}} and {{orders}}, shown just below. Bookmark it, and use your browser\'s find (Ctrl+F, or Cmd+F on a Mac) to jump to a keyword.',
  related: ['what-is-sql', 'sql-order-of-execution', 'sql-select-where'],
  cta: { h: 'Run any of these yourself', p: 'Every example on this page runs as it is in **Visualize**, in SQL Visual Studio, on a real SQLite database inside your browser. Change a value and run it again to see what happens.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/practice', label2: 'Open Practice' },
  blocks: [
    { t: 'tables', x: ['customers', 'orders'] },

    { t: 'h2', x: 'Reading data' },
    { t: 'p', x: '**Pick columns, rename them, sort, and take the first few rows.** {{AS}} gives a column a new name in the result. {{ORDER BY ... DESC}} sorts from largest to smallest, and {{LIMIT}} keeps the first rows. More in [SELECT and WHERE](/guides/sql-select-where).' },
    { t: 'sql', sql: `SELECT order_id, amount AS total
FROM orders
ORDER BY amount DESC
LIMIT 3;`, expectRows: 3 },
    { t: 'p', x: '**Each value once:** {{DISTINCT}} removes repeated rows from the result. More in [DISTINCT and duplicates](/guides/sql-distinct-duplicates).' },
    { t: 'sql', sql: `SELECT DISTINCT status FROM orders ORDER BY status;`, expectRows: 3 },

    { t: 'h2', x: 'Filtering rows' },
    { t: 'p', x: '**WHERE keeps the rows where the condition is true.** Combine conditions with {{AND}} and {{OR}}, and use brackets when you mix them.' },
    { t: 'sql', sql: `SELECT order_id, amount, status
FROM orders
WHERE status = 'paid' AND amount >= 90;`, expectRows: 3 },
    { t: 'table', head: ['To keep rows where...', 'Write'], rows: [
      ['the value is one of a list', "{{status IN ('paid', 'pending')}}"],
      ['the value is in a range (both ends included)', "{{order_date BETWEEN '2026-02-01' AND '2026-02-28'}}"],
      ['text starts with A', "{{name LIKE 'A%'}}"],
      ['text contains "example"', "{{email LIKE '%example%'}}"],
      ['the value is missing', '{{email IS NULL}}, never {{= NULL}}'],
      ['the value is not missing', '{{email IS NOT NULL}}']
    ] },
    { t: 'p', x: 'Missing values are the usual source of surprises. A [NULL](/guides/sql-null) is never equal to anything, so it needs {{IS NULL}}:' },
    { t: 'sql', sql: `SELECT name FROM customers WHERE email IS NULL;`, expectRows: 2 },

    { t: 'h2', x: 'Combining tables' },
    { t: 'p', x: '**INNER JOIN keeps only rows that match on both sides.** {{ON}} says which columns must match. More in [SQL JOINs](/guides/sql-joins).' },
    { t: 'sql', sql: `SELECT c.name, o.order_id, o.amount
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.customer_id
WHERE c.city = 'Delhi';`, expectRows: 4 },
    { t: 'p', x: '**LEFT JOIN keeps every row from the left table,** filling the right side with NULL where nothing matches. Add {{WHERE ... IS NULL}} to find rows with no match, like customers who never ordered:' },
    { t: 'sql', sql: `SELECT c.name
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;`, expectRows: 1 },
    { t: 'p', x: '**UNION stacks two results** that have the same columns, and removes duplicates; {{UNION ALL}} keeps them. {{INTERSECT}} keeps rows in both, {{EXCEPT}} rows in the first only. More in [set operations](/guides/sql-union-intersect-except).' },
    { t: 'sql', sql: `SELECT customer_id FROM customers
EXCEPT
SELECT customer_id FROM orders;`, expectRows: 1 },

    { t: 'h2', x: 'Summarising' },
    { t: 'p', x: '**Aggregate functions** turn many rows into one value: {{COUNT}}, {{SUM}}, {{AVG}}, {{MIN}}, {{MAX}}. They skip NULLs, except {{COUNT(*)}}, which counts rows.' },
    { t: 'sql', sql: `SELECT COUNT(*) AS orders, COUNT(amount) AS with_amount,
       SUM(amount) AS total, ROUND(AVG(amount), 2) AS average
FROM orders;`, expectRows: 1 },
    { t: 'p', x: '**GROUP BY gives one row per group;** {{HAVING}} filters the groups, after they are counted. More in [GROUP BY and HAVING](/guides/sql-group-by-having).' },
    { t: 'sql', sql: `SELECT customer_id, COUNT(*) AS orders, SUM(amount) AS spent
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 2;`, expectRows: 2 },

    { t: 'h2', x: 'Conditions and missing values' },
    { t: 'p', x: '**CASE picks a value by condition,** like IF in a spreadsheet. The first true WHEN wins. More in [CASE expressions](/guides/sql-case-when).' },
    { t: 'sql', sql: `SELECT order_id, amount,
       CASE WHEN amount >= 100 THEN 'large'
            WHEN amount >= 50  THEN 'medium'
            ELSE 'small'
       END AS size
FROM orders
WHERE amount IS NOT NULL;`, expectRows: 6 },
    { t: 'p', x: '**COALESCE gives the first value that is not NULL,** which is the usual way to show something friendlier than an empty cell:' },
    { t: 'sql', sql: `SELECT name, COALESCE(city, 'unknown') AS city FROM customers;`, expectRows: 5 },

    { t: 'h2', x: 'Queries inside queries' },
    { t: 'p', x: '**A subquery** is a SELECT in brackets, used where a value or a list would go. More in [subqueries](/guides/sql-subqueries).' },
    { t: 'sql', sql: `SELECT order_id, amount
FROM orders
WHERE amount > (SELECT AVG(amount) FROM orders);`, expectRows: 2 },
    { t: 'p', x: '**A CTE** names a query with {{WITH}} so the main query can use it like a table. It reads top to bottom, which makes long queries easier to follow. More in [CTEs](/guides/sql-cte-with).' },
    { t: 'sql', sql: `WITH spend AS (
  SELECT customer_id, SUM(amount) AS spent
  FROM orders
  WHERE status = 'paid'
  GROUP BY customer_id
)
SELECT c.name, s.spent
FROM spend AS s
JOIN customers AS c ON c.customer_id = s.customer_id
ORDER BY s.spent DESC;`, expectRows: 3 },

    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'Window functions' },
    { t: 'p', x: '**A window function adds a value to every row** without merging rows, unlike GROUP BY. {{PARTITION BY}} restarts the calculation for each group, and {{ORDER BY}} inside {{OVER}} sets the order. More in [window functions](/guides/sql-window-functions).' },
    { t: 'sql', sql: `SELECT order_id, customer_id, amount,
       ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date) AS nth_order,
       SUM(amount)  OVER (ORDER BY order_date)                         AS running_total
FROM orders
ORDER BY order_date;`, expectRows: 7 },
    { t: 'table', head: ['Function', 'Gives each row'], rows: [
      ['{{ROW_NUMBER()}}', '1, 2, 3 ... with no ties'],
      ['{{RANK()}}', 'Its rank; ties share a rank and leave a gap (1, 1, 3)'],
      ['{{DENSE_RANK()}}', 'Its rank with no gaps (1, 1, 2)'],
      ['{{LAG(col)}} / {{LEAD(col)}}', 'The value from the row before / after'],
      ['{{SUM(col) OVER (ORDER BY ...)}}', 'A running total']
    ] },

    { t: 'h2', x: 'Text and dates' },
    { t: 'p', x: '**Common text functions:** {{LENGTH}}, {{UPPER}}, {{LOWER}}, {{TRIM}}, {{SUBSTR}}, {{INSTR}}, {{REPLACE}}, and {{||}} to join text. More in [string functions](/guides/sql-string-functions).' },
    { t: 'sql', sql: `SELECT UPPER(name) AS name,
       SUBSTR(email, INSTR(email, '@') + 1) AS domain
FROM customers
WHERE email IS NOT NULL;`, expectRows: 3 },
    { t: 'p', x: '**Dates in SQLite are text** in {{YYYY-MM-DD}} form, worked on with {{date()}}, {{strftime()}} and {{julianday()}}. More in [date functions](/guides/sql-date-functions).' },
    { t: 'sql', sql: `SELECT order_id, order_date,
       strftime('%Y-%m', order_date)  AS month,
       date(order_date, '+30 days')   AS due_date
FROM orders
WHERE order_id <= 102;`, expectRows: 2 },

    { t: 'h2', x: 'Changing data' },
    { t: 'p', x: '**INSERT adds rows, UPDATE changes them, DELETE removes them.** Before any UPDATE or DELETE, run a SELECT with the same WHERE and check the rows. More in [INSERT, UPDATE and DELETE](/guides/sql-insert-update-delete).' },
    { t: 'sql', pre: `INSERT INTO customers (customer_id, name, city)
VALUES (6, 'Fay', 'Pune');

UPDATE orders SET status = 'paid' WHERE order_id = 105;

DELETE FROM orders WHERE status = 'refunded';`, sql: `SELECT order_id, status FROM orders;`, expectRows: 6 },
    { t: 'p', x: '**A transaction makes changes undoable** until you decide: {{BEGIN}}, then your changes, then {{COMMIT}} to keep them or {{ROLLBACK}} to throw them away.' },
    { t: 'sql', pre: `BEGIN;
DELETE FROM orders;
ROLLBACK;`, sql: `SELECT COUNT(*) AS orders_still_there FROM orders;`, expectRows: 1 },

    { t: 'h2', x: 'Creating tables and indexes' },
    { t: 'p', x: '**CREATE TABLE** names the columns, their types and their rules. More in [CREATE TABLE](/guides/sql-create-table) and [primary and foreign keys](/guides/sql-primary-foreign-keys).' },
    { t: 'code', x: `CREATE TABLE products (
  product_id  INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  price       REAL CHECK (price > 0),
  category_id INTEGER REFERENCES categories (category_id)
);

ALTER TABLE products ADD COLUMN in_stock INTEGER DEFAULT 1;
DROP TABLE IF EXISTS old_products;

CREATE INDEX idx_products_category ON products (category_id);
PRAGMA foreign_keys = ON;   -- SQLite only: check foreign keys` },
    { t: 'p', x: 'An index makes searches on a column fast; check that a query uses one with {{EXPLAIN QUERY PLAN}}. More in [indexes and EXPLAIN](/guides/sql-indexes-explain).' },

    { t: 'h2', x: 'The order you write it, and the order it runs' },
    { t: 'p', x: 'Clauses must be written in this order, but the database runs them in a different one. That is why a column alias made in SELECT cannot be used in WHERE. More in [order of execution](/guides/sql-order-of-execution).' },
    { t: 'table', head: ['Written order', 'Run order'], rows: [
      ['1. {{SELECT}}', '1. {{FROM}} and {{JOIN}}'],
      ['2. {{FROM}} and {{JOIN}}', '2. {{WHERE}}'],
      ['3. {{WHERE}}', '3. {{GROUP BY}}'],
      ['4. {{GROUP BY}}', '4. {{HAVING}}'],
      ['5. {{HAVING}}', '5. {{SELECT}} (and window functions)'],
      ['6. {{ORDER BY}}', '6. {{ORDER BY}}'],
      ['7. {{LIMIT}}', '7. {{LIMIT}}']
    ] },

    { t: 'h2', x: 'The same thing in other databases' },
    { t: 'p', x: 'Everything above is standard SQL or works in SQLite. These are the everyday differences you will meet first:' },
    { t: 'table', head: ['Task', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['First 3 rows', '{{LIMIT 3}}', '{{LIMIT 3}}', '{{LIMIT 3}}', '{{SELECT TOP (3) ...}}, or {{ORDER BY ... OFFSET 0 ROWS FETCH NEXT 3 ROWS ONLY}}'],
      ['Join text', "{{a || b}}", "{{a || b}}", '{{CONCAT(a, b)}}', '{{a + b}} or {{CONCAT(a, b)}}'],
      ["Today's date", "{{date('now')}} (UTC)", '{{CURRENT_DATE}}', '{{CURDATE()}}', '{{CONVERT(date, GETDATE())}}'],
      ['Automatic id', '{{INTEGER PRIMARY KEY}}', '{{GENERATED ALWAYS AS IDENTITY}}', '{{AUTO_INCREMENT}}', '{{IDENTITY(1,1)}}'],
      ['See the query plan', '{{EXPLAIN QUERY PLAN}}', '{{EXPLAIN}}', '{{EXPLAIN}}', 'Display Estimated Execution Plan']
    ] },
    { t: 'p', x: 'Each guide linked above has a fuller table for its topic, checked against each database\'s documentation.' },

    { t: 'h2', x: 'Mistakes worth remembering' },
    { t: 'ul', x: [
      '{{= NULL}} never matches. Use {{IS NULL}}.',
      'UPDATE or DELETE without WHERE changes every row.',
      'A column alias from SELECT cannot be used in WHERE, because WHERE runs first.',
      'Use HAVING, not WHERE, to filter on {{COUNT}} or {{SUM}}.',
      'Text in single quotes: {{\'Pune\'}}. Double quotes are for names of tables and columns.',
      'Without ORDER BY, the order of rows is not promised, even if it looks sorted.',
      'Dividing two whole numbers drops the decimals in SQLite: {{1 / 4}} is 0, {{1.0 / 4}} is 0.25.'
    ] },

    { t: 'faq', x: [
      ['Is this cheat sheet for SQLite only?', 'The examples run on SQLite, but almost everything on this page is standard SQL that works the same in PostgreSQL, MySQL and SQL Server. The table above lists the main exceptions.'],
      ['Does capitalisation of keywords matter?', 'No. {{select}} and {{SELECT}} do the same thing. Writing keywords in capitals is a habit that makes queries easier to read.'],
      ['Do I need the semicolon?', 'It ends a statement. Tools that run one statement at a time often do not need it, but it is required when you run several together, so it is a good habit.'],
      ['What is the difference between WHERE and HAVING?', 'WHERE filters rows before they are grouped. HAVING filters groups after they are counted, so it can use COUNT, SUM and the other aggregate functions.'],
      ['Where can I practise these?', 'In SQL Visual Studio (SQL Visual Explainer): Visualize runs any query step by step, and Practice has 260 graded challenges that use exactly these statements.']
    ] }
  ]
},
{
  slug: 'sql-top-n-per-group',
  short: 'Top N per group',
  title: 'SQL Top N Per Group: 4 Methods and Ties · SQL Visual Studio',
  h1: 'Top N per group in SQL: the best rows in every group',
  desc: 'Get the top rows in each group: ROW_NUMBER, RANK, a correlated subquery and MAX. Handle ties, NULLs and empty groups, on a simple and a 5-table database.',
  card: 'The top 2 earners in each department, the latest payment per client, and the traps.',
  lede: '"Show the two best-paid people in **each** department." "Show each customer\'s **latest** order." Questions like these are called **top N per group**, and they come up in real work and in interviews all the time. The [window functions guide](/guides/sql-window-functions) showed the basic pattern. This guide goes further: four ways to write it, what happens with ties, NULLs and empty groups, and two real problems on a five-table database.',
  related: ['sql-window-functions', 'sql-subqueries', 'sql-null'],
  cta: { h: 'Run these on the same data', p: 'Both databases on this page, **HR & Staff** and **Banking & FinTech**, are sample databases in SQL Visual Studio, and they are already loaded in **Visualize**. Paste any query from this page and you get the same rows, with each step of the query shown.', href: '/#/visualize', label: 'Open Visualize', href2: '/#/data', label2: 'See the sample databases' },
  blocks: [
    { t: 'h2', x: 'The simple database: HR & Staff' },
    { t: 'p', x: 'The first half of this guide uses **HR & Staff**, one of the sample databases in SQL Visual Studio. It has two tables: {{departments}} (5 rows) and {{employees}} (12 rows). It was made with a few awkward rows on purpose, and each one will catch out a careless query:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT e.dept_id, d.dept_name, e.name, e.salary
FROM employees AS e
LEFT JOIN departments AS d ON d.dept_id = e.dept_id
ORDER BY e.dept_id, e.salary DESC;`, expectRows: 12, label: 'All 12 employees' },
    { t: 'ul', x: [
      '**A tie:** Bala and Chitra in Engineering both earn 120,000. So do Esha and Farhan in Sales, with 85,000.',
      '**A missing value:** Hari in Marketing has no salary ({{NULL}}).',
      '**No group:** Jay has no department.',
      '**An empty group:** the Finance department (dept_id 5) has nobody in it, so it does not appear above at all.'
    ] },
    { t: 'p', x: 'Why not just sort and use {{LIMIT 2}}? Because {{LIMIT}} counts rows in the whole result, not inside each department. It gives the two best-paid people in the company:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT dept_id, name, salary
FROM employees
ORDER BY salary DESC, name
LIMIT 2;`, expectRows: 2 },
    { t: 'p', x: 'Both are in Engineering. We need a limit that starts again for every department.' },

    { t: 'h2', x: 'Method 1: number the rows in each group with ROW_NUMBER' },
    { t: 'p', x: '{{ROW_NUMBER()}} gives each row a number. {{PARTITION BY dept_id}} makes the numbering start again at 1 for every department, and {{ORDER BY salary DESC}} decides who gets number 1. A window function cannot go in WHERE, so the numbering happens inside a [CTE](/guides/sql-cte-with) and the outer query keeps rows 1 and 2:' },
    { t: 'sql', setup: HR_SQL, sql: `WITH ranked AS (
  SELECT dept_id, name, salary,
         ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS row_num
  FROM employees
)
SELECT dept_id, name, salary, row_num
FROM ranked
WHERE row_num <= 2
ORDER BY dept_id, row_num;`, expectRows: 8 },
    { t: 'p', x: 'It works, and it shows three of the traps at once:' },
    { t: 'ol', x: [
      '**Chitra is missing.** She earns exactly the same as Bala, but {{ROW_NUMBER}} always gives different numbers, so one of them had to be number 3. Nothing in the query says who, so the database picked. Another database, or the same one on another day, may pick Chitra.',
      '**Hari is Marketing\'s number 2**, with no salary at all. SQLite sorts NULL below every number, so with {{DESC}} it comes last, but it still gets a number.',
      '**Jay forms a group of his own.** {{PARTITION BY}} puts all the NULL department ids together, so "no department" is treated like one more department.'
    ] },
    { t: 'p', x: 'The rest of this guide shows how to decide what you want in each case, and then how to say it in SQL.' },

    { t: 'h2', x: 'Ties: decide what "top 2" means' },
    { t: 'p', x: 'When two rows tie, "the top 2" can mean three different things. There is a ranking function for each. Here are all three side by side for Engineering and Sales. The ROW_NUMBER now has {{name}} as a tie-breaker, so its choice is no longer random:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT dept_id, name, salary,
       ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC, name) AS row_num,
       RANK()       OVER (PARTITION BY dept_id ORDER BY salary DESC)       AS rank_num,
       DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)       AS dense_num
FROM employees
WHERE dept_id IN (1, 2)
ORDER BY dept_id, salary DESC, name;`, expectRows: 8 },
    { t: 'table', head: ['Keep rows where...', 'You get', 'Engineering, top 2', 'Use it when'], rows: [
      ['{{row_num <= 2}}', 'Exactly 2 rows per group, never more', 'Asha, Bala', 'You need a fixed number, such as 3 products per category on a web page. Always add a tie-breaker.'],
      ['{{rank_num <= 2}}', 'At least 2 rows; more when there is a tie on the border', 'Asha, Bala, Chitra', 'Fairness matters: nobody who earns the same as someone kept should be left out.'],
      ['{{dense_num <= 2}}', 'Everyone on the top 2 **values**, however many people that is', 'Asha, Bala, Chitra', 'The question is about values: "the two highest salaries in each department".']
    ] },
    { t: 'p', x: 'RANK and DENSE_RANK give the same answer for Engineering\'s top 2. They differ for top 3: Lata is {{rank_num}} 4 (two people share rank 2, so there is no rank 3) but {{dense_num}} 3. In Sales, Esha and Farhan tie for third, so a "top 3" by RANK returns four people.' },
    { t: 'p', x: 'Here is "everyone on the top 2 salaries in each department", with people who have no salary left out (more on that next):' },
    { t: 'sql', setup: HR_SQL, sql: `WITH ranked AS (
  SELECT dept_id, name, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS dense_num
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT dept_id, name, salary, dense_num
FROM ranked
WHERE dense_num <= 2
ORDER BY dept_id, dense_num, name;`, expectRows: 8 },
    { t: 'p', x: 'Bala and Chitra are both in. Hari is gone, because the WHERE removes him before the ranking starts.' },

    { t: 'h2', x: 'NULLs: where does a missing value sort?' },
    { t: 'p', x: 'Here is Marketing, sorted by salary from high to low:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT name, salary
FROM employees
WHERE dept_id = 3
ORDER BY salary DESC;`, expectRows: 2 },
    { t: 'p', x: 'In SQLite a NULL is "considered less than any other value", in the words of its documentation, so it sorts to the bottom of a DESC list. **PostgreSQL does the opposite.** Its documentation says NULLs sort "as if larger than any non-null value", so NULLS FIRST is the default for DESC. Run Method 1 on PostgreSQL and Hari, who has no salary, becomes Marketing\'s **top earner**.' },
    { t: 'table', head: ['Database', 'NULLs in ORDER BY ... DESC', 'Can you choose?'], rows: [
      ['SQLite', 'Last (NULL is the smallest value)', 'Yes: {{NULLS FIRST}} / {{NULLS LAST}}, since version 3.30.0'],
      ['PostgreSQL', '**First** (NULL counts as the largest value)', 'Yes: {{NULLS FIRST}} / {{NULLS LAST}}'],
      ['MySQL', 'Last', 'Use the WHERE filter below'],
      ['SQL Server', 'Last (NULL is the lowest value)', 'No: {{NULLS LAST}} is not in its ORDER BY syntax. Use the WHERE filter below.']
    ] },
    { t: 'p', x: 'The fix that works everywhere is to say what you mean. If a row with no value should not be ranked, remove it first with {{WHERE salary IS NOT NULL}}, as in the query above. The [NULL guide](/guides/sql-null) explains why NULL behaves so differently from other values.' },

    { t: 'h2', x: 'Empty groups: show Finance too' },
    { t: 'p', x: 'Nobody works in Finance, so it never appears in a ranking of employees. If the report should list every department, start from {{departments}} and LEFT JOIN the ranked rows to it:' },
    { t: 'sql', setup: HR_SQL, sql: `WITH ranked AS (
  SELECT dept_id, name, salary,
         ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC, emp_id) AS row_num
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT d.dept_name, r.name, r.salary
FROM departments AS d
LEFT JOIN ranked AS r
       ON r.dept_id = d.dept_id
      AND r.row_num <= 2
ORDER BY d.dept_id, r.row_num;`, expectRows: 7 },
    { t: 'p', x: 'Finance now shows up with empty values. Jay is gone, because his department id matches no department. Notice where {{r.row_num <= 2}} went: into the {{ON}} part of the join, not into WHERE. In WHERE it would throw away the Finance row, whose {{row_num}} is NULL. The [joins guide](/guides/sql-joins) shows this ON-versus-WHERE difference for LEFT JOIN step by step.' },

    { t: 'h2', x: 'Method 2: a correlated subquery that counts' },
    { t: 'p', x: 'Before window functions existed, the classic way was to describe the top 2 in words: **"fewer than 2 people in the same department earn more than me."** That turns straight into SQL. For each employee, the [subquery](/guides/sql-subqueries) counts the people in the same department with a higher salary:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT e.dept_id, e.name, e.salary
FROM employees AS e
WHERE (SELECT COUNT(*)
       FROM employees AS e2
       WHERE e2.dept_id = e.dept_id
         AND e2.salary > e.salary) < 2
ORDER BY e.dept_id, e.salary DESC;`, expectRows: 9 },
    { t: 'p', x: 'Bala and Chitra are both kept: one person (Asha) earns more than each of them, and 1 is fewer than 2. So this method behaves like RANK. But look at Hari. For him, {{e2.salary > NULL}} is never true, so the count is 0 and he passes the test. Once again, remove the NULLs first:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT e.dept_id, e.name, e.salary
FROM employees AS e
WHERE e.salary IS NOT NULL
  AND (SELECT COUNT(*)
       FROM employees AS e2
       WHERE e2.dept_id = e.dept_id
         AND e2.salary > e.salary) < 2
ORDER BY e.dept_id, e.salary DESC;`, expectRows: 8 },
    { t: 'p', x: 'Jay is still here, which is worth a second look. Nobody matches {{e2.dept_id = e.dept_id}} for him, because NULL never equals anything. So his count is 0 and he passes. This method works in every database, including old ones without window functions. On a big table it can be slow, because the count may run once for every row.' },

    { t: 'h2', x: 'Method 3: only the top 1, with MAX' },
    { t: 'p', x: 'When you only need the single highest value per group, compare each row with the group\'s MAX:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT e.dept_id, e.name, e.salary
FROM employees AS e
WHERE e.salary = (SELECT MAX(e2.salary)
                  FROM employees AS e2
                  WHERE e2.dept_id = e.dept_id)
ORDER BY e.dept_id;`, expectRows: 4 },
    { t: 'p', x: 'If two people shared the top salary, both would be kept. Hari is left out without any extra filter: MAX ignores NULLs, and {{NULL = 70000}} is not true. But **Jay has vanished**. For him, {{e2.dept_id = NULL}} matches nobody, so the MAX is NULL, and his salary is not equal to NULL. Whether that is right depends on the question, so decide on purpose.' },
    { t: 'h3', x: 'A SQLite-only shortcut' },
    { t: 'p', x: 'SQLite has one more way, which you will see in other people\'s queries. In a GROUP BY query with exactly one {{MAX()}} or {{MIN()}}, the other columns come from the row that holds the maximum or minimum:' },
    { t: 'sql', setup: HR_SQL, sql: `SELECT dept_id, name, MAX(salary) AS top_salary
FROM employees
GROUP BY dept_id
ORDER BY dept_id;`, expectRows: 5 },
    { t: 'p', x: 'It is short and it works in SQLite, but it is a SQLite quirk, not standard SQL. If two rows tie for the maximum, SQLite\'s documentation says the values are "chosen arbitrarily from one of those rows". PostgreSQL and SQL Server refuse this query with an error, and so does MySQL with its default settings ({{ONLY_FULL_GROUP_BY}}). The [GROUP BY guide](/guides/sql-group-by-having) explains the rule it breaks.' },

    { t: 'ad' },

    { t: 'h2', x: 'A bigger database: Banking & FinTech' },
    { t: 'p', x: 'Real questions rarely live in one table. **Banking & FinTech**, another sample database in SQL Visual Studio, has five linked tables:' },
    { t: 'table', head: ['Table', 'Rows', 'Links to'], rows: [
      ['{{branches}}', '4', '-'],
      ['{{clients}}', '10', 'a branch ({{branch_id}}), and the client who referred them ({{referrer_id}})'],
      ['{{accounts}}', '14', 'a client ({{client_id}})'],
      ['{{transactions}}', '26', 'an account ({{account_id}}), and for transfers, a second account'],
      ['{{fraud_alerts}}', '7', 'a transaction ({{tx_id}})']
    ] },
    { t: 'p', x: 'The method stays the same. The extra work is in building the right rows to rank. Doing that in named steps with {{WITH}} keeps it readable.' },

    { t: 'h3', x: 'Problem 1: the two richest clients at each branch' },
    { t: 'p', x: 'A client can have several accounts, in rupees (INR) and in US dollars (USD). You cannot add rupees to dollars, so this problem counts only active INR accounts. Step 1 totals each client\'s balance. Step 2 ranks clients inside their branch. The last step adds the branch name and keeps the top 2:' },
    { t: 'sql', setup: FINTECH_SQL, sql: `WITH client_totals AS (
  SELECT c.client_id, c.branch_id, c.full_name,
         SUM(a.balance) AS inr_balance
  FROM clients AS c
  JOIN accounts AS a ON a.client_id = c.client_id
  WHERE a.currency = 'INR' AND a.status = 'active'
  GROUP BY c.client_id, c.branch_id, c.full_name
),
ranked AS (
  SELECT branch_id, full_name, inr_balance,
         RANK() OVER (PARTITION BY branch_id ORDER BY inr_balance DESC) AS rank_num
  FROM client_totals
)
SELECT b.branch_name, r.full_name, r.inr_balance, r.rank_num
FROM ranked AS r
JOIN branches AS b ON b.branch_id = r.branch_id
WHERE r.rank_num <= 2
ORDER BY b.branch_name, r.rank_num;`, expectRows: 5 },
    { t: 'p', x: 'Read the result as carefully as the query. **Ananya Rao** is first at Fort Flagship with 622,000, because her checking (142,000) and savings (480,000) accounts were added together. **Connaught Place** has only one client listed: Tarun Bose\'s only account is closed. **Gift City Desk** is missing, because no client belongs to it. **Priya Menon** is missing too, with 320,000 in an active INR account: she has no branch, so the last JOIN drops her. Each of these is the kind of thing to check before you send a report.' },

    { t: 'h3', x: 'Problem 2: each client\'s latest transaction' },
    { t: 'p', x: '"The latest row per group" is probably the most common top N question of all: the last login per user, the newest price per product, the most recent payment per client. It is a top 1 per group, sorted by time. Transactions belong to accounts, so it takes three tables to get from a client to their transactions:' },
    { t: 'sql', setup: FINTECH_SQL, sql: `WITH numbered AS (
  SELECT c.full_name, t.tx_id, t.tx_type, t.amount, t.tx_time,
         ROW_NUMBER() OVER (
           PARTITION BY c.client_id
           ORDER BY t.tx_time DESC, t.tx_id DESC
         ) AS row_num
  FROM clients AS c
  JOIN accounts     AS a ON a.client_id  = c.client_id
  JOIN transactions AS t ON t.account_id = a.account_id
)
SELECT full_name, tx_id, tx_type, amount, tx_time
FROM numbered
WHERE row_num = 1
ORDER BY tx_time DESC;`, expectRows: 9 },
    { t: 'p', x: 'Two choices in that query matter:' },
    { t: 'ul', x: [
      '**The partition is the client, not the account.** Ananya has two accounts. {{PARTITION BY a.account_id}} would give her two "latest" transactions, one per account.',
      '**{{tx_id DESC}} breaks ties.** Two transactions can share the same time. The extra column makes sure the same one wins every time.'
    ] },
    { t: 'p', x: 'Ten clients, nine rows: Omar Farooq has no accounts, so the JOINs leave him out. Dates are stored as text in {{YYYY-MM-DD HH:MM:SS}} form, which is why sorting them as text gives the right order. The [date functions guide](/guides/sql-date-functions) explains why that format matters.' },

    { t: 'h2', x: 'Which method should you use?' },
    { t: 'table', head: ['Method', 'Ties', 'Top N or only top 1', 'Works in'], rows: [
      ['{{ROW_NUMBER}} in a CTE', 'Exactly N; add a tie-breaker', 'Any N', 'All four databases (MySQL from 8.0)'],
      ['{{RANK}} / {{DENSE_RANK}} in a CTE', 'Keeps ties', 'Any N', 'All four databases (MySQL from 8.0)'],
      ['Correlated subquery with COUNT', 'Keeps ties (like RANK)', 'Any N', 'Every database, even old ones'],
      ['Compare with MAX', 'Keeps ties', 'Top 1 only', 'Every database'],
      ['Bare column with MAX', 'Picks one at random', 'Top 1 only', 'SQLite only']
    ] },
    { t: 'p', x: 'For most work, use a ranking function in a CTE. It reads clearly, handles any N, and makes you choose how ties are treated.' },

    { t: 'h2', x: 'Shortcuts in PostgreSQL, MySQL and SQL Server' },
    { t: 'p', x: 'The ranking, subquery and MAX methods above are standard SQL and run in all four databases, apart from the SQLite-only shortcut (and SQL Server writes {{LIMIT}} as {{TOP}}). Watch the NULL sort order. The server databases also have shortcuts of their own. None of them works in SQLite, so they are shown here without results.' },
    { t: 'h3', x: 'PostgreSQL: DISTINCT ON for the top 1' },
    { t: 'code', cap: 'PostgreSQL only', x: `SELECT DISTINCT ON (dept_id) dept_id, name, salary
FROM employees
WHERE salary IS NOT NULL
ORDER BY dept_id, salary DESC;` },
    { t: 'p', x: '{{DISTINCT ON}} keeps the first row of each group. PostgreSQL\'s documentation warns that the first row "is unpredictable unless ORDER BY is used", so the ORDER BY must start with the group column and then sort the way you want.' },
    { t: 'h3', x: 'PostgreSQL and MySQL: LATERAL' },
    { t: 'code', cap: 'PostgreSQL, and MySQL 8.0.14 or later', x: `SELECT d.dept_name, t.name, t.salary
FROM departments AS d,
     LATERAL (SELECT e.name, e.salary
              FROM employees AS e
              WHERE e.dept_id = d.dept_id
                AND e.salary IS NOT NULL
              ORDER BY e.salary DESC
              LIMIT 2) AS t;` },
    { t: 'p', x: 'A {{LATERAL}} subquery can use columns from the tables before it, so it runs once per department with its own {{ORDER BY}} and {{LIMIT}}. It reads exactly like the question: "for each department, the top 2 employees".' },
    { t: 'h3', x: 'SQL Server: CROSS APPLY with TOP' },
    { t: 'code', cap: 'SQL Server only', x: `SELECT d.dept_name, t.name, t.salary
FROM departments AS d
CROSS APPLY (SELECT TOP (2) e.name, e.salary
             FROM employees AS e
             WHERE e.dept_id = d.dept_id
               AND e.salary IS NOT NULL
             ORDER BY e.salary DESC) AS t;` },
    { t: 'p', x: 'SQL Server\'s {{CROSS APPLY}} works like LATERAL. Swap it for {{OUTER APPLY}} to keep departments with nobody in them, such as Finance. {{TOP (2) WITH TIES}} keeps extra rows that tie with the last one, and needs an ORDER BY.' },
    { t: 'p', x: 'Sources: the SQLite documentation (data types, quirks and the 3.30.0 release notes), the PostgreSQL documentation (sorting rows, SELECT and table expressions), the MySQL 8.4 and 8.0 reference manuals (working with NULL values, server SQL modes and lateral derived tables) and the Microsoft SQL Server documentation (ORDER BY, TOP and FROM).' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Using LIMIT for a per-group question.** LIMIT counts rows in the whole result. It never starts again for each group.',
      '**Putting the window function in WHERE.** WHERE runs before window functions are calculated. Number the rows in a CTE or subquery, then filter outside. The [order of execution guide](/guides/sql-order-of-execution) shows why.',
      '**ROW_NUMBER with no tie-breaker.** Tied rows get numbers in an order nobody chose. Add a unique column, such as the id, at the end of the ORDER BY.',
      '**Forgetting NULLs.** A missing value can be ranked last in one database and first in another. Filter it out on purpose.',
      '**Partitioning by the wrong column.** "Latest transaction per client" needs {{PARTITION BY client_id}}, even though transactions belong to accounts.',
      '**Filtering a LEFT JOIN in WHERE.** {{WHERE r.row_num <= 2}} throws away the empty groups that the LEFT JOIN kept. Put the condition in ON.',
      '**Adding up different currencies or units.** Rank on numbers that can really be compared.'
    ] },

    { t: 'faq', x: [
      ['What is the easiest way to get the top N rows per group?', 'Number the rows with {{ROW_NUMBER() OVER (PARTITION BY group_column ORDER BY value DESC)}} inside a CTE, then keep the rows where the number is N or less.'],
      ['How do I keep ties in a top N query?', 'Use {{RANK()}} instead of {{ROW_NUMBER()}}. Rows with the same value get the same rank, so a tie on the border keeps both rows. Use {{DENSE_RANK()}} to keep everyone on the top N distinct values.'],
      ['How do I get the latest row for each group?', 'It is a top 1 per group sorted by date: {{ROW_NUMBER() OVER (PARTITION BY group_column ORDER BY date_column DESC, id DESC)}}, then keep row number 1.'],
      ['Why is my top N query different in PostgreSQL?', 'Most likely because of NULLs. PostgreSQL sorts NULL as the largest value, so with DESC a row with no value comes first. Filter NULLs out, or add {{NULLS LAST}}.'],
      ['Can I do this without window functions?', 'Yes. Count how many rows in the same group have a higher value, and keep rows where that count is less than N. Method 2 above shows it.'],
      ['Where can I practise?', 'In SQL Visual Studio (SQL Visual Explainer), both databases on this page are loaded in Visualize, and the Practice screen has a Windows & CTEs track with graded challenges.']
    ] }
  ]
},
{
  slug: 'which-database-should-i-learn',
  short: 'Which database to learn',
  title: 'Which SQL Database to Learn First? · SQL Visual Studio',
  h1: 'SQLite, PostgreSQL, MySQL or SQL Server: which should you learn first?',
  desc: 'SQLite, PostgreSQL, MySQL or SQL Server? Compare cost, setup and when each fits, see how alike their SQL really is, and choose your first database.',
  card: 'SQLite, PostgreSQL, MySQL and SQL Server compared, for a beginner.',
  lede: 'Four names come up again and again when you start learning SQL: **SQLite**, **PostgreSQL**, **MySQL** and **SQL Server**. It can feel like a big decision. It is a smaller one than it looks, because the SQL you write is mostly the same in all four. This guide explains what each one is, what it costs, how hard it is to set up, and which to start with.',
  related: ['what-is-sql', 'install-sqlite', 'sql-cheat-sheet'],
  cta: { h: 'Start without installing anything', p: 'SQL Visual Studio runs SQLite inside your browser, so you can learn the SQL first and choose a server later. **Learn** has 51 lessons, and **Visualize** shows how each query runs, step by step.', href: '/#/learn', label: 'Open Learn', href2: '/#/visualize', label2: 'Open Visualize' },
  blocks: [
    { t: 'h2', x: 'The short answer' },
    { t: 'ol', x: [
      '**Learning SQL from zero?** Start with **SQLite**. There is nothing to install or configure, so all your time goes into SQL itself. It is also what SQL Visual Studio runs in your browser.',
      '**A job ad, course or team names a database?** Learn that one next. The basics carry over, so you only learn the differences.',
      '**Building a website or app with a separate database server?** **PostgreSQL** or **MySQL**. Both are free and widely used for this.',
      '**Working somewhere built on Microsoft products?** **SQL Server**, which has free editions for learning.'
    ] },
    { t: 'p', x: 'Whatever you choose, you are not locked in. The rest of this page explains why.' },

    { t: 'h2', x: 'The four at a glance' },
    { t: 'table', head: ['', 'SQLite', 'PostgreSQL', 'MySQL', 'SQL Server'], rows: [
      ['What it is', 'A library inside the program that uses it. No server.', 'A database server', 'A database server', 'A database server, from Microsoft'],
      ['Where the data lives', 'One ordinary file', 'Managed by the server', 'Managed by the server', 'Managed by the server'],
      ['Cost', 'Free. Public domain.', 'Free. Open source (the PostgreSQL License).', 'Community Edition is free, under the GPL licence.', 'Express is free. Developer edition is free for development and testing, not for production.'],
      ['Runs on', 'Windows, macOS, Linux and more', 'Linux, macOS, Windows, BSD', 'Windows, macOS, Linux', 'Windows and Linux (since SQL Server 2017), also in containers'],
      ['Setup for a beginner', 'Download one program, or use it in your browser', 'Install a server, then create a database', 'Install a server, then create a database', 'Install a server, plus a management tool such as SSMS']
    ] },
    { t: 'p', x: 'The big split is the first row. PostgreSQL, MySQL and SQL Server are **servers**: a program that runs all the time, holds the data, and answers queries sent over a connection, often from many users at once. SQLite is not a server. In the words of its own website, it "does not have a separate server process". The program that needs a database includes SQLite, and the whole database is a single file on disk.' },

    { t: 'h2', x: 'The SQL is mostly the same' },
    { t: 'p', x: 'Here is a typical query: each customer\'s paid orders and total, biggest spender first. It runs on SQLite here, and the same text runs unchanged on PostgreSQL, MySQL and SQL Server:' },
    { t: 'sql', sql: `SELECT c.name,
       COUNT(*)      AS paid_orders,
       SUM(o.amount) AS total
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.customer_id
WHERE o.status = 'paid'
GROUP BY c.name
ORDER BY total DESC, c.name;`, expectRows: 3 },
    { t: 'p', x: 'SELECT, WHERE, JOIN, GROUP BY, HAVING, ORDER BY, subqueries, CTEs, CASE and window functions all come from the SQL standard. You write them the same way everywhere. That covers most of what a beginner learns, and most of what interview questions ask about.' },
    { t: 'p', x: 'The differences show up around the edges. The best-known one is how to keep only the first few rows:' },
    { t: 'sql', sql: `SELECT name, city
FROM customers
ORDER BY name
LIMIT 2;`, expectRows: 2, label: 'SQLite, PostgreSQL and MySQL: LIMIT' },
    { t: 'code', cap: 'SQL Server: TOP', x: `SELECT TOP (2) name, city
FROM customers
ORDER BY name;` },
    { t: 'p', x: 'Others include joining text ({{||}} or {{CONCAT}}), today\'s date, and how an automatic id is declared. The [SQL cheat sheet](/guides/sql-cheat-sheet) has a table of the common ones. Most guides on this site also have a section on where the four databases differ for its topic.' },
    { t: 'h3', x: 'One SQLite habit to know about' },
    { t: 'p', x: 'SQLite is more relaxed about column types than the server databases. By default it will store text in a column declared as INTEGER:' },
    { t: 'sql', setup: 'CREATE TABLE scores (player TEXT, points INTEGER);', pre: `INSERT INTO scores VALUES ('Asha', 'lots');`, sql: `SELECT player, points, typeof(points) AS stored_as
FROM scores;`, expectRows: 1 },
    { t: 'p', x: 'The server databases are stricter. SQL Server\'s documentation says it returns an error when converting non-numeric text to a number, and MySQL\'s default strict mode aborts an INSERT whose value cannot be stored as given. This is worth knowing when you move on, but it does not change the SQL you write. If you want SQLite to check types the same way, the [CREATE TABLE guide](/guides/sql-create-table) shows its STRICT tables.' },

    { t: 'ad' },

    { t: 'h2', x: 'SQLite' },
    { t: 'p', x: 'SQLite\'s website calls it "the most widely deployed database in the world". It is built into the programs that use it, rather than run on its own. It is in the public domain: free for any purpose, with no licence to accept.' },
    { t: 'p', x: '**Why it suits beginners:** there is no server to install, start, secure or connect to. A database is one file you can copy, email or delete. You can run every query in this site\'s guides with nothing more than a browser.' },
    { t: 'p', x: '**When you outgrow it:** SQLite\'s own page on when to use it says to choose a client/server database when the data is "separated from the application by a network", or when there are many people writing at the same moment. SQLite allows only one writer at a time for each database file. Those are server problems, and they usually come after you have learned SQL.' },
    { t: 'p', x: '**Get it:** use it in your browser in SQL Visual Studio, or download the command-line tool from the [official SQLite download page](https://www.sqlite.org/download.html). The [install SQLite guide](/guides/install-sqlite) walks through it.' },

    { t: 'h2', x: 'PostgreSQL' },
    { t: 'p', x: 'PostgreSQL (often just "Postgres") is a free, open-source database server. Its licence, the PostgreSQL License, is described on its website as "a liberal Open Source license, similar to the BSD or MIT licenses". Its website says it conforms to at least 170 of the 177 mandatory features of the SQL standard\'s core, and adds that no relational database meets the standard in full.' },
    { t: 'p', x: '**Good first server if:** you want to build something with a real server, or your course or team uses it. Most of what you learn on SQLite works on PostgreSQL as it is.' },
    { t: 'p', x: '**Get it:** the [official PostgreSQL download page](https://www.postgresql.org/download/) has installers and packages for Linux, macOS, Windows and BSD.' },

    { t: 'h2', x: 'MySQL' },
    { t: 'p', x: 'MySQL is a database server that its website calls "the world\'s most popular open source database". MySQL Community Edition is "the freely downloadable version", available under the GPL licence. The official MySQL Workbench program gives you a visual way to design tables and run queries.' },
    { t: 'p', x: '**Good first server if:** you are working with a website or a tool that already uses it, or a job ad asks for it. Watch the small differences, such as {{CONCAT()}} for joining text, because in MySQL {{||}} means OR unless a setting changes it.' },
    { t: 'p', x: '**Get it:** [MySQL Community Server downloads](https://dev.mysql.com/downloads/mysql/) for Windows, macOS and Linux, and [MySQL Workbench](https://dev.mysql.com/downloads/workbench/).' },

    { t: 'h2', x: 'SQL Server' },
    { t: 'p', x: 'SQL Server is Microsoft\'s database server, common in companies that use other Microsoft products. Its SQL dialect is called **T-SQL**. It has two free editions:' },
    { t: 'ul', x: [
      '**Express**: free, including for production use, with limits. The largest database it allows is 50 GB in SQL Server 2025 (10 GB in SQL Server 2022).',
      '**Developer**: the full product, free, but licensed only "as a development and test system, not as a production server". SQL Server 2025 offers it as Standard Developer and Enterprise Developer.'
    ] },
    { t: 'p', x: 'It runs on Windows, and on Linux since SQL Server 2017. Microsoft\'s tool for working with it is SQL Server Management Studio (SSMS).' },
    { t: 'p', x: '**Good first server if:** your workplace or course uses it. Expect a few spelling differences, such as {{TOP}} instead of {{LIMIT}} and {{+}} or {{CONCAT}} for joining text.' },
    { t: 'p', x: '**Get it:** the [official SQL Server downloads page](https://www.microsoft.com/en-us/sql-server/sql-server-downloads) has Express and Developer.' },

    { t: 'h2', x: 'A sensible learning path' },
    { t: 'ol', x: [
      '**Learn the core on SQLite.** SELECT and WHERE, JOINs, GROUP BY, NULLs, subqueries, CTEs and window functions. The [what is SQL guide](/guides/what-is-sql) is a good start, and Learn in SQL Visual Studio has 51 lessons.',
      '**Practise on realistic data.** Load a CSV and answer real questions, as in the [analyze a CSV guide](/guides/sql-analyze-csv).',
      '**Install one server** when you need it: the one your job, course or project uses, or PostgreSQL if nobody has decided for you.',
      '**Learn its differences**, using the sections on other databases in the guides here.'
    ] },
    { t: 'p', x: 'The [history of SQL guide](/guides/history-of-sql) explains how these databases came about, and why their SQL is so alike.' },
    { t: 'p', x: 'Sources: the official SQLite pages (about, copyright, serverless and when to use), postgresql.org (about, licence and download), mysql.com and dev.mysql.com (Community Edition and downloads), and Microsoft\'s SQL Server pages (downloads, editions of SQL Server 2025 and 2022, and SQL Server on Linux), all checked in December 2026.' },

    { t: 'h2', x: 'Common mistakes' },
    { t: 'ul', x: [
      '**Spending the first week on installation.** Installing and configuring a server is a skill of its own. Learn the SQL first, in the browser or on SQLite.',
      '**Thinking SQLite is a toy.** It is a full SQL database, used in a huge number of programs. It is simply not a server.',
      '**Mixing up MySQL and SQL Server.** The names are close, but they are different products from different companies, with different spellings for some things.',
      '**Learning one database\'s extras before the standard core.** {{TOP}}, {{DISTINCT ON}} and similar features are useful, but JOIN, GROUP BY and window functions work everywhere.',
      '**Using SQL Server Developer edition for a live system.** It is free for development and testing only. Express is the free edition for production.'
    ] },

    { t: 'faq', x: [
      ['Which SQL database is best for beginners?', 'SQLite, because there is nothing to set up and the SQL you learn works almost unchanged on the others. Move to a server database such as PostgreSQL when you need one.'],
      ['Is SQL the same in SQLite, PostgreSQL, MySQL and SQL Server?', 'Mostly. SELECT, JOIN, GROUP BY, subqueries, CTEs and window functions are written the same way. Some functions and details differ, such as LIMIT in SQLite, PostgreSQL and MySQL against TOP in SQL Server.'],
      ['Are these databases free?', 'SQLite is public domain. PostgreSQL is open source. MySQL Community Edition is free under the GPL. SQL Server Express is free with limits, and Developer edition is free for development and testing.'],
      ['Should I learn PostgreSQL or MySQL?', 'Both are good. If a job, course or project uses one, learn that one. If nobody has decided, PostgreSQL is a good default: it is free, open source, and supports most of the SQL standard\'s core features.'],
      ['Is SQLite enough for interviews?', 'For learning the SQL that interviews test, such as joins, grouping and window functions, yes. If the job names a database, spend some time on its differences too.'],
      ['Which database does SQL Visual Studio use?', 'SQLite, running inside your browser. Nothing is installed and your data stays on your computer. SQL Visual Studio is also known as SQL Visual Explainer.']
    ] }
  ]
}
];

module.exports = { GUIDES, SHOP_SQL, SALES_TYPED_SQL };
