/* Curated SQL Concept Atlas: 9 topics & 42 visual cue cards with runnable examples. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizConcepts = factory();
})(this, function () {
  'use strict';

  const TOPICS = [
    { id: 'foundations', title: 'Foundations', icon: 'code', tag: 'blue', desc: 'Pick columns, sort the result, and learn the order SQL runs in.' },
    { id: 'filtering', title: 'Filtering & NULLs', icon: 'filter', tag: 'red', desc: 'Keep the rows you want, and handle missing values (NULL).' },
    { id: 'joins', title: 'Joins', icon: 'git-merge', tag: 'orange', desc: 'Bring two tables together, and keep or drop the rows without a match.' },
    { id: 'grouping', title: 'Grouping & HAVING', icon: 'grid', tag: 'purple', desc: 'Count, add up and average, one row per group.' },
    { id: 'windows', title: 'Window Functions', icon: 'layers', tag: 'green', desc: 'Ranks, running totals and "compared with last time".' },
    { id: 'ctes', title: 'CTEs & Subqueries', icon: 'box', tag: 'blue', desc: 'Break a big question into smaller steps.' },
    { id: 'expressions', title: 'Expressions & Types', icon: 'sparkles', tag: 'yellow', desc: 'If/else, missing values, safe division and text.' },
    { id: 'datetime', title: 'Date & Time', icon: 'clock', tag: 'blue', desc: 'Months, days between dates, and the last-day mistake.' },
    { id: 'setops', title: 'Set Ops & DML', icon: 'git-compare', tag: 'pink', desc: 'Stack two results, and change data safely.' },
    { id: 'performance', title: 'Performance & Plans', icon: 'gauge', tag: 'orange', desc: 'Why a query is slow, and what an index does.' }
  ];

  const CONCEPTS = [
    /* ---- 1. Foundations (5) ---- */
    {
      id: 'exec-order', topic: 'foundations', title: 'The order SQL really runs',
      tagline: 'You write SELECT first, but the database starts with FROM. It finds the rows, filters them, makes groups, and only then picks the columns.',
      trap: 'In most databases, WHERE cannot use a name you made in SELECT with AS. When WHERE runs, that name does not exist yet.',
      syntax: 'FROM → JOIN → WHERE → GROUP BY → HAVING → WINDOW → SELECT → ORDER BY → LIMIT',
      diagram: { kind: 'flow', items: ['FROM', 'WHERE', 'GROUP BY', 'SELECT', 'ORDER BY', 'LIMIT'] },
      ds: ['hr'],
      sql: 'SELECT name, salary\nFROM employees\nWHERE salary > 80000\nORDER BY salary DESC\nLIMIT 4;'
    },
    {
      id: 'select-alias', topic: 'foundations', title: 'SELECT and column names (AS)',
      tagline: 'SELECT picks the columns you want to see. It can also calculate new ones, and AS gives a column a friendlier name.',
      trap: 'SELECT * brings back every column, even the ones you do not need. In real work, name the columns you want.',
      syntax: 'SELECT col AS friendly_name, expr AS metric FROM tbl;',
      diagram: { kind: 'transform', left: 'salary * 12', mid: 'AS', right: 'annual_pay' },
      ds: ['hr'],
      sql: 'SELECT name, salary AS monthly_ref, salary * 1.1 AS after_raise\nFROM employees\nLIMIT 5;'
    },
    {
      id: 'distinct-dedup', topic: 'foundations', title: 'SELECT DISTINCT',
      tagline: 'DISTINCT removes repeated rows from the result, so each different row appears once. Two empty values (NULL) count as the same here.',
      trap: 'If a join gives you repeated rows, DISTINCT only hides the problem. Look at the join first.',
      syntax: 'SELECT DISTINCT col1, col2 FROM tbl;',
      diagram: { kind: 'compare', left: { tag: '5 rows (with dups)', tone: 'gray' }, right: { tag: '3 unique rows', tone: 'pink' } },
      ds: ['shop'],
      sql: 'SELECT DISTINCT country\nFROM customers\nORDER BY country;'
    },
    {
      id: 'order-by-sort', topic: 'foundations', title: 'ORDER BY: sort the result',
      tagline: 'ORDER BY sorts the result. ASC puts the smallest first and DESC puts the largest first. Add a second column to decide what happens when the first one is equal.',
      trap: 'Without ORDER BY, the rows can come back in any order, even if they looked sorted yesterday.',
      syntax: 'ORDER BY dept_id ASC, salary DESC',
      diagram: { kind: 'flow', items: ['Key #1: dept_id ASC', 'Tie-break #2: salary DESC'] },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, salary\nFROM employees\nORDER BY dept_id ASC, salary DESC;'
    },
    {
      id: 'limit-offset', topic: 'foundations', title: 'LIMIT and OFFSET',
      tagline: 'LIMIT keeps only the first few rows. OFFSET skips some rows before it starts counting. Together they make pages, like page 2 of search results.',
      trap: 'Use ORDER BY with LIMIT. Without it, "the first 5 rows" could be any 5 rows.',
      syntax: 'ORDER BY id LIMIT 5 OFFSET 5;',
      diagram: { kind: 'flow', items: ['Skip 3 (OFFSET)', 'Keep 4 (LIMIT)', 'Cut rest'] },
      ds: ['shop'],
      sql: 'SELECT order_id, customer_id, amount\nFROM orders\nWHERE amount IS NOT NULL\nORDER BY amount DESC\nLIMIT 4 OFFSET 2;'
    },

    /* ---- 2. Filtering & NULLs (5) ---- */
    {
      id: 'where-filter', topic: 'filtering', title: 'WHERE: choose the rows',
      tagline: 'WHERE checks every row, one at a time, and keeps only the rows where your condition is true.',
      trap: 'You cannot use COUNT(*) or SUM() in WHERE, because the groups do not exist yet. Use HAVING for that.',
      syntax: 'WHERE status = \'delivered\' AND amount >= 100',
      diagram: { kind: 'truth', kept: 'TRUE stays', dropped: 'FALSE & NULL drop' },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date, amount, status\nFROM orders\nWHERE status = \'delivered\' AND amount >= 200;'
    },
    {
      id: 'null-three-valued', topic: 'filtering', title: 'NULL: the value is not known',
      tagline: 'NULL means "we do not know". Comparing anything with NULL gives another "do not know", and WHERE keeps only rows that are clearly true.',
      trap: 'WHERE dept_id = NULL never finds anything. Write WHERE dept_id IS NULL.',
      syntax: 'WHERE col IS NULL   -- or IS NOT NULL',
      diagram: { kind: 'truth', kept: 'IS NULL → TRUE', dropped: '= NULL → UNKNOWN' },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, email\nFROM employees\nWHERE email IS NULL OR dept_id IS NULL;'
    },
    {
      id: 'in-list-vs-not-in', topic: 'filtering', title: 'IN, and why NOT IN can return nothing',
      tagline: 'IN checks whether a value is in a list. NOT IN checks that it is not. But if the list contains a NULL, NOT IN returns no rows at all.',
      trap: 'SQL cannot be sure that a value is different from an unknown one, so it never says yes. NOT EXISTS does not have this problem.',
      syntax: 'WHERE country IN (\'India\', \'USA\')',
      diagram: { kind: 'compare', left: { tag: 'NOT IN + NULL → 0 rows', tone: 'red' }, right: { tag: 'NOT EXISTS → Safe', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name\nFROM employees e\nWHERE NOT EXISTS (\n  SELECT 1 FROM employees m WHERE m.manager_id = e.emp_id\n);'
    },
    {
      id: 'between-inclusive', topic: 'filtering', title: 'BETWEEN includes both ends',
      tagline: 'BETWEEN 100 AND 350 means 100 or more, and 350 or less. Both ends are included.',
      trap: 'Be careful with dates that also have a time. BETWEEN stops at midnight, at the very start of the last day, so most of that day is missed.',
      syntax: 'WHERE amount BETWEEN 100 AND 350',
      diagram: { kind: 'flow', items: ['>= 100 (included)', '...', '<= 350 (included)'] },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date, amount\nFROM orders\nWHERE amount BETWEEN 100 AND 350\nORDER BY amount;'
    },
    {
      id: 'like-patterns', topic: 'filtering', title: 'LIKE: match part of a text',
      tagline: 'LIKE looks for a pattern. % stands for any number of characters, and _ stands for exactly one.',
      trap: 'A pattern that starts with %, like \'%corp.com\', makes the database read every row. That is slow on a big table.',
      syntax: 'WHERE name LIKE \'_a%\'   -- 2nd char is a',
      diagram: { kind: 'transform', left: '% = 0+ chars', mid: '|', right: '_ = 1 char' },
      ds: ['hr'],
      sql: 'SELECT name, email\nFROM employees\nWHERE name LIKE \'_a%\' OR email LIKE \'%corp.com\';'
    },

    /* ---- 3. Joins (6) ---- */
    {
      id: 'inner-join', topic: 'joins', title: 'INNER JOIN: only the matches',
      tagline: 'INNER JOIN puts two tables side by side and keeps only the rows that have a match in both.',
      trap: 'An employee with no department disappears from the result. If you want to keep them, use LEFT JOIN.',
      syntax: 'FROM a INNER JOIN b ON a.id = b.a_id',
      diagram: { kind: 'venn', joinType: 'INNER' },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nINNER JOIN departments d ON d.dept_id = e.dept_id;'
    },
    {
      id: 'left-join', topic: 'joins', title: 'LEFT JOIN: keep every row on the left',
      tagline: 'LEFT JOIN keeps every row from the first table. If there is no match in the second table, its columns are filled with NULL.',
      trap: 'If you filter the second table in WHERE, the rows without a match are lost again. Put that condition in ON.',
      syntax: 'FROM a LEFT JOIN b ON a.id = b.a_id AND b.flag = 1',
      diagram: { kind: 'venn', joinType: 'LEFT' },
      ds: ['shop'],
      sql: 'SELECT c.name, o.order_id, o.status\nFROM customers c\nLEFT JOIN orders o\n  ON o.customer_id = c.customer_id\n  AND o.status = \'delivered\';'
    },
    {
      id: 'right-full-join', topic: 'joins', title: 'RIGHT JOIN and FULL JOIN',
      tagline: 'RIGHT JOIN keeps every row from the second table. FULL JOIN keeps every row from both tables, whether it has a match or not.',
      trap: 'Rows without a match have NULL on one side. Use COALESCE to show something more useful there.',
      syntax: 'FROM a FULL JOIN b ON a.id = b.a_id',
      diagram: { kind: 'venn', joinType: 'FULL' },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nFULL JOIN departments d ON d.dept_id = e.dept_id;'
    },
    {
      id: 'cross-join', topic: 'joins', title: 'CROSS JOIN: every pair',
      tagline: 'CROSS JOIN pairs every row on the left with every row on the right. 3 sizes and 4 colours give 12 pairs.',
      trap: 'If you forget the ON condition, you can get this by accident. 1,000 rows and 1,000 rows make 1,000,000.',
      syntax: 'FROM sizes CROSS JOIN colors',
      diagram: { kind: 'venn', joinType: 'CROSS' },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nCROSS JOIN departments d\nLIMIT 10;'
    },
    {
      id: 'self-join', topic: 'joins', title: 'Self join: a table joined to itself',
      tagline: 'Sometimes the answer is in another row of the same table. A manager is also an employee, so you join employees to employees.',
      trap: 'Give each copy its own short name, like e and mgr. Otherwise the database cannot tell which one you mean.',
      syntax: 'FROM employees e LEFT JOIN employees mgr ON mgr.emp_id = e.manager_id',
      diagram: { kind: 'venn', joinType: 'SELF' },
      ds: ['hr'],
      sql: 'SELECT e.name AS employee, mgr.name AS manager\nFROM employees e\nLEFT JOIN employees mgr ON mgr.emp_id = e.manager_id;'
    },
    {
      id: 'join-fanout', topic: 'joins', title: 'When a join doubles your totals',
      tagline: 'One customer can have many orders. After the join, that customer appears once for each order, so a SUM or COUNT can come out too big.',
      trap: 'Do not add up a customer or order amount after joining a table that repeats it. Work out the total first, in a CTE, and then join.',
      syntax: 'WITH sub AS (SELECT k, SUM(v) FROM child GROUP BY k) SELECT ... FROM parent JOIN sub ...',
      diagram: { kind: 'compare', left: { tag: 'Join then SUM → Inflated', tone: 'red' }, right: { tag: 'CTE SUM then Join → Exact', tone: 'green' } },
      ds: ['shop'],
      sql: 'WITH order_totals AS (\n  SELECT customer_id, SUM(amount) AS total_spent\n  FROM orders GROUP BY customer_id\n)\nSELECT c.name, COALESCE(ot.total_spent, 0) AS total_spent\nFROM customers c\nLEFT JOIN order_totals ot ON ot.customer_id = c.customer_id;'
    },

    /* ---- 4. Grouping & HAVING (5) ---- */
    {
      id: 'group-by-buckets', topic: 'grouping', title: 'GROUP BY: one row per group',
      tagline: 'GROUP BY puts rows with the same value into a pile, then turns each pile into one row.',
      trap: 'You can show only the column you grouped by, or a calculation such as COUNT or AVG. A single name makes no sense for a whole pile.',
      syntax: 'SELECT dept_id, COUNT(*) FROM employees GROUP BY dept_id;',
      diagram: { kind: 'compare', left: { tag: '12 raw rows', tone: 'gray' }, right: { tag: '5 group rows', tone: 'purple' } },
      ds: ['hr'],
      sql: 'SELECT dept_id, COUNT(*) AS headcount, ROUND(AVG(salary), 0) AS avg_sal\nFROM employees\nGROUP BY dept_id;'
    },
    {
      id: 'count-star-vs-col', topic: 'grouping', title: 'COUNT(*) or COUNT(column)?',
      tagline: 'COUNT(*) counts every row. COUNT(email) counts only the rows that have an email. COUNT(DISTINCT dept_id) counts how many different departments there are.',
      trap: 'If you count people with COUNT(email), everyone without an email is left out.',
      syntax: 'SELECT COUNT(*) AS rows, COUNT(email) AS has_email FROM employees;',
      diagram: { kind: 'flow', items: ['COUNT(*) = all rows', 'COUNT(col) skips NULL', 'AVG skips NULL'] },
      ds: ['hr'],
      sql: 'SELECT COUNT(*) AS total_staff, COUNT(email) AS with_email, COUNT(DISTINCT dept_id) AS depts\nFROM employees;'
    },
    {
      id: 'having-vs-where', topic: 'grouping', title: 'HAVING or WHERE?',
      tagline: 'WHERE filters rows before they are grouped. HAVING filters the groups afterwards, so it can use COUNT and SUM.',
      trap: 'A simple condition like country = \'India\' belongs in WHERE. Then fewer rows have to be grouped.',
      syntax: 'GROUP BY customer_id HAVING COUNT(*) >= 2;',
      diagram: { kind: 'flow', items: ['WHERE (raw rows)', 'GROUP BY + AGG', 'HAVING (groups)'] },
      ds: ['shop'],
      sql: 'SELECT customer_id, COUNT(*) AS order_cnt, SUM(amount) AS total\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 2;'
    },
    {
      id: 'conditional-agg', topic: 'grouping', title: 'Count only some of the rows',
      tagline: 'Put CASE inside SUM to count or add up only the rows you care about. One query can then show total orders and delivered orders side by side.',
      trap: 'COUNT(CASE ... ELSE 0 END) counts every row, because 0 is still a value. Use SUM, or leave out the ELSE.',
      syntax: 'COUNT(*) FILTER (WHERE status = \'delivered\')',
      diagram: { kind: 'transform', left: 'Rows in group', mid: 'FILTER', right: 'Subset metric' },
      ds: ['shop'],
      sql: 'SELECT customer_id,\n  COUNT(*) AS total_orders,\n  SUM(CASE WHEN status = \'delivered\' THEN 1 ELSE 0 END) AS delivered_cnt\nFROM orders\nGROUP BY customer_id;'
    },
    {
      id: 'rollup-cube', topic: 'grouping', title: 'ROLLUP: add subtotals',
      tagline: 'ROLLUP adds extra rows to a GROUP BY: a subtotal for each group and a grand total at the end.',
      trap: 'The total rows show NULL where a name would be. That does not mean data is missing.',
      syntax: 'GROUP BY ROLLUP(country, status)',
      diagram: { kind: 'flow', items: ['(country, status)', '(country, NULL)', '(NULL, NULL) Grand Total'] },
      ds: ['shop'],
      sql: 'SELECT c.country, o.status, COUNT(*) AS orders_cnt\nFROM orders o\nJOIN customers c ON c.customer_id = o.customer_id\nGROUP BY ROLLUP(c.country, o.status);'
    },

    /* ---- 5. Window Functions (6) ---- */
    {
      id: 'over-no-collapse', topic: 'windows', title: 'OVER(): a total beside every row',
      tagline: 'A window function calculates across a set of rows, like an average for the department, and writes the answer beside every row. No rows disappear.',
      trap: 'GROUP BY gives one row per department. PARTITION BY keeps every employee and adds the department average next to them.',
      syntax: 'AVG(salary) OVER (PARTITION BY dept_id)',
      diagram: { kind: 'compare', left: { tag: 'GROUP BY: 12 → 5 rows', tone: 'purple' }, right: { tag: 'OVER(): 12 → 12 rows', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, salary, ROUND(AVG(salary) OVER (PARTITION BY dept_id), 0) AS dept_avg\nFROM employees\nWHERE dept_id IS NOT NULL;'
    },
    {
      id: 'rank-comparison', topic: 'windows', title: 'ROW_NUMBER, RANK and DENSE_RANK',
      tagline: 'They differ only when two rows are equal. ROW_NUMBER still counts 1, 2, 3. RANK gives 1, 1, 3. DENSE_RANK gives 1, 1, 2.',
      trap: 'If two people share the top salary, ROW_NUMBER = 1 shows only one of them. Which one is not certain.',
      syntax: 'RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)',
      diagram: { kind: 'flow', items: ['120k: RN 1 · R 1 · DR 1', '120k: RN 2 · R 1 · DR 1', '90k: RN 3 · R 3 · DR 2'] },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, salary,\n  ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rn,\n  RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk,\n  DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS drnk\nFROM employees WHERE dept_id IS NOT NULL;'
    },
    {
      id: 'lag-lead', topic: 'windows', title: 'LAG and LEAD: look at the row before or after',
      tagline: 'LAG reads a value from the row before. LEAD reads it from the row after. Use them for questions like "how much more than last time?"',
      trap: 'The first row has nothing before it, so LAG gives NULL. Always put ORDER BY inside OVER(), or "before" has no meaning.',
      syntax: 'LAG(amount, 1, 0) OVER (PARTITION BY customer_id ORDER BY order_date)',
      diagram: { kind: 'flow', items: ['Prev Row ← LAG', 'Current Row', 'LEAD → Next Row'] },
      ds: ['shop'],
      sql: 'SELECT customer_id, order_date, amount,\n  LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS prev_order\nFROM orders\nWHERE customer_id IN (1, 2);'
    },
    {
      id: 'running-total-frame', topic: 'windows', title: 'Running totals',
      tagline: 'A running total adds up the rows so far. ROWS BETWEEN lets you choose which rows to add, for example this row and the two before it.',
      trap: 'If two rows have the same date, the usual setting adds both at once. Write ROWS BETWEEN to go one row at a time.',
      syntax: 'SUM(amount) OVER (ORDER BY order_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)',
      diagram: { kind: 'flow', items: ['2 Preceding', '1 Preceding', 'Current Row', '→ Rolling Sum'] },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date, amount,\n  SUM(amount) OVER (ORDER BY order_date, order_id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS rolling_3\nFROM orders\nWHERE amount IS NOT NULL;'
    },
    {
      id: 'ntile-buckets', topic: 'windows', title: 'NTILE: split rows into equal groups',
      tagline: 'NTILE(4) sorts the rows and splits them into four groups of about the same size, numbered 1 to 4.',
      trap: 'It splits by the number of rows, not by value. Two people with the same salary can land in different groups.',
      syntax: 'NTILE(4) OVER (ORDER BY salary DESC)',
      diagram: { kind: 'flow', items: ['Q1 (Top 25%)', 'Q2', 'Q3', 'Q4 (Bottom 25%)'] },
      ds: ['hr'],
      sql: 'SELECT name, salary, NTILE(4) OVER (ORDER BY salary DESC) AS quartile\nFROM employees\nWHERE salary IS NOT NULL;'
    },
    {
      id: 'qualify-filter', topic: 'windows', title: 'QUALIFY: filter a window result',
      tagline: 'QUALIFY filters rows after a window function has run. It saves you from wrapping the query in a CTE just to keep rank 1.',
      trap: 'Only some databases have it, such as Snowflake, BigQuery and DuckDB. Elsewhere, use a CTE and then WHERE.',
      syntax: 'SELECT ... RANK() OVER (...) AS rnk FROM tbl QUALIFY rnk = 1;',
      diagram: { kind: 'flow', items: ['WHERE (raw)', 'HAVING (groups)', 'QUALIFY (windows)'] },
      ds: ['web'],
      sql: 'WITH counts AS (\n  SELECT u.country, p.page_url, COUNT(*) AS cnt\n  FROM page_views p JOIN users u ON u.user_id = p.user_id\n  GROUP BY u.country, p.page_url\n)\nSELECT country, page_url, cnt, RANK() OVER (PARTITION BY country ORDER BY cnt DESC) AS rnk\nFROM counts QUALIFY rnk = 1;'
    },

    /* ---- 6. CTEs & Subqueries (5) ---- */
    {
      id: 'cte-with', topic: 'ctes', title: 'CTE: name a step with WITH',
      tagline: 'A CTE is a small result with a name. You make it at the top of the query and then use it like a table, so a long query reads as a list of steps.',
      trap: 'Write WITH only once. Separate the steps with commas.',
      syntax: 'WITH step1 AS (...), step2 AS (SELECT ... FROM step1) SELECT ... FROM step2;',
      diagram: { kind: 'flow', items: ['CTE 1 (temp)', '→ CTE 2 (temp)', '→ Main SELECT'] },
      ds: ['shop'],
      sql: 'WITH delivered AS (\n  SELECT customer_id, SUM(amount) AS spent\n  FROM orders WHERE status = \'delivered\' GROUP BY customer_id\n)\nSELECT c.name, d.spent\nFROM delivered d JOIN customers c ON c.customer_id = d.customer_id\nORDER BY d.spent DESC;'
    },
    {
      id: 'from-subquery', topic: 'ctes', title: 'A query inside FROM',
      tagline: 'You can put a whole query in brackets after FROM. It runs first, and the outer query uses its result like a table.',
      trap: 'Give it a name, such as AS t. MySQL and many other databases need one.',
      syntax: 'SELECT * FROM (SELECT dept_id, MAX(salary) AS top FROM employees GROUP BY dept_id) AS t;',
      diagram: { kind: 'transform', left: 'Inner SELECT', mid: 'AS t', right: 'Outer FROM' },
      ds: ['hr'],
      sql: 'SELECT t.dept_id, t.top_salary\nFROM (\n  SELECT dept_id, MAX(salary) AS top_salary\n  FROM employees WHERE dept_id IS NOT NULL GROUP BY dept_id\n) AS t\nORDER BY t.top_salary DESC;'
    },
    {
      id: 'exists-semi-join', topic: 'ctes', title: 'EXISTS: is there at least one?',
      tagline: 'EXISTS asks a yes or no question: is there at least one matching row? It never repeats the outer row, however many matches there are.',
      trap: 'If you only need to know whether a match exists, a JOIN can repeat the same customer many times.',
      syntax: 'WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)',
      diagram: { kind: 'compare', left: { tag: '1+ inner rows → TRUE', tone: 'green' }, right: { tag: '0 rows → FALSE', tone: 'gray' } },
      ds: ['shop'],
      sql: 'SELECT c.name, c.country\nFROM customers c\nWHERE EXISTS (\n  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.amount > 400\n);'
    },
    {
      id: 'correlated-subquery', topic: 'ctes', title: 'A subquery that depends on the outer row',
      tagline: 'This subquery uses a value from the outer row, so think of it as running once for each row. It is how you ask "who earns more than the average of their own department?"',
      trap: 'On a very large table this can be slow. Working out all the averages first, in a CTE, is often faster.',
      syntax: 'WHERE e.salary > (SELECT AVG(e2.salary) FROM employees e2 WHERE e2.dept_id = e.dept_id)',
      diagram: { kind: 'flow', items: ['Outer Row #i', '→ Run inner w/ outer.key', '→ Compare value'] },
      ds: ['hr'],
      sql: 'SELECT e.name, e.dept_id, e.salary\nFROM employees e\nWHERE e.salary > (\n  SELECT AVG(e2.salary) FROM employees e2 WHERE e2.dept_id = e.dept_id\n);'
    },
    {
      id: 'recursive-cte', topic: 'ctes', title: 'Recursive CTE: follow a chain',
      tagline: 'A recursive CTE starts with some rows, then uses them to find the next ones, again and again, until nothing new is found. It can walk down an org chart from the boss to everyone else.',
      trap: 'If the data goes round in a circle, the query may never stop. Add a limit on the number of levels.',
      syntax: 'WITH RECURSIVE tree AS (anchor UNION ALL recursive JOIN tree) SELECT * FROM tree;',
      diagram: { kind: 'flow', items: ['Anchor (Lvl 0)', '→ Round 1', '→ Round 2', '→ 0 new rows = Stop'] },
      ds: ['hr'],
      sql: 'WITH RECURSIVE org AS (\n  SELECT emp_id, name, manager_id, 0 AS lvl FROM employees WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.emp_id, e.name, e.manager_id, o.lvl + 1\n  FROM employees e JOIN org o ON e.manager_id = o.emp_id\n)\nSELECT name, lvl FROM org ORDER BY lvl, name;'
    },

    /* ---- 7. Expressions & Types (4) ---- */
    {
      id: 'case-ladder', topic: 'expressions', title: 'CASE: if this, then that',
      tagline: 'CASE checks your conditions from top to bottom and uses the first one that is true. If none is true, it uses ELSE.',
      trap: 'Order matters. If "more than 50000" comes first, someone with 120000 stops there and never reaches "more than 100000".',
      syntax: 'CASE WHEN salary >= 120000 THEN \'Senior\' WHEN salary >= 80000 THEN \'Mid\' ELSE \'Entry\' END',
      diagram: { kind: 'flow', items: ['WHEN #1 → skip', 'WHEN #2 → HIT', 'ELSE (skipped)'] },
      ds: ['hr'],
      sql: 'SELECT name, salary,\n  CASE WHEN salary >= 120000 THEN \'High\' WHEN salary >= 80000 THEN \'Mid\' ELSE \'Base\' END AS band\nFROM employees WHERE salary IS NOT NULL;'
    },
    {
      id: 'coalesce-chain', topic: 'expressions', title: 'COALESCE: the first value that is not empty',
      tagline: 'COALESCE goes through a list from left to right and gives you the first value that is not NULL. It is handy for showing "no email" instead of a gap.',
      trap: 'An empty text (\'\') is not NULL, so COALESCE will happily return it.',
      syntax: 'COALESCE(email, \'no-email@corp.com\')',
      diagram: { kind: 'flow', items: ['NULL (skip)', '→ value ★ (wins)', '→ fallback'] },
      ds: ['hr'],
      sql: 'SELECT name, COALESCE(email, name || \'@pending.local\') AS contact\nFROM employees;'
    },
    {
      id: 'nullif-safe-div', topic: 'expressions', title: 'NULLIF: avoid dividing by zero',
      tagline: 'NULLIF(a, b) gives NULL when the two values are equal. So total / NULLIF(count, 0) gives NULL instead of an error when the count is 0.',
      trap: 'In SQLite, PostgreSQL and SQL Server, 7 / 2 gives 3, because both numbers are whole. Multiply by 1.0 to get 3.5.',
      syntax: 'total / NULLIF(count, 0)',
      diagram: { kind: 'transform', left: 'NULLIF(0, 0)', mid: '→', right: 'NULL (no crash)' },
      ds: ['shop'],
      sql: 'SELECT order_id, amount, 100.0 * amount / NULLIF(amount, 0) AS pct_check\nFROM orders LIMIT 6;'
    },
    {
      id: 'cast-types', topic: 'expressions', title: 'CAST: change the type of a value',
      tagline: 'CAST turns a value into another type, such as a text into a number or a decimal into a whole number.',
      trap: 'Do not put quotes around numbers. salary > \'80000\' compares with a text, which can give wrong results or a slow query.',
      syntax: 'CAST(amount AS INTEGER)',
      diagram: { kind: 'transform', left: '250.75 (REAL)', mid: 'CAST', right: '250 (INT)' },
      ds: ['shop'],
      sql: 'SELECT order_id, amount, CAST(amount AS INTEGER) AS whole_dollars\nFROM orders WHERE amount IS NOT NULL LIMIT 6;'
    },
    {
      id: 'select-alias-reuse', topic: 'expressions', title: 'Why a new name does not work in the same SELECT',
      tagline: 'If you write price * 2 AS total, you cannot use total in the next column of the same SELECT. All the columns are worked out together.',
      trap: 'You will see an error like "no such column: fees". Repeat the calculation, or make the name in a CTE first.',
      syntax: 'WITH base AS (SELECT consultation_fee AS fees, total_bill ...) SELECT fees, SUM(total_bill) / fees FROM base;',
      diagram: { kind: 'compare', left: { tag: 'Same SELECT: alias not visible', tone: 'red' }, right: { tag: 'CTE or repeat expr: valid', tone: 'green' } },
      ds: ['hospital'],
      sql: 'SELECT d.doctor_id, d.full_name, d.consultation_fee AS fees,\n  ROUND(SUM(a.total_bill) * 1.0 / d.consultation_fee, 2) AS bill_to_fee\nFROM admissions a\nJOIN doctors d ON d.doctor_id = a.doctor_id\nGROUP BY d.doctor_id, d.full_name, d.consultation_fee\nORDER BY fees DESC;'
    },
    {
      id: 'math-ratios', topic: 'expressions', title: 'Divide without losing the decimals',
      tagline: 'To get a ratio or a percentage, multiply by 1.0 before you divide, then use ROUND to keep two decimals.',
      trap: '1500 / 1000 gives 1, not 1.5, in SQLite, PostgreSQL and SQL Server when both numbers are whole.',
      syntax: 'ROUND(SUM(total_bill) * 1.0 / consultation_fee, 2) AS ratio',
      diagram: { kind: 'compare', left: { tag: 'int / int = 1 (truncated)', tone: 'red' }, right: { tag: 'int * 1.0 / int = 1.50', tone: 'green' } },
      ds: ['hospital'],
      sql: 'SELECT d.full_name, SUM(a.total_bill) AS billed, d.consultation_fee,\n  ROUND(SUM(a.total_bill) * 1.0 / d.consultation_fee, 2) AS bill_to_fee_ratio\nFROM admissions a\nJOIN doctors d ON d.doctor_id = a.doctor_id\nGROUP BY d.doctor_id, d.full_name, d.consultation_fee\nORDER BY bill_to_fee_ratio DESC;'
    },
    {
      id: 'string-exprs', topic: 'expressions', title: 'Work with text: UPPER, LOWER, SUBSTR',
      tagline: 'You can change capitals, cut out part of a text and join texts together. Many databases, including SQLite and PostgreSQL, use || to join them.',
      trap: 'SQL counts from 1, not 0. SUBSTR(name, 1, 3) gives the first three letters.',
      syntax: 'UPPER(name) || \' (\' || SUBSTR(hire_date, 1, 4) || \')\'',
      diagram: { kind: 'transform', left: "'Asha', '2018-03-12'", mid: 'UPPER + SUBSTR', right: "'ASHA (2018)'" },
      ds: ['hr'],
      sql: 'SELECT name,\n  UPPER(SUBSTR(name, 1, 3)) || \'-\' || CAST(emp_id AS TEXT) AS staff_code,\n  LOWER(COALESCE(email, name || \'@corp.local\')) AS clean_email\nFROM employees\nLIMIT 8;'
    },

    /* ---- 8. Date & Time (6) ---- */
    {
      id: 'date-time-funcs', topic: 'datetime', title: 'Take a date apart: year, month, weekday',
      tagline: 'These functions pull one part out of a date, such as the year or the name of the day. They are useful for grouping by month or by weekday.',
      trap: 'For a filter, WHERE order_date >= \'2025-01-01\' is usually faster than WHERE YEAR(order_date) = 2025, because it can use an index.',
      syntax: 'YEAR(order_date), QUARTER(order_date), DAYNAME(order_date), HOUR(tx_time)',
      diagram: { kind: 'transform', left: "'2025-01-17'", mid: 'YEAR / DAYNAME', right: "2025 · 'Friday'" },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date,\n  YEAR(order_date) AS yr, QUARTER(order_date) AS qtr,\n  MONTHNAME(order_date) AS mon, DAYNAME(order_date) AS wkday\nFROM orders\nORDER BY order_date ASC\nLIMIT 8;'
    },
    {
      id: 'dt-datediff', topic: 'datetime', title: 'How many days between two dates?',
      tagline: 'DATEDIFF counts the days between two dates. It knows how long each month is and which years are leap years.',
      trap: 'In SQLite, dates are stored as text. Taking one from the other only subtracts the years, so the answer is wrong.',
      syntax: 'DATEDIFF(end_date, start_date)',
      diagram: { kind: 'transform', left: '2025-01-03 .. 2025-01-08', mid: 'DATEDIFF', right: '5 days' },
      ds: ['hospital'],
      sql: 'SELECT admission_id, admit_date, discharge_date,\n  COALESCE(DATEDIFF(discharge_date, admit_date), 0) AS stay_days\nFROM admissions\nORDER BY stay_days DESC\nLIMIT 8;'
    },
    {
      id: 'dt-date-trunc', topic: 'datetime', title: 'Group dates by month',
      tagline: 'DATE_TRUNC moves every date back to the first day of its month, so all the orders of one month land in the same group.',
      trap: 'If you group by the full date, you get one row per day, not one per month.',
      syntax: 'DATE_TRUNC(\'month\', order_date) AS month_start',
      diagram: { kind: 'transform', left: '2025-01-08, 2025-01-29', mid: "DATE_TRUNC('month')", right: '2025-01-01 (1 cohort)' },
      ds: ['shop'],
      sql: 'SELECT DATE_TRUNC(\'month\', order_date) AS month_start,\n  COUNT(*) AS orders_cnt, ROUND(SUM(amount), 2) AS revenue\nFROM orders\nWHERE status = \'delivered\'\nGROUP BY DATE_TRUNC(\'month\', order_date)\nORDER BY month_start ASC;'
    },
    {
      id: 'dt-date-add-sub', topic: 'datetime', title: 'Add or take away days',
      tagline: 'DATE_ADD and DATE_SUB move a date forwards or backwards. Use them for questions like "when is it due?" or "what happened in the last 30 days?"',
      trap: 'Write dates as year-month-day, like \'2025-02-15\'. A date like \'15/02/2025\' gives NULL here.',
      syntax: 'DATE_ADD(admit_date, INTERVAL 14 DAY), DATE_SUB(\'2025-02-15\', INTERVAL 30 DAY)',
      diagram: { kind: 'flow', items: ["'2025-02-01'", '+ 14 DAY', "'2025-02-15'"] },
      ds: ['hospital'],
      sql: 'SELECT admission_id, admit_date,\n  DATE_ADD(admit_date, INTERVAL 14 DAY) AS followup_due\nFROM admissions\nWHERE admit_date >= DATE_SUB(\'2025-02-15\', INTERVAL 30 DAY)\nORDER BY admit_date DESC;'
    },
    {
      id: 'dt-timestamp-between', topic: 'datetime', title: 'Do not lose the last day',
      tagline: 'When a column has a date and a time, ask for everything before the next day: tx_time < \'2025-01-11\'. That includes all of 10 January.',
      trap: 'BETWEEN ... AND \'2025-01-10\' stops at midnight, as 10 January begins. A payment at 08:40 that day is missed.',
      syntax: 'WHERE tx_time >= \'2025-01-04\' AND tx_time < \'2025-01-11\'',
      diagram: { kind: 'compare', left: { tag: "BETWEEN '01-10' drops 08:40", tone: 'red' }, right: { tag: "< '2025-01-11' keeps full day", tone: 'green' } },
      ds: ['fintech'],
      sql: 'SELECT tx_id, tx_time, amount\nFROM transactions\nWHERE tx_time >= \'2025-01-04\' AND tx_time < \'2025-01-11\'\nORDER BY tx_time ASC;'
    },
    {
      id: 'dt-lag-gaps', topic: 'datetime', title: 'Days since the last visit',
      tagline: 'LAG finds the previous visit of the same person, and DATEDIFF counts the days between the two.',
      trap: 'Without PARTITION BY patient_id, the first visit of one patient is compared with the last visit of another.',
      syntax: 'DATEDIFF(admit_date, LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date))',
      diagram: { kind: 'flow', items: ['LAG(admit_date)', 'prev_admit', 'DATEDIFF = gap days'] },
      ds: ['hospital'],
      sql: 'WITH seq AS (\n  SELECT patient_id, admission_id, admit_date,\n    LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit\n  FROM admissions\n)\nSELECT patient_id, admission_id, prev_admit, admit_date,\n  DATEDIFF(admit_date, prev_admit) AS gap_days\nFROM seq\nWHERE prev_admit IS NOT NULL;'
    },

    /* ---- 8. Set Ops & DML (3) ---- */
    {
      id: 'union-vs-all', topic: 'setops', title: 'UNION or UNION ALL?',
      tagline: 'Both put one result under another. UNION ALL keeps every row. UNION also removes the repeated ones, which takes extra work.',
      trap: 'If you know there are no repeats, or you want to keep them, use UNION ALL.',
      syntax: 'SELECT ... UNION ALL SELECT ...;',
      diagram: { kind: 'compare', left: { tag: 'UNION: stacks + dedups', tone: 'pink' }, right: { tag: 'UNION ALL: stacks fast', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name, \'High\' AS tier FROM employees WHERE salary >= 120000\nUNION ALL\nSELECT name, \'No Dept\' AS tier FROM employees WHERE dept_id IS NULL;'
    },
    {
      id: 'intersect-except', topic: 'setops', title: 'INTERSECT and EXCEPT',
      tagline: 'INTERSECT keeps the rows that are in both results. EXCEPT keeps the rows of the first result that are not in the second.',
      trap: 'Both queries need the same number of columns, in the same order.',
      syntax: 'SELECT customer_id FROM customers EXCEPT SELECT customer_id FROM orders;',
      diagram: { kind: 'compare', left: { tag: 'INTERSECT: in A ∩ B', tone: 'blue' }, right: { tag: 'EXCEPT: in A − B', tone: 'orange' } },
      ds: ['shop'],
      sql: 'SELECT customer_id FROM customers\nEXCEPT\nSELECT customer_id FROM orders;'
    },
    {
      id: 'safe-dml', topic: 'setops', title: 'Change data safely: UPDATE and DELETE',
      tagline: 'Before you change anything, run a SELECT with the same WHERE. If it shows the right rows, change SELECT to UPDATE or DELETE.',
      trap: 'Without WHERE, UPDATE changes every row in the table, and DELETE removes them all.',
      syntax: 'UPDATE employees SET salary = salary * 1.05 WHERE dept_id = 3;',
      diagram: { kind: 'flow', items: ['1. Preview w/ SELECT', '2. Verify WHERE', '3. Run DML'] },
      ds: ['hr'],
      sql: 'UPDATE employees\nSET salary = salary + 5000\nWHERE dept_id = 3;'
    },

    /* ---- 9. Performance & Plans (3) ---- */
    {
      id: 'scan-vs-search', topic: 'performance', title: 'Full table scan or index search?',
      tagline: 'SCAN reads every row and checks each one. SEARCH uses an index, a sorted list, to jump straight to the rows that match.',
      trap: 'emp_id is quick to find because it is the primary key, which always has an index. Filter on salary instead and all 12 rows are read. You will not notice on 12 rows, but you will on 12 million.',
      syntax: 'EXPLAIN QUERY PLAN SELECT ... WHERE emp_id = 5;',
      diagram: { kind: 'compare', left: { tag: 'SCAN: reads 12 rows', tone: 'orange' }, right: { tag: 'SEARCH: reads 1 row', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT emp_id, name, salary\nFROM employees\nWHERE emp_id = 5;'
    },
    {
      id: 'sargable-where', topic: 'performance', title: 'Write filters that can use an index',
      tagline: 'An index is sorted by the column as it is stored. Put the column inside a function, such as LOWER(col), and that order no longer helps, so every row is read.',
      trap: 'WHERE SUBSTR(hire_date, 1, 4) = \'2022\' reads every row. Asking for dates from 1 January 2022 up to 1 January 2023 can use the index.',
      syntax: 'WHERE hire_date >= \'2022-01-01\' AND hire_date < \'2023-01-01\'',
      diagram: { kind: 'compare', left: { tag: 'fn(col) = x → Scan', tone: 'red' }, right: { tag: 'col >= a → Indexable', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name, hire_date\nFROM employees\nWHERE hire_date >= \'2022-01-01\' AND hire_date < \'2023-01-01\';'
    },
    {
      id: 'or-in-join-perf', topic: 'performance', title: 'Joins and sorting on big tables',
      tagline: 'A join is quick when the database can look up one matching column. An OR in the ON condition makes that harder. Sorting by a column without an index takes an extra step too.',
      trap: 'If a join with OR is slow, try writing two simple joins and putting them together with UNION. UNION also removes a pair that matched both ways.',
      syntax: 'SELECT ... JOIN b ON a.k1 = b.k1 UNION ALL SELECT ... JOIN b ON a.k2 = b.k2',
      diagram: { kind: 'flow', items: ['JOIN ... ON (a OR b)', '→ Blocks Index', '→ Split w/ UNION ALL'] },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nJOIN departments d ON e.dept_id = d.dept_id\nORDER BY e.salary DESC;'
    }
  ];

  return { TOPICS, CONCEPTS };
});
