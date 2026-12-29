/* 260 Hands-on SQL Challenges & Bug Hunts with isolated SQLite grading. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./challenges-pack.js'));
  else root.VizChallengesData = factory(root.VizChallengesPack);
})(this, function (pack) {
  'use strict';

  const BASE_CHALLENGES = [
    /* ---- Foundations (3) ---- */
    {
      id: 'f-top-earners', track: 'Foundations', difficulty: 'Easy',
      title: 'Top 3 Highest-Paid Employees', ds: ['hr'],
      goal: 'Return the name and salary of the 3 highest-paid employees, ordered from highest to lowest salary.',
      starter: '-- Return columns: name, salary\nSELECT \nFROM employees\n',
      hints: ['Filter/sort by salary DESC before applying LIMIT 3.', 'Columns needed: name, salary.'],
      solution: 'SELECT name, salary\nFROM employees\nORDER BY salary DESC\nLIMIT 3;',
      orderMatters: true
    },
    {
      id: 'f-missing-email', track: 'Foundations', difficulty: 'Easy',
      title: 'Find Staff Missing Email Addresses', ds: ['hr'],
      goal: 'Find the name of every employee whose email is missing (NULL).',
      starter: '-- Find rows where email is NULL\nSELECT name\nFROM employees\n',
      hints: ['Do NOT use = NULL — it evaluates to UNKNOWN.', 'Use WHERE email IS NULL.'],
      solution: 'SELECT name\nFROM employees\nWHERE email IS NULL;',
      orderMatters: false
    },
    {
      id: 'f-unique-countries', track: 'Foundations', difficulty: 'Easy',
      title: 'Unique Customer Countries (Sorted)', ds: ['shop'],
      goal: 'List each distinct customer country alphabetically (column: country).',
      starter: 'SELECT \nFROM customers\n',
      hints: ['Use SELECT DISTINCT country.', 'Add ORDER BY country ASC at the end.'],
      solution: 'SELECT DISTINCT country\nFROM customers\nORDER BY country ASC;',
      orderMatters: true
    },

    /* ---- Joins (3) ---- */
    {
      id: 'j-emp-dept', track: 'Joins', difficulty: 'Easy',
      title: 'Employees With Their Department Name', ds: ['hr'],
      goal: 'Return e.name and d.dept_name for every employee who belongs to a department (use an INNER JOIN).',
      starter: 'SELECT e.name, d.dept_name\nFROM employees e\n',
      hints: ['Join departments d ON d.dept_id = e.dept_id.', 'INNER JOIN automatically excludes Jay (dept_id IS NULL).'],
      solution: 'SELECT e.name, d.dept_name\nFROM employees e\nINNER JOIN departments d ON d.dept_id = e.dept_id;',
      orderMatters: false
    },
    {
      id: 'j-no-orders', track: 'Joins', difficulty: 'Medium',
      title: 'Customers With Zero Orders', ds: ['shop'],
      goal: 'Find the name of every customer who has never placed an order (anti-join).',
      starter: 'SELECT c.name\nFROM customers c\n',
      hints: ['Use LEFT JOIN orders o ON o.customer_id = c.customer_id.', 'Filter WHERE o.order_id IS NULL to keep unmatched customers.'],
      solution: 'SELECT c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE o.order_id IS NULL;',
      orderMatters: false
    },
    {
      id: 'j-self-mgr', track: 'Joins', difficulty: 'Medium',
      title: 'Employee → Manager Directory', ds: ['hr'],
      goal: 'List every employee\'s name alongside their manager\'s name (keep employees with no manager as NULL). Columns: employee, manager.',
      starter: 'SELECT e.name AS employee, m.name AS manager\nFROM employees e\n',
      hints: ['Join employees m onto employees e using LEFT JOIN.', 'Match ON m.emp_id = e.manager_id.'],
      solution: 'SELECT e.name AS employee, m.name AS manager\nFROM employees e\nLEFT JOIN employees m ON m.emp_id = e.manager_id;',
      orderMatters: false
    },

    /* ---- Grouping (3) ---- */
    {
      id: 'g-dept-headcount', track: 'Grouping', difficulty: 'Easy',
      title: 'Department Headcount (Active Depts Only)', ds: ['hr'],
      goal: 'Count how many employees are in each non-NULL dept_id. Return dept_id and cnt ordered by cnt DESC, dept_id ASC.',
      starter: 'SELECT dept_id, COUNT(*) AS cnt\nFROM employees\n',
      hints: ['Exclude dept_id IS NULL in WHERE before grouping.', 'GROUP BY dept_id and ORDER BY cnt DESC, dept_id ASC.'],
      solution: 'SELECT dept_id, COUNT(*) AS cnt\nFROM employees\nWHERE dept_id IS NOT NULL\nGROUP BY dept_id\nORDER BY cnt DESC, dept_id ASC;',
      orderMatters: true
    },
    {
      id: 'g-repeat-buyers', track: 'Grouping', difficulty: 'Medium',
      title: 'Repeat Delivered Buyers', ds: ['shop'],
      goal: 'Return customer_id and total_spent for customers who have at least 2 delivered orders (SUM(amount) > 200).',
      starter: 'SELECT customer_id, SUM(amount) AS total_spent\nFROM orders\n',
      hints: ['Filter WHERE status = \'delivered\' before grouping.', 'Use GROUP BY customer_id HAVING COUNT(*) >= 2 AND SUM(amount) > 200.'],
      solution: 'SELECT customer_id, SUM(amount) AS total_spent\nFROM orders\nWHERE status = \'delivered\'\nGROUP BY customer_id\nHAVING COUNT(*) >= 2 AND SUM(amount) > 200;',
      orderMatters: false
    },
    {
      id: 'g-country-views', track: 'Grouping', difficulty: 'Medium',
      title: 'Page Views Per Country', ds: ['web'],
      goal: 'Join users and page_views to return country and total_views sorted from most views to fewest.',
      starter: 'SELECT u.country, COUNT(*) AS total_views\nFROM page_views p\n',
      hints: ['JOIN users u ON u.user_id = p.user_id.', 'GROUP BY u.country ORDER BY total_views DESC.'],
      solution: 'SELECT u.country, COUNT(*) AS total_views\nFROM page_views p\nJOIN users u ON u.user_id = p.user_id\nGROUP BY u.country\nORDER BY total_views DESC;',
      orderMatters: true
    },

    /* ---- Windows & CTEs (3) ---- */
    {
      id: 'w-dept-rank', track: 'Windows & CTEs', difficulty: 'Medium',
      title: 'Rank Salaries Inside Each Department', ds: ['hr'],
      goal: 'Return name, dept_id, salary, and DENSE_RANK() AS rnk partitioned by dept_id ordered by salary DESC (skip NULL dept_id).',
      starter: 'SELECT name, dept_id, salary,\n  -- add DENSE_RANK window\nFROM employees\nWHERE dept_id IS NOT NULL;',
      hints: ['Use DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk.', 'Do not use GROUP BY — windows keep every row.'],
      solution: 'SELECT name, dept_id, salary,\n  DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk\nFROM employees\nWHERE dept_id IS NOT NULL;',
      orderMatters: false
    },
    {
      id: 'w-top-page-cte', track: 'Windows & CTEs', difficulty: 'Hard',
      title: 'Most Visited Page Per Country (With Ties)', ds: ['web'],
      goal: 'Using a CTE + RANK(), return country, page_url, and cnt for the #1 most-viewed page(s) in each country.',
      starter: 'WITH counts AS (\n  SELECT u.country, p.page_url, COUNT(*) AS cnt\n  FROM page_views p JOIN users u ON u.user_id = p.user_id\n  GROUP BY u.country, p.page_url\n)\n-- Rank and filter to rnk = 1\n',
      hints: ['Compute RANK() OVER (PARTITION BY country ORDER BY cnt DESC) AS rnk in a second CTE or QUALIFY.', 'Select country, page_url, cnt where rnk = 1.'],
      solution: 'WITH counts AS (\n  SELECT u.country, p.page_url, COUNT(*) AS cnt\n  FROM page_views p JOIN users u ON u.user_id = p.user_id\n  GROUP BY u.country, p.page_url\n),\nranked AS (\n  SELECT country, page_url, cnt, RANK() OVER (PARTITION BY country ORDER BY cnt DESC) AS rnk\n  FROM counts\n)\nSELECT country, page_url, cnt FROM ranked WHERE rnk = 1;',
      orderMatters: false
    },
    {
      id: 'w-above-dept-avg', track: 'Windows & CTEs', difficulty: 'Hard',
      title: 'Earners Above Their Own Department Average', ds: ['hr'],
      goal: 'Return name, dept_id, and salary for employees earning strictly more than the average salary of their own department.',
      starter: 'WITH with_avg AS (\n  SELECT name, dept_id, salary, AVG(salary) OVER (PARTITION BY dept_id) AS dept_avg\n  FROM employees\n)\nSELECT name, dept_id, salary\nFROM with_avg\n',
      hints: ['Filter WHERE salary > dept_avg in the outer SELECT.', 'Check that dept_id IS NOT NULL is not even needed since NULL > NULL is FALSE.'],
      solution: 'WITH with_avg AS (\n  SELECT name, dept_id, salary, AVG(salary) OVER (PARTITION BY dept_id) AS dept_avg\n  FROM employees\n)\nSELECT name, dept_id, salary\nFROM with_avg\nWHERE salary > dept_avg;',
      orderMatters: false
    },

    /* ---- Bug Hunts (4) ---- */
    {
      id: 'b-fix-eq-null', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Find Employees With No Department', ds: ['hr'],
      goal: 'This query is supposed to return Jay (who has NULL dept_id), but it returns 0 rows! Fix the NULL bug.',
      starter: 'SELECT name, salary\nFROM employees\nWHERE dept_id = NULL;',
      hints: ['= NULL evaluates to UNKNOWN, and WHERE drops UNKNOWN rows.', 'Replace = NULL with IS NULL.'],
      solution: 'SELECT name, salary\nFROM employees\nWHERE dept_id IS NULL;',
      orderMatters: false
    },
    {
      id: 'b-fix-left-where', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Keep All Customers With Delivered Order IDs', ds: ['shop'],
      goal: 'We want ALL 8 customers, showing their delivered order_id (or NULL if they have no delivered orders). Filtering in WHERE accidentally dropped customers without delivered orders!',
      starter: 'SELECT c.name, o.order_id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE o.status = \'delivered\';',
      hints: ['WHERE runs AFTER LEFT JOIN and drops the NULL rows it kept.', 'Move o.status = \'delivered\' into the LEFT JOIN ... ON condition.'],
      solution: 'SELECT c.name, o.order_id\nFROM customers c\nLEFT JOIN orders o\n  ON o.customer_id = c.customer_id\n  AND o.status = \'delivered\';',
      orderMatters: false
    },
    {
      id: 'b-fix-notin-null', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Find Employees Who Manage Nobody', ds: ['hr'],
      goal: 'NOT IN returned 0 rows because Asha has manager_id = NULL! Rewrite using NOT EXISTS (or IS NOT NULL) so non-managers appear.',
      starter: 'SELECT name\nFROM employees\nWHERE emp_id NOT IN (SELECT manager_id FROM employees);',
      hints: ['A single NULL inside NOT IN makes the whole expression UNKNOWN.', 'Use NOT EXISTS (SELECT 1 FROM employees m WHERE m.manager_id = employees.emp_id).'],
      solution: 'SELECT name\nFROM employees e\nWHERE NOT EXISTS (\n  SELECT 1 FROM employees m WHERE m.manager_id = e.emp_id\n);',
      orderMatters: false
    },
    {
      id: 'b-fix-where-agg', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Departments With 3+ Staff', ds: ['hr'],
      goal: 'Fix this broken query so it returns dept_id and staff_cnt for departments with at least 3 employees.',
      starter: 'SELECT dept_id, COUNT(*) AS staff_cnt\nFROM employees\nWHERE COUNT(*) >= 3\nGROUP BY dept_id;',
      hints: ['Aggregate functions like COUNT(*) cannot be evaluated inside WHERE.', 'Move COUNT(*) >= 3 to a HAVING clause after GROUP BY dept_id.'],
      solution: 'SELECT dept_id, COUNT(*) AS staff_cnt\nFROM employees\nGROUP BY dept_id\nHAVING COUNT(*) >= 3;',
      orderMatters: false
    },

    /* ---- Complex Schemas (6) ---- */
    {
      id: 'c-fin-branch-balances', track: 'Complex Schemas', difficulty: 'Medium',
      title: 'Branch Assets & Active Client Counts', ds: ['fintech'],
      goal: 'Return every branch_name along with distinct client_cnt and total active account balance (0 when a branch has no clients/accounts), ordered by total_balance DESC.',
      starter: 'SELECT b.branch_name,\n  -- count clients and sum active balances\nFROM branches b\n',
      hints: ['LEFT JOIN clients c ON c.branch_id = b.branch_id, then LEFT JOIN accounts a ON a.client_id = c.client_id AND a.status = \'active\'.', 'Use COUNT(DISTINCT c.client_id) AS client_cnt and COALESCE(SUM(a.balance), 0) AS total_balance.'],
      solution: 'SELECT b.branch_name,\n  COUNT(DISTINCT c.client_id) AS client_cnt,\n  COALESCE(SUM(a.balance), 0) AS total_balance\nFROM branches b\nLEFT JOIN clients c ON c.branch_id = b.branch_id\nLEFT JOIN accounts a ON a.client_id = c.client_id AND a.status = \'active\'\nGROUP BY b.branch_id, b.branch_name\nORDER BY total_balance DESC;',
      orderMatters: true
    },
    {
      id: 'c-fin-referral-tree', track: 'Complex Schemas', difficulty: 'Medium',
      title: 'Client Referral Pairs (Self-Join)', ds: ['fintech'],
      goal: 'Return each client\'s full_name AS client_name alongside their referrer\'s full_name AS referrer_name (show \'Direct Signup\' when referrer_id is NULL), ordered by c.client_id ASC.',
      starter: 'SELECT c.full_name AS client_name,\n  -- COALESCE referrer name\nFROM clients c\n',
      hints: ['LEFT JOIN clients r ON r.client_id = c.referrer_id.', 'Wrap r.full_name with COALESCE(r.full_name, \'Direct Signup\') AS referrer_name.'],
      solution: 'SELECT c.full_name AS client_name,\n  COALESCE(r.full_name, \'Direct Signup\') AS referrer_name\nFROM clients c\nLEFT JOIN clients r ON r.client_id = c.referrer_id\nORDER BY c.client_id ASC;',
      orderMatters: true
    },
    {
      id: 'c-fin-unresolved-fraud', track: 'Complex Schemas', difficulty: 'Hard',
      title: 'Unresolved Fraud Investigation Trail', ds: ['fintech'],
      goal: 'Across fraud_alerts -> transactions -> accounts -> clients, list client_name, tx_id, amount, rule_code, and risk_score for unresolved alerts (resolved = 0), sorted by risk_score DESC.',
      starter: 'SELECT c.full_name AS client_name, t.tx_id, t.amount, f.rule_code, f.risk_score\nFROM fraud_alerts f\n',
      hints: ['Chain 3 INNER JOINs: transactions t -> accounts a -> clients c.', 'Filter WHERE f.resolved = 0 and ORDER BY f.risk_score DESC.'],
      solution: 'SELECT c.full_name AS client_name, t.tx_id, t.amount, f.rule_code, f.risk_score\nFROM fraud_alerts f\nJOIN transactions t ON t.tx_id = f.tx_id\nJOIN accounts a ON a.account_id = t.account_id\nJOIN clients c ON c.client_id = a.client_id\nWHERE f.resolved = 0\nORDER BY f.risk_score DESC;',
      orderMatters: true
    },
    {
      id: 'c-hosp-current-inpatients', track: 'Complex Schemas', difficulty: 'Medium',
      title: 'Current Inpatients & Attending Clinic', ds: ['hospital'],
      goal: 'Find admissions with no discharge_date yet (NULL). Return patient_name, doctor_name, clinic_name, and admit_date ordered by admit_date ASC.',
      starter: 'SELECT p.full_name AS patient_name, d.full_name AS doctor_name, c.clinic_name, a.admit_date\nFROM admissions a\n',
      hints: ['Join patients p, doctors d, and clinics c.', 'Filter WHERE a.discharge_date IS NULL.'],
      solution: 'SELECT p.full_name AS patient_name, d.full_name AS doctor_name, c.clinic_name, a.admit_date\nFROM admissions a\nJOIN patients p ON p.patient_id = a.patient_id\nJOIN doctors d ON d.doctor_id = a.doctor_id\nJOIN clinics c ON c.clinic_id = d.clinic_id\nWHERE a.discharge_date IS NULL\nORDER BY a.admit_date ASC;',
      orderMatters: true
    },
    {
      id: 'c-hosp-clinic-revenue', track: 'Complex Schemas', difficulty: 'Hard',
      title: 'Clinic Revenue & Admission Volume', ds: ['hospital'],
      goal: 'List EVERY clinic_name, its admission_cnt, and total_billed (0 if no billed admissions). Include clinics with 0 admissions and sort by total_billed DESC.',
      starter: 'SELECT c.clinic_name,\n  -- count admissions and sum total_bill\nFROM clinics c\n',
      hints: ['Use LEFT JOIN doctors d ON d.clinic_id = c.clinic_id and LEFT JOIN admissions a ON a.doctor_id = d.doctor_id.', 'COUNT(a.admission_id) avoids counting empty clinic rows as 1.'],
      solution: 'SELECT c.clinic_name,\n  COUNT(a.admission_id) AS admission_cnt,\n  COALESCE(SUM(a.total_bill), 0) AS total_billed\nFROM clinics c\nLEFT JOIN doctors d ON d.clinic_id = c.clinic_id\nLEFT JOIN admissions a ON a.doctor_id = d.doctor_id\nGROUP BY c.clinic_id, c.clinic_name\nORDER BY total_billed DESC;',
      orderMatters: true
    },
    {
      id: 'c-shop-category-top-product', track: 'Complex Schemas', difficulty: 'Hard',
      title: 'Top-Selling Product Per Category', ds: ['shop'],
      goal: 'Sum total units_sold per product across order_items (delivered orders only), then return category, product_name, and units_sold for the #1 product in each category.',
      starter: 'WITH prod_units AS (\n  -- join order_items, orders, products\n  SELECT p.category, p.name AS product_name, SUM(oi.quantity) AS units_sold\n  FROM order_items oi\n  GROUP BY p.category, p.name\n)\n-- rank within each category\n',
      hints: ['Join orders o ON o.order_id = oi.order_id WHERE o.status = \'delivered\', plus products p ON p.product_id = oi.product_id.', 'Rank with RANK() OVER (PARTITION BY category ORDER BY units_sold DESC) AS rnk and keep rnk = 1.'],
      solution: 'WITH prod_units AS (\n  SELECT p.category, p.name AS product_name, SUM(oi.quantity) AS units_sold\n  FROM order_items oi\n  JOIN orders o ON o.order_id = oi.order_id\n  JOIN products p ON p.product_id = oi.product_id\n  WHERE o.status = \'delivered\'\n  GROUP BY p.category, p.name\n),\nranked AS (\n  SELECT category, product_name, units_sold,\n    RANK() OVER (PARTITION BY category ORDER BY units_sold DESC) AS rnk\n  FROM prod_units\n)\nSELECT category, product_name, units_sold\nFROM ranked\nWHERE rnk = 1\nORDER BY category ASC;',
      orderMatters: true
    },

    /* ---- More Windows & CTEs (2) ---- */
    {
      id: 'w-fin-running-balance', track: 'Windows & CTEs', difficulty: 'Hard',
      title: 'Running Cashflow Per Account', ds: ['fintech'],
      goal: 'For account_id 101, show tx_id, tx_time, signed_amt (positive for credit, negative for debit/transfer/fee), and running_flow ordered chronologically.',
      starter: 'WITH signed AS (\n  SELECT tx_id, tx_time,\n    CASE WHEN tx_type = \'credit\' THEN amount ELSE -amount END AS signed_amt\n  FROM transactions\n  WHERE account_id = 101\n)\nSELECT tx_id, tx_time, signed_amt,\n  -- cumulative SUM() OVER window\nFROM signed\nORDER BY tx_time ASC, tx_id ASC;',
      hints: ['Use SUM(signed_amt) OVER (ORDER BY tx_time ASC, tx_id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_flow.', 'Explicit frame keeps cumulative behavior crystal clear.'],
      solution: 'WITH signed AS (\n  SELECT tx_id, tx_time,\n    CASE WHEN tx_type = \'credit\' THEN amount ELSE -amount END AS signed_amt\n  FROM transactions\n  WHERE account_id = 101\n)\nSELECT tx_id, tx_time, signed_amt,\n  SUM(signed_amt) OVER (ORDER BY tx_time ASC, tx_id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_flow\nFROM signed\nORDER BY tx_time ASC, tx_id ASC;',
      orderMatters: true
    },
    {
      id: 'w-hosp-readmission-gap', track: 'Windows & CTEs', difficulty: 'Hard',
      title: 'Track Repeat Patient Visits With LAG()', ds: ['hospital'],
      goal: 'For every admission, return patient_id, admission_id, admit_date, and prev_admit_date (using LAG partitioned by patient_id ordered by admit_date), keeping only repeat admissions where prev_admit_date IS NOT NULL.',
      starter: 'WITH seq AS (\n  SELECT patient_id, admission_id, admit_date,\n    -- LAG(admit_date) OVER (...)\n  FROM admissions\n)\nSELECT patient_id, admission_id, admit_date, prev_admit_date\nFROM seq\n',
      hints: ['Use LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit_date.', 'Filter WHERE prev_admit_date IS NOT NULL in the outer query and ORDER BY patient_id, admit_date.'],
      solution: 'WITH seq AS (\n  SELECT patient_id, admission_id, admit_date,\n    LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit_date\n  FROM admissions\n)\nSELECT patient_id, admission_id, admit_date, prev_admit_date\nFROM seq\nWHERE prev_admit_date IS NOT NULL\nORDER BY patient_id ASC, admit_date ASC;',
      orderMatters: true
    },

    /* ---- More Bug Hunts (8) ---- */
    {
      id: 'b-fix-count-col-null', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Total Staff Count Off By One', ds: ['hr'],
      goal: 'This query is supposed to count all 12 employees, but it returns 11 because Chitra has NULL email! Fix the COUNT bug.',
      starter: 'SELECT COUNT(email) AS total_staff\nFROM employees;',
      hints: ['COUNT(column) skips rows where that column is NULL.', 'Use COUNT(*) to count rows instead of non-NULL emails.'],
      solution: 'SELECT COUNT(*) AS total_staff\nFROM employees;',
      orderMatters: false
    },
    {
      id: 'b-fix-fanout-sum', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Join Fan-Out Inflated Hospital Bills', ds: ['hospital'],
      goal: 'We joined prescriptions to count medications, which accidentally multiplied each admission\'s total_bill by its Rx count! Fix the query to return accurate clinic_name, total_billed, and rx_cnt.',
      starter: 'SELECT c.clinic_name,\n  SUM(a.total_bill) AS total_billed,\n  COUNT(rx.rx_id) AS rx_cnt\nFROM clinics c\nJOIN doctors d ON d.clinic_id = c.clinic_id\nJOIN admissions a ON a.doctor_id = d.doctor_id\nLEFT JOIN prescriptions rx ON rx.admission_id = a.admission_id\nGROUP BY c.clinic_id, c.clinic_name\nORDER BY total_billed DESC;',
      hints: ['Admission 201 has 3 prescriptions, so its 42,000 bill gets summed 3 times!', 'Aggregate prescriptions per admission_id in a CTE first before joining to admissions.'],
      solution: 'WITH rx_per_adm AS (\n  SELECT admission_id, COUNT(*) AS rx_cnt\n  FROM prescriptions\n  GROUP BY admission_id\n)\nSELECT c.clinic_name,\n  SUM(a.total_bill) AS total_billed,\n  COALESCE(SUM(r.rx_cnt), 0) AS rx_cnt\nFROM clinics c\nJOIN doctors d ON d.clinic_id = c.clinic_id\nJOIN admissions a ON a.doctor_id = d.doctor_id\nLEFT JOIN rx_per_adm r ON r.admission_id = a.admission_id\nGROUP BY c.clinic_id, c.clinic_name\nORDER BY total_billed DESC;',
      orderMatters: true
    },
    {
      id: 'b-fix-fraud-fanout', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Flagged Transaction Sum Double-Counted', ds: ['fintech'],
      goal: 'tx_id 1004 ($92,000) triggered 2 fraud alerts, so joining fraud_alerts directly double-counted its amount! Fix the query to return the true total flagged transaction amount (flagged_total).',
      starter: 'SELECT SUM(t.amount) AS flagged_total\nFROM transactions t\nJOIN fraud_alerts f ON f.tx_id = t.tx_id;',
      hints: ['Because 1 transaction can have multiple fraud_alerts rows, JOIN multiplies rows.', 'Filter transactions using WHERE EXISTS (SELECT 1 FROM fraud_alerts f WHERE f.tx_id = t.tx_id) or IN.'],
      solution: 'SELECT SUM(t.amount) AS flagged_total\nFROM transactions t\nWHERE EXISTS (\n  SELECT 1 FROM fraud_alerts f WHERE f.tx_id = t.tx_id\n);',
      orderMatters: false
    },
    {
      id: 'b-fix-self-join-dir', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Backwards Doctor Supervisor Self-Join', ds: ['hospital'],
      goal: 'This self-join reversed the FK direction and matched each supervisor to their subordinates instead of listing each doctor beside their supervisor! Fix the ON condition.',
      starter: 'SELECT d.full_name AS doctor, s.full_name AS supervisor\nFROM doctors d\nLEFT JOIN doctors s ON d.doctor_id = s.supervisor_id\nORDER BY d.doctor_id ASC;',
      hints: ['d is the doctor row whose supervisor_id points to s.doctor_id.', 'Change ON d.doctor_id = s.supervisor_id to ON s.doctor_id = d.supervisor_id.'],
      solution: 'SELECT d.full_name AS doctor, s.full_name AS supervisor\nFROM doctors d\nLEFT JOIN doctors s ON s.doctor_id = d.supervisor_id\nORDER BY d.doctor_id ASC;',
      orderMatters: true
    },
    {
      id: 'b-fix-rank-vs-dense', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Missing Tied Top-2 Earners', ds: ['hr'],
      goal: 'We want everyone in the top 2 distinct salary tiers across the company (Asha $150k, plus Bala & Chitra tied at $120k), but ROW_NUMBER() dropped Chitra! Fix the window function.',
      starter: 'WITH ranked AS (\n  SELECT name, salary, ROW_NUMBER() OVER (ORDER BY salary DESC) AS rnk\n  FROM employees\n  WHERE salary IS NOT NULL\n)\nSELECT name, salary\nFROM ranked\nWHERE rnk <= 2;',
      hints: ['ROW_NUMBER assigns unique sequential integers even when salaries tie.', 'Use DENSE_RANK() so tied $120k rows both get rnk = 2.'],
      solution: 'WITH ranked AS (\n  SELECT name, salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\n  FROM employees\n  WHERE salary IS NOT NULL\n)\nSELECT name, salary\nFROM ranked\nWHERE rnk <= 2;',
      orderMatters: false
    },
    {
      id: 'b-fix-union-dedup', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Duplicate Cities in Set Query', ds: ['hospital'],
      goal: 'This query combines clinic cities and patient cities, but UNION ALL left duplicate cities in the result! Return each distinct city sorted A-Z.',
      starter: 'SELECT city FROM clinics\nUNION ALL\nSELECT city FROM patients\nORDER BY city ASC;',
      hints: ['UNION ALL keeps every duplicate row across both SELECTs.', 'Replace UNION ALL with UNION to deduplicate rows automatically.'],
      solution: 'SELECT city FROM clinics\nUNION\nSELECT city FROM patients\nORDER BY city ASC;',
      orderMatters: true
    },
    {
      id: 'b-fix-having-null-sum', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Low-Spend Patients Missing Unadmitted Patient', ds: ['hospital'],
      goal: 'We want every patient whose total billed admissions are under 30,000 — including Zoya Akhtar who has 0 admissions! SUM(NULL) turned into NULL in HAVING and dropped Zoya.',
      starter: 'SELECT p.full_name, COALESCE(SUM(a.total_bill), 0) AS total_billed\nFROM patients p\nLEFT JOIN admissions a ON a.patient_id = p.patient_id\nGROUP BY p.patient_id, p.full_name\nHAVING SUM(a.total_bill) < 30000\nORDER BY total_billed ASC;',
      hints: ['In SQL, NULL < 30000 evaluates to UNKNOWN, so HAVING drops unmatched NULL groups.', 'Use COALESCE(SUM(a.total_bill), 0) < 30000 inside HAVING as well.'],
      solution: 'SELECT p.full_name, COALESCE(SUM(a.total_bill), 0) AS total_billed\nFROM patients p\nLEFT JOIN admissions a ON a.patient_id = p.patient_id\nGROUP BY p.patient_id, p.full_name\nHAVING COALESCE(SUM(a.total_bill), 0) < 30000\nORDER BY total_billed ASC;',
      orderMatters: true
    },
    {
      id: 'b-fix-where-window', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Window Function Inside WHERE Clause', ds: ['web'],
      goal: 'This query tries to filter top user pages using RANK() directly inside WHERE, which fails because WHERE runs before WINDOW! Fix it using a CTE.',
      starter: 'SELECT u.country, p.page_url, COUNT(*) AS cnt\nFROM page_views p\nJOIN users u ON u.user_id = p.user_id\nWHERE RANK() OVER (PARTITION BY u.country ORDER BY COUNT(*) DESC) = 1\nGROUP BY u.country, p.page_url;',
      hints: ['Window functions run AFTER GROUP BY and HAVING, so they cannot appear in WHERE.', 'Compute the counts & RANK() inside a CTE, then filter WHERE rnk = 1 outside.'],
      solution: 'WITH counts AS (\n  SELECT u.country, p.page_url, COUNT(*) AS cnt\n  FROM page_views p\n  JOIN users u ON u.user_id = p.user_id\n  GROUP BY u.country, p.page_url\n),\nranked AS (\n  SELECT country, page_url, cnt, RANK() OVER (PARTITION BY country ORDER BY cnt DESC) AS rnk\n  FROM counts\n)\nSELECT country, page_url, cnt\nFROM ranked\nWHERE rnk = 1;',
      orderMatters: false
    },

    /* ---- Date & Time (4) ---- */
    {
      id: 'dt-chal-stay-days', track: 'Date & Time', difficulty: 'Easy',
      title: 'Hospital Length of Stay (DATEDIFF)', ds: ['hospital'],
      goal: 'For discharged admissions (discharge_date IS NOT NULL), return admission_id, admit_date, discharge_date, and DATEDIFF(discharge_date, admit_date) AS stay_days sorted by stay_days DESC, admission_id ASC.',
      starter: 'SELECT admission_id, admit_date, discharge_date,\n  -- DATEDIFF(end, start) AS stay_days\nFROM admissions\n',
      hints: ['Use DATEDIFF(discharge_date, admit_date) AS stay_days.', 'Filter WHERE discharge_date IS NOT NULL and ORDER BY stay_days DESC, admission_id ASC.'],
      solution: 'SELECT admission_id, admit_date, discharge_date,\n  DATEDIFF(discharge_date, admit_date) AS stay_days\nFROM admissions\nWHERE discharge_date IS NOT NULL\nORDER BY stay_days DESC, admission_id ASC;',
      orderMatters: true
    },
    {
      id: 'dt-chal-monthly-rev', track: 'Date & Time', difficulty: 'Medium',
      title: 'Monthly Delivered Revenue (DATE_TRUNC)', ds: ['shop'],
      goal: 'Bucket delivered orders by month using DATE_TRUNC(\'month\', order_date) AS order_month, returning order_month, order_cnt, and ROUND(SUM(amount), 2) AS revenue sorted by order_month ASC.',
      starter: 'SELECT\n  DATE_TRUNC(\'month\', order_date) AS order_month,\n  -- count and sum delivered orders\nFROM orders\n',
      hints: ['Filter WHERE status = \'delivered\' before grouping.', 'GROUP BY DATE_TRUNC(\'month\', order_date) ORDER BY order_month ASC.'],
      solution: 'SELECT DATE_TRUNC(\'month\', order_date) AS order_month,\n  COUNT(*) AS order_cnt,\n  ROUND(SUM(amount), 2) AS revenue\nFROM orders\nWHERE status = \'delivered\'\nGROUP BY DATE_TRUNC(\'month\', order_date)\nORDER BY order_month ASC;',
      orderMatters: true
    },
    {
      id: 'dt-chal-offhours-tx', track: 'Date & Time', difficulty: 'Medium',
      title: 'Off-Hours Transactions (HOUR)', ds: ['fintech'],
      goal: 'Find all transactions posted before 6 AM or from 10 PM onward (HOUR(tx_time) < 6 OR HOUR(tx_time) >= 22). Return tx_id, tx_time, HOUR(tx_time) AS tx_hour, amount ordered by tx_time ASC.',
      starter: 'SELECT tx_id, tx_time, HOUR(tx_time) AS tx_hour, amount\nFROM transactions\n',
      hints: ['Use HOUR(tx_time) in both WHERE and SELECT.', 'WHERE HOUR(tx_time) < 6 OR HOUR(tx_time) >= 22 ORDER BY tx_time ASC.'],
      solution: 'SELECT tx_id, tx_time, HOUR(tx_time) AS tx_hour, amount\nFROM transactions\nWHERE HOUR(tx_time) < 6 OR HOUR(tx_time) >= 22\nORDER BY tx_time ASC;',
      orderMatters: true
    },
    {
      id: 'dt-chal-readmit-days', track: 'Date & Time', difficulty: 'Hard',
      title: 'Days Between Repeat Admissions (LAG + DATEDIFF)', ds: ['hospital'],
      goal: 'Using LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit in a CTE, return patient_id, admission_id, prev_admit, admit_date, and DATEDIFF(admit_date, prev_admit) AS gap_days for repeat admissions sorted by gap_days ASC, admission_id ASC.',
      starter: 'WITH visits AS (\n  SELECT patient_id, admission_id, admit_date,\n    -- LAG(admit_date) OVER (...)\n  FROM admissions\n)\nSELECT patient_id, admission_id, prev_admit, admit_date\nFROM visits\n',
      hints: ['Compute LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit inside visits.', 'In the outer SELECT compute DATEDIFF(admit_date, prev_admit) AS gap_days WHERE prev_admit IS NOT NULL.'],
      solution: 'WITH visits AS (\n  SELECT patient_id, admission_id, admit_date,\n    LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit\n  FROM admissions\n)\nSELECT patient_id, admission_id, prev_admit, admit_date,\n  DATEDIFF(admit_date, prev_admit) AS gap_days\nFROM visits\nWHERE prev_admit IS NOT NULL\nORDER BY gap_days ASC, admission_id ASC;',
      orderMatters: true
    },

    /* ---- Expression & Date/Time Bug Hunts (2) ---- */
    {
      id: 'b-fix-select-alias', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Reusing a SELECT Alias in the Same SELECT', ds: ['hospital'],
      goal: 'This query tried to divide SUM(a.total_bill) by the sibling SELECT alias "fees" and group by "fees", causing "no such column: fees". Fix it to return doctor_id, fees, full_name, and rounded bill_to_fee ratio.',
      starter: 'SELECT d.doctor_id, d.consultation_fee AS fees, d.full_name,\n  ROUND(SUM(a.total_bill) * 1.0 / fees, 2) AS bill_to_fee\nFROM admissions a\nJOIN doctors d ON d.doctor_id = a.doctor_id\nGROUP BY d.doctor_id, fees, d.full_name\nORDER BY fees DESC;',
      hints: ['Sibling expressions inside the same SELECT cannot reference an alias declared next to them.', 'Replace "fees" inside SUM(...) / fees and GROUP BY with d.consultation_fee.'],
      solution: 'SELECT d.doctor_id, d.consultation_fee AS fees, d.full_name,\n  ROUND(SUM(a.total_bill) * 1.0 / d.consultation_fee, 2) AS bill_to_fee\nFROM admissions a\nJOIN doctors d ON d.doctor_id = a.doctor_id\nGROUP BY d.doctor_id, d.consultation_fee, d.full_name\nORDER BY fees DESC;',
      orderMatters: true
    },
    {
      id: 'b-fix-date-between-time', track: 'Bug Hunts', difficulty: 'Bug Hunt',
      title: 'Bug Hunt: Timestamp Midnight Cutoff With BETWEEN', ds: ['fintech'],
      goal: 'We want all transactions from 2025-01-04 through all of 2025-01-10, but BETWEEN missed rows on 2025-01-10 after 00:00:00! Fix the date range.',
      starter: 'SELECT tx_id, tx_time, amount\nFROM transactions\nWHERE tx_time BETWEEN \'2025-01-04\' AND \'2025-01-10\'\nORDER BY tx_time ASC;',
      hints: ['BETWEEN treats \'2025-01-10\' as midnight 00:00:00, excluding 08:40:00 and 23:59:00!', 'Use tx_time >= \'2025-01-04\' AND tx_time < \'2025-01-11\'.'],
      solution: 'SELECT tx_id, tx_time, amount\nFROM transactions\nWHERE tx_time >= \'2025-01-04\' AND tx_time < \'2025-01-11\'\nORDER BY tx_time ASC;',
      orderMatters: true
    }
  ];

  const CHALLENGES = BASE_CHALLENGES.concat((pack && pack.EXTRA_CHALLENGES) || []);

  function normVal(v) {
    if (v === null || v === undefined) return 'NULL';
    if (typeof v === 'number') return String(Math.round(v * 1e6) / 1e6);
    return 'S:' + String(v);
  }

  function normRow(r) {
    return JSON.stringify((r || []).map(normVal));
  }

  function gradeChallenge(SQL, V, D, seedFor, challenge, userSql) {
    if (!SQL || !V || !challenge) return { passed: false, message: 'Grader unavailable.' };
    const sqlText = String(userSql || '').trim();
    if (!sqlText) return { passed: false, message: 'Write a SQL query before checking.' };

    const runOnFresh = q => {
      const E = V.makeEngine(SQL);
      E.exec(seedFor(challenge.ds));
      const tr = D ? D.toSqlite(q) : { sql: q, unsupported: [] };
      const stmts = V.splitStatements(tr.sql || q);
      const last = stmts[stmts.length - 1];
      if (!last) { E.db.close(); return { error: 'Empty query.' }; }
      const r = E.run(last.text.replace(/;\s*$/, ''), 500);
      E.db.close();
      return r;
    };

    const expected = runOnFresh(challenge.solution);
    if (expected.error) return { passed: false, message: 'Reference solution error: ' + expected.error };

    let actual;
    try {
      actual = runOnFresh(sqlText);
    } catch (e) {
      return { passed: false, message: e.message || String(e), expected };
    }
    if (actual.error) {
      const ex = V.explainError ? V.explainError(actual.error) : { title: actual.error, detail: '' };
      return { passed: false, message: ex.title + (ex.detail ? ' — ' + ex.detail : ''), expected, error: actual.error };
    }

    const expCols = expected.cols || [];
    const actCols = actual.cols || [];
    if (expCols.length !== actCols.length) {
      return {
        passed: false,
        message: 'The answer has ' + expCols.length + (expCols.length === 1 ? ' column: ' : ' columns: ') + expCols.join(', ') + '. Yours has ' + actCols.length + ': ' + actCols.join(', ') + '.',
        expected,
        actual
      };
    }

    const expRows = (expected.rows || []).map(normRow);
    const actRows = (actual.rows || []).map(normRow);
    if (expRows.length !== actRows.length) {
      return {
        passed: false,
        message: 'The answer has ' + expRows.length + (expRows.length === 1 ? ' row' : ' rows') + '. Yours has ' + actRows.length + '.',
        expected,
        actual
      };
    }

    if (challenge.orderMatters) {
      for (let i = 0; i < expRows.length; i++) {
        if (expRows[i] !== actRows[i]) {
          return { passed: false, message: 'Close! Row ' + (i + 1) + ' is different. Check the values and your ORDER BY.', expected, actual };
        }
      }
    } else {
      const sExp = expRows.slice().sort();
      const sAct = actRows.slice().sort();
      for (let i = 0; i < sExp.length; i++) {
        if (sExp[i] !== sAct[i]) {
          return { passed: false, message: 'Close! You have the right number of rows, but some values are different.', expected, actual };
        }
      }
    }

    return { passed: true, message: 'Correct! Your result matches (' + actRows.length + (actRows.length === 1 ? ' row).' : ' rows).'), expected, actual };
  }

  return { CHALLENGES, gradeChallenge };
});
