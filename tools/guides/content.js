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
    { t: 'p', x: '**SQL** is the language. **MySQL**, **PostgreSQL**, **SQLite**, **SQL Server** and **Oracle** are database programs that understand it. They all share the same core: {{SELECT}}, {{WHERE}}, {{JOIN}}, {{GROUP BY}} and so on work the same way in each. They differ in the details, such as the names of date functions, how text is joined together, and how {{LIMIT}} is written. Those differences are called **dialects**.' },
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
      ['Do I need to install anything to learn SQL?', 'No. You can practise in your browser here. For real projects you would later install or connect to a database such as PostgreSQL, MySQL or SQLite, but the SQL you write is mostly the same.'],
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
    { t: 'p', x: 'Dates written as {{\'YYYY-MM-DD\'}} sort and compare correctly, which is one reason that format is recommended.' },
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
    { t: 'p', x: 'We test a column that can never be empty for a real order (its primary key), so {{NULL}} can only mean "no match".' },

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
  related: ['sql-joins', 'sql-null', 'sql-order-of-execution'],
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
    { t: 'p', x: 'In real queries this happens when a subquery returns a {{NULL}} that you did not expect, and the whole {{NOT IN}} filter suddenly returns zero rows. The safer pattern is {{NOT EXISTS}}, or a {{LEFT JOIN}} with {{IS NULL}} as shown in [the JOINs guide](/guides/sql-joins).' },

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
    { t: 'p', x: 'Window functions such as {{ROW_NUMBER() OVER (...)}} are calculated when the output columns are produced, after {{WHERE}}, {{GROUP BY}} and {{HAVING}}. To filter on a window result, calculate it in a subquery or a {{WITH}} (common table expression) and filter in the outer query. Some databases also offer {{QUALIFY}} for this.' },

    { t: 'faq', x: [
      ['What is the order of execution of a SQL query?', 'FROM and JOIN, then WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY, and finally LIMIT or OFFSET.'],
      ['Why can\'t I use a column alias in the WHERE clause?', 'Because {{WHERE}} runs before {{SELECT}}, so the alias has not been created yet. Repeat the expression, or put the calculation in a subquery and filter in the outer query.'],
      ['Is HAVING executed before SELECT?', 'Yes. {{HAVING}} filters groups at step 4, before the {{SELECT}} list is produced at step 5. That is why {{HAVING}} usually repeats the aggregate expression.'],
      ['Does the optimizer really run queries in this order?', 'Not literally. Databases rearrange work to be fast, for example filtering early. The logical order is the contract that defines what the query means, and any real plan must give the same answer.']
    ] }
  ]
}
];

module.exports = { GUIDES, SHOP_SQL };
