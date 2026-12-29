/* Curated SQL Concept Atlas: 9 topics & 42 visual cue cards with runnable examples. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizConcepts = factory();
})(this, function () {
  'use strict';

  const TOPICS = [
    { id: 'foundations', title: 'Foundations', icon: 'code', tag: 'blue', desc: 'Execution order, projection, aliases, sorting & pagination.' },
    { id: 'filtering', title: 'Filtering & NULLs', icon: 'filter', tag: 'red', desc: 'WHERE, 3-valued NULL logic, IN, BETWEEN & pattern matching.' },
    { id: 'joins', title: 'Joins', icon: 'git-merge', tag: 'orange', desc: 'INNER, LEFT, RIGHT, FULL, CROSS, SELF joins & fan-out safety.' },
    { id: 'grouping', title: 'Grouping & HAVING', icon: 'grid', tag: 'purple', desc: 'Buckets, aggregates, GROUP BY rules, HAVING & ROLLUP.' },
    { id: 'windows', title: 'Window Functions', icon: 'layers', tag: 'green', desc: 'OVER(), PARTITION BY, RANK vs DENSE_RANK, LAG/LEAD & QUALIFY.' },
    { id: 'ctes', title: 'CTEs & Subqueries', icon: 'box', tag: 'blue', desc: 'WITH CTEs, recursive queries, scalar, IN, EXISTS & correlated loops.' },
    { id: 'expressions', title: 'Expressions & Types', icon: 'sparkles', tag: 'yellow', desc: 'CASE ladders, COALESCE, NULLIF, math ratios, strings & aliases.' },
    { id: 'datetime', title: 'Date & Time', icon: 'clock', tag: 'blue', desc: 'Extract parts, DATEDIFF, DATE_TRUNC, rolling windows & midnight traps.' },
    { id: 'setops', title: 'Set Ops & DML', icon: 'git-compare', tag: 'pink', desc: 'UNION vs UNION ALL, INTERSECT, EXCEPT & safe UPDATE/DELETE.' },
    { id: 'performance', title: 'Performance & Plans', icon: 'gauge', tag: 'orange', desc: 'Full scans vs index lookups, sargability & query plans.' }
  ];

  const CONCEPTS = [
    /* ---- 1. Foundations (5) ---- */
    {
      id: 'exec-order', topic: 'foundations', title: 'Written vs Execution Order',
      tagline: 'You write SELECT first, but the database starts at FROM and evaluates SELECT near the end.',
      trap: 'Trying to reference a SELECT column alias inside WHERE — the alias does not exist yet.',
      syntax: 'FROM → JOIN → WHERE → GROUP BY → HAVING → WINDOW → SELECT → ORDER BY → LIMIT',
      diagram: { kind: 'flow', items: ['FROM', 'WHERE', 'GROUP BY', 'SELECT', 'ORDER BY', 'LIMIT'] },
      ds: ['hr'],
      sql: 'SELECT name, salary\nFROM employees\nWHERE salary > 80000\nORDER BY salary DESC\nLIMIT 4;'
    },
    {
      id: 'select-alias', topic: 'foundations', title: 'SELECT & Column Aliases',
      tagline: 'SELECT picks or computes columns and assigns output names with AS.',
      trap: 'Using SELECT * in production queries slows network transfer and breaks when schemas change.',
      syntax: 'SELECT col AS friendly_name, expr AS metric FROM tbl;',
      diagram: { kind: 'transform', left: 'salary * 12', mid: 'AS', right: 'annual_pay' },
      ds: ['hr'],
      sql: 'SELECT name, salary AS monthly_ref, salary * 1.1 AS after_raise\nFROM employees\nLIMIT 5;'
    },
    {
      id: 'distinct-dedup', topic: 'foundations', title: 'SELECT DISTINCT',
      tagline: 'Removes duplicate output rows after SELECT projection — NULLs are treated as equal here.',
      trap: 'Slapping DISTINCT onto a bad JOIN hides a one-to-many fan-out bug instead of fixing the join.',
      syntax: 'SELECT DISTINCT col1, col2 FROM tbl;',
      diagram: { kind: 'compare', left: { tag: '5 rows (with dups)', tone: 'gray' }, right: { tag: '3 unique rows', tone: 'pink' } },
      ds: ['shop'],
      sql: 'SELECT DISTINCT country\nFROM customers\nORDER BY country;'
    },
    {
      id: 'order-by-sort', topic: 'foundations', title: 'ORDER BY & Multi-Key Sort',
      tagline: 'Sorts the final result by one or more columns (ASC smallest first, DESC largest first).',
      trap: 'Without ORDER BY, SQL gives zero guarantee on row order — even if rows look ordered today.',
      syntax: 'ORDER BY dept_id ASC, salary DESC',
      diagram: { kind: 'flow', items: ['Key #1: dept_id ASC', 'Tie-break #2: salary DESC'] },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, salary\nFROM employees\nORDER BY dept_id ASC, salary DESC;'
    },
    {
      id: 'limit-offset', topic: 'foundations', title: 'LIMIT & OFFSET Pagination',
      tagline: 'Slices the top N rows after sorting; OFFSET skips the first K rows.',
      trap: 'Using LIMIT without ORDER BY returns an arbitrary sample that can change across runs.',
      syntax: 'ORDER BY id LIMIT 5 OFFSET 5;',
      diagram: { kind: 'flow', items: ['Skip 3 (OFFSET)', 'Keep 4 (LIMIT)', 'Cut rest'] },
      ds: ['shop'],
      sql: 'SELECT order_id, customer_id, amount\nFROM orders\nWHERE amount IS NOT NULL\nORDER BY amount DESC\nLIMIT 4 OFFSET 2;'
    },

    /* ---- 2. Filtering & NULLs (5) ---- */
    {
      id: 'where-filter', topic: 'filtering', title: 'WHERE Row Filtering',
      tagline: 'Tests every row before grouping; only rows evaluating to TRUE survive.',
      trap: 'Putting aggregate functions like COUNT(*) inside WHERE — aggregates are not computed until GROUP BY.',
      syntax: 'WHERE status = \'delivered\' AND amount >= 100',
      diagram: { kind: 'truth', kept: 'TRUE stays', dropped: 'FALSE & NULL drop' },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date, amount, status\nFROM orders\nWHERE status = \'delivered\' AND amount >= 200;'
    },
    {
      id: 'null-three-valued', topic: 'filtering', title: '3-Valued NULL Logic (IS NULL)',
      tagline: 'NULL means unknown — comparing x = NULL or x != NULL yields UNKNOWN, never TRUE.',
      trap: 'Writing WHERE dept_id = NULL returns 0 rows even when NULL values exist. Always use IS NULL.',
      syntax: 'WHERE col IS NULL   -- or IS NOT NULL',
      diagram: { kind: 'truth', kept: 'IS NULL → TRUE', dropped: '= NULL → UNKNOWN' },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, email\nFROM employees\nWHERE email IS NULL OR dept_id IS NULL;'
    },
    {
      id: 'in-list-vs-not-in', topic: 'filtering', title: 'IN & the NOT IN NULL Trap',
      tagline: 'IN checks membership in a list; NOT IN returns 0 rows if ANY value in the subquery is NULL.',
      trap: 'x NOT IN (1, NULL) means x != 1 AND x != NULL → UNKNOWN! Prefer NOT EXISTS.',
      syntax: 'WHERE country IN (\'India\', \'USA\')',
      diagram: { kind: 'compare', left: { tag: 'NOT IN + NULL → 0 rows', tone: 'red' }, right: { tag: 'NOT EXISTS → Safe', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name\nFROM employees e\nWHERE NOT EXISTS (\n  SELECT 1 FROM employees m WHERE m.manager_id = e.emp_id\n);'
    },
    {
      id: 'between-inclusive', topic: 'filtering', title: 'BETWEEN (Inclusive Bounds)',
      tagline: 'x BETWEEN a AND b means x >= a AND x <= b — both endpoints are included.',
      trap: 'Using BETWEEN with date-only strings on timestamp columns misses rows after 00:00:00 on the end date.',
      syntax: 'WHERE amount BETWEEN 100 AND 350',
      diagram: { kind: 'flow', items: ['>= 100 (included)', '...', '<= 350 (included)'] },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date, amount\nFROM orders\nWHERE amount BETWEEN 100 AND 350\nORDER BY amount;'
    },
    {
      id: 'like-patterns', topic: 'filtering', title: 'LIKE Wildcard Matching',
      tagline: 'Matches text patterns where % matches any length and _ matches a single character.',
      trap: 'Leading wildcards like \'%corp.com\' scan the whole table because standard B-Tree indexes cannot jump inside strings.',
      syntax: 'WHERE name LIKE \'_a%\'   -- 2nd char is a',
      diagram: { kind: 'transform', left: '% = 0+ chars', mid: '|', right: '_ = 1 char' },
      ds: ['hr'],
      sql: 'SELECT name, email\nFROM employees\nWHERE name LIKE \'_a%\' OR email LIKE \'%corp.com\';'
    },

    /* ---- 3. Joins (6) ---- */
    {
      id: 'inner-join', topic: 'joins', title: 'INNER JOIN (Strict Intersection)',
      tagline: 'Keeps only row pairs that match on the ON condition; unmatched rows on either side drop.',
      trap: 'Unmatched NULL foreign keys silently vanish in an INNER JOIN — switch to LEFT JOIN if you need to keep them.',
      syntax: 'FROM a INNER JOIN b ON a.id = b.a_id',
      diagram: { kind: 'venn', joinType: 'INNER' },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nINNER JOIN departments d ON d.dept_id = e.dept_id;'
    },
    {
      id: 'left-join', topic: 'joins', title: 'LEFT JOIN & Preserving Unmatched',
      tagline: 'Keeps every left row; when the right side has no match, right columns become NULL.',
      trap: 'Filtering the right table in WHERE turns a LEFT JOIN back into an INNER JOIN! Put right-side filters in ON.',
      syntax: 'FROM a LEFT JOIN b ON a.id = b.a_id AND b.flag = 1',
      diagram: { kind: 'venn', joinType: 'LEFT' },
      ds: ['shop'],
      sql: 'SELECT c.name, o.order_id, o.status\nFROM customers c\nLEFT JOIN orders o\n  ON o.customer_id = c.customer_id\n  AND o.status = \'delivered\';'
    },
    {
      id: 'right-full-join', topic: 'joins', title: 'RIGHT & FULL OUTER JOIN',
      tagline: 'RIGHT keeps all right rows; FULL keeps unmatched rows from both left and right sides.',
      trap: 'Neglecting COALESCE() after a FULL JOIN leaves NULL keys in group or display columns.',
      syntax: 'FROM a FULL JOIN b ON a.id = b.a_id',
      diagram: { kind: 'venn', joinType: 'FULL' },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nFULL JOIN departments d ON d.dept_id = e.dept_id;'
    },
    {
      id: 'cross-join', topic: 'joins', title: 'CROSS JOIN (Cartesian Grid)',
      tagline: 'Pairs every row on the left with every row on the right (L × R combinations).',
      trap: 'Forgetting an ON clause creates an accidental Cartesian explosion (e.g. 1,000 × 1,000 = 1,000,000 rows).',
      syntax: 'FROM sizes CROSS JOIN colors',
      diagram: { kind: 'venn', joinType: 'CROSS' },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nCROSS JOIN departments d\nLIMIT 10;'
    },
    {
      id: 'self-join', topic: 'joins', title: 'Self Join (Same Table Twice)',
      tagline: 'Joins a table to itself using two aliases — ideal for org charts, hierarchies, or comparing pairs.',
      trap: 'Omitting distinct aliases causes ambiguous column errors.',
      syntax: 'FROM employees e LEFT JOIN employees mgr ON mgr.emp_id = e.manager_id',
      diagram: { kind: 'venn', joinType: 'SELF' },
      ds: ['hr'],
      sql: 'SELECT e.name AS employee, mgr.name AS manager\nFROM employees e\nLEFT JOIN employees mgr ON mgr.emp_id = e.manager_id;'
    },
    {
      id: 'join-fanout', topic: 'joins', title: 'Join Fan-Out & Pre-Aggregation',
      tagline: 'Joining a 1-to-many table duplicates left rows and inflates SUM() or COUNT() unless you aggregate first.',
      trap: 'Joining orders AND order_items together multiplies order_amount by item count — aggregate child tables in CTEs first.',
      syntax: 'WITH sub AS (SELECT k, SUM(v) FROM child GROUP BY k) SELECT ... FROM parent JOIN sub ...',
      diagram: { kind: 'compare', left: { tag: 'Join then SUM → Inflated', tone: 'red' }, right: { tag: 'CTE SUM then Join → Exact', tone: 'green' } },
      ds: ['shop'],
      sql: 'WITH order_totals AS (\n  SELECT customer_id, SUM(amount) AS total_spent\n  FROM orders GROUP BY customer_id\n)\nSELECT c.name, COALESCE(ot.total_spent, 0) AS total_spent\nFROM customers c\nLEFT JOIN order_totals ot ON ot.customer_id = c.customer_id;'
    },

    /* ---- 4. Grouping & HAVING (5) ---- */
    {
      id: 'group-by-buckets', topic: 'grouping', title: 'GROUP BY Collapses Rows',
      tagline: 'Groups rows with identical key values into buckets and squashes each bucket into 1 summary row.',
      trap: 'Selecting a non-grouped column (like name) without an aggregate is invalid in strict SQL.',
      syntax: 'SELECT dept_id, COUNT(*) FROM employees GROUP BY dept_id;',
      diagram: { kind: 'compare', left: { tag: '12 raw rows', tone: 'gray' }, right: { tag: '5 group rows', tone: 'purple' } },
      ds: ['hr'],
      sql: 'SELECT dept_id, COUNT(*) AS headcount, ROUND(AVG(salary), 0) AS avg_sal\nFROM employees\nGROUP BY dept_id;'
    },
    {
      id: 'count-star-vs-col', topic: 'grouping', title: 'COUNT(*) vs COUNT(col) vs DISTINCT',
      tagline: 'COUNT(*) counts all rows; COUNT(col) skips NULLs; COUNT(DISTINCT col) counts unique non-NULL values.',
      trap: 'Using COUNT(email) when you wanted total headcount undercounts rows missing an email.',
      syntax: 'SELECT COUNT(*) AS rows, COUNT(email) AS has_email FROM employees;',
      diagram: { kind: 'flow', items: ['COUNT(*) = all rows', 'COUNT(col) skips NULL', 'AVG skips NULL'] },
      ds: ['hr'],
      sql: 'SELECT COUNT(*) AS total_staff, COUNT(email) AS with_email, COUNT(DISTINCT dept_id) AS depts\nFROM employees;'
    },
    {
      id: 'having-vs-where', topic: 'grouping', title: 'HAVING Filters Groups After Aggregation',
      tagline: 'WHERE filters individual raw rows before grouping; HAVING filters collapsed groups after aggregates exist.',
      trap: 'Putting non-aggregate filters like country = \'India\' in HAVING works slowly because all rows get grouped first.',
      syntax: 'GROUP BY customer_id HAVING COUNT(*) >= 2;',
      diagram: { kind: 'flow', items: ['WHERE (raw rows)', 'GROUP BY + AGG', 'HAVING (groups)'] },
      ds: ['shop'],
      sql: 'SELECT customer_id, COUNT(*) AS order_cnt, SUM(amount) AS total\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 2;'
    },
    {
      id: 'conditional-agg', topic: 'grouping', title: 'Conditional Aggregation (CASE / FILTER)',
      tagline: 'Count or sum subsets inside a single GROUP BY pass using SUM(CASE WHEN ... END) or FILTER (WHERE ...).',
      trap: 'Forgetting ELSE 0 or using COUNT(CASE ... ELSE 0 END) — remember COUNT(0) still counts 1! Use NULL for false branches in COUNT.',
      syntax: 'COUNT(*) FILTER (WHERE status = \'delivered\')',
      diagram: { kind: 'transform', left: 'Rows in group', mid: 'FILTER', right: 'Subset metric' },
      ds: ['shop'],
      sql: 'SELECT customer_id,\n  COUNT(*) AS total_orders,\n  SUM(CASE WHEN status = \'delivered\' THEN 1 ELSE 0 END) AS delivered_cnt\nFROM orders\nGROUP BY customer_id;'
    },
    {
      id: 'rollup-cube', topic: 'grouping', title: 'GROUP BY ROLLUP & Subtotals',
      tagline: 'ROLLUP automatically adds hierarchical subtotal rows and a grand total row (with NULL placeholders).',
      trap: 'Do not confuse ROLLUP NULL placeholders with real missing data — use COALESCE(col, \'Total\').',
      syntax: 'GROUP BY ROLLUP(country, status)',
      diagram: { kind: 'flow', items: ['(country, status)', '(country, NULL)', '(NULL, NULL) Grand Total'] },
      ds: ['shop'],
      sql: 'SELECT c.country, o.status, COUNT(*) AS orders_cnt\nFROM orders o\nJOIN customers c ON c.customer_id = o.customer_id\nGROUP BY ROLLUP(c.country, o.status);'
    },

    /* ---- 5. Window Functions (6) ---- */
    {
      id: 'over-no-collapse', topic: 'windows', title: 'OVER(): Keep Every Row',
      tagline: 'Window functions compute group or ranked metrics across related rows WITHOUT collapsing the table.',
      trap: 'Confusing GROUP BY (shrinks rows) with PARTITION BY (keeps every row and attaches window output).',
      syntax: 'AVG(salary) OVER (PARTITION BY dept_id)',
      diagram: { kind: 'compare', left: { tag: 'GROUP BY: 12 → 5 rows', tone: 'purple' }, right: { tag: 'OVER(): 12 → 12 rows', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, salary, ROUND(AVG(salary) OVER (PARTITION BY dept_id), 0) AS dept_avg\nFROM employees\nWHERE dept_id IS NOT NULL;'
    },
    {
      id: 'rank-comparison', topic: 'windows', title: 'ROW_NUMBER vs RANK vs DENSE_RANK',
      tagline: 'On ties: ROW_NUMBER assigns 1,2,3; RANK ties & skips (1,1,3); DENSE_RANK ties with no gap (1,1,2).',
      trap: 'Filtering ROW_NUMBER() = 1 silently picks an arbitrary tie winner when two rows have the exact same value.',
      syntax: 'RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)',
      diagram: { kind: 'flow', items: ['120k: RN 1 · R 1 · DR 1', '120k: RN 2 · R 1 · DR 1', '90k: RN 3 · R 3 · DR 2'] },
      ds: ['hr'],
      sql: 'SELECT name, dept_id, salary,\n  ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rn,\n  RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk,\n  DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS drnk\nFROM employees WHERE dept_id IS NOT NULL;'
    },
    {
      id: 'lag-lead', topic: 'windows', title: 'LAG & LEAD (Previous / Next Row)',
      tagline: 'Reads values from a previous (LAG) or following (LEAD) row in the same sorted partition — no self-join needed.',
      trap: 'Omitting ORDER BY inside OVER() makes LAG/LEAD unpredictable; provide a 3rd arg as NULL fallback.',
      syntax: 'LAG(amount, 1, 0) OVER (PARTITION BY customer_id ORDER BY order_date)',
      diagram: { kind: 'flow', items: ['Prev Row ← LAG', 'Current Row', 'LEAD → Next Row'] },
      ds: ['shop'],
      sql: 'SELECT customer_id, order_date, amount,\n  LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS prev_order\nFROM orders\nWHERE customer_id IN (1, 2);'
    },
    {
      id: 'running-total-frame', topic: 'windows', title: 'Running Totals & Window Frames',
      tagline: 'ROWS BETWEEN controls the sliding slice of rows included in each row\'s window calculation.',
      trap: 'Default RANGE frame groups peer ties together; use ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW for row-by-row running totals.',
      syntax: 'SUM(amount) OVER (ORDER BY order_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)',
      diagram: { kind: 'flow', items: ['2 Preceding', '1 Preceding', 'Current Row', '→ Rolling Sum'] },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date, amount,\n  SUM(amount) OVER (ORDER BY order_date, order_id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS rolling_3\nFROM orders\nWHERE amount IS NOT NULL;'
    },
    {
      id: 'ntile-buckets', topic: 'windows', title: 'NTILE(n) Quantile Buckets',
      tagline: 'Divides ordered rows into N roughly equal-sized numbered buckets (e.g. quartiles with NTILE(4)).',
      trap: 'NTILE splits by row count, not value gaps — tied values can land in adjacent buckets.',
      syntax: 'NTILE(4) OVER (ORDER BY salary DESC)',
      diagram: { kind: 'flow', items: ['Q1 (Top 25%)', 'Q2', 'Q3', 'Q4 (Bottom 25%)'] },
      ds: ['hr'],
      sql: 'SELECT name, salary, NTILE(4) OVER (ORDER BY salary DESC) AS quartile\nFROM employees\nWHERE salary IS NOT NULL;'
    },
    {
      id: 'qualify-filter', topic: 'windows', title: 'QUALIFY (Filter After Windows)',
      tagline: 'QUALIFY filters rows right after window functions run — avoiding a boilerplate CTE or subquery wrapper.',
      trap: 'Supported natively in Snowflake, BigQuery & DuckDB; classic PostgreSQL/MySQL still require a CTE + WHERE.',
      syntax: 'SELECT ... RANK() OVER (...) AS rnk FROM tbl QUALIFY rnk = 1;',
      diagram: { kind: 'flow', items: ['WHERE (raw)', 'HAVING (groups)', 'QUALIFY (windows)'] },
      ds: ['web'],
      sql: 'WITH counts AS (\n  SELECT u.country, p.page_url, COUNT(*) AS cnt\n  FROM page_views p JOIN users u ON u.user_id = p.user_id\n  GROUP BY u.country, p.page_url\n)\nSELECT country, page_url, cnt, RANK() OVER (PARTITION BY country ORDER BY cnt DESC) AS rnk\nFROM counts QUALIFY rnk = 1;'
    },

    /* ---- 6. CTEs & Subqueries (5) ---- */
    {
      id: 'cte-with', topic: 'ctes', title: 'CTEs (WITH Temporary Tables)',
      tagline: 'Names intermediate query steps at the top of your query so complex pipelines read cleanly top-to-bottom.',
      trap: 'Leaving an unused CTE in WITH clutters the query; chain multiple CTEs with commas, never repeat WITH.',
      syntax: 'WITH step1 AS (...), step2 AS (SELECT ... FROM step1) SELECT ... FROM step2;',
      diagram: { kind: 'flow', items: ['CTE 1 (temp)', '→ CTE 2 (temp)', '→ Main SELECT'] },
      ds: ['shop'],
      sql: 'WITH delivered AS (\n  SELECT customer_id, SUM(amount) AS spent\n  FROM orders WHERE status = \'delivered\' GROUP BY customer_id\n)\nSELECT c.name, d.spent\nFROM delivered d JOIN customers c ON c.customer_id = d.customer_id\nORDER BY d.spent DESC;'
    },
    {
      id: 'from-subquery', topic: 'ctes', title: 'Derived Tables (Subquery in FROM)',
      tagline: 'Runs an inner SELECT first and feeds its result into the outer FROM or JOIN like an inline table.',
      trap: 'PostgreSQL & MySQL reject FROM subqueries without an alias — always add AS t.',
      syntax: 'SELECT * FROM (SELECT dept_id, MAX(salary) AS top FROM employees GROUP BY dept_id) AS t;',
      diagram: { kind: 'transform', left: 'Inner SELECT', mid: 'AS t', right: 'Outer FROM' },
      ds: ['hr'],
      sql: 'SELECT t.dept_id, t.top_salary\nFROM (\n  SELECT dept_id, MAX(salary) AS top_salary\n  FROM employees WHERE dept_id IS NOT NULL GROUP BY dept_id\n) AS t\nORDER BY t.top_salary DESC;'
    },
    {
      id: 'exists-semi-join', topic: 'ctes', title: 'EXISTS (Fast Semi-Join Check)',
      tagline: 'Returns TRUE as soon as the inner subquery finds at least 1 matching row — safe against NULLs and fan-out.',
      trap: 'Using JOIN when you only need existence checks duplicates outer rows.',
      syntax: 'WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)',
      diagram: { kind: 'compare', left: { tag: '1+ inner rows → TRUE', tone: 'green' }, right: { tag: '0 rows → FALSE', tone: 'gray' } },
      ds: ['shop'],
      sql: 'SELECT c.name, c.country\nFROM customers c\nWHERE EXISTS (\n  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.amount > 400\n);'
    },
    {
      id: 'correlated-subquery', topic: 'ctes', title: 'Correlated Subquery Loop',
      tagline: 'References an outer table column inside the subquery, so it logically re-evaluates once per outer row.',
      trap: 'On massive tables, correlated scalar subqueries in SELECT can be slower than a single grouped CTE + JOIN.',
      syntax: 'WHERE e.salary > (SELECT AVG(e2.salary) FROM employees e2 WHERE e2.dept_id = e.dept_id)',
      diagram: { kind: 'flow', items: ['Outer Row #i', '→ Run inner w/ outer.key', '→ Compare value'] },
      ds: ['hr'],
      sql: 'SELECT e.name, e.dept_id, e.salary\nFROM employees e\nWHERE e.salary > (\n  SELECT AVG(e2.salary) FROM employees e2 WHERE e2.dept_id = e.dept_id\n);'
    },
    {
      id: 'recursive-cte', topic: 'ctes', title: 'Recursive CTEs (Hierarchies)',
      tagline: 'Starts with an Anchor SELECT (Round 0) and loops the Recursive member until a round adds 0 new rows.',
      trap: 'Omitting a termination filter or cycle guard can hit max recursion depth on cyclic graphs.',
      syntax: 'WITH RECURSIVE tree AS (anchor UNION ALL recursive JOIN tree) SELECT * FROM tree;',
      diagram: { kind: 'flow', items: ['Anchor (Lvl 0)', '→ Round 1', '→ Round 2', '→ 0 new rows = Stop'] },
      ds: ['hr'],
      sql: 'WITH RECURSIVE org AS (\n  SELECT emp_id, name, manager_id, 0 AS lvl FROM employees WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.emp_id, e.name, e.manager_id, o.lvl + 1\n  FROM employees e JOIN org o ON e.manager_id = o.emp_id\n)\nSELECT name, lvl FROM org ORDER BY lvl, name;'
    },

    /* ---- 7. Expressions & Types (4) ---- */
    {
      id: 'case-ladder', topic: 'expressions', title: 'CASE Decision Ladder',
      tagline: 'Evaluates WHEN branches top-to-bottom per row and returns the first TRUE branch (or ELSE / NULL).',
      trap: 'Putting a broader condition first shadows narrower branches below it (e.g. > 50000 before > 100000).',
      syntax: 'CASE WHEN salary >= 120000 THEN \'Senior\' WHEN salary >= 80000 THEN \'Mid\' ELSE \'Entry\' END',
      diagram: { kind: 'flow', items: ['WHEN #1 → skip', 'WHEN #2 → HIT', 'ELSE (skipped)'] },
      ds: ['hr'],
      sql: 'SELECT name, salary,\n  CASE WHEN salary >= 120000 THEN \'High\' WHEN salary >= 80000 THEN \'Mid\' ELSE \'Base\' END AS band\nFROM employees WHERE salary IS NOT NULL;'
    },
    {
      id: 'coalesce-chain', topic: 'expressions', title: 'COALESCE Fallback Chain',
      tagline: 'Scans arguments left-to-right and returns the very first non-NULL value.',
      trap: 'COALESCE checks for NULL only — an empty string \'\' is NOT NULL and stops the chain.',
      syntax: 'COALESCE(email, \'no-email@corp.com\')',
      diagram: { kind: 'flow', items: ['NULL (skip)', '→ value ★ (wins)', '→ fallback'] },
      ds: ['hr'],
      sql: 'SELECT name, COALESCE(email, name || \'@pending.local\') AS contact\nFROM employees;'
    },
    {
      id: 'nullif-safe-div', topic: 'expressions', title: 'NULLIF & Safe Division',
      tagline: 'NULLIF(a, b) returns NULL when a = b — turning division-by-zero crashes into harmless NULLs.',
      trap: 'Dividing integers (7 / 2) truncates to 3 in SQLite, Postgres & SQL Server — multiply by 1.0 first!',
      syntax: 'total / NULLIF(count, 0)',
      diagram: { kind: 'transform', left: 'NULLIF(0, 0)', mid: '→', right: 'NULL (no crash)' },
      ds: ['shop'],
      sql: 'SELECT order_id, amount, 100.0 * amount / NULLIF(amount, 0) AS pct_check\nFROM orders LIMIT 6;'
    },
    {
      id: 'cast-types', topic: 'expressions', title: 'CAST & Implicit Type Traps',
      tagline: 'Explicitly converts values between INTEGER, REAL, and TEXT rather than relying on implicit coercion.',
      trap: 'Comparing numeric columns to quoted strings like salary > \'80000\' forces coercion and can bypass indexes.',
      syntax: 'CAST(amount AS INTEGER)',
      diagram: { kind: 'transform', left: '250.75 (REAL)', mid: 'CAST', right: '250 (INT)' },
      ds: ['shop'],
      sql: 'SELECT order_id, amount, CAST(amount AS INTEGER) AS whole_dollars\nFROM orders WHERE amount IS NOT NULL LIMIT 6;'
    },
    {
      id: 'select-alias-reuse', topic: 'expressions', title: 'Why You Cannot Reuse a SELECT Alias in the Same SELECT',
      tagline: 'Expressions inside the same SELECT list are evaluated simultaneously, so one column alias cannot be read by its sibling expression.',
      trap: 'Writing SELECT d.consultation_fee AS fees, SUM(total_bill) / fees fails with "no such column: fees" — repeat d.consultation_fee or define fees in a CTE first.',
      syntax: 'WITH base AS (SELECT consultation_fee AS fees, total_bill ...) SELECT fees, SUM(total_bill) / fees FROM base;',
      diagram: { kind: 'compare', left: { tag: 'Same SELECT: alias not visible', tone: 'red' }, right: { tag: 'CTE or repeat expr: valid', tone: 'green' } },
      ds: ['hospital'],
      sql: 'SELECT d.doctor_id, d.full_name, d.consultation_fee AS fees,\n  ROUND(SUM(a.total_bill) * 1.0 / d.consultation_fee, 2) AS bill_to_fee\nFROM admissions a\nJOIN doctors d ON d.doctor_id = a.doctor_id\nGROUP BY d.doctor_id, d.full_name, d.consultation_fee\nORDER BY fees DESC;'
    },
    {
      id: 'math-ratios', topic: 'expressions', title: 'Arithmetic, Ratios & Float Division',
      tagline: 'Compute column ratios and percentages cleanly using * 1.0 or CAST and ROUND(..., 2).',
      trap: 'In SQLite, Postgres, and SQL Server, dividing two integers (1500 / 1000) returns 1 instead of 1.5 unless promoted with 1.0.',
      syntax: 'ROUND(SUM(total_bill) * 1.0 / consultation_fee, 2) AS ratio',
      diagram: { kind: 'compare', left: { tag: 'int / int = 1 (truncated)', tone: 'red' }, right: { tag: 'int * 1.0 / int = 1.50', tone: 'green' } },
      ds: ['hospital'],
      sql: 'SELECT d.full_name, SUM(a.total_bill) AS billed, d.consultation_fee,\n  ROUND(SUM(a.total_bill) * 1.0 / d.consultation_fee, 2) AS bill_to_fee_ratio\nFROM admissions a\nJOIN doctors d ON d.doctor_id = a.doctor_id\nGROUP BY d.doctor_id, d.full_name, d.consultation_fee\nORDER BY bill_to_fee_ratio DESC;'
    },
    {
      id: 'string-exprs', topic: 'expressions', title: 'String Expressions: UPPER, LOWER, SUBSTR & Concat',
      tagline: 'Normalize casing, slice substrings, and format readable labels with CONCAT() or ||.',
      trap: 'SUBSTR(str, start, len) is 1-indexed in SQL — position 1 is the first character, not 0.',
      syntax: 'UPPER(name) || \' (\' || SUBSTR(hire_date, 1, 4) || \')\'',
      diagram: { kind: 'transform', left: "'Asha', '2018-03-12'", mid: 'UPPER + SUBSTR', right: "'ASHA (2018)'" },
      ds: ['hr'],
      sql: 'SELECT name,\n  UPPER(SUBSTR(name, 1, 3)) || \'-\' || CAST(emp_id AS TEXT) AS staff_code,\n  LOWER(COALESCE(email, name || \'@corp.local\')) AS clean_email\nFROM employees\nLIMIT 8;'
    },

    /* ---- 8. Date & Time (6) ---- */
    {
      id: 'date-time-funcs', topic: 'datetime', title: 'Extract Parts: YEAR, MONTH, QUARTER, DAYNAME & HOUR',
      tagline: 'Pull numeric or text calendar components from DATE and DATETIME strings for reporting & grouping.',
      trap: 'Applying YEAR(col) or MONTH(col) in WHERE prevents index seeks — prefer range comparisons like >= \'2025-01-01\'.',
      syntax: 'YEAR(order_date), QUARTER(order_date), DAYNAME(order_date), HOUR(tx_time)',
      diagram: { kind: 'transform', left: "'2025-01-17'", mid: 'YEAR / DAYNAME', right: "2025 · 'Friday'" },
      ds: ['shop'],
      sql: 'SELECT order_id, order_date,\n  YEAR(order_date) AS yr, QUARTER(order_date) AS qtr,\n  MONTHNAME(order_date) AS mon, DAYNAME(order_date) AS wkday\nFROM orders\nORDER BY order_date ASC\nLIMIT 8;'
    },
    {
      id: 'dt-datediff', topic: 'datetime', title: 'Calendar Intervals: DATEDIFF vs String Subtraction',
      tagline: 'Measure exact elapsed days between two dates safely across month and year boundaries.',
      trap: 'Subtracting TEXT dates (discharge_date - admit_date) only subtracts the leading 4-digit years and gives wrong results!',
      syntax: 'DATEDIFF(end_date, start_date)',
      diagram: { kind: 'transform', left: '2025-01-03 .. 2025-01-08', mid: 'DATEDIFF', right: '5 days' },
      ds: ['hospital'],
      sql: 'SELECT admission_id, admit_date, discharge_date,\n  COALESCE(DATEDIFF(discharge_date, admit_date), 0) AS stay_days\nFROM admissions\nORDER BY stay_days DESC\nLIMIT 8;'
    },
    {
      id: 'dt-date-trunc', topic: 'datetime', title: 'Time Bucketing: DATE_TRUNC & DATE_FORMAT',
      tagline: 'Snap timestamps down to the start of a week, month, or quarter so GROUP BY creates clean time-series cohorts.',
      trap: 'Grouping by raw order_date keeps separate buckets per day instead of collapsing the whole month.',
      syntax: 'DATE_TRUNC(\'month\', order_date) AS month_start',
      diagram: { kind: 'transform', left: '2025-01-08, 2025-01-29', mid: "DATE_TRUNC('month')", right: '2025-01-01 (1 cohort)' },
      ds: ['shop'],
      sql: 'SELECT DATE_TRUNC(\'month\', order_date) AS month_start,\n  COUNT(*) AS orders_cnt, ROUND(SUM(amount), 2) AS revenue\nFROM orders\nWHERE status = \'delivered\'\nGROUP BY DATE_TRUNC(\'month\', order_date)\nORDER BY month_start ASC;'
    },
    {
      id: 'dt-date-add-sub', topic: 'datetime', title: 'Rolling Windows: DATE_ADD & DATE_SUB',
      tagline: 'Shift a date forward or backward by DAY, WEEK, MONTH, or YEAR to compute due dates or N-day filters.',
      trap: 'Passing non-ISO strings like \'15/02/2025\' returns NULL — always store dates in ISO YYYY-MM-DD format.',
      syntax: 'DATE_ADD(admit_date, INTERVAL 14 DAY), DATE_SUB(\'2025-02-15\', INTERVAL 30 DAY)',
      diagram: { kind: 'flow', items: ["'2025-02-01'", '+ 14 DAY', "'2025-02-15'"] },
      ds: ['hospital'],
      sql: 'SELECT admission_id, admit_date,\n  DATE_ADD(admit_date, INTERVAL 14 DAY) AS followup_due\nFROM admissions\nWHERE admit_date >= DATE_SUB(\'2025-02-15\', INTERVAL 30 DAY)\nORDER BY admit_date DESC;'
    },
    {
      id: 'dt-timestamp-between', topic: 'datetime', title: 'Timestamp Midnight Trap: BETWEEN vs < Next Day',
      tagline: 'Include the full final day of a timestamp column by using an exclusive < next-midnight upper bound.',
      trap: 'BETWEEN \'2025-01-04\' AND \'2025-01-10\' treats the end as 00:00:00 and silently drops transactions at 2025-01-10 08:40:00!',
      syntax: 'WHERE tx_time >= \'2025-01-04\' AND tx_time < \'2025-01-11\'',
      diagram: { kind: 'compare', left: { tag: "BETWEEN '01-10' drops 08:40", tone: 'red' }, right: { tag: "< '2025-01-11' keeps full day", tone: 'green' } },
      ds: ['fintech'],
      sql: 'SELECT tx_id, tx_time, amount\nFROM transactions\nWHERE tx_time >= \'2025-01-04\' AND tx_time < \'2025-01-11\'\nORDER BY tx_time ASC;'
    },
    {
      id: 'dt-lag-gaps', topic: 'datetime', title: 'Time Gaps Between Events: LAG + DATEDIFF',
      tagline: 'Pair LAG(date) OVER (PARTITION BY entity ORDER BY date) with DATEDIFF() to measure days between repeat visits.',
      trap: 'Forgetting PARTITION BY entity compares the first visit of patient B against the last visit of patient A!',
      syntax: 'DATEDIFF(admit_date, LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date))',
      diagram: { kind: 'flow', items: ['LAG(admit_date)', 'prev_admit', 'DATEDIFF = gap days'] },
      ds: ['hospital'],
      sql: 'WITH seq AS (\n  SELECT patient_id, admission_id, admit_date,\n    LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit\n  FROM admissions\n)\nSELECT patient_id, admission_id, prev_admit, admit_date,\n  DATEDIFF(admit_date, prev_admit) AS gap_days\nFROM seq\nWHERE prev_admit IS NOT NULL;'
    },

    /* ---- 8. Set Ops & DML (3) ---- */
    {
      id: 'union-vs-all', topic: 'setops', title: 'UNION vs UNION ALL',
      tagline: 'UNION ALL stacks query results fast; UNION sorts/hashes everything to eliminate duplicate rows.',
      trap: 'Using UNION out of habit wastes sort/dedup work when both branches are already disjoint.',
      syntax: 'SELECT ... UNION ALL SELECT ...;',
      diagram: { kind: 'compare', left: { tag: 'UNION: stacks + dedups', tone: 'pink' }, right: { tag: 'UNION ALL: stacks fast', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name, \'High\' AS tier FROM employees WHERE salary >= 120000\nUNION ALL\nSELECT name, \'No Dept\' AS tier FROM employees WHERE dept_id IS NULL;'
    },
    {
      id: 'intersect-except', topic: 'setops', title: 'INTERSECT & EXCEPT (MINUS)',
      tagline: 'INTERSECT returns rows present in BOTH queries; EXCEPT returns rows in Query A not in Query B.',
      trap: 'Both queries must return the exact same number of columns in matching order.',
      syntax: 'SELECT customer_id FROM customers EXCEPT SELECT customer_id FROM orders;',
      diagram: { kind: 'compare', left: { tag: 'INTERSECT: in A ∩ B', tone: 'blue' }, right: { tag: 'EXCEPT: in A − B', tone: 'orange' } },
      ds: ['shop'],
      sql: 'SELECT customer_id FROM customers\nEXCEPT\nSELECT customer_id FROM orders;'
    },
    {
      id: 'safe-dml', topic: 'setops', title: 'Safe UPDATE & DELETE (WHERE First)',
      tagline: 'Always test your WHERE clause with a SELECT before running UPDATE or DELETE to verify affected rows.',
      trap: 'Running UPDATE or DELETE without a WHERE clause modifies or wipes every single row in the table.',
      syntax: 'UPDATE employees SET salary = salary * 1.05 WHERE dept_id = 3;',
      diagram: { kind: 'flow', items: ['1. Preview w/ SELECT', '2. Verify WHERE', '3. Run DML'] },
      ds: ['hr'],
      sql: 'UPDATE employees\nSET salary = salary + 5000\nWHERE dept_id = 3;'
    },

    /* ---- 9. Performance & Plans (3) ---- */
    {
      id: 'scan-vs-search', topic: 'performance', title: 'Full Table Scan vs Index Search',
      tagline: 'SCAN reads every row and checks each one. SEARCH uses an index, a sorted list, to jump straight to the rows that match.',
      trap: 'emp_id is quick to find because it is the primary key, which always has an index. Filter on salary instead and all 12 rows are read. You will not notice on 12 rows, but you will on 12 million.',
      syntax: 'EXPLAIN QUERY PLAN SELECT ... WHERE emp_id = 5;',
      diagram: { kind: 'compare', left: { tag: 'SCAN: reads 12 rows', tone: 'orange' }, right: { tag: 'SEARCH: reads 1 row', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT emp_id, name, salary\nFROM employees\nWHERE emp_id = 5;'
    },
    {
      id: 'sargable-where', topic: 'performance', title: 'Sargable Filters (Keep Columns Bare)',
      tagline: 'An index is sorted by the column as it is stored. Put the column inside a function, such as LOWER(col), and that order no longer helps, so every row is read.',
      trap: 'WHERE SUBSTR(hire_date, 1, 4) = \'2022\' forces a full scan; use >= \'2022-01-01\' AND < \'2023-01-01\'.',
      syntax: 'WHERE hire_date >= \'2022-01-01\' AND hire_date < \'2023-01-01\'',
      diagram: { kind: 'compare', left: { tag: 'fn(col) = x → Scan', tone: 'red' }, right: { tag: 'col >= a → Indexable', tone: 'green' } },
      ds: ['hr'],
      sql: 'SELECT name, hire_date\nFROM employees\nWHERE hire_date >= \'2022-01-01\' AND hire_date < \'2023-01-01\';'
    },
    {
      id: 'or-in-join-perf', topic: 'performance', title: 'OR in JOIN & Temp B-Tree Sorts',
      tagline: 'OR inside JOIN ... ON blocks hash/index joins; ORDER BY on unindexed expressions builds a Temp B-Tree.',
      trap: 'JOIN ... ON a.k1 = b.k1 OR a.k2 = b.k2 often scales quadratically; split into two UNION ALL branches.',
      syntax: 'SELECT ... JOIN b ON a.k1 = b.k1 UNION ALL SELECT ... JOIN b ON a.k2 = b.k2',
      diagram: { kind: 'flow', items: ['JOIN ... ON (a OR b)', '→ Blocks Index', '→ Split w/ UNION ALL'] },
      ds: ['hr'],
      sql: 'SELECT e.name, d.dept_name\nFROM employees e\nJOIN departments d ON e.dept_id = d.dept_id\nORDER BY e.salary DESC;'
    }
  ];

  return { TOPICS, CONCEPTS };
});
