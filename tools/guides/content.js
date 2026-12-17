/* Content for the beginner guides. Inline markup: {{code}}  **bold**  [text](url)
 * Block types: h2 h3 p ul ol note warn tip table tables sql code faq ad  (see tools/build-guides.js)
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
const SALES_CSV_SQL = csvAsImported('sales', 'examples/sample-sales.csv');

/* A second small list used by the set operations guide: people who signed up to the shop's mailing list. */
const SUBSCRIBERS_SQL = `
CREATE TABLE subscribers (name TEXT, email TEXT);
INSERT INTO subscribers VALUES
 ('Asha','asha@example.com'),
 ('Ben','ben@example.com'),
 ('Fay','fay@example.com'),
 ('Gus','gus@example.com');
`;

const GUIDES = [
/* ------------------------------------------------------------------ 1 */
{
  slug: 'what-is-sql',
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
    { t: 'sql', sql: 'SELECT name, city\nFROM customers;', expectRows: 5 },
    { t: 'p', x: 'Read it like a sentence: **select** these columns **from** that table. {{SELECT}} lists the columns you want back. {{FROM}} names the table to read. The semicolon marks the end of the statement.' },
    { t: 'p', x: 'To get every column, use a star:' },
    { t: 'sql', sql: 'SELECT *\nFROM customers;', expectRows: 5 },
    { t: 'p', x: '{{SELECT *}} is handy for looking around. When you write queries other people will rely on, name the columns you need instead. It is clearer and it keeps the result small.' },

    { t: 'h2', x: 'Filtering and sorting in one step' },
    { t: 'p', x: 'Add {{WHERE}} to keep only the rows that match a condition, and {{ORDER BY}} to sort what is left:' },
    { t: 'sql', sql: "SELECT name, email\nFROM customers\nWHERE city = 'Delhi'\nORDER BY name;", expectRows: 2 },
    { t: 'p', x: 'Text values go in **single quotes**, so Delhi is written {{\'Delhi\'}}. Column and table names do not take quotes. The next guide, [SQL SELECT and WHERE explained](/guides/sql-select-where), goes through filtering in detail.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'SQL, MySQL, PostgreSQL and SQLite: what is the difference?' },
    { t: 'p', x: '**SQL** is the language. **MySQL**, **PostgreSQL**, **SQLite**, **SQL Server** and **Oracle** are database programs that understand it. They all share the same core: {{SELECT}}, {{WHERE}}, {{JOIN}}, {{GROUP BY}} and so on work the same way in each. They differ in the details, such as the names of date functions, how text is joined together, and how {{LIMIT}} is written. Those differences are called **dialects**. [Where did SQL come from?](/guides/history-of-sql) tells the story of how that happened.' },
    { t: 'p', x: 'SQL Visual Studio (also called SQL Visual Explainer) uses SQLite, a small database that runs inside your browser. What you learn on it carries over to the others. Whenever a behaviour differs between databases, the guides say so.' },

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
    { t: 'sql', sql: 'SELECT order_id, status, amount\nFROM orders;', expectRows: 7 },
    { t: 'p', x: 'You can rename a column in the result with {{AS}}. This is called an **alias**, and it changes only the heading, not the table:' },
    { t: 'sql', sql: 'SELECT order_id, amount AS order_total\nFROM orders;', expectRows: 7 },
    { t: 'p', x: 'You can also calculate new columns. Here each amount is shown with a 10% discount:' },
    { t: 'sql', sql: 'SELECT order_id, amount, amount * 0.9 AS discounted\nFROM orders;', expectRows: 7 },
    { t: 'p', x: 'Order 107 has no amount ({{NULL}}), and any arithmetic with {{NULL}} gives {{NULL}}. That is not a bug. See the [guide to NULL](/guides/sql-null).' },

    { t: 'h2', x: 'WHERE: choosing rows' },
    { t: 'p', x: '{{WHERE}} is followed by a condition. The database keeps only the rows for which the condition is true.' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nWHERE amount > 90;', expectRows: 3 },
    { t: 'p', x: 'The comparison operators are {{=}}, {{<>}} (not equal, also written {{!=}} in most databases), {{<}}, {{<=}}, {{>}} and {{>=}}. Note that SQL uses a single {{=}} for "equals", not two.' },
    { t: 'p', x: 'Text and dates are compared the same way. Text goes in single quotes:' },
    { t: 'sql', sql: "SELECT order_id, status\nFROM orders\nWHERE status = 'paid';", expectRows: 4 },

    { t: 'h2', x: 'Combining conditions with AND, OR and NOT' },
    { t: 'p', x: '{{AND}} requires both conditions. {{OR}} requires at least one. {{NOT}} reverses a condition.' },
    { t: 'sql', sql: "SELECT order_id, status, amount\nFROM orders\nWHERE status = 'paid' AND amount >= 100;", expectRows: 2 },
    { t: 'warn', title: 'AND binds tighter than OR', x: ['When you mix {{AND}} and {{OR}}, SQL works out the {{AND}} parts first, like multiplication before addition. Always add brackets so the meaning is obvious. These two queries differ only by brackets, and they return different rows:'] },
    { t: 'sql', cap: 'Without brackets: pending, OR (refunded AND over 50)', sql: "SELECT order_id, status, amount\nFROM orders\nWHERE status = 'pending'\n   OR status = 'refunded' AND amount > 50;", expectRows: 2 },
    { t: 'sql', cap: 'With brackets: (pending OR refunded) AND over 50', sql: "SELECT order_id, status, amount\nFROM orders\nWHERE (status = 'pending' OR status = 'refunded')\n  AND amount > 50;", expectRows: 1 },

    { t: 'h2', x: 'IN, BETWEEN and LIKE' },
    { t: 'p', x: 'Three shortcuts make filters shorter and easier to read.' },
    { t: 'h3', x: 'IN: match any value from a list' },
    { t: 'sql', sql: "SELECT order_id, status\nFROM orders\nWHERE status IN ('paid', 'refunded');", expectRows: 5 },
    { t: 'h3', x: 'BETWEEN: a range, including both ends' },
    { t: 'sql', sql: "SELECT order_id, order_date\nFROM orders\nWHERE order_date BETWEEN '2026-02-01' AND '2026-02-28';", expectRows: 2 },
    { t: 'p', x: 'Dates written as {{\'YYYY-MM-DD\'}} sort and compare correctly, which is one reason that format is recommended. The [date functions guide](/guides/sql-date-functions) goes further, including a trap with {{BETWEEN}} and times.' },
    { t: 'h3', x: 'LIKE: match a pattern in text' },
    { t: 'p', x: 'In a {{LIKE}} pattern, {{%}} stands for any run of characters (including none) and {{_}} for exactly one character.' },
    { t: 'sql', sql: "SELECT name\nFROM customers\nWHERE name LIKE '%a';", expectRows: 2 },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'ORDER BY and LIMIT: sorting and cutting the result' },
    { t: 'p', x: 'Without {{ORDER BY}}, the database may return rows in any order, and that order can change. Add {{ORDER BY}} whenever order matters. {{DESC}} means largest first. {{LIMIT}} keeps only the first few rows.' },
    { t: 'sql', sql: 'SELECT order_id, amount\nFROM orders\nORDER BY amount DESC\nLIMIT 3;', expectRows: 3 },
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
    { t: 'p', x: 'Our shop keeps customers and orders in separate tables. An order does not repeat the customer\'s name and city; it stores only a {{customer_id}}. That number is a **foreign key**: it points to a row in {{customers}}. If a customer moves city, we change one row instead of hunting through every order.' },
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
    { t: 'p', x: 'The database sorted the seven rows into three piles, one per status, then summarised each pile. Every row in the result stands for a **group**, not an order.' },
    { t: 'warn', title: 'The golden rule', x: ['Every column in {{SELECT}} must either be named in {{GROUP BY}} or be inside an aggregate function. Otherwise the database has no way to know which value of that column to show for the group. PostgreSQL, SQL Server and Oracle stop with an error. SQLite and older MySQL quietly pick an arbitrary row, which is worse because the mistake stays hidden.'] },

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
    { t: 'p', x: '{{WHERE o.status = \'paid\'}} throws away the unpaid orders first. The remaining rows are grouped by customer. Then {{HAVING COUNT(*) > 1}} keeps only the groups with more than one row. Only Asha qualifies.' },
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
    { t: 'sql', cap: 'Wrong: matches nothing', sql: 'SELECT name\nFROM customers\nWHERE email = NULL;', expectRows: 0 },
    { t: 'p', x: 'The fix is the special test {{IS NULL}}, or {{IS NOT NULL}} for the opposite:' },
    { t: 'sql', cap: 'Right', sql: 'SELECT name\nFROM customers\nWHERE email IS NULL;', expectRows: 2 },

    { t: 'h2', x: 'The silent trap: not-equal drops NULL rows too' },
    { t: 'p', x: 'This one catches experienced people. Who is **not** in Delhi?' },
    { t: 'sql', sql: "SELECT name, city\nFROM customers\nWHERE city <> 'Delhi';", expectRows: 2 },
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
    { t: 'p', x: 'Customers and orders are matched up. Seven orders, each paired with its customer (Eli has no orders and an inner join leaves Eli out):' },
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
    { t: 'h3', x: 'Steps 5 to 8: SELECT, ORDER BY and LIMIT' },
    { t: 'p', x: 'The output columns are produced and the aliases {{paid_orders}} and {{total}} now exist. The result is sorted by {{total}} descending, with the name as a tie-breaker because Asha and Chen both have 200. Then {{LIMIT 1}} keeps only the first row. That is the final answer shown at the top: Asha.' },
    { t: 'ad', x: 'mid-article' },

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
    { t: 'code', cap: 'Fails: a window function is not allowed in WHERE', x: 'SELECT customer_id, order_id, amount\nFROM orders\nWHERE ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC) = 1;' },
    { t: 'p', x: 'It fails because {{WHERE}} runs before window functions are worked out. [The order SQL runs your query](/guides/sql-order-of-execution) shows why. The fix is to number the rows first, inside a {{WITH}} block (a common table expression, or CTE), and filter in the outer query:' },
    { t: 'sql', sql: 'WITH numbered AS (\n  SELECT customer_id, order_id, amount,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS row_num\n  FROM orders\n)\nSELECT customer_id, order_id, amount\nFROM numbered\nWHERE row_num = 1\nORDER BY customer_id;', expectRows: 4 },
    { t: 'p', x: 'For the top three per customer, change {{row_num = 1}} to {{row_num <= 3}}. Use {{RANK}} instead of {{ROW_NUMBER}} if two tied orders should both count as the top one. The [CTE guide](/guides/sql-cte-with) explains {{WITH}} properly.' },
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
    { t: 'p', x: 'Read it in two parts. The query in brackets after {{WITH paid AS}} is an ordinary query. It runs, and its result gets the name {{paid}}. The main query underneath joins {{customers}} to {{paid}} exactly as it would join a real table. Ben shows 95, because Ben\'s refunded order of 45.5 is not paid and the CTE filtered it out.' },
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
    { t: 'p', x: 'Read each step on its own. {{monthly}} groups the paid orders by month ({{strftime}} is explained in the [date functions guide](/guides/sql-date-functions)). {{compared}} uses {{LAG}} from the [window functions guide](/guides/sql-window-functions) to fetch the month before. The final {{SELECT}} only has to subtract. March was the best month, 215 up on February.' },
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
    { t: 'p', x: 'Run the inner query on its own and you get four ids, with Asha\'s id (1) twice, because Asha has two paid orders. That does not matter. {{IN}} only asks "is this id somewhere in the list?", so each customer appears once. A join would have listed Asha twice.' },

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
    { t: 'p', x: 'Read it from the outside in. For order 101, {{o.customer_id}} is 1, so the inner query works out Asha\'s average: 100. The order is 120, which is above it, so order 101 is kept. For order 106 the inner query uses Ben\'s orders instead, whose average is 70.25. Chen and Dara have one order each, and a single order can never be above its own average.' },
    { t: 'note', x: 'In principle a correlated subquery runs once for every outer row. In practice, databases are good at rewriting it into something faster, so do not avoid it for speed alone. Write the clearest query first.' },
    { t: 'ad', x: 'mid-article' },

    { t: 'h2', x: 'A subquery in FROM: the derived table' },
    { t: 'p', x: 'A subquery that returns a whole table can sit in {{FROM}}, and the outer query treats it like any other table. This is handy for "summarise, then summarise again". On average, how many orders does each ordering customer have?' },
    { t: 'sql', sql: 'SELECT ROUND(AVG(order_count), 2) AS avg_orders_per_customer\nFROM (\n  SELECT customer_id, COUNT(*) AS order_count\n  FROM orders\n  GROUP BY customer_id\n) AS per_customer;', expectRows: 1 },
    { t: 'p', x: 'The inner query makes one row per customer with a count. The outer query averages those counts: 7 orders shared by 4 customers is 1.75. The name after the closing bracket, {{AS per_customer}}, is the derived table\'s alias.' },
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
    { t: 'p', x: 'For each row, the {{CASE}} gives 1 or 0 (or the amount or 0), and {{SUM}} adds them up. Add {{GROUP BY}} and you get a small report with one row per customer:' },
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
    { t: 'p', x: 'Real data is rarely perfectly clean, and imported files are where the gaps show up first. It is worth checking each column for blanks before you trust a total.' },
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
}
];

module.exports = { GUIDES, SHOP_SQL };
