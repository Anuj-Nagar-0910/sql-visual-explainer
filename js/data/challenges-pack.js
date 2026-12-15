/* Additional 222 Hands-on SQL Challenges & Bug Hunts (brings total to 260 across all 7 tracks). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizChallengesPack = factory();
})(this, function () {
  'use strict';

  const EXTRA_CHALLENGES = [
    // =========================================================================
    // FOUNDATIONS (+33 -> 36 total)
    // =========================================================================
    {
      id: 'fnd-04', title: 'Engineering & Sales Roster', difficulty: 'Easy', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'List name, dept_id, and salary for employees in departments 1 or 2 whose salary is known, ordered by salary descending then name ascending.',
      hints: ['Use dept_id IN (1, 2) AND salary IS NOT NULL.', 'Order by salary DESC, name ASC.'],
      starter: 'SELECT name, dept_id, salary\nFROM employees;',
      solution: 'SELECT name, dept_id, salary FROM employees WHERE dept_id IN (1, 2) AND salary IS NOT NULL ORDER BY salary DESC, name ASC;'
    },
    {
      id: 'fnd-05', title: 'Missing Contact & Dept Audit', difficulty: 'Easy', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'Find all employees missing either an email OR a dept_id OR a salary. Return emp_id, name, ordered by emp_id.',
      hints: ['Check email IS NULL OR dept_id IS NULL OR salary IS NULL.', 'Sort by emp_id ASC.'],
      starter: 'SELECT emp_id, name\nFROM employees;',
      solution: 'SELECT emp_id, name FROM employees WHERE email IS NULL OR dept_id IS NULL OR salary IS NULL ORDER BY emp_id;'
    },
    {
      id: 'fnd-06', title: 'Distinct Account Type & Currency Pairs', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'List every unique (account_type, currency) combination from accounts, sorted by account_type then currency.',
      hints: ['Use SELECT DISTINCT account_type, currency.', 'ORDER BY account_type, currency.'],
      starter: 'SELECT account_type, currency FROM accounts;',
      solution: 'SELECT DISTINCT account_type, currency FROM accounts ORDER BY account_type ASC, currency ASC;'
    },
    {
      id: 'fnd-07', title: 'Mid-Range Salary Filter', difficulty: 'Easy', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'Return name and salary for employees earning between 70000 and 110000 inclusive, sorted by salary ascending, name ascending.',
      hints: ['BETWEEN 70000 AND 110000 is inclusive on both ends.', 'Sort by salary ASC, name ASC.'],
      starter: 'SELECT name, salary FROM employees;',
      solution: 'SELECT name, salary FROM employees WHERE salary BETWEEN 70000 AND 110000 ORDER BY salary ASC, name ASC;'
    },
    {
      id: 'fnd-08', title: 'Exclude Engineering & Top Brass', difficulty: 'Easy', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'Find employees who have a manager_id, have a known dept_id NOT equal to 1, and earn less than 95000. Return emp_id, name, salary sorted by emp_id.',
      hints: ['Use manager_id IS NOT NULL AND dept_id <> 1 AND salary < 95000.', 'Order by emp_id.'],
      starter: 'SELECT emp_id, name, salary FROM employees;',
      solution: 'SELECT emp_id, name, salary FROM employees WHERE manager_id IS NOT NULL AND dept_id <> 1 AND salary < 95000 ORDER BY emp_id;'
    },
    {
      id: 'fnd-09', title: 'Null-Safe Department Location', difficulty: 'Easy', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'List dept_id, dept_name, and city using COALESCE(location, \'Remote\') as city, ordered by dept_id.',
      hints: ['Wrap location in COALESCE(location, \'Remote\').', 'Sort by dept_id.'],
      starter: 'SELECT dept_id, dept_name, location AS city FROM departments;',
      solution: "SELECT dept_id, dept_name, COALESCE(location, 'Remote') AS city FROM departments ORDER BY dept_id;"
    },
    {
      id: 'fnd-10', title: 'Staff Initials Filter (A, B, C, E)', difficulty: 'Easy', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'Find employees whose name starts with A, B, C, or E. Return name and hire_date sorted by name.',
      hints: ['Check SUBSTR(name, 1, 1) IN (\'A\', \'B\', \'C\', \'E\').', 'Order by name ASC.'],
      starter: 'SELECT name, hire_date FROM employees;',
      solution: "SELECT name, hire_date FROM employees WHERE SUBSTR(name, 1, 1) IN ('A', 'B', 'C', 'E') ORDER BY name;"
    },
    {
      id: 'fnd-11', title: 'Compensation Tiers with CASE', difficulty: 'Medium', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'Return name, salary, and band: \'Unassigned\' when salary IS NULL, \'Executive\' for >= 120000, \'Senior\' for >= 85000, and \'Core\' otherwise. Sort by emp_id.',
      hints: ['Handle salary IS NULL first inside CASE.', 'Sort by emp_id.'],
      starter: 'SELECT name, salary FROM employees ORDER BY emp_id;',
      solution: "SELECT name, salary, CASE WHEN salary IS NULL THEN 'Unassigned' WHEN salary >= 120000 THEN 'Executive' WHEN salary >= 85000 THEN 'Senior' ELSE 'Core' END AS band FROM employees ORDER BY emp_id;"
    },
    {
      id: 'fnd-12', title: 'Paginated High-Value Orders', difficulty: 'Easy', track: 'Foundations',
      ds: ['shop'], orderMatters: true,
      goal: 'Return the 3rd, 4th, and 5th highest amount delivered orders (order_id, amount, order_date). Break ties by order_id ascending.',
      hints: ['Filter status = \'delivered\' AND amount IS NOT NULL.', 'ORDER BY amount DESC, order_id ASC LIMIT 3 OFFSET 2.'],
      starter: 'SELECT order_id, amount, order_date FROM orders;',
      solution: "SELECT order_id, amount, order_date FROM orders WHERE status = 'delivered' AND amount IS NOT NULL ORDER BY amount DESC, order_id ASC LIMIT 3 OFFSET 2;"
    },
    {
      id: 'fnd-13', title: 'Catalog Price Markup Projection', difficulty: 'Easy', track: 'Foundations',
      ds: ['shop'], orderMatters: true,
      goal: 'List product_id, name, price, and taxed_price (ROUND(price * 1.18, 2)) for Kitchen or Electronics items costing at least 40, sorted by taxed_price descending.',
      hints: ['Use category IN (\'Kitchen\', \'Electronics\') AND price >= 40.', 'Sort by taxed_price DESC.'],
      starter: 'SELECT product_id, name, price FROM products;',
      solution: "SELECT product_id, name, price, ROUND(price * 1.18, 2) AS taxed_price FROM products WHERE category IN ('Kitchen', 'Electronics') AND price >= 40 ORDER BY taxed_price DESC;"
    },
    {
      id: 'fnd-14', title: 'Missing Customer Email Fallback', difficulty: 'Easy', track: 'Foundations',
      ds: ['shop'], orderMatters: true,
      goal: 'List customer_id, name, and contact_email where missing emails default to \'no-email@shop.local\'. Sort by customer_id.',
      hints: ['Use COALESCE(email, \'no-email@shop.local\') AS contact_email.', 'Sort by customer_id.'],
      starter: 'SELECT customer_id, name, email FROM customers;',
      solution: "SELECT customer_id, name, COALESCE(email, 'no-email@shop.local') AS contact_email FROM customers ORDER BY customer_id;"
    },
    {
      id: 'fnd-15', title: 'Cancelled & Pending Order Queue', difficulty: 'Easy', track: 'Foundations',
      ds: ['shop'], orderMatters: true,
      goal: 'List order_id, status, and safe_amount (COALESCE(amount, 0)) for all orders that are NOT \'delivered\', sorted by order_id.',
      hints: ['Filter status <> \'delivered\'.', 'Sort by order_id.'],
      starter: 'SELECT order_id, status, amount FROM orders;',
      solution: "SELECT order_id, status, COALESCE(amount, 0) AS safe_amount FROM orders WHERE status <> 'delivered' ORDER BY order_id;"
    },
    {
      id: 'fnd-16', title: 'Unique Sessions Reaching Cart or Checkout', difficulty: 'Easy', track: 'Foundations',
      ds: ['web'], orderMatters: true,
      goal: 'List distinct session_id values that visited either \'/cart\' or \'/checkout\', sorted alphabetically.',
      hints: ['Use SELECT DISTINCT session_id with page_url IN (\'/cart\', \'/checkout\').', 'Sort by session_id.'],
      starter: 'SELECT session_id FROM page_views;',
      solution: "SELECT DISTINCT session_id FROM page_views WHERE page_url IN ('/cart', '/checkout') ORDER BY session_id;"
    },
    {
      id: 'fnd-17', title: 'Product & About Traffic Subset', difficulty: 'Easy', track: 'Foundations',
      ds: ['web'], orderMatters: true,
      goal: 'Find the first 5 page_views rows chronologically where page_url LIKE \'/p%\' OR page_url = \'/about\'. Return user_id, page_url, view_time.',
      hints: ['Combine LIKE and =, then sort ORDER BY view_time ASC, user_id ASC LIMIT 5.', 'Limit to 5 rows.'],
      starter: 'SELECT user_id, page_url, view_time FROM page_views;',
      solution: "SELECT user_id, page_url, view_time FROM page_views WHERE page_url LIKE '/p%' OR page_url = '/about' ORDER BY view_time ASC, user_id ASC LIMIT 5;"
    },
    {
      id: 'fnd-18', title: 'Clean Country List Excluding Japan & France', difficulty: 'Easy', track: 'Foundations',
      ds: ['web'], orderMatters: true,
      goal: 'Return user_id and country for users whose country is NOT in (\'Japan\', \'France\'), ordered by user_id.',
      hints: ['Use NOT IN (\'Japan\', \'France\').', 'Order by user_id.'],
      starter: 'SELECT user_id, country FROM users;',
      solution: "SELECT user_id, country FROM users WHERE country NOT IN ('Japan', 'France') ORDER BY user_id;"
    },
    {
      id: 'fnd-19', title: 'Top Active Account Balances', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'Return the top 5 \'active\' accounts (account_id, account_type, currency, balance) sorted by balance descending.',
      hints: ['Filter status = \'active\'.', 'Sort balance DESC LIMIT 5.'],
      starter: 'SELECT account_id, account_type, currency, balance FROM accounts;',
      solution: "SELECT account_id, account_type, currency, balance FROM accounts WHERE status = 'active' ORDER BY balance DESC LIMIT 5;"
    },
    {
      id: 'fnd-20', title: 'Frozen & Closed Account Watchlist', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'List account_id, client_id, status, balance for accounts that are either \'frozen\' or \'closed\', ordered by account_id.',
      hints: ['Use status IN (\'frozen\', \'closed\').', 'Order by account_id.'],
      starter: 'SELECT account_id, client_id, status, balance FROM accounts;',
      solution: "SELECT account_id, client_id, status, balance FROM accounts WHERE status IN ('frozen', 'closed') ORDER BY account_id;"
    },
    {
      id: 'fnd-21', title: 'Unresolved High-Risk Alerts', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'List alert_id, tx_id, risk_score, rule_code for unresolved alerts (resolved = 0) with risk_score >= 70, ordered by risk_score descending.',
      hints: ['Filter resolved = 0 AND risk_score >= 70.', 'Order by risk_score DESC.'],
      starter: 'SELECT alert_id, tx_id, risk_score, rule_code FROM fraud_alerts;',
      solution: 'SELECT alert_id, tx_id, risk_score, rule_code FROM fraud_alerts WHERE resolved = 0 AND risk_score >= 70 ORDER BY risk_score DESC;'
    },
    {
      id: 'fnd-22', title: 'NULL-Safe Merchant Category', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'List tx_id, tx_type, amount, and category (COALESCE(merchant_cat, \'Internal/None\')) for transactions with amount >= 10000, sorted by tx_id.',
      hints: ['Use COALESCE(merchant_cat, \'Internal/None\') and amount >= 10000.', 'Sort by tx_id.'],
      starter: 'SELECT tx_id, tx_type, amount, merchant_cat FROM transactions;',
      solution: "SELECT tx_id, tx_type, amount, COALESCE(merchant_cat, 'Internal/None') AS category FROM transactions WHERE amount >= 10000 ORDER BY tx_id;"
    },
    {
      id: 'fnd-23', title: 'KYC Tier Priority Labels', difficulty: 'Medium', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'Return client_id, full_name, and priority: \'High\' for Tier-1, \'Standard\' for Tier-2, and \'Review\' otherwise. Sort by client_id.',
      hints: ['Use a CASE kyc_tier WHEN ... expression.', 'Sort by client_id.'],
      starter: 'SELECT client_id, full_name, kyc_tier FROM clients;',
      solution: "SELECT client_id, full_name, CASE kyc_tier WHEN 'Tier-1' THEN 'High' WHEN 'Tier-2' THEN 'Standard' ELSE 'Review' END AS priority FROM clients ORDER BY client_id;"
    },
    {
      id: 'fnd-24', title: 'Uninsured & Young Patient Screening', difficulty: 'Easy', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'Find patients whose insurance_plan IS NULL OR birth_year >= 2000. Return patient_id, full_name, birth_year, plan (COALESCE(insurance_plan, \'Self-Pay\')), sorted by patient_id.',
      hints: ['Check insurance_plan IS NULL OR birth_year >= 2000.', 'Wrap insurance_plan in COALESCE.'],
      starter: 'SELECT patient_id, full_name, birth_year, insurance_plan FROM patients;',
      solution: "SELECT patient_id, full_name, birth_year, COALESCE(insurance_plan, 'Self-Pay') AS plan FROM patients WHERE insurance_plan IS NULL OR birth_year >= 2000 ORDER BY patient_id;"
    },
    {
      id: 'fnd-25', title: 'Open Admissions Bill Audit', difficulty: 'Easy', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'List admission_id, patient_id, diagnosis_code, and bill (COALESCE(total_bill, 0)) for admissions still in hospital (discharge_date IS NULL), sorted by admission_id.',
      hints: ['Use discharge_date IS NULL.', 'Sort by admission_id.'],
      starter: 'SELECT admission_id, patient_id, diagnosis_code, total_bill FROM admissions;',
      solution: 'SELECT admission_id, patient_id, diagnosis_code, COALESCE(total_bill, 0) AS bill FROM admissions WHERE discharge_date IS NULL ORDER BY admission_id;'
    },
    {
      id: 'fnd-26', title: 'Consultation Fee Brackets', difficulty: 'Medium', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every doctor, return doctor_id, full_name, consultation_fee, and fee_tier: \'Specialist\' (>= 1800), \'Attending\' (>= 1200), or \'Resident\' (< 1200). Sort by consultation_fee descending, doctor_id ascending.',
      hints: ['Order conditions from highest threshold down inside CASE.', 'Sort by consultation_fee DESC, doctor_id ASC.'],
      starter: 'SELECT doctor_id, full_name, consultation_fee FROM doctors;',
      solution: "SELECT doctor_id, full_name, consultation_fee, CASE WHEN consultation_fee >= 1800 THEN 'Specialist' WHEN consultation_fee >= 1200 THEN 'Attending' ELSE 'Resident' END AS fee_tier FROM doctors ORDER BY consultation_fee DESC, doctor_id ASC;"
    },
    {
      id: 'fnd-27', title: 'High-Dosage Extended Prescriptions', difficulty: 'Easy', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'Return rx_id, drug_name, dosage_mg, days_supply where dosage_mg >= 100 AND days_supply >= 14, ordered by rx_id.',
      hints: ['Combine both numeric comparisons with AND.', 'Sort by rx_id.'],
      starter: 'SELECT rx_id, drug_name, dosage_mg, days_supply FROM prescriptions;',
      solution: 'SELECT rx_id, drug_name, dosage_mg, days_supply FROM prescriptions WHERE dosage_mg >= 100 AND days_supply >= 14 ORDER BY rx_id;'
    },
    {
      id: 'fnd-28', title: 'Distinct Diagnoses Sorted', difficulty: 'Easy', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'List all unique diagnosis_code values in admissions alphabetically.',
      hints: ['Use SELECT DISTINCT diagnosis_code FROM admissions.', 'ORDER BY diagnosis_code ASC.'],
      starter: 'SELECT diagnosis_code FROM admissions;',
      solution: 'SELECT DISTINCT diagnosis_code FROM admissions ORDER BY diagnosis_code ASC;'
    },
    {
      id: 'fnd-29', title: 'USD Currency Accounts Filter', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'Return account_id, account_type, balance for all \'USD\' accounts sorted by balance descending.',
      hints: ['Filter currency = \'USD\'.', 'ORDER BY balance DESC.'],
      starter: 'SELECT account_id, account_type, balance FROM accounts;',
      solution: "SELECT account_id, account_type, balance FROM accounts WHERE currency = 'USD' ORDER BY balance DESC;"
    },
    {
      id: 'fnd-30', title: 'Zero-Safe Salary Ratio Check', difficulty: 'Medium', track: 'Foundations',
      ds: ['hr'], orderMatters: true,
      goal: 'For employees with known salary, compute salary_k (ROUND(salary / 1000.0, 1)) and bonus_pct (ROUND(100.0 * 10000 / NULLIF(salary, 0), 2)). Return emp_id, name, salary_k, bonus_pct ordered by emp_id.',
      hints: ['Use 1000.0 so division is floating-point.', 'Wrap denominator with NULLIF(salary, 0).'],
      starter: 'SELECT emp_id, name, salary FROM employees;',
      solution: 'SELECT emp_id, name, ROUND(salary / 1000.0, 1) AS salary_k, ROUND(100.0 * 10000 / NULLIF(salary, 0), 2) AS bonus_pct FROM employees WHERE salary IS NOT NULL ORDER BY emp_id;'
    },
    {
      id: 'fnd-31', title: 'Unreferred & Branchless Clients', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'List client_id, full_name for clients who either have NO referrer_id OR NO branch_id, ordered by client_id.',
      hints: ['Use referrer_id IS NULL OR branch_id IS NULL.', 'Order by client_id.'],
      starter: 'SELECT client_id, full_name FROM clients;',
      solution: 'SELECT client_id, full_name FROM clients WHERE referrer_id IS NULL OR branch_id IS NULL ORDER BY client_id;'
    },
    {
      id: 'fnd-32', title: 'Top 4 Hospital Bills Offset', difficulty: 'Easy', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'Return admission_id, diagnosis_code, total_bill for positions 2 through 5 (skip top 1, take 4) by highest total_bill among non-NULL bills.',
      hints: ['Filter total_bill IS NOT NULL.', 'ORDER BY total_bill DESC LIMIT 4 OFFSET 1.'],
      starter: 'SELECT admission_id, diagnosis_code, total_bill FROM admissions;',
      solution: 'SELECT admission_id, diagnosis_code, total_bill FROM admissions WHERE total_bill IS NOT NULL ORDER BY total_bill DESC LIMIT 4 OFFSET 1;'
    },
    {
      id: 'fnd-33', title: 'Multi-Unit Basket Line Items', difficulty: 'Easy', track: 'Foundations',
      ds: ['shop'], orderMatters: true,
      goal: 'List order_id, product_id, quantity from order_items where quantity >= 2, ordered by quantity descending, order_id ascending, product_id ascending.',
      hints: ['Filter quantity >= 2.', 'Sort by quantity DESC, order_id ASC, product_id ASC.'],
      starter: 'SELECT order_id, product_id, quantity FROM order_items;',
      solution: 'SELECT order_id, product_id, quantity FROM order_items WHERE quantity >= 2 ORDER BY quantity DESC, order_id ASC, product_id ASC;'
    },
    {
      id: 'fnd-34', title: 'West Region Branch Directory', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'List branch_id, branch_name, city for branches in the \'West\' region sorted by branch_id.',
      hints: ['Filter region = \'West\'.', 'ORDER BY branch_id.'],
      starter: 'SELECT branch_id, branch_name, city FROM branches;',
      solution: "SELECT branch_id, branch_name, city FROM branches WHERE region = 'West' ORDER BY branch_id;"
    },
    {
      id: 'fnd-35', title: 'Unique Merchant Categories', difficulty: 'Easy', track: 'Foundations',
      ds: ['fintech'], orderMatters: true,
      goal: 'Return all distinct non-NULL merchant_cat values from transactions sorted alphabetically.',
      hints: ['Filter merchant_cat IS NOT NULL before DISTINCT.', 'ORDER BY merchant_cat ASC.'],
      starter: 'SELECT merchant_cat FROM transactions;',
      solution: 'SELECT DISTINCT merchant_cat FROM transactions WHERE merchant_cat IS NOT NULL ORDER BY merchant_cat ASC;'
    },
    {
      id: 'fnd-36', title: 'Cardiology & Neurology Clinics Only', difficulty: 'Easy', track: 'Foundations',
      ds: ['hospital'], orderMatters: true,
      goal: 'List clinic_id, clinic_name, city for clinics specializing in \'Cardiology\' or \'Neurology\', ordered by clinic_id.',
      hints: ['Use specialty IN (\'Cardiology\', \'Neurology\').', 'ORDER BY clinic_id.'],
      starter: 'SELECT clinic_id, clinic_name, city FROM clinics;',
      solution: "SELECT clinic_id, clinic_name, city FROM clinics WHERE specialty IN ('Cardiology', 'Neurology') ORDER BY clinic_id;"
    },

    // =========================================================================
    // JOINS (+35 -> 38 total)
    // =========================================================================
    {
      id: 'jns-04', title: 'Employees, Dept & Office City', difficulty: 'Easy', track: 'Joins',
      ds: ['hr'], orderMatters: true,
      goal: 'List EVERY employee (emp_id, name) along with dept_name (\'Unassigned\' if missing) and office city (COALESCE(d.location, \'Remote\')). Sort by emp_id.',
      hints: ['Use LEFT JOIN departments ON e.dept_id = d.dept_id.', 'Wrap both d.dept_name and d.location in COALESCE.'],
      starter: 'SELECT e.emp_id, e.name, d.dept_name, d.location\nFROM employees e\nJOIN departments d ON e.dept_id = d.dept_id;',
      solution: "SELECT e.emp_id, e.name, COALESCE(d.dept_name, 'Unassigned') AS dept_name, COALESCE(d.location, 'Remote') AS city FROM employees e LEFT JOIN departments d ON e.dept_id = d.dept_id ORDER BY e.emp_id;"
    },
    {
      id: 'jns-05', title: 'Empty Departments Discovery', difficulty: 'Easy', track: 'Joins',
      ds: ['hr'], orderMatters: true,
      goal: 'Find every department (dept_id, dept_name) that currently has ZERO employees assigned.',
      hints: ['LEFT JOIN employees from departments.', 'Filter WHERE e.emp_id IS NULL.'],
      starter: 'SELECT d.dept_id, d.dept_name\nFROM departments d;',
      solution: 'SELECT d.dept_id, d.dept_name FROM departments d LEFT JOIN employees e ON d.dept_id = e.dept_id WHERE e.emp_id IS NULL ORDER BY d.dept_id;'
    },
    {
      id: 'jns-06', title: 'Same-Department Coworker Pairs', difficulty: 'Medium', track: 'Joins',
      ds: ['hr'], orderMatters: true,
      goal: 'List unique pairs of employees (emp1, emp2, dept_id) in the same non-NULL department where e1.emp_id < e2.emp_id. Order by dept_id, emp1, emp2.',
      hints: ['Self-join employees e1 JOIN employees e2 ON e1.dept_id = e2.dept_id AND e1.emp_id < e2.emp_id.', 'Non-NULL check is automatic with inner equality join.'],
      starter: 'SELECT e1.name AS emp1, e2.name AS emp2, e1.dept_id\nFROM employees e1;',
      solution: 'SELECT e1.name AS emp1, e2.name AS emp2, e1.dept_id FROM employees e1 JOIN employees e2 ON e1.dept_id = e2.dept_id AND e1.emp_id < e2.emp_id ORDER BY e1.dept_id, emp1, emp2;'
    },
    {
      id: 'jns-07', title: 'Second-Level Manager Chain', difficulty: 'Medium', track: 'Joins',
      ds: ['hr'], orderMatters: true,
      goal: 'For every employee (emp_id, employee, manager, skip_manager), display their direct manager and skip-level manager (\'None\' if missing). Order by emp_id.',
      hints: ['Double LEFT JOIN employees on e.manager_id = m.emp_id and m.manager_id = gm.emp_id.', 'Wrap manager names in COALESCE(..., \'None\').'],
      starter: 'SELECT e.emp_id, e.name AS employee FROM employees e;',
      solution: "SELECT e.emp_id, e.name AS employee, COALESCE(m.name, 'None') AS manager, COALESCE(gm.name, 'None') AS skip_manager FROM employees e LEFT JOIN employees m ON e.manager_id = m.emp_id LEFT JOIN employees gm ON m.manager_id = gm.emp_id ORDER BY e.emp_id;"
    },
    {
      id: 'jns-08', title: 'Near-Manager Salary Parity Check', difficulty: 'Medium', track: 'Joins',
      ds: ['hr'], orderMatters: true,
      goal: 'Find employees earning at least 80% of their direct manager\'s salary. Return e.name, e.salary, m.name AS manager, m.salary AS mgr_salary ordered by e.emp_id.',
      hints: ['Self-join employees e JOIN employees m ON e.manager_id = m.emp_id.', 'Filter WHERE e.salary >= m.salary * 0.8.'],
      starter: 'SELECT e.name, e.salary FROM employees e;',
      solution: 'SELECT e.name, e.salary, m.name AS manager, m.salary AS mgr_salary FROM employees e JOIN employees m ON e.manager_id = m.emp_id WHERE e.salary >= m.salary * 0.8 ORDER BY e.emp_id;'
    },
    {
      id: 'jns-09', title: 'Orders Matched to Customer Cities', difficulty: 'Easy', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'Show order_id, customer_name (COALESCE(c.name, \'Orphan Order\')), city (COALESCE(c.city, \'Unknown\')), and status for all 20 orders, ordered by order_id.',
      hints: ['Use LEFT JOIN customers c ON o.customer_id = c.customer_id so orphan order 115 is preserved.', 'Sort by order_id.'],
      starter: 'SELECT o.order_id, c.name AS customer_name, c.city, o.status\nFROM orders o JOIN customers c ON o.customer_id = c.customer_id;',
      solution: "SELECT o.order_id, COALESCE(c.name, 'Orphan Order') AS customer_name, COALESCE(c.city, 'Unknown') AS city, o.status FROM orders o LEFT JOIN customers c ON o.customer_id = c.customer_id ORDER BY o.order_id;"
    },
    {
      id: 'jns-10', title: 'Full Line-Item Receipt Breakdown', difficulty: 'Medium', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'Join orders, customers, order_items, and products for \'delivered\' orders to output order_id, customer, product, quantity, line_total (ROUND(oi.quantity * p.price, 2)), sorted by order_id, product.',
      hints: ['Chain 3 inner joins from orders.', 'Filter o.status = \'delivered\'.'],
      starter: 'SELECT o.order_id, c.name AS customer, p.name AS product, oi.quantity\nFROM orders o;',
      solution: "SELECT o.order_id, c.name AS customer, p.name AS product, oi.quantity, ROUND(oi.quantity * p.price, 2) AS line_total FROM orders o JOIN customers c ON o.customer_id = c.customer_id JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE o.status = 'delivered' ORDER BY o.order_id, product;"
    },
    {
      id: 'jns-11', title: 'Products Never Appearing in Cancelled Orders', difficulty: 'Medium', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'List product_id, name for products that NEVER appeared in a \'cancelled\' order, ordered by product_id.',
      hints: ['Use NOT EXISTS referencing order_items joined to orders where status = \'cancelled\'.', 'Sort by product_id.'],
      starter: 'SELECT p.product_id, p.name FROM products p;',
      solution: "SELECT p.product_id, p.name FROM products p WHERE NOT EXISTS (SELECT 1 FROM order_items oi JOIN orders o ON oi.order_id = o.order_id WHERE oi.product_id = p.product_id AND o.status = 'cancelled') ORDER BY p.product_id;"
    },
    {
      id: 'jns-12', title: 'Orphan Orders Anti-Join', difficulty: 'Easy', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'Find any orders rows whose customer_id has no match in customers. Return order_id, customer_id, amount.',
      hints: ['LEFT JOIN customers c ON o.customer_id = c.customer_id.', 'Filter WHERE c.customer_id IS NULL.'],
      starter: 'SELECT o.order_id, o.customer_id, o.amount FROM orders o;',
      solution: 'SELECT o.order_id, o.customer_id, o.amount FROM orders o LEFT JOIN customers c ON o.customer_id = c.customer_id WHERE c.customer_id IS NULL ORDER BY o.order_id;'
    },
    {
      id: 'jns-13', title: 'Same-Country Customer Matrix', difficulty: 'Medium', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'Find pairs of customers living in the same country (c1.customer_id < c2.customer_id). Return country, c1.name AS buyer_a, c2.name AS buyer_b, ordered by country, buyer_a.',
      hints: ['Self-join customers on country with c1.customer_id < c2.customer_id.', 'Sort by country, buyer_a.'],
      starter: 'SELECT c1.country, c1.name AS buyer_a, c2.name AS buyer_b FROM customers c1;',
      solution: 'SELECT c1.country, c1.name AS buyer_a, c2.name AS buyer_b FROM customers c1 JOIN customers c2 ON c1.country = c2.country AND c1.customer_id < c2.customer_id ORDER BY c1.country, buyer_a;'
    },
    {
      id: 'jns-14', title: 'Users Without Page Views', difficulty: 'Easy', track: 'Joins',
      ds: ['web'], orderMatters: true,
      goal: 'List user_id, country, signup_date for users who never generated a single row in page_views.',
      hints: ['Use LEFT JOIN page_views p ON u.user_id = p.user_id.', 'Filter WHERE p.user_id IS NULL.'],
      starter: 'SELECT u.user_id, u.country, u.signup_date FROM users u;',
      solution: 'SELECT u.user_id, u.country, u.signup_date FROM users u LEFT JOIN page_views p ON u.user_id = p.user_id WHERE p.user_id IS NULL ORDER BY u.user_id;'
    },
    {
      id: 'jns-15', title: 'Orphan Web Traffic Sessions', difficulty: 'Easy', track: 'Joins',
      ds: ['web'], orderMatters: true,
      goal: 'Identify rows in page_views whose user_id does not exist in users. Return user_id, page_url, session_id sorted by view_time.',
      hints: ['LEFT JOIN users u ON p.user_id = u.user_id.', 'Filter WHERE u.user_id IS NULL.'],
      starter: 'SELECT p.user_id, p.page_url, p.session_id FROM page_views p;',
      solution: 'SELECT p.user_id, p.page_url, p.session_id FROM page_views p LEFT JOIN users u ON p.user_id = u.user_id WHERE u.user_id IS NULL ORDER BY p.view_time;'
    },
    {
      id: 'jns-16', title: 'Checkout Visitors With Country', difficulty: 'Easy', track: 'Joins',
      ds: ['web'], orderMatters: true,
      goal: 'List distinct u.user_id and u.country for known users who visited \'/checkout\', sorted by u.user_id.',
      hints: ['Join users and page_views on user_id.', 'Filter page_url = \'/checkout\'.'],
      starter: 'SELECT DISTINCT u.user_id, u.country FROM users u;',
      solution: "SELECT DISTINCT u.user_id, u.country FROM users u JOIN page_views p ON u.user_id = p.user_id WHERE p.page_url = '/checkout' ORDER BY u.user_id;"
    },
    {
      id: 'jns-17', title: 'Client Branch & Referrer Directory', difficulty: 'Medium', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'For all clients (client_id, full_name), join their branch_name (\'Unassigned\' if NULL) and referrer_name (\'Direct\' if NULL). Order by client_id.',
      hints: ['Double LEFT JOIN: once to branches, once to clients as referrer.', 'Order by client_id.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c;',
      solution: "SELECT c.client_id, c.full_name, COALESCE(b.branch_name, 'Unassigned') AS branch_name, COALESCE(r.full_name, 'Direct') AS referrer_name FROM clients c LEFT JOIN branches b ON c.branch_id = b.branch_id LEFT JOIN clients r ON c.referrer_id = r.client_id ORDER BY c.client_id;"
    },
    {
      id: 'jns-18', title: 'Branches With Zero Clients', difficulty: 'Easy', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find branch_id, branch_name, city for branches that currently have zero onboarded clients.',
      hints: ['LEFT JOIN clients c ON b.branch_id = c.branch_id.', 'Filter WHERE c.client_id IS NULL.'],
      starter: 'SELECT b.branch_id, b.branch_name, b.city FROM branches b;',
      solution: 'SELECT b.branch_id, b.branch_name, b.city FROM branches b LEFT JOIN clients c ON b.branch_id = c.branch_id WHERE c.client_id IS NULL ORDER BY b.branch_id;'
    },
    {
      id: 'jns-19', title: 'Clients With Zero Accounts', difficulty: 'Easy', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'List client_id, full_name, kyc_tier for clients who have not opened any account yet.',
      hints: ['LEFT JOIN accounts a ON c.client_id = a.client_id.', 'Filter WHERE a.account_id IS NULL.'],
      starter: 'SELECT c.client_id, c.full_name, c.kyc_tier FROM clients c;',
      solution: 'SELECT c.client_id, c.full_name, c.kyc_tier FROM clients c LEFT JOIN accounts a ON c.client_id = a.client_id WHERE a.account_id IS NULL ORDER BY c.client_id;'
    },
    {
      id: 'jns-20', title: 'Alerted Transactions With Owners', difficulty: 'Medium', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'Join fraud_alerts -> transactions -> accounts -> clients to show alert_id, full_name, tx_type, amount, risk_score, ordered by alert_id.',
      hints: ['Join across all four tables on tx_id, account_id, client_id.', 'Order by fa.alert_id.'],
      starter: 'SELECT fa.alert_id, fa.risk_score FROM fraud_alerts fa;',
      solution: 'SELECT fa.alert_id, c.full_name, t.tx_type, t.amount, fa.risk_score FROM fraud_alerts fa JOIN transactions t ON fa.tx_id = t.tx_id JOIN accounts a ON t.account_id = a.account_id JOIN clients c ON a.client_id = c.client_id ORDER BY fa.alert_id;'
    },
    {
      id: 'jns-21', title: 'Peer Transfer Sender vs Receiver', difficulty: 'Medium', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'For every \'transfer\' transaction (counterparty_account_id IS NOT NULL), show tx_id, sender client name, receiver client name, amount. Order by tx_id.',
      hints: ['Join accounts a1 -> clients c1 on t.account_id, and accounts a2 -> clients c2 on t.counterparty_account_id.', 'Filter t.tx_type = \'transfer\'.'],
      starter: 'SELECT t.tx_id, t.amount FROM transactions t;',
      solution: "SELECT t.tx_id, c1.full_name AS sender, c2.full_name AS receiver, t.amount FROM transactions t JOIN accounts a1 ON t.account_id = a1.account_id JOIN clients c1 ON a1.client_id = c1.client_id JOIN accounts a2 ON t.counterparty_account_id = a2.account_id JOIN clients c2 ON a2.client_id = c2.client_id WHERE t.tx_type = 'transfer' ORDER BY t.tx_id;"
    },
    {
      id: 'jns-22', title: 'Clean Credit Transactions Without Alerts', difficulty: 'Easy', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'List tx_id, tx_type, amount for \'credit\' transactions that have NO matching fraud_alerts row, ordered by tx_id.',
      hints: ['LEFT JOIN fraud_alerts fa ON t.tx_id = fa.tx_id.', 'Filter WHERE t.tx_type = \'credit\' AND fa.alert_id IS NULL.'],
      starter: 'SELECT t.tx_id, t.tx_type, t.amount FROM transactions t;',
      solution: "SELECT t.tx_id, t.tx_type, t.amount FROM transactions t LEFT JOIN fraud_alerts fa ON t.tx_id = fa.tx_id WHERE t.tx_type = 'credit' AND fa.alert_id IS NULL ORDER BY t.tx_id;"
    },
    {
      id: 'jns-23', title: 'Hospital Clinics With No Doctors', difficulty: 'Easy', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'Return clinic_id, clinic_name, specialty for clinics with zero doctors on staff.',
      hints: ['LEFT JOIN doctors d ON c.clinic_id = d.clinic_id.', 'Filter WHERE d.doctor_id IS NULL.'],
      starter: 'SELECT c.clinic_id, c.clinic_name, c.specialty FROM clinics c;',
      solution: 'SELECT c.clinic_id, c.clinic_name, c.specialty FROM clinics c LEFT JOIN doctors d ON c.clinic_id = d.clinic_id WHERE d.doctor_id IS NULL ORDER BY c.clinic_id;'
    },
    {
      id: 'jns-24', title: 'Doctor, Clinic & Supervisor Pairs', difficulty: 'Easy', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'List doctor_id, doctor (d.full_name), clinic_name, and supervisor (COALESCE(s.full_name, \'Department Chief\')) for every doctor, sorted by doctor_id.',
      hints: ['Join clinics and self-left-join doctors on d.supervisor_id = s.doctor_id.', 'Order by d.doctor_id.'],
      starter: 'SELECT d.doctor_id, d.full_name AS doctor FROM doctors d;',
      solution: "SELECT d.doctor_id, d.full_name AS doctor, c.clinic_name, COALESCE(s.full_name, 'Department Chief') AS supervisor FROM doctors d JOIN clinics c ON d.clinic_id = c.clinic_id LEFT JOIN doctors s ON d.supervisor_id = s.doctor_id ORDER BY d.doctor_id;"
    },
    {
      id: 'jns-25', title: 'Patients Never Admitted', difficulty: 'Easy', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'Find patient_id, full_name, city for patients with no rows in admissions.',
      hints: ['Left anti-join patients -> admissions.', 'Filter WHERE a.admission_id IS NULL.'],
      starter: 'SELECT p.patient_id, p.full_name, p.city FROM patients p;',
      solution: 'SELECT p.patient_id, p.full_name, p.city FROM patients p LEFT JOIN admissions a ON p.patient_id = a.patient_id WHERE a.admission_id IS NULL ORDER BY p.patient_id;'
    },
    {
      id: 'jns-26', title: 'Admission Episode With Clinic & Patient', difficulty: 'Medium', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'For each admission_id, show admission_id, patient name, doctor name, specialty (from clinics), and diagnosis_code, ordered by admission_id.',
      hints: ['Join admissions -> patients, admissions -> doctors -> clinics.', 'Order by a.admission_id.'],
      starter: 'SELECT a.admission_id, a.diagnosis_code FROM admissions a;',
      solution: 'SELECT a.admission_id, p.full_name AS patient, d.full_name AS doctor, c.specialty, a.diagnosis_code FROM admissions a JOIN patients p ON a.patient_id = p.patient_id JOIN doctors d ON a.doctor_id = d.doctor_id JOIN clinics c ON d.clinic_id = c.clinic_id ORDER BY a.admission_id;'
    },
    {
      id: 'jns-27', title: 'Admissions Without Prescriptions', difficulty: 'Medium', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'Find any admissions rows (admission_id, patient_id, diagnosis_code) that have zero prescriptions, ordered by admission_id.',
      hints: ['LEFT JOIN prescriptions pr ON a.admission_id = pr.admission_id.', 'Filter WHERE pr.rx_id IS NULL.'],
      starter: 'SELECT a.admission_id, a.patient_id, a.diagnosis_code FROM admissions a;',
      solution: 'SELECT a.admission_id, a.patient_id, a.diagnosis_code FROM admissions a LEFT JOIN prescriptions pr ON a.admission_id = pr.admission_id WHERE pr.rx_id IS NULL ORDER BY a.admission_id;'
    },
    {
      id: 'jns-28', title: 'Mumbai & Bengaluru Client Accounts', difficulty: 'Easy', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'List b.city, c.full_name, a.account_id, a.balance for accounts whose branch city is \'Mumbai\' or \'Bengaluru\', sorted by a.account_id.',
      hints: ['Join accounts -> clients -> branches.', 'Filter b.city IN (\'Mumbai\', \'Bengaluru\').'],
      starter: 'SELECT a.account_id, a.balance FROM accounts a;',
      solution: "SELECT b.city, c.full_name, a.account_id, a.balance FROM accounts a JOIN clients c ON a.client_id = c.client_id JOIN branches b ON c.branch_id = b.branch_id WHERE b.city IN ('Mumbai', 'Bengaluru') ORDER BY a.account_id;"
    },
    {
      id: 'jns-29', title: 'Country & Product Category Cross Matrix', difficulty: 'Medium', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'Generate all (country, category) combinations from distinct customer countries and distinct product categories, sorted by country, category.',
      hints: ['Use a CROSS JOIN between two SELECT DISTINCT subqueries.', 'Sort by country, category.'],
      starter: 'SELECT DISTINCT c.country, p.category FROM customers c, products p;',
      solution: 'SELECT c.country, p.category FROM (SELECT DISTINCT country FROM customers) c CROSS JOIN (SELECT DISTINCT category FROM products) p ORDER BY c.country, p.category;'
    },
    {
      id: 'jns-30', title: 'Engineering Salary Gap Non-Equi Join', difficulty: 'Medium', track: 'Joins',
      ds: ['hr'], orderMatters: true,
      goal: 'List pairs (high_name, low_name, diff) in Engineering (dept_id = 1) where e1.salary - e2.salary >= 30000. Sort by diff DESC, high_name, low_name.',
      hints: ['Join employees e1 JOIN employees e2 ON e1.dept_id = 1 AND e2.dept_id = 1 AND e1.salary - e2.salary >= 30000.', 'Sort by diff DESC, high_name, low_name.'],
      starter: 'SELECT e1.name AS high_name, e2.name AS low_name FROM employees e1;',
      solution: 'SELECT e1.name AS high_name, e2.name AS low_name, (e1.salary - e2.salary) AS diff FROM employees e1 JOIN employees e2 ON e1.dept_id = 1 AND e2.dept_id = 1 AND e1.salary - e2.salary >= 30000 ORDER BY diff DESC, high_name, low_name;'
    },
    {
      id: 'jns-31', title: 'Client Transfers Across Regions', difficulty: 'Hard', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'For \'transfer\' transactions where sender and receiver belong to branches with DIFFERENT region values, output tx_id, sender_region, receiver_region, amount, sorted by tx_id.',
      hints: ['Join both sender and receiver accounts -> clients -> branches.', 'Require b1.region <> b2.region.'],
      starter: 'SELECT t.tx_id, t.amount FROM transactions t;',
      solution: "SELECT t.tx_id, b1.region AS sender_region, b2.region AS receiver_region, t.amount FROM transactions t JOIN accounts a1 ON t.account_id = a1.account_id JOIN clients c1 ON a1.client_id = c1.client_id JOIN branches b1 ON c1.branch_id = b1.branch_id JOIN accounts a2 ON t.counterparty_account_id = a2.account_id JOIN clients c2 ON a2.client_id = c2.client_id JOIN branches b2 ON c2.branch_id = b2.branch_id WHERE t.tx_type = 'transfer' AND b1.region <> b2.region ORDER BY t.tx_id;"
    },
    {
      id: 'jns-32', title: 'Prescription Drugs for Chronic Codes', difficulty: 'Medium', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'List a.admission_id, p.full_name AS patient, pr.drug_name, pr.dosage_mg for diagnoses \'E11.9\' or \'I10\', ordered by a.admission_id, pr.rx_id.',
      hints: ['Join prescriptions -> admissions -> patients.', 'Filter a.diagnosis_code IN (\'E11.9\', \'I10\').'],
      starter: 'SELECT a.admission_id, p.full_name AS patient, pr.drug_name, pr.dosage_mg FROM admissions a;',
      solution: "SELECT a.admission_id, p.full_name AS patient, pr.drug_name, pr.dosage_mg FROM prescriptions pr JOIN admissions a ON pr.admission_id = a.admission_id JOIN patients p ON a.patient_id = p.patient_id WHERE a.diagnosis_code IN ('E11.9', 'I10') ORDER BY a.admission_id, pr.rx_id;"
    },
    {
      id: 'jns-33', title: 'Accounts With Zero Outbound Transactions', difficulty: 'Easy', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find all accounts (account_id, status, balance) that have ZERO rows referencing them as transactions.account_id, ordered by account_id.',
      hints: ['Use LEFT JOIN transactions t ON a.account_id = t.account_id.', 'Filter WHERE t.tx_id IS NULL.'],
      starter: 'SELECT a.account_id, a.status, a.balance FROM accounts a;',
      solution: 'SELECT a.account_id, a.status, a.balance FROM accounts a LEFT JOIN transactions t ON a.account_id = t.account_id WHERE t.tx_id IS NULL ORDER BY a.account_id;'
    },
    {
      id: 'jns-34', title: 'Cross-City Patient vs Clinic Visits', difficulty: 'Medium', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'List admissions (admission_id, patient_city, clinic_city, total_bill) where the patient travelled from a DIFFERENT city than the clinic city (p.city <> c.city), ordered by admission_id.',
      hints: ['Join admissions -> patients p and doctors d -> clinics c.', 'Compare p.city <> c.city.'],
      starter: 'SELECT a.admission_id, a.total_bill FROM admissions a;',
      solution: 'SELECT a.admission_id, p.city AS patient_city, c.city AS clinic_city, a.total_bill FROM admissions a JOIN patients p ON a.patient_id = p.patient_id JOIN doctors d ON a.doctor_id = d.doctor_id JOIN clinics c ON d.clinic_id = c.clinic_id WHERE p.city <> c.city ORDER BY a.admission_id;'
    },
    {
      id: 'jns-35', title: 'Customers Who Bought Laptops', difficulty: 'Medium', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'Find distinct customers (customer_id, name, country) who bought product \'Laptop\' in a \'delivered\' order, sorted by customer_id.',
      hints: ['Join customers -> orders -> order_items -> products.', 'Filter p.name = \'Laptop\' AND o.status = \'delivered\'.'],
      starter: 'SELECT DISTINCT c.customer_id, c.name, c.country FROM customers c;',
      solution: "SELECT DISTINCT c.customer_id, c.name, c.country FROM customers c JOIN orders o ON c.customer_id = o.customer_id JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE p.name = 'Laptop' AND o.status = 'delivered' ORDER BY c.customer_id;"
    },
    {
      id: 'jns-36', title: 'Doctor Caseload Including Unscheduled Doctors', difficulty: 'Medium', track: 'Joins',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every doctor (doctor_id, full_name), LEFT JOIN admissions to show doctor_id, full_name, and adm_count (COUNT(a.admission_id)), sorted by adm_count DESC, doctor_id ASC.',
      hints: ['COUNT(a.admission_id) safely returns 0 for doctors with no admissions.', 'Group by d.doctor_id, d.full_name.'],
      starter: 'SELECT d.doctor_id, d.full_name FROM doctors d;',
      solution: 'SELECT d.doctor_id, d.full_name, COUNT(a.admission_id) AS adm_count FROM doctors d LEFT JOIN admissions a ON d.doctor_id = a.doctor_id GROUP BY d.doctor_id, d.full_name ORDER BY adm_count DESC, d.doctor_id ASC;'
    },
    {
      id: 'jns-37', title: 'Delivered Kitchen Line Items', difficulty: 'Medium', track: 'Joins',
      ds: ['shop'], orderMatters: true,
      goal: 'For \'delivered\' orders containing \'Kitchen\' products, list o.order_id, c.name, p.name AS product, oi.quantity, sorted by o.order_id, p.product_id.',
      hints: ['Join orders, customers, order_items, products.', 'Filter o.status = \'delivered\' AND p.category = \'Kitchen\'.'],
      starter: 'SELECT o.order_id, c.name FROM orders o;',
      solution: "SELECT o.order_id, c.name, p.name AS product, oi.quantity FROM orders o JOIN customers c ON o.customer_id = c.customer_id JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE o.status = 'delivered' AND p.category = 'Kitchen' ORDER BY o.order_id, p.product_id;"
    },
    {
      id: 'jns-38', title: 'Referred Investors & Sponsor Names', difficulty: 'Medium', track: 'Joins',
      ds: ['fintech'], orderMatters: true,
      goal: 'List clients who were referred (referrer_id IS NOT NULL) AND own at least one \'investment\' account. Return client name, referrer name, and balance, sorted by client.',
      hints: ['Join clients c -> clients r on referrer_id, and accounts a filtered to account_type = \'investment\'.', 'Sort by client.'],
      starter: 'SELECT c.full_name AS client, r.full_name AS referrer FROM clients c;',
      solution: "SELECT c.full_name AS client, r.full_name AS referrer, a.balance FROM clients c JOIN clients r ON c.referrer_id = r.client_id JOIN accounts a ON c.client_id = a.client_id WHERE a.account_type = 'investment' ORDER BY client;"
    },

    // =========================================================================
    // GROUPING (+35 -> 38 total)
    // =========================================================================
    {
      id: 'grp-04', title: 'All Departments Payroll & Headcount', difficulty: 'Easy', track: 'Grouping',
      ds: ['hr'], orderMatters: true,
      goal: 'For ALL 5 departments, show dept_name, headcount (COUNT(e.emp_id)), and total_pay (COALESCE(SUM(e.salary), 0)), ordered by total_pay DESC, dept_name ASC.',
      hints: ['Start from departments with LEFT JOIN employees so Finance stays visible.', 'Use COUNT(e.emp_id).'],
      starter: 'SELECT d.dept_name FROM departments d;',
      solution: 'SELECT d.dept_name, COUNT(e.emp_id) AS headcount, COALESCE(SUM(e.salary), 0) AS total_pay FROM departments d LEFT JOIN employees e ON d.dept_id = e.dept_id GROUP BY d.dept_id, d.dept_name ORDER BY total_pay DESC, d.dept_name ASC;'
    },
    {
      id: 'grp-05', title: 'Managers With 2+ Direct Reports', difficulty: 'Easy', track: 'Grouping',
      ds: ['hr'], orderMatters: true,
      goal: 'List m.name AS manager, reports (COUNT(*)), and avg_team_salary (ROUND(AVG(e.salary), 0)) for managers supervising at least 2 employees, sorted by reports DESC, manager ASC.',
      hints: ['Self-join employees e JOIN employees m ON e.manager_id = m.emp_id.', 'Filter HAVING COUNT(*) >= 2.'],
      starter: 'SELECT m.name AS manager, COUNT(*) AS reports FROM employees e JOIN employees m ON e.manager_id = m.emp_id;',
      solution: 'SELECT m.name AS manager, COUNT(*) AS reports, ROUND(AVG(e.salary), 0) AS avg_team_salary FROM employees e JOIN employees m ON e.manager_id = m.emp_id GROUP BY m.emp_id, m.name HAVING COUNT(*) >= 2 ORDER BY reports DESC, manager ASC;'
    },
    {
      id: 'grp-06', title: 'Customer Order Status Pivot Counts', difficulty: 'Medium', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'For every customer (customer_id, name), calculate delivered_cnt, cancelled_cnt, and pending_cnt using conditional aggregation (SUM(CASE ... END)), ordered by customer_id.',
      hints: ['Use LEFT JOIN orders.', 'Write SUM(CASE WHEN o.status = \'delivered\' THEN 1 ELSE 0 END) for each status.'],
      starter: 'SELECT c.customer_id, c.name FROM customers c;',
      solution: "SELECT c.customer_id, c.name, SUM(CASE WHEN o.status = 'delivered' THEN 1 ELSE 0 END) AS delivered_cnt, SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_cnt, SUM(CASE WHEN o.status = 'pending' THEN 1 ELSE 0 END) AS pending_cnt FROM customers c LEFT JOIN orders o ON c.customer_id = o.customer_id GROUP BY c.customer_id, c.name ORDER BY c.customer_id;"
    },
    {
      id: 'grp-07', title: 'Category Quantity & Revenue Leaders', difficulty: 'Medium', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'Across \'delivered\' orders, aggregate each product category for units_sold (SUM(oi.quantity)) and gross_rev (ROUND(SUM(oi.quantity * p.price), 2)), keeping only categories with gross_rev >= 200, sorted by gross_rev DESC.',
      hints: ['Join products, order_items, and orders.', 'Filter o.status = \'delivered\', group by p.category, and use HAVING.'],
      starter: 'SELECT p.category FROM products p;',
      solution: "SELECT p.category, SUM(oi.quantity) AS units_sold, ROUND(SUM(oi.quantity * p.price), 2) AS gross_rev FROM products p JOIN order_items oi ON p.product_id = oi.product_id JOIN orders o ON oi.order_id = o.order_id WHERE o.status = 'delivered' GROUP BY p.category HAVING ROUND(SUM(oi.quantity * p.price), 2) >= 200 ORDER BY gross_rev DESC;"
    },
    {
      id: 'grp-08', title: 'Multi-Product Basket Orders', difficulty: 'Medium', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'Find order_ids containing at least 2 distinct product SKUs AND total item qty (SUM(quantity)) >= 3. Return order_id, skus (COUNT(DISTINCT product_id)), qty, sorted by order_id.',
      hints: ['Group order_items by order_id.', 'Apply both conditions in HAVING.'],
      starter: 'SELECT order_id FROM order_items;',
      solution: 'SELECT order_id, COUNT(DISTINCT product_id) AS skus, SUM(quantity) AS qty FROM order_items GROUP BY order_id HAVING COUNT(DISTINCT product_id) >= 2 AND SUM(quantity) >= 3 ORDER BY order_id;'
    },
    {
      id: 'grp-09', title: 'Countries Exceeding 900 Delivered Spend', difficulty: 'Medium', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'List c.country, order_cnt (COUNT(*)), and total_spend (SUM(o.amount)) for \'delivered\' orders where total_spend >= 900, sorted by total_spend DESC.',
      hints: ['Filter o.status = \'delivered\' AND o.amount IS NOT NULL in WHERE.', 'Apply HAVING SUM(o.amount) >= 900.'],
      starter: 'SELECT c.country FROM customers c JOIN orders o ON c.customer_id = o.customer_id;',
      solution: "SELECT c.country, COUNT(*) AS order_cnt, SUM(o.amount) AS total_spend FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' AND o.amount IS NOT NULL GROUP BY c.country HAVING SUM(o.amount) >= 900 ORDER BY total_spend DESC;"
    },
    {
      id: 'grp-10', title: 'Web Session Depth Distribution', difficulty: 'Easy', track: 'Grouping',
      ds: ['web'], orderMatters: true,
      goal: 'For every session_id, compute hits (COUNT(*)) and unique_pages (COUNT(DISTINCT page_url)), keeping sessions with hits >= 3, sorted by hits DESC, session_id ASC.',
      hints: ['Group page_views by session_id.', 'Filter HAVING COUNT(*) >= 3.'],
      starter: 'SELECT session_id FROM page_views;',
      solution: 'SELECT session_id, COUNT(*) AS hits, COUNT(DISTINCT page_url) AS unique_pages FROM page_views GROUP BY session_id HAVING COUNT(*) >= 3 ORDER BY hits DESC, session_id ASC;'
    },
    {
      id: 'grp-11', title: 'Country Funnel Conversion Snapshot', difficulty: 'Medium', track: 'Grouping',
      ds: ['web'], orderMatters: true,
      goal: 'Group users + views by u.country to show u.country, view_cnt (COUNT(p.page_url)), checkout_cnt (SUM(CASE WHEN p.page_url = \'/checkout\' THEN 1 ELSE 0 END)), ordered by u.country.',
      hints: ['Use LEFT JOIN page_views p ON u.user_id = p.user_id so Japan appears with 0.', 'Group by u.country.'],
      starter: 'SELECT u.country FROM users u;',
      solution: "SELECT u.country, COUNT(p.page_url) AS view_cnt, SUM(CASE WHEN p.page_url = '/checkout' THEN 1 ELSE 0 END) AS checkout_cnt FROM users u LEFT JOIN page_views p ON u.user_id = p.user_id GROUP BY u.country ORDER BY u.country;"
    },
    {
      id: 'grp-12', title: 'Salary Spread by Department', difficulty: 'Easy', track: 'Grouping',
      ds: ['hr'], orderMatters: true,
      goal: 'For each department with non-NULL salaries, show dept_name, min_sal, max_sal, and spread (MAX(salary) - MIN(salary)), ordered by spread DESC, dept_name.',
      hints: ['Filter e.salary IS NOT NULL after joining departments.', 'Compute MAX(salary) - MIN(salary).'],
      starter: 'SELECT d.dept_name FROM departments d JOIN employees e ON d.dept_id = e.dept_id;',
      solution: 'SELECT d.dept_name, MIN(e.salary) AS min_sal, MAX(e.salary) AS max_sal, MAX(e.salary) - MIN(e.salary) AS spread FROM departments d JOIN employees e ON d.dept_id = e.dept_id WHERE e.salary IS NOT NULL GROUP BY d.dept_id, d.dept_name ORDER BY spread DESC, d.dept_name;'
    },
    {
      id: 'grp-13', title: 'Account Balances by Currency & Status', difficulty: 'Easy', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Group accounts by currency and status to show currency, status, acct_cnt, and total_bal (ROUND(SUM(balance), 2)), ordered by currency, status.',
      hints: ['Use GROUP BY currency, status.', 'Order by currency, status.'],
      starter: 'SELECT currency, status FROM accounts;',
      solution: 'SELECT currency, status, COUNT(*) AS acct_cnt, ROUND(SUM(balance), 2) AS total_bal FROM accounts GROUP BY currency, status ORDER BY currency, status;'
    },
    {
      id: 'grp-14', title: 'High-Volume Transaction Accounts', difficulty: 'Easy', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'List account_id, tx_count (COUNT(*)), and total_volume (SUM(amount)) for accounts with at least 3 transactions, sorted by total_volume DESC.',
      hints: ['Group transactions by account_id.', 'Apply HAVING COUNT(*) >= 3.'],
      starter: 'SELECT account_id FROM transactions;',
      solution: 'SELECT account_id, COUNT(*) AS tx_count, SUM(amount) AS total_volume FROM transactions GROUP BY account_id HAVING COUNT(*) >= 3 ORDER BY total_volume DESC;'
    },
    {
      id: 'grp-15', title: 'Client Net Cashflow Summary', difficulty: 'Medium', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'For each client with transactions, calculate credits (SUM(CASE WHEN tx_type=\'credit\' THEN amount ELSE 0 END)) and outflows (SUM(CASE WHEN tx_type IN (\'debit\',\'transfer\',\'fee\') THEN amount ELSE 0 END)). Order by c.client_id.',
      hints: ['Join clients -> accounts -> transactions.', 'Group by c.client_id, c.full_name.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c;',
      solution: "SELECT c.client_id, c.full_name, SUM(CASE WHEN t.tx_type = 'credit' THEN t.amount ELSE 0 END) AS credits, SUM(CASE WHEN t.tx_type IN ('debit', 'transfer', 'fee') THEN t.amount ELSE 0 END) AS outflows FROM clients c JOIN accounts a ON c.client_id = a.client_id JOIN transactions t ON a.account_id = t.account_id GROUP BY c.client_id, c.full_name ORDER BY c.client_id;"
    },
    {
      id: 'grp-16', title: 'Alert Density by Rule Code', difficulty: 'Easy', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Group fraud_alerts by rule_code to show rule_code, alerts (COUNT(*)), open_alerts (SUM(CASE WHEN resolved = 0 THEN 1 ELSE 0 END)), and avg_risk (ROUND(AVG(risk_score), 1)), ordered by rule_code.',
      hints: ['Group by rule_code.', 'Count unresolved alerts with CASE WHEN resolved = 0.'],
      starter: 'SELECT rule_code FROM fraud_alerts;',
      solution: 'SELECT rule_code, COUNT(*) AS alerts, SUM(CASE WHEN resolved = 0 THEN 1 ELSE 0 END) AS open_alerts, ROUND(AVG(risk_score), 1) AS avg_risk FROM fraud_alerts GROUP BY rule_code ORDER BY rule_code;'
    },
    {
      id: 'grp-17', title: 'KYC Tier Total Wealth', difficulty: 'Medium', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Aggregate clients + active accounts by kyc_tier to show kyc_tier, clients (COUNT(DISTINCT c.client_id)), and active_balance (SUM(a.balance)), sorted by kyc_tier.',
      hints: ['Filter a.status = \'active\' before grouping by c.kyc_tier.', 'Use COUNT(DISTINCT c.client_id).'],
      starter: 'SELECT c.kyc_tier FROM clients c JOIN accounts a ON c.client_id = a.client_id;',
      solution: "SELECT c.kyc_tier, COUNT(DISTINCT c.client_id) AS clients, SUM(a.balance) AS active_balance FROM clients c JOIN accounts a ON c.client_id = a.client_id WHERE a.status = 'active' GROUP BY c.kyc_tier ORDER BY c.kyc_tier;"
    },
    {
      id: 'grp-18', title: 'Repeat Hospital Visitors', difficulty: 'Easy', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'Find patient_id, full_name, visits (COUNT(*)) for patients admitted 2 or more times, sorted by visits DESC, patient_id ASC.',
      hints: ['Join patients and admissions.', 'Group by patient and filter HAVING COUNT(*) >= 2.'],
      starter: 'SELECT p.patient_id, p.full_name FROM patients p JOIN admissions a ON p.patient_id = a.patient_id;',
      solution: 'SELECT p.patient_id, p.full_name, COUNT(*) AS visits FROM patients p JOIN admissions a ON p.patient_id = a.patient_id GROUP BY p.patient_id, p.full_name HAVING COUNT(*) >= 2 ORDER BY visits DESC, p.patient_id ASC;'
    },
    {
      id: 'grp-19', title: 'All Clinics Admission & Bill Summary', difficulty: 'Medium', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'For EVERY clinic (clinic_id, clinic_name), report admissions_cnt (COUNT(a.admission_id)) and total_billed (COALESCE(SUM(a.total_bill), 0)), sorted by total_billed DESC, clinic_id ASC.',
      hints: ['LEFT JOIN doctors -> LEFT JOIN admissions so empty clinics remain visible.', 'Order by total_billed DESC, c.clinic_id ASC.'],
      starter: 'SELECT c.clinic_id, c.clinic_name FROM clinics c;',
      solution: 'SELECT c.clinic_id, c.clinic_name, COUNT(a.admission_id) AS admissions_cnt, COALESCE(SUM(a.total_bill), 0) AS total_billed FROM clinics c LEFT JOIN doctors d ON c.clinic_id = d.clinic_id LEFT JOIN admissions a ON d.doctor_id = a.doctor_id GROUP BY c.clinic_id, c.clinic_name ORDER BY total_billed DESC, c.clinic_id ASC;'
    },
    {
      id: 'grp-20', title: 'Most Prescribed Drugs', difficulty: 'Easy', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'Group prescriptions by drug_name to list drug_name, rx_count (COUNT(*)), and avg_days (ROUND(AVG(days_supply), 1)), keeping drugs prescribed >= 2 times, sorted by rx_count DESC, drug_name ASC.',
      hints: ['Use HAVING COUNT(*) >= 2 on prescriptions.', 'Order by rx_count DESC, drug_name ASC.'],
      starter: 'SELECT drug_name FROM prescriptions;',
      solution: 'SELECT drug_name, COUNT(*) AS rx_count, ROUND(AVG(days_supply), 1) AS avg_days FROM prescriptions GROUP BY drug_name HAVING COUNT(*) >= 2 ORDER BY rx_count DESC, drug_name ASC;'
    },
    {
      id: 'grp-21', title: 'Diagnosis Cost Profile', difficulty: 'Easy', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'For diagnoses with known total_bill, show diagnosis_code, cases (COUNT(*)), and avg_bill (ROUND(AVG(total_bill), 0)), sorted by avg_bill DESC, diagnosis_code.',
      hints: ['Filter total_bill IS NOT NULL first.', 'Order by avg_bill DESC, diagnosis_code ASC.'],
      starter: 'SELECT diagnosis_code FROM admissions;',
      solution: 'SELECT diagnosis_code, COUNT(*) AS cases, ROUND(AVG(total_bill), 0) AS avg_bill FROM admissions WHERE total_bill IS NOT NULL GROUP BY diagnosis_code ORDER BY avg_bill DESC, diagnosis_code ASC;'
    },
    {
      id: 'grp-22', title: 'Insurance Plan Utilization', difficulty: 'Medium', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'Group patients & admissions by plan (COALESCE(p.insurance_plan, \'Self-Pay\')) to output plan, patients (COUNT(DISTINCT p.patient_id)), and billed_total (COALESCE(SUM(a.total_bill), 0)), sorted by plan.',
      hints: ['Left join admissions from patients.', 'Group by COALESCE(p.insurance_plan, \'Self-Pay\').'],
      starter: 'SELECT p.insurance_plan FROM patients p;',
      solution: "SELECT COALESCE(p.insurance_plan, 'Self-Pay') AS plan, COUNT(DISTINCT p.patient_id) AS patients, COALESCE(SUM(a.total_bill), 0) AS billed_total FROM patients p LEFT JOIN admissions a ON p.patient_id = a.patient_id GROUP BY COALESCE(p.insurance_plan, 'Self-Pay') ORDER BY plan;"
    },
    {
      id: 'grp-23', title: 'Order Status Null-Amount Audit', difficulty: 'Medium', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'For every status in orders, count total_orders (COUNT(*)) and missing_amount_cnt (SUM(CASE WHEN amount IS NULL THEN 1 ELSE 0 END)), ordered by status.',
      hints: ['Group orders by status.', 'Count NULL amounts using CASE WHEN amount IS NULL.'],
      starter: 'SELECT status FROM orders;',
      solution: 'SELECT status, COUNT(*) AS total_orders, SUM(CASE WHEN amount IS NULL THEN 1 ELSE 0 END) AS missing_amount_cnt FROM orders GROUP BY status ORDER BY status;'
    },
    {
      id: 'grp-24', title: 'Branch Transaction Counts by Region', difficulty: 'Medium', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Count transactions per b.region (region, tx_count) across branches -> clients -> accounts -> transactions, ordered by tx_count DESC.',
      hints: ['Join branches -> clients -> accounts -> transactions.', 'Group by b.region.'],
      starter: 'SELECT b.region FROM branches b;',
      solution: 'SELECT b.region, COUNT(t.tx_id) AS tx_count FROM branches b JOIN clients c ON b.branch_id = c.branch_id JOIN accounts a ON c.client_id = a.client_id JOIN transactions t ON a.account_id = t.account_id GROUP BY b.region ORDER BY tx_count DESC;'
    },
    {
      id: 'grp-25', title: 'Page Popularity & Distinct Visitors', difficulty: 'Easy', track: 'Grouping',
      ds: ['web'], orderMatters: true,
      goal: 'For every page_url in page_views, show page_url, total_hits (COUNT(*)), and distinct_users (COUNT(DISTINCT user_id)), sorted by total_hits DESC, page_url ASC.',
      hints: ['Use COUNT(*) and COUNT(DISTINCT user_id) grouped by page_url.', 'Order by total_hits DESC, page_url ASC.'],
      starter: 'SELECT page_url FROM page_views;',
      solution: 'SELECT page_url, COUNT(*) AS total_hits, COUNT(DISTINCT user_id) AS distinct_users FROM page_views GROUP BY page_url ORDER BY total_hits DESC, page_url ASC;'
    },
    {
      id: 'grp-26', title: 'High-Order Count Customers', difficulty: 'Easy', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'Find c.customer_id, c.name, delivered_orders (COUNT(*)) for customers with at least 2 \'delivered\' orders, sorted by delivered_orders DESC, c.customer_id.',
      hints: ['Filter o.status = \'delivered\' in WHERE.', 'Apply HAVING COUNT(*) >= 2.'],
      starter: 'SELECT c.customer_id, c.name FROM customers c JOIN orders o ON c.customer_id = o.customer_id;',
      solution: "SELECT c.customer_id, c.name, COUNT(*) AS delivered_orders FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' GROUP BY c.customer_id, c.name HAVING COUNT(*) >= 2 ORDER BY delivered_orders DESC, c.customer_id;"
    },
    {
      id: 'grp-27', title: 'Top-Selling Products by Units Sold', difficulty: 'Easy', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'For ALL products (product_id, name), compute total_qty (COALESCE(SUM(oi.quantity), 0)) across ALL order_items, ordered by total_qty DESC, product_id ASC.',
      hints: ['LEFT JOIN order_items so every product appears.', 'Sort by total_qty DESC, product_id ASC.'],
      starter: 'SELECT p.product_id, p.name FROM products p;',
      solution: 'SELECT p.product_id, p.name, COALESCE(SUM(oi.quantity), 0) AS total_qty FROM products p LEFT JOIN order_items oi ON p.product_id = oi.product_id GROUP BY p.product_id, p.name ORDER BY total_qty DESC, p.product_id ASC;'
    },
    {
      id: 'grp-28', title: 'Transaction Type Range Breakdown', difficulty: 'Easy', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Group transactions by tx_type to report tx_type, cnt (COUNT(*)), min_amt (MIN(amount)), max_amt (MAX(amount)), sorted by tx_type.',
      hints: ['Single-table GROUP BY tx_type.', 'Order by tx_type.'],
      starter: 'SELECT tx_type FROM transactions;',
      solution: 'SELECT tx_type, COUNT(*) AS cnt, MIN(amount) AS min_amt, MAX(amount) AS max_amt FROM transactions GROUP BY tx_type ORDER BY tx_type;'
    },
    {
      id: 'grp-29', title: 'Merchant Categories Exceeding 2 Hits', difficulty: 'Easy', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find non-NULL merchant_cat values with at least 3 transactions. Return merchant_cat, tx_cnt, sum_amt, sorted by sum_amt DESC.',
      hints: ['Exclude NULL merchant_cat in WHERE.', 'Filter HAVING COUNT(*) >= 3.'],
      starter: 'SELECT merchant_cat FROM transactions;',
      solution: 'SELECT merchant_cat, COUNT(*) AS tx_cnt, SUM(amount) AS sum_amt FROM transactions WHERE merchant_cat IS NOT NULL GROUP BY merchant_cat HAVING COUNT(*) >= 3 ORDER BY sum_amt DESC;'
    },
    {
      id: 'grp-30', title: 'Admissions Multi-Drug Polypharmacy', difficulty: 'Medium', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'List admission_id and drug_count (COUNT(DISTINCT drug_name)) for admissions prescribed at least 2 distinct drugs, sorted by admission_id.',
      hints: ['Group prescriptions by admission_id.', 'Filter HAVING COUNT(DISTINCT drug_name) >= 2.'],
      starter: 'SELECT admission_id FROM prescriptions;',
      solution: 'SELECT admission_id, COUNT(DISTINCT drug_name) AS drug_count FROM prescriptions GROUP BY admission_id HAVING COUNT(DISTINCT drug_name) >= 2 ORDER BY admission_id;'
    },
    {
      id: 'grp-31', title: 'Specialty Average Consultation Fee', difficulty: 'Easy', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every clinic specialty having at least 1 doctor, compute doctors (COUNT(*)) and avg_fee (ROUND(AVG(d.consultation_fee), 0)), ordered by avg_fee DESC, specialty.',
      hints: ['Join clinics and doctors.', 'Group by c.specialty.'],
      starter: 'SELECT c.specialty FROM clinics c JOIN doctors d ON c.clinic_id = d.clinic_id;',
      solution: 'SELECT c.specialty, COUNT(*) AS doctors, ROUND(AVG(d.consultation_fee), 0) AS avg_fee FROM clinics c JOIN doctors d ON c.clinic_id = d.clinic_id GROUP BY c.specialty ORDER BY avg_fee DESC, c.specialty;'
    },
    {
      id: 'grp-32', title: 'NULL Email vs Verified Email Counts', difficulty: 'Easy', track: 'Grouping',
      ds: ['hr'], orderMatters: true,
      goal: 'Report one row per has_email (\'Verified\' vs \'Missing\') showing has_email and emp_count (COUNT(*)), ordered by has_email.',
      hints: ['Group by CASE WHEN email IS NOT NULL THEN \'Verified\' ELSE \'Missing\' END.', 'Sort by has_email.'],
      starter: 'SELECT email FROM employees;',
      solution: "SELECT CASE WHEN email IS NOT NULL THEN 'Verified' ELSE 'Missing' END AS has_email, COUNT(*) AS emp_count FROM employees GROUP BY CASE WHEN email IS NOT NULL THEN 'Verified' ELSE 'Missing' END ORDER BY has_email;"
    },
    {
      id: 'grp-33', title: 'Patient Age Cohort Counts', difficulty: 'Medium', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'Group patients into cohort: \'Pre-1980\' (birth_year < 1980), \'1980-1999\' (1980..1999), or \'2000+\' (>= 2000), showing cohort and cnt (COUNT(*)), sorted by cohort.',
      hints: ['Put the same CASE expression in SELECT and GROUP BY.', 'Sort by cohort.'],
      starter: 'SELECT birth_year FROM patients;',
      solution: "SELECT CASE WHEN birth_year < 1980 THEN 'Pre-1980' WHEN birth_year < 2000 THEN '1980-1999' ELSE '2000+' END AS cohort, COUNT(*) AS cnt FROM patients GROUP BY CASE WHEN birth_year < 1980 THEN 'Pre-1980' WHEN birth_year < 2000 THEN '1980-1999' ELSE '2000+' END ORDER BY cohort;"
    },
    {
      id: 'grp-34', title: 'Account Currency Mix Per Client', difficulty: 'Medium', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find c.client_id, c.full_name, currencies (COUNT(DISTINCT a.currency)), acct_cnt (COUNT(a.account_id)) for clients holding BOTH INR and USD accounts (currencies >= 2), sorted by c.client_id.',
      hints: ['Group by client.', 'Check HAVING COUNT(DISTINCT a.currency) >= 2.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c JOIN accounts a ON c.client_id = a.client_id;',
      solution: 'SELECT c.client_id, c.full_name, COUNT(DISTINCT a.currency) AS currencies, COUNT(a.account_id) AS acct_cnt FROM clients c JOIN accounts a ON c.client_id = a.client_id GROUP BY c.client_id, c.full_name HAVING COUNT(DISTINCT a.currency) >= 2 ORDER BY c.client_id;'
    },
    {
      id: 'grp-35', title: 'Average Order Value by Customer City', difficulty: 'Easy', track: 'Grouping',
      ds: ['shop'], orderMatters: true,
      goal: 'For delivered orders with non-NULL amount, show c.city, orders_cnt, and avg_order (ROUND(AVG(o.amount), 2)), ordered by avg_order DESC, c.city.',
      hints: ['Join customers and orders.', 'Filter o.status = \'delivered\' AND o.amount IS NOT NULL.'],
      starter: 'SELECT c.city FROM customers c JOIN orders o ON c.customer_id = o.customer_id;',
      solution: "SELECT c.city, COUNT(*) AS orders_cnt, ROUND(AVG(o.amount), 2) AS avg_order FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' AND o.amount IS NOT NULL GROUP BY c.city ORDER BY avg_order DESC, c.city;"
    },
    {
      id: 'grp-36', title: 'Supervisor Direct Report Fee Total', difficulty: 'Medium', track: 'Grouping',
      ds: ['hospital'], orderMatters: true,
      goal: 'For supervisors in doctors, list s.doctor_id, s.full_name AS supervisor, team_size (COUNT(d.doctor_id)), avg_sub_fee (ROUND(AVG(d.consultation_fee), 0)), sorted by s.doctor_id.',
      hints: ['Self-join doctors d JOIN doctors s ON d.supervisor_id = s.doctor_id.', 'Group by supervisor.'],
      starter: 'SELECT s.doctor_id, s.full_name AS supervisor FROM doctors d JOIN doctors s ON d.supervisor_id = s.doctor_id;',
      solution: 'SELECT s.doctor_id, s.full_name AS supervisor, COUNT(d.doctor_id) AS team_size, ROUND(AVG(d.consultation_fee), 0) AS avg_sub_fee FROM doctors d JOIN doctors s ON d.supervisor_id = s.doctor_id GROUP BY s.doctor_id, s.full_name ORDER BY s.doctor_id;'
    },
    {
      id: 'grp-37', title: 'Multi-Alert Transaction Audit', difficulty: 'Easy', track: 'Grouping',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find any tx_id in fraud_alerts flagged MORE than once (COUNT(*) > 1). Return tx_id, alert_cnt, and max_risk (MAX(risk_score)).',
      hints: ['Group fraud_alerts by tx_id.', 'Filter HAVING COUNT(*) > 1.'],
      starter: 'SELECT tx_id FROM fraud_alerts;',
      solution: 'SELECT tx_id, COUNT(*) AS alert_cnt, MAX(risk_score) AS max_risk FROM fraud_alerts GROUP BY tx_id HAVING COUNT(*) > 1 ORDER BY tx_id;'
    },
    {
      id: 'grp-38', title: 'Departments Exceeding 85k Avg Salary', difficulty: 'Easy', track: 'Grouping',
      ds: ['hr'], orderMatters: true,
      goal: 'Return d.dept_name and avg_sal (ROUND(AVG(e.salary), 0)) for departments whose average non-NULL salary is strictly above 85000, sorted by avg_sal DESC.',
      hints: ['Filter e.salary IS NOT NULL before grouping.', 'Apply HAVING AVG(e.salary) > 85000.'],
      starter: 'SELECT d.dept_name FROM departments d JOIN employees e ON d.dept_id = e.dept_id;',
      solution: 'SELECT d.dept_name, ROUND(AVG(e.salary), 0) AS avg_sal FROM departments d JOIN employees e ON d.dept_id = e.dept_id WHERE e.salary IS NOT NULL GROUP BY d.dept_id, d.dept_name HAVING AVG(e.salary) > 85000 ORDER BY avg_sal DESC;'
    },

    // =========================================================================
    // WINDOWS & CTES (+33 -> 38 total)
    // =========================================================================
    {
      id: 'win-06', title: 'Compare RANK vs DENSE_RANK', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'For employees with a known salary and known dept_id, output dept_id, name, salary, rnk (RANK()), and drnk (DENSE_RANK()) partitioned by dept_id descending by salary. Order by dept_id, salary DESC, name.',
      hints: ['Notice how ties (Bala & Chitra; Esha & Farhan) skip rank numbers in RANK but not DENSE_RANK.', 'Include WHERE salary IS NOT NULL AND dept_id IS NOT NULL.'],
      starter: 'SELECT dept_id, name, salary FROM employees;',
      solution: 'SELECT dept_id, name, salary, RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk, DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS drnk FROM employees WHERE salary IS NOT NULL AND dept_id IS NOT NULL ORDER BY dept_id, salary DESC, name;'
    },
    {
      id: 'win-07', title: 'Company-Wide Salary Quartiles (NTILE)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'Assign every salaried employee (emp_id, name, salary) into 4 salary buckets (quartile) using NTILE(4) OVER (ORDER BY salary DESC, emp_id ASC). Keep results ordered by salary DESC, emp_id ASC.',
      hints: ['Include emp_id ASC in the window ORDER BY so ties are deterministic.', 'Filter WHERE salary IS NOT NULL.'],
      starter: 'SELECT emp_id, name, salary FROM employees;',
      solution: 'SELECT emp_id, name, salary, NTILE(4) OVER (ORDER BY salary DESC, emp_id ASC) AS quartile FROM employees WHERE salary IS NOT NULL ORDER BY salary DESC, emp_id ASC;'
    },
    {
      id: 'win-08', title: 'Percent Share of Dept Payroll', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'For salaried employees in a department, return dept_id, name, salary, and dept_share_pct (ROUND(100.0 * salary / SUM(salary) OVER (PARTITION BY dept_id), 1)). Sort by dept_id, salary DESC, name.',
      hints: ['Multiply by 100.0 before dividing by SUM(salary) OVER (PARTITION BY dept_id).', 'Filter non-NULL salary and dept_id.'],
      starter: 'SELECT dept_id, name, salary FROM employees;',
      solution: 'SELECT dept_id, name, salary, ROUND(100.0 * salary / SUM(salary) OVER (PARTITION BY dept_id), 1) AS dept_share_pct FROM employees WHERE salary IS NOT NULL AND dept_id IS NOT NULL ORDER BY dept_id, salary DESC, name;'
    },
    {
      id: 'win-09', title: 'Running Delivered Revenue Over Time', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['shop'], orderMatters: true,
      goal: 'Using \'delivered\' orders with known amount, output order_id, order_date, amount, and running_total (SUM(amount) OVER (ORDER BY order_date, order_id)), sorted by order_date, order_id.',
      hints: ['Include order_id as tie-breaker in OVER (ORDER BY order_date, order_id).', 'Filter status = \'delivered\' AND amount IS NOT NULL.'],
      starter: 'SELECT order_id, order_date, amount FROM orders;',
      solution: "SELECT order_id, order_date, amount, SUM(amount) OVER (ORDER BY order_date, order_id) AS running_total FROM orders WHERE status = 'delivered' AND amount IS NOT NULL ORDER BY order_date, order_id;"
    },
    {
      id: 'win-10', title: 'Previous Order Gap per Customer (LAG)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['shop'], orderMatters: true,
      goal: 'For known customers\' \'delivered\' non-NULL orders, compute prev_amount via LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) and delta (amount - prev_amount). Order by customer_id, order_id.',
      hints: ['Filter customer_id IN (SELECT customer_id FROM customers) and status = \'delivered\' AND amount IS NOT NULL.', 'Use LAG(amount) in both columns.'],
      starter: 'SELECT customer_id, order_id, order_date, amount FROM orders;',
      solution: "SELECT customer_id, order_id, order_date, amount, LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS prev_amount, amount - LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS delta FROM orders WHERE status = 'delivered' AND amount IS NOT NULL AND customer_id IN (SELECT customer_id FROM customers) ORDER BY customer_id, order_id;"
    },
    {
      id: 'win-11', title: 'Next Page Navigation per Session (LEAD)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['web'], orderMatters: true,
      goal: 'For sessions \'s100\' and \'s101\', display session_id, view_time, page_url, and next_page (COALESCE(LEAD(page_url) OVER (PARTITION BY session_id ORDER BY view_time), \'Exit\')), ordered by session_id, view_time.',
      hints: ['Partition by session_id, order by view_time.', 'Wrap LEAD(...) in COALESCE(..., \'Exit\').'],
      starter: 'SELECT session_id, view_time, page_url FROM page_views;',
      solution: "SELECT session_id, view_time, page_url, COALESCE(LEAD(page_url) OVER (PARTITION BY session_id ORDER BY view_time), 'Exit') AS next_page FROM page_views WHERE session_id IN ('s100', 's101') ORDER BY session_id, view_time;"
    },
    {
      id: 'win-12', title: 'Salary Variance From Department Mean', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'Show dept_id, name, salary, and vs_dept_avg (ROUND(salary - AVG(salary) OVER (PARTITION BY dept_id), 0)) for employees with non-NULL salary and dept_id. Order by vs_dept_avg DESC, name.',
      hints: ['Compare salary against AVG(salary) OVER (PARTITION BY dept_id).', 'Sort by vs_dept_avg DESC, name.'],
      starter: 'SELECT dept_id, name, salary FROM employees;',
      solution: 'SELECT dept_id, name, salary, ROUND(salary - AVG(salary) OVER (PARTITION BY dept_id), 0) AS vs_dept_avg FROM employees WHERE salary IS NOT NULL AND dept_id IS NOT NULL ORDER BY vs_dept_avg DESC, name;'
    },
    {
      id: 'win-13', title: 'First Page Landed Per User', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['web'], orderMatters: true,
      goal: 'Using a CTE with ROW_NUMBER() OVER (PARTITION BY u.user_id ORDER BY p.view_time ASC), return user_id, first_page (page_url), and view_time for each known user who visited the site, ordered by user_id.',
      hints: ['Join users and page_views in the CTE.', 'Rank by view_time ASC and filter rn = 1.'],
      starter: 'SELECT user_id, page_url, view_time FROM page_views;',
      solution: 'WITH ordered AS (SELECT u.user_id, p.page_url, p.view_time, ROW_NUMBER() OVER (PARTITION BY u.user_id ORDER BY p.view_time ASC) AS rn FROM users u JOIN page_views p ON u.user_id = p.user_id) SELECT user_id, page_url AS first_page, view_time FROM ordered WHERE rn = 1 ORDER BY user_id;'
    },
    {
      id: 'win-14', title: 'Account 101 Running Signed Cashflow', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'For account 101, compute signed_amt (+amount for \'credit\', -amount otherwise) and running_net over time. Return tx_id, tx_time, tx_type, signed_amt, running_net, sorted by tx_time, tx_id.',
      hints: ['Compute signed_amt in a CTE for account_id = 101.', 'Apply SUM(signed_amt) OVER (ORDER BY tx_time, tx_id).'],
      starter: 'SELECT tx_id, tx_time, tx_type, amount FROM transactions WHERE account_id = 101;',
      solution: "WITH signed AS (SELECT tx_id, tx_time, tx_type, CASE WHEN tx_type = 'credit' THEN amount ELSE -amount END AS signed_amt FROM transactions WHERE account_id = 101) SELECT tx_id, tx_time, tx_type, signed_amt, SUM(signed_amt) OVER (ORDER BY tx_time, tx_id) AS running_net FROM signed ORDER BY tx_time, tx_id;"
    },
    {
      id: 'win-15', title: 'Highest Balance Account Per Client', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'Use a CTE with ROW_NUMBER() to find each client\'s single highest-balance account. Return client_id, full_name, account_id, account_type, balance, sorted by client_id.',
      hints: ['Join clients and accounts, partition by c.client_id, order by a.balance DESC, a.account_id ASC.', 'Filter WHERE rn = 1.'],
      starter: 'SELECT c.client_id, c.full_name, a.account_id, a.balance FROM clients c JOIN accounts a ON c.client_id = a.client_id;',
      solution: 'WITH ranked AS (SELECT c.client_id, c.full_name, a.account_id, a.account_type, a.balance, ROW_NUMBER() OVER (PARTITION BY c.client_id ORDER BY a.balance DESC, a.account_id ASC) AS rn FROM clients c JOIN accounts a ON c.client_id = a.client_id) SELECT client_id, full_name, account_id, account_type, balance FROM ranked WHERE rn = 1 ORDER BY client_id;'
    },
    {
      id: 'win-16', title: 'Patient Admission Sequence & Prior Bill', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hospital'], orderMatters: true,
      goal: 'Number each patient\'s admissions chronologically (visit_num via ROW_NUMBER()) and fetch prev_bill via LAG(total_bill). Return patient_id, admission_id, admit_date, visit_num, total_bill, prev_bill, ordered by patient_id, visit_num.',
      hints: ['Partition both windows by patient_id ordered by admit_date, admission_id.', 'Sort by patient_id, visit_num.'],
      starter: 'SELECT patient_id, admission_id, admit_date, total_bill FROM admissions;',
      solution: 'SELECT patient_id, admission_id, admit_date, ROW_NUMBER() OVER (PARTITION BY patient_id ORDER BY admit_date, admission_id) AS visit_num, total_bill, LAG(total_bill) OVER (PARTITION BY patient_id ORDER BY admit_date, admission_id) AS prev_bill FROM admissions ORDER BY patient_id, visit_num;'
    },
    {
      id: 'win-17', title: 'Two-CTE Above-Average Delivered Buyers', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['shop'], orderMatters: true,
      goal: 'With CTE 1 aggregating delivered spend (spend) per customer and CTE 2 computing overall_avg, return customers whose spend > avg_s: customer_id, name, spend, sorted by spend DESC.',
      hints: ['Build cust_spend first, then avg_tbl AS (SELECT AVG(spend) AS avg_s FROM cust_spend).', 'CROSS JOIN and filter cs.spend > a.avg_s.'],
      starter: 'SELECT c.customer_id, c.name FROM customers c;',
      solution: "WITH cust_spend AS (SELECT c.customer_id, c.name, SUM(o.amount) AS spend FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' AND o.amount IS NOT NULL GROUP BY c.customer_id, c.name), avg_tbl AS (SELECT AVG(spend) AS avg_s FROM cust_spend) SELECT cs.customer_id, cs.name, cs.spend FROM cust_spend cs CROSS JOIN avg_tbl a WHERE cs.spend > a.avg_s ORDER BY cs.spend DESC;"
    },
    {
      id: 'win-18', title: 'Rolling 2-Transaction Amount Average', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'For account 101, compute a moving average of the current and previous 1 transaction (ROWS BETWEEN 1 PRECEDING AND CURRENT ROW). Return tx_id, tx_time, amount, ma_2, sorted by tx_time, tx_id.',
      hints: ['Use ROUND(AVG(amount) OVER (ORDER BY tx_time, tx_id ROWS BETWEEN 1 PRECEDING AND CURRENT ROW), 2).', 'Filter account_id = 101.'],
      starter: 'SELECT tx_id, tx_time, amount FROM transactions WHERE account_id = 101;',
      solution: 'SELECT tx_id, tx_time, amount, ROUND(AVG(amount) OVER (ORDER BY tx_time, tx_id ROWS BETWEEN 1 PRECEDING AND CURRENT ROW), 2) AS ma_2 FROM transactions WHERE account_id = 101 ORDER BY tx_time, tx_id;'
    },
    {
      id: 'win-19', title: 'Clinic Top Bill With FIRST_VALUE', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every billed admission, show c.clinic_name, a.admission_id, a.total_bill, and clinic_max_bill using FIRST_VALUE(a.total_bill) OVER (PARTITION BY c.clinic_id ORDER BY a.total_bill DESC). Sort by c.clinic_name, a.total_bill DESC.',
      hints: ['Filter a.total_bill IS NOT NULL and join doctors and clinics.', 'Use FIRST_VALUE(a.total_bill) partitioned by c.clinic_id.'],
      starter: 'SELECT a.admission_id, a.total_bill FROM admissions a;',
      solution: 'SELECT c.clinic_name, a.admission_id, a.total_bill, FIRST_VALUE(a.total_bill) OVER (PARTITION BY c.clinic_id ORDER BY a.total_bill DESC) AS clinic_max_bill FROM admissions a JOIN doctors d ON a.doctor_id = d.doctor_id JOIN clinics c ON d.clinic_id = c.clinic_id WHERE a.total_bill IS NOT NULL ORDER BY c.clinic_name, a.total_bill DESC;'
    },
    {
      id: 'win-20', title: 'Recursive Org Chart Depth (HR)', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'Use a WITH RECURSIVE CTE starting from manager_id IS NULL (lvl = 0) to list every employee\'s hierarchy level: emp_id, name, lvl, sorted by lvl ASC, emp_id ASC.',
      hints: ['Base case: WHERE manager_id IS NULL.', 'Recursive step: JOIN org o ON e.manager_id = o.emp_id with o.lvl + 1.'],
      starter: 'WITH RECURSIVE org AS (\n  SELECT emp_id, name, 0 AS lvl FROM employees WHERE manager_id IS NULL\n)\nSELECT * FROM org;',
      solution: 'WITH RECURSIVE org AS (SELECT emp_id, name, 0 AS lvl FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.emp_id, e.name, o.lvl + 1 FROM employees e JOIN org o ON e.manager_id = o.emp_id) SELECT emp_id, name, lvl FROM org ORDER BY lvl ASC, emp_id ASC;'
    },
    {
      id: 'win-21', title: 'Top 2 Products Per Category by Price', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['shop'], orderMatters: true,
      goal: 'Using a CTE with ROW_NUMBER(), return up to 2 priciest products per category: category, name, price, ordered by category, price DESC.',
      hints: ['Partition by category, order by price DESC, product_id ASC.', 'Keep rn <= 2.'],
      starter: 'SELECT category, name, price FROM products;',
      solution: 'WITH ranked AS (SELECT category, name, price, ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC, product_id ASC) AS rn FROM products) SELECT category, name, price FROM ranked WHERE rn <= 2 ORDER BY category, price DESC;'
    },
    {
      id: 'win-22', title: 'Session s104 Hit Sequence & Total', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['web'], orderMatters: true,
      goal: 'For session \'s104\', rank each hit (step_no via ROW_NUMBER()) and compute session_total_hits (COUNT(*) OVER ()). Return step_no, page_url, view_time, session_total_hits, ordered by step_no.',
      hints: ['Filter session_id = \'s104\'.', 'Apply both ROW_NUMBER() and COUNT(*) OVER ().'],
      starter: 'SELECT page_url, view_time FROM page_views WHERE session_id = \'s104\';',
      solution: "SELECT ROW_NUMBER() OVER (ORDER BY view_time) AS step_no, page_url, view_time, COUNT(*) OVER () AS session_total_hits FROM page_views WHERE session_id = 's104' ORDER BY step_no;"
    },
    {
      id: 'win-23', title: 'Referral Depth via Recursive CTE', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'Use a WITH RECURSIVE CTE starting at root clients (referrer_id IS NULL, depth = 0) to calculate every client\'s referral depth. Return client_id, full_name, depth, ordered by depth, client_id.',
      hints: ['Anchor on referrer_id IS NULL.', 'Recurse via c.referrer_id = t.client_id.'],
      starter: 'WITH RECURSIVE tree AS (\n  SELECT client_id, full_name, 0 AS depth FROM clients WHERE referrer_id IS NULL\n)\nSELECT * FROM tree;',
      solution: 'WITH RECURSIVE tree AS (SELECT client_id, full_name, 0 AS depth FROM clients WHERE referrer_id IS NULL UNION ALL SELECT c.client_id, c.full_name, t.depth + 1 FROM clients c JOIN tree t ON c.referrer_id = t.client_id) SELECT client_id, full_name, depth FROM tree ORDER BY depth, client_id;'
    },
    {
      id: 'win-24', title: 'Top Doctor Per Clinic by Admissions', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['hospital'], orderMatters: true,
      goal: 'Aggregate admission count per doctor in a CTE, then rank doctors within each clinic_id (DENSE_RANK()) and keep rank 1. Output clinic_id, full_name, adm_cnt, ordered by clinic_id, full_name.',
      hints: ['Combine GROUP BY inside CTE 1, then DENSE_RANK() in CTE 2.', 'Keep rnk = 1.'],
      starter: 'SELECT d.clinic_id, d.full_name FROM doctors d;',
      solution: 'WITH doc_counts AS (SELECT d.clinic_id, d.doctor_id, d.full_name, COUNT(a.admission_id) AS adm_cnt FROM doctors d LEFT JOIN admissions a ON d.doctor_id = a.doctor_id GROUP BY d.clinic_id, d.doctor_id, d.full_name), ranked AS (SELECT clinic_id, full_name, adm_cnt, DENSE_RANK() OVER (PARTITION BY clinic_id ORDER BY adm_cnt DESC) AS rnk FROM doc_counts) SELECT clinic_id, full_name, adm_cnt FROM ranked WHERE rnk = 1 ORDER BY clinic_id, full_name;'
    },
    {
      id: 'win-25', title: 'Cumulative INR Account Balance Share', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'For \'INR\' active accounts, show account_id, balance, and cum_pct (ROUND(100.0 * SUM(balance) OVER (ORDER BY balance DESC, account_id) / SUM(balance) OVER (), 1)), ordered by balance DESC, account_id.',
      hints: ['Combine running SUM() OVER (ORDER BY ...) with total SUM() OVER ().', 'Filter currency = \'INR\' AND status = \'active\'.'],
      starter: 'SELECT account_id, balance FROM accounts;',
      solution: "SELECT account_id, balance, ROUND(100.0 * SUM(balance) OVER (ORDER BY balance DESC, account_id) / SUM(balance) OVER (), 1) AS cum_pct FROM accounts WHERE currency = 'INR' AND status = 'active' ORDER BY balance DESC, account_id;"
    },
    {
      id: 'win-26', title: 'Salary Diff From Next Lower Peer', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'Sort salaried employees from highest to lowest salary (ORDER BY salary DESC, emp_id ASC) and compute gap_to_next (salary - LEAD(salary) OVER (ORDER BY salary DESC, emp_id ASC)). Return emp_id, name, salary, gap_to_next.',
      hints: ['Use LEAD(salary) without partition to compare against the next row.', 'Filter salary IS NOT NULL.'],
      starter: 'SELECT emp_id, name, salary FROM employees;',
      solution: 'SELECT emp_id, name, salary, salary - LEAD(salary) OVER (ORDER BY salary DESC, emp_id ASC) AS gap_to_next FROM employees WHERE salary IS NOT NULL ORDER BY salary DESC, emp_id ASC;'
    },
    {
      id: 'win-27', title: 'Country Order Rank & Revenue CTE', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['shop'], orderMatters: true,
      goal: 'In a CTE, join customers and \'delivered\' non-NULL orders, then rank each order within country by amount DESC (rnk). Return country, order_id, name, amount, rnk where rnk <= 2, ordered by country, rnk, order_id.',
      hints: ['Use RANK() OVER (PARTITION BY c.country ORDER BY o.amount DESC).', 'Filter rnk <= 2 outside CTE.'],
      starter: 'SELECT c.country, o.order_id, c.name, o.amount FROM orders o JOIN customers c ON o.customer_id = c.customer_id;',
      solution: "WITH r AS (SELECT c.country, o.order_id, c.name, o.amount, RANK() OVER (PARTITION BY c.country ORDER BY o.amount DESC) AS rnk FROM orders o JOIN customers c ON o.customer_id = c.customer_id WHERE o.status = 'delivered' AND o.amount IS NOT NULL) SELECT country, order_id, name, amount, rnk FROM r WHERE rnk <= 2 ORDER BY country, rnk, order_id;"
    },
    {
      id: 'win-28', title: 'CTE Top Earner Per Department (RANK)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'Use a CTE with RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) for salaried employees in a department, keeping rnk = 1. Return dept_id, name, salary, sorted by dept_id, name.',
      hints: ['Compute rnk inside a CTE filtering salary IS NOT NULL AND dept_id IS NOT NULL.', 'Filter rnk = 1 in the outer query.'],
      starter: 'SELECT dept_id, name, salary FROM employees;',
      solution: 'WITH r AS (SELECT dept_id, name, salary, RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk FROM employees WHERE salary IS NOT NULL AND dept_id IS NOT NULL) SELECT dept_id, name, salary FROM r WHERE rnk = 1 ORDER BY dept_id, name;'
    },
    {
      id: 'win-29', title: 'CTE Largest Tx Per Account', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'Using a CTE with ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY amount DESC, tx_id ASC), fetch each account\'s single largest transaction (account_id, tx_id, tx_type, amount), ordered by account_id.',
      hints: ['Assign rn via ROW_NUMBER() in a CTE.', 'Keep rn = 1 and sort by account_id.'],
      starter: 'SELECT account_id, tx_id, tx_type, amount FROM transactions;',
      solution: 'WITH r AS (SELECT account_id, tx_id, tx_type, amount, ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY amount DESC, tx_id ASC) AS rn FROM transactions) SELECT account_id, tx_id, tx_type, amount FROM r WHERE rn = 1 ORDER BY account_id;'
    },
    {
      id: 'win-30', title: 'Chained CTE Funnel Drop-Off', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['web'], orderMatters: true,
      goal: 'Build CTE sess_flags (1 row per session_id with saw_home, saw_product, saw_cart, saw_checkout as 0/1 max flags) and summarize total counts in 1 output row: home_sessions, product_sessions, cart_sessions, checkout_sessions.',
      hints: ['Use MAX(CASE WHEN page_url = ... THEN 1 ELSE 0 END) in the CTE.', 'SUM the flags in the outer query.'],
      starter: 'WITH sess_flags AS (\n  SELECT session_id FROM page_views GROUP BY session_id\n)\nSELECT * FROM sess_flags;',
      solution: "WITH sess_flags AS (SELECT session_id, MAX(CASE WHEN page_url = '/home' THEN 1 ELSE 0 END) AS saw_home, MAX(CASE WHEN page_url = '/product' THEN 1 ELSE 0 END) AS saw_product, MAX(CASE WHEN page_url = '/cart' THEN 1 ELSE 0 END) AS saw_cart, MAX(CASE WHEN page_url = '/checkout' THEN 1 ELSE 0 END) AS saw_checkout FROM page_views GROUP BY session_id) SELECT SUM(saw_home) AS home_sessions, SUM(saw_product) AS product_sessions, SUM(saw_cart) AS cart_sessions, SUM(saw_checkout) AS checkout_sessions FROM sess_flags;"
    },
    {
      id: 'win-31', title: 'Union High Earners vs Department Heads', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hr'], orderMatters: true,
      goal: 'Combine using UNION (deduplicated) all employees earning >= 110000 with all employees who manage at least one person. Return emp_id, name, sorted by emp_id.',
      hints: ['Write two SELECT emp_id, name queries joined by UNION.', 'Order by emp_id at the end.'],
      starter: 'SELECT emp_id, name FROM employees WHERE salary >= 110000;',
      solution: 'SELECT emp_id, name FROM employees WHERE salary >= 110000 UNION SELECT emp_id, name FROM employees WHERE emp_id IN (SELECT manager_id FROM employees WHERE manager_id IS NOT NULL) ORDER BY emp_id;'
    },
    {
      id: 'win-32', title: 'Users Visited Cart But Not Checkout (EXCEPT)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['web'], orderMatters: true,
      goal: 'Using EXCEPT, find user_ids who visited \'/cart\' but NEVER visited \'/checkout\', sorted by user_id.',
      hints: ['SELECT user_id FROM page_views WHERE page_url = \'/cart\' EXCEPT ... \'/checkout\'.', 'Sort by user_id.'],
      starter: 'SELECT user_id FROM page_views WHERE page_url = \'/cart\';',
      solution: "SELECT user_id FROM page_views WHERE page_url = '/cart' EXCEPT SELECT user_id FROM page_views WHERE page_url = '/checkout' ORDER BY user_id;"
    },
    {
      id: 'win-33', title: 'Buyers of Both Electronics & Kitchen (INTERSECT)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['shop'], orderMatters: true,
      goal: 'Using INTERSECT, find customer_ids who purchased BOTH an \'Electronics\' product AND a \'Kitchen\' product, sorted by customer_id.',
      hints: ['Join orders -> order_items -> products for each category.', 'Combine with INTERSECT and sort by customer_id.'],
      starter: 'SELECT o.customer_id FROM orders o JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id;',
      solution: "SELECT o.customer_id FROM orders o JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE p.category = 'Electronics' INTERSECT SELECT o.customer_id FROM orders o JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE p.category = 'Kitchen' ORDER BY customer_id;"
    },
    {
      id: 'win-34', title: 'Hospital Bill Ratio vs Global Max', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hospital'], orderMatters: true,
      goal: 'Across billed admissions, return admission_id, diagnosis_code, total_bill, and pct_of_max (ROUND(100.0 * total_bill / MAX(total_bill) OVER (), 1)), ordered by total_bill DESC, admission_id.',
      hints: ['Use MAX(total_bill) OVER () for the global denominator.', 'Filter total_bill IS NOT NULL.'],
      starter: 'SELECT admission_id, diagnosis_code, total_bill FROM admissions;',
      solution: 'SELECT admission_id, diagnosis_code, total_bill, ROUND(100.0 * total_bill / MAX(total_bill) OVER (), 1) AS pct_of_max FROM admissions WHERE total_bill IS NOT NULL ORDER BY total_bill DESC, admission_id;'
    },
    {
      id: 'win-35', title: 'CTE Top Prescription Per Admission', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every admission with prescriptions, pick its single highest-dosage drug (break ties by highest days_supply, then lowest rx_id). Return admission_id, drug_name, dosage_mg, sorted by admission_id.',
      hints: ['Use ROW_NUMBER() OVER (PARTITION BY admission_id ORDER BY dosage_mg DESC, days_supply DESC, rx_id ASC).', 'Keep rn = 1.'],
      starter: 'SELECT admission_id, drug_name, dosage_mg FROM prescriptions;',
      solution: 'WITH top_rx AS (SELECT admission_id, drug_name, dosage_mg, ROW_NUMBER() OVER (PARTITION BY admission_id ORDER BY dosage_mg DESC, days_supply DESC, rx_id ASC) AS rn FROM prescriptions) SELECT admission_id, drug_name, dosage_mg FROM top_rx WHERE rn = 1 ORDER BY admission_id;'
    },
    {
      id: 'win-36', title: 'Doctor Supervisory Chain Recursive', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['hospital'], orderMatters: true,
      goal: 'Use WITH RECURSIVE starting from supervisor_id IS NULL (tier = 0) to assign clinical hierarchy tier to all doctors. Return doctor_id, full_name, tier, sorted by tier, doctor_id.',
      hints: ['Anchor on supervisor_id IS NULL.', 'Recurse via d.supervisor_id = dt.doctor_id.'],
      starter: 'WITH RECURSIVE doc_tree AS (\n  SELECT doctor_id, full_name, 0 AS tier FROM doctors WHERE supervisor_id IS NULL\n)\nSELECT * FROM doc_tree;',
      solution: 'WITH RECURSIVE doc_tree AS (SELECT doctor_id, full_name, 0 AS tier FROM doctors WHERE supervisor_id IS NULL UNION ALL SELECT d.doctor_id, d.full_name, dt.tier + 1 FROM doctors d JOIN doc_tree dt ON d.supervisor_id = dt.doctor_id) SELECT doctor_id, full_name, tier FROM doc_tree ORDER BY tier, doctor_id;'
    },
    {
      id: 'win-37', title: 'Debit Transaction Tertiles (NTILE 3)', difficulty: 'Medium', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'Split all \'debit\' transactions into 3 size buckets (NTILE(3) OVER (ORDER BY amount ASC, tx_id ASC)). Return tx_id, merchant_cat, amount, bucket, sorted by amount, tx_id.',
      hints: ['Filter tx_type = \'debit\'.', 'Include tx_id in both window and final ORDER BY.'],
      starter: 'SELECT tx_id, merchant_cat, amount FROM transactions;',
      solution: "SELECT tx_id, merchant_cat, amount, NTILE(3) OVER (ORDER BY amount ASC, tx_id ASC) AS bucket FROM transactions WHERE tx_type = 'debit' ORDER BY amount, tx_id;"
    },
    {
      id: 'win-38', title: 'First & Latest Tx Amount Per Account', difficulty: 'Hard', track: 'Windows & CTEs',
      ds: ['fintech'], orderMatters: true,
      goal: 'For accounts with >= 2 transactions, return one row per account: account_id, first_amt, last_amt (ordered chronologically by tx_time, tx_id), sorted by account_id.',
      hints: ['Compute rn_asc and rn_desc in a CTE.', 'Aggregate MAX(CASE WHEN rn_asc = 1 THEN amount END) with HAVING COUNT(*) >= 2.'],
      starter: 'SELECT account_id, tx_id, amount FROM transactions;',
      solution: 'WITH seq AS (SELECT account_id, amount, ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY tx_time ASC, tx_id ASC) AS rn_asc, ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY tx_time DESC, tx_id DESC) AS rn_desc FROM transactions) SELECT account_id, MAX(CASE WHEN rn_asc = 1 THEN amount END) AS first_amt, MAX(CASE WHEN rn_desc = 1 THEN amount END) AS last_amt FROM seq GROUP BY account_id HAVING COUNT(*) >= 2 ORDER BY account_id;'
    },

    // =========================================================================
    // COMPLEX SCHEMAS (+30 -> 36 total)
    // =========================================================================
    {
      id: 'cmp-07', title: 'Branch Net Worth & Client Load', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For ALL 4 branches (branch_id, branch_name), compute clients (COUNT(DISTINCT c.client_id)) and total_aum (ROUND(COALESCE(SUM(a.balance), 0), 2)), sorted by total_aum DESC, branch_id ASC.',
      hints: ['Chain LEFT JOIN clients and LEFT JOIN accounts starting from branches.', 'Use COUNT(DISTINCT c.client_id).'],
      starter: 'SELECT b.branch_id, b.branch_name FROM branches b;',
      solution: 'SELECT b.branch_id, b.branch_name, COUNT(DISTINCT c.client_id) AS clients, ROUND(COALESCE(SUM(a.balance), 0), 2) AS total_aum FROM branches b LEFT JOIN clients c ON b.branch_id = c.branch_id LEFT JOIN accounts a ON c.client_id = a.client_id GROUP BY b.branch_id, b.branch_name ORDER BY total_aum DESC, b.branch_id ASC;'
    },
    {
      id: 'cmp-08', title: 'Client Fraud Exposure Summary', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'List clients (client_id, full_name) who have at least one fraud alert, showing alert_cnt (COUNT(*)), max_risk (MAX(fa.risk_score)), and flagged_amount (SUM(t.amount)), sorted by max_risk DESC, client_id.',
      hints: ['Join clients -> accounts -> transactions -> fraud_alerts.', 'Group by client.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c;',
      solution: 'SELECT c.client_id, c.full_name, COUNT(*) AS alert_cnt, MAX(fa.risk_score) AS max_risk, SUM(t.amount) AS flagged_amount FROM clients c JOIN accounts a ON c.client_id = a.client_id JOIN transactions t ON a.account_id = t.account_id JOIN fraud_alerts fa ON t.tx_id = fa.tx_id GROUP BY c.client_id, c.full_name ORDER BY max_risk DESC, c.client_id;'
    },
    {
      id: 'cmp-09', title: 'Deduplicated Flagged Transaction Totals', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'Avoid alert fan-out! Find clients with alerts, reporting distinct_flagged_tx (COUNT(*)) and unique_flagged_volume (SUM(t.amount) counted ONCE per unique alerted tx_id). Return client_id, full_name, distinct_flagged_tx, unique_flagged_volume, ordered by client_id.',
      hints: ['First reduce fraud_alerts to SELECT DISTINCT tx_id in a CTE.', 'Then join transactions -> accounts -> clients.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c;',
      solution: 'WITH flagged_tx AS (SELECT DISTINCT tx_id FROM fraud_alerts) SELECT c.client_id, c.full_name, COUNT(*) AS distinct_flagged_tx, SUM(t.amount) AS unique_flagged_volume FROM flagged_tx ft JOIN transactions t ON ft.tx_id = t.tx_id JOIN accounts a ON t.account_id = a.account_id JOIN clients c ON a.client_id = c.client_id GROUP BY c.client_id, c.full_name ORDER BY c.client_id;'
    },
    {
      id: 'cmp-10', title: 'Active Accounts With Open Fraud Alerts', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'List a.account_id, c.full_name, a.status, fa.rule_code, fa.risk_score for accounts currently \'active\' that triggered an unresolved (resolved = 0) alert, ordered by a.account_id, fa.alert_id.',
      hints: ['Join accounts -> clients, transactions, fraud_alerts.', 'Filter a.status = \'active\' AND fa.resolved = 0.'],
      starter: 'SELECT a.account_id, c.full_name, a.status FROM accounts a JOIN clients c ON a.client_id = c.client_id;',
      solution: "SELECT a.account_id, c.full_name, a.status, fa.rule_code, fa.risk_score FROM accounts a JOIN clients c ON a.client_id = c.client_id JOIN transactions t ON a.account_id = t.account_id JOIN fraud_alerts fa ON t.tx_id = fa.tx_id WHERE a.status = 'active' AND fa.resolved = 0 ORDER BY a.account_id, fa.alert_id;"
    },
    {
      id: 'cmp-11', title: 'Referrer Network Asset Value', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For each client who referred at least 1 other client, count referees (COUNT(DISTINCT c.client_id)) and sum the referred clients\' active balances (referred_active_bal). Return referrer_id, referrer_name, referees, referred_active_bal, sorted by referrer_id.',
      hints: ['Join clients r -> clients c ON c.referrer_id = r.client_id.', 'LEFT JOIN accounts a ON c.client_id = a.client_id AND a.status = \'active\'.'],
      starter: 'SELECT r.client_id AS referrer_id, r.full_name AS referrer_name FROM clients r;',
      solution: "SELECT r.client_id AS referrer_id, r.full_name AS referrer_name, COUNT(DISTINCT c.client_id) AS referees, COALESCE(SUM(a.balance), 0) AS referred_active_bal FROM clients r JOIN clients c ON c.referrer_id = r.client_id LEFT JOIN accounts a ON c.client_id = a.client_id AND a.status = 'active' GROUP BY r.client_id, r.full_name ORDER BY r.client_id;"
    },
    {
      id: 'cmp-12', title: 'Multi-Currency Portfolio INR Valuation', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'Normalize all balances to INR (USD * 83, INR * 1) per client across ALL clients (LEFT JOIN), returning client_id, full_name, inr_equivalent, sorted by inr_equivalent DESC, client_id.',
      hints: ['Use COALESCE(SUM(CASE WHEN a.currency = \'USD\' THEN a.balance * 83 ELSE a.balance END), 0).', 'Left join accounts onto clients.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c;',
      solution: "SELECT c.client_id, c.full_name, ROUND(COALESCE(SUM(CASE WHEN a.currency = 'USD' THEN a.balance * 83 ELSE a.balance END), 0), 2) AS inr_equivalent FROM clients c LEFT JOIN accounts a ON c.client_id = a.client_id GROUP BY c.client_id, c.full_name ORDER BY inr_equivalent DESC, c.client_id;"
    },
    {
      id: 'cmp-13', title: 'Branch Outbound Transfer Volume', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For branches that sent at least one \'transfer\' (tx_type = \'transfer\'), show branch_name, outbound_transfers (COUNT(*)), and outbound_amt (SUM(t.amount)), ordered by outbound_amt DESC.',
      hints: ['Join transactions -> accounts -> clients -> branches.', 'Filter tx_type = \'transfer\'.'],
      starter: 'SELECT b.branch_name FROM branches b;',
      solution: "SELECT b.branch_name, COUNT(*) AS outbound_transfers, SUM(t.amount) AS outbound_amt FROM transactions t JOIN accounts a ON t.account_id = a.account_id JOIN clients c ON a.client_id = c.client_id JOIN branches b ON c.branch_id = b.branch_id WHERE t.tx_type = 'transfer' GROUP BY b.branch_id, b.branch_name ORDER BY outbound_amt DESC;"
    },
    {
      id: 'cmp-14', title: 'Above-Average Account Balance Within Tier', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'Compare each active account\'s balance against the average balance of active accounts in the same currency AND kyc_tier. Return kyc_tier, currency, account_id, full_name, balance strictly above cohort average, sorted by account_id.',
      hints: ['Compute AVG(a.balance) OVER (PARTITION BY c.kyc_tier, a.currency) in a CTE.', 'Filter balance > cohort_avg.'],
      starter: 'SELECT c.kyc_tier, a.currency, a.account_id, c.full_name, a.balance FROM accounts a JOIN clients c ON a.client_id = c.client_id;',
      solution: "WITH cohort AS (SELECT c.kyc_tier, a.currency, a.account_id, c.full_name, a.balance, AVG(a.balance) OVER (PARTITION BY c.kyc_tier, a.currency) AS cohort_avg FROM accounts a JOIN clients c ON a.client_id = c.client_id WHERE a.status = 'active') SELECT kyc_tier, currency, account_id, full_name, balance FROM cohort WHERE balance > cohort_avg ORDER BY account_id;"
    },
    {
      id: 'cmp-15', title: 'Open Alert Exposure vs Account Balance', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For every transaction with an unresolved alert (resolved = 0), display fa.alert_id, c.full_name, a.balance, t.amount, and pct_of_balance (ROUND(100.0 * t.amount / NULLIF(a.balance, 0), 1)), sorted by fa.alert_id.',
      hints: ['Join fraud_alerts -> transactions -> accounts -> clients.', 'Filter fa.resolved = 0.'],
      starter: 'SELECT fa.alert_id, fa.risk_score FROM fraud_alerts fa WHERE fa.resolved = 0;',
      solution: 'SELECT fa.alert_id, c.full_name, a.balance, t.amount, ROUND(100.0 * t.amount / NULLIF(a.balance, 0), 1) AS pct_of_balance FROM fraud_alerts fa JOIN transactions t ON fa.tx_id = t.tx_id JOIN accounts a ON t.account_id = a.account_id JOIN clients c ON a.client_id = c.client_id WHERE fa.resolved = 0 ORDER BY fa.alert_id;'
    },
    {
      id: 'cmp-16', title: 'Clinic Doctor Consultation Fee Rank', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'For each clinic with doctors, output c.clinic_name, d.full_name, d.consultation_fee, and fee_rank (DENSE_RANK() descending within clinic). Order by c.clinic_name, fee_rank, d.doctor_id.',
      hints: ['Partition DENSE_RANK() by c.clinic_id.', 'Join doctors and clinics.'],
      starter: 'SELECT c.clinic_name, d.full_name, d.consultation_fee FROM doctors d JOIN clinics c ON d.clinic_id = c.clinic_id;',
      solution: 'SELECT c.clinic_name, d.full_name, d.consultation_fee, DENSE_RANK() OVER (PARTITION BY c.clinic_id ORDER BY d.consultation_fee DESC) AS fee_rank FROM doctors d JOIN clinics c ON d.clinic_id = c.clinic_id ORDER BY c.clinic_name, fee_rank, d.doctor_id;'
    },
    {
      id: 'cmp-17', title: 'Patient Lifetime Hospitalization & Rx Load', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'Pre-aggregate prescriptions per admission_id in a CTE so multi-Rx admissions do NOT duplicate total_bill, then join to patients and admissions to return patient_id, full_name, admissions (COUNT(a.admission_id)), total_billed, total_rxs, ordered by patient_id.',
      hints: ['Create rx_per_adm AS (SELECT admission_id, COUNT(*) AS rx_cnt FROM prescriptions GROUP BY admission_id) first.', 'Left join onto patients -> admissions.'],
      starter: 'SELECT p.patient_id, p.full_name FROM patients p;',
      solution: 'WITH rx_per_adm AS (SELECT admission_id, COUNT(*) AS rx_cnt FROM prescriptions GROUP BY admission_id) SELECT p.patient_id, p.full_name, COUNT(a.admission_id) AS admissions, COALESCE(SUM(a.total_bill), 0) AS total_billed, COALESCE(SUM(rx.rx_cnt), 0) AS total_rxs FROM patients p LEFT JOIN admissions a ON p.patient_id = a.patient_id LEFT JOIN rx_per_adm rx ON a.admission_id = rx.admission_id GROUP BY p.patient_id, p.full_name ORDER BY p.patient_id;'
    },
    {
      id: 'cmp-18', title: 'Doctor Clinical Billing vs Consultation Fee', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every doctor who has billed admissions, compute doctor_id, full_name, consultation_fee, billed_total (SUM(a.total_bill)), and bill_to_fee_ratio (ROUND(1.0 * SUM(a.total_bill) / d.consultation_fee, 1)), ordered by billed_total DESC.',
      hints: ['Filter a.total_bill IS NOT NULL.', 'Group by d.doctor_id, d.full_name, d.consultation_fee.'],
      starter: 'SELECT d.doctor_id, d.full_name, d.consultation_fee FROM doctors d;',
      solution: 'SELECT d.doctor_id, d.full_name, d.consultation_fee, SUM(a.total_bill) AS billed_total, ROUND(1.0 * SUM(a.total_bill) / d.consultation_fee, 1) AS bill_to_fee_ratio FROM doctors d JOIN admissions a ON d.doctor_id = a.doctor_id WHERE a.total_bill IS NOT NULL GROUP BY d.doctor_id, d.full_name, d.consultation_fee ORDER BY billed_total DESC;'
    },
    {
      id: 'cmp-19', title: 'Specialty Drug Intensity Audit', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'Join clinics -> doctors -> admissions -> prescriptions to compute per specialty: rx_count (COUNT(*)), total_mg_days (SUM(pr.dosage_mg * pr.days_supply)), sorted by rx_count DESC, c.specialty.',
      hints: ['Four-table join grouped by c.specialty.', 'Order by rx_count DESC, c.specialty.'],
      starter: 'SELECT c.specialty FROM clinics c;',
      solution: 'SELECT c.specialty, COUNT(*) AS rx_count, SUM(pr.dosage_mg * pr.days_supply) AS total_mg_days FROM clinics c JOIN doctors d ON c.clinic_id = d.clinic_id JOIN admissions a ON d.doctor_id = a.doctor_id JOIN prescriptions pr ON a.admission_id = pr.admission_id GROUP BY c.specialty ORDER BY rx_count DESC, c.specialty;'
    },
    {
      id: 'cmp-20', title: 'Patients With Multiple Distinct Diagnoses', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'Find p.patient_id, p.full_name, diag_cnt (COUNT(DISTINCT a.diagnosis_code)) for patients admitted for at least 2 distinct diagnosis codes, sorted by p.patient_id.',
      hints: ['Join patients -> admissions.', 'Filter HAVING COUNT(DISTINCT a.diagnosis_code) >= 2.'],
      starter: 'SELECT p.patient_id, p.full_name FROM patients p;',
      solution: 'SELECT p.patient_id, p.full_name, COUNT(DISTINCT a.diagnosis_code) AS diag_cnt FROM patients p JOIN admissions a ON p.patient_id = a.patient_id GROUP BY p.patient_id, p.full_name HAVING COUNT(DISTINCT a.diagnosis_code) >= 2 ORDER BY p.patient_id;'
    },
    {
      id: 'cmp-21', title: 'Department Chief Direct-Report Billing', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'For department chiefs (s.supervisor_id IS NULL), sum all billed admissions handled by doctors directly supervised by them (d.supervisor_id = s.doctor_id). Return s.doctor_id, s.full_name AS chief, team_billed, sorted by s.doctor_id.',
      hints: ['Join doctors s -> LEFT JOIN doctors d ON d.supervisor_id = s.doctor_id -> LEFT JOIN admissions a.', 'Filter s.supervisor_id IS NULL.'],
      starter: 'SELECT s.doctor_id, s.full_name AS chief FROM doctors s WHERE s.supervisor_id IS NULL;',
      solution: 'SELECT s.doctor_id, s.full_name AS chief, COALESCE(SUM(a.total_bill), 0) AS team_billed FROM doctors s LEFT JOIN doctors d ON d.supervisor_id = s.doctor_id LEFT JOIN admissions a ON a.doctor_id = d.doctor_id WHERE s.supervisor_id IS NULL GROUP BY s.doctor_id, s.full_name ORDER BY s.doctor_id;'
    },
    {
      id: 'cmp-22', title: 'Basket Amount vs Recorded Order Total', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['shop'], orderMatters: true,
      goal: 'Compare o.amount against calc_amount (ROUND(SUM(oi.quantity * p.price), 2)) for every order having order_items. Return o.order_id, o.amount, calc_amount, diff (ROUND(COALESCE(o.amount, 0) - SUM(oi.quantity * p.price), 2)), ordered by o.order_id.',
      hints: ['Join orders, order_items, products.', 'Group by o.order_id, o.amount.'],
      starter: 'SELECT o.order_id, o.amount FROM orders o;',
      solution: 'SELECT o.order_id, o.amount, ROUND(SUM(oi.quantity * p.price), 2) AS calc_amount, ROUND(COALESCE(o.amount, 0) - SUM(oi.quantity * p.price), 2) AS diff FROM orders o JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id GROUP BY o.order_id, o.amount ORDER BY o.order_id;'
    },
    {
      id: 'cmp-23', title: 'Customer Category Diversity Leaderboard', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['shop'], orderMatters: true,
      goal: 'For customers who ordered delivered goods, count categories_bought (COUNT(DISTINCT p.category)) and distinct_products (COUNT(DISTINCT p.product_id)). Sort by categories_bought DESC, distinct_products DESC, c.customer_id.',
      hints: ['Join customers -> orders -> order_items -> products.', 'Filter o.status = \'delivered\'.'],
      starter: 'SELECT c.customer_id, c.name FROM customers c;',
      solution: "SELECT c.customer_id, c.name, COUNT(DISTINCT p.category) AS categories_bought, COUNT(DISTINCT p.product_id) AS distinct_products FROM customers c JOIN orders o ON c.customer_id = o.customer_id JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE o.status = 'delivered' GROUP BY c.customer_id, c.name ORDER BY categories_bought DESC, distinct_products DESC, c.customer_id;"
    },
    {
      id: 'cmp-24', title: 'Co-Purchased Product Pairs', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['shop'], orderMatters: true,
      goal: 'Find pairs of distinct products bought together inside the same order_id (oi1.product_id < oi2.product_id). Return p1.name AS prod_a, p2.name AS prod_b, co_orders (COUNT(*)), ordered by co_orders DESC, prod_a, prod_b.',
      hints: ['Self-join order_items on oi1.order_id = oi2.order_id AND oi1.product_id < oi2.product_id.', 'Join products twice to display names.'],
      starter: 'SELECT p1.name AS prod_a, p2.name AS prod_b FROM order_items oi1;',
      solution: 'SELECT p1.name AS prod_a, p2.name AS prod_b, COUNT(*) AS co_orders FROM order_items oi1 JOIN order_items oi2 ON oi1.order_id = oi2.order_id AND oi1.product_id < oi2.product_id JOIN products p1 ON oi1.product_id = p1.product_id JOIN products p2 ON oi2.product_id = p2.product_id GROUP BY p1.product_id, p1.name, p2.product_id, p2.name ORDER BY co_orders DESC, prod_a, prod_b;'
    },
    {
      id: 'cmp-25', title: 'Top Product Per Country by Revenue', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['shop'], orderMatters: true,
      goal: 'Using a CTE, aggregate delivered item revenue (ROUND(SUM(oi.quantity * p.price), 2)) by (country, product_name), then keep rank 1 per country. Output country, product_name, rev, sorted by country, product_name.',
      hints: ['CTE 1 aggregates 4 tables (o.status = \'delivered\').', 'CTE 2 applies RANK() OVER (PARTITION BY country ORDER BY rev DESC).'],
      starter: 'SELECT c.country, p.name AS product_name FROM customers c;',
      solution: "WITH prod_rev AS (SELECT c.country, p.name AS product_name, ROUND(SUM(oi.quantity * p.price), 2) AS rev FROM customers c JOIN orders o ON c.customer_id = o.customer_id JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE o.status = 'delivered' GROUP BY c.country, p.product_id, p.name), r AS (SELECT country, product_name, rev, RANK() OVER (PARTITION BY country ORDER BY rev DESC) AS rnk FROM prod_rev) SELECT country, product_name, rev FROM r WHERE rnk = 1 ORDER BY country, product_name;"
    },
    {
      id: 'cmp-26', title: 'Country Conversion Rate vs Traffic', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['web'], orderMatters: true,
      goal: 'Per user country (LEFT JOIN page_views), show country, users_cnt (COUNT(DISTINCT u.user_id)), checkouts (COUNT(DISTINCT CASE WHEN p.page_url = \'/checkout\' THEN u.user_id END)), and conv_pct, ordered by conv_pct DESC, country.',
      hints: ['Count distinct converting users divided by distinct registered users per country.', 'Multiply numerator by 100.0 for floating division.'],
      starter: 'SELECT u.country FROM users u;',
      solution: "SELECT u.country, COUNT(DISTINCT u.user_id) AS users_cnt, COUNT(DISTINCT CASE WHEN p.page_url = '/checkout' THEN u.user_id END) AS checkouts, ROUND(100.0 * COUNT(DISTINCT CASE WHEN p.page_url = '/checkout' THEN u.user_id END) / COUNT(DISTINCT u.user_id), 1) AS conv_pct FROM users u LEFT JOIN page_views p ON u.user_id = p.user_id GROUP BY u.country ORDER BY conv_pct DESC, u.country;"
    },
    {
      id: 'cmp-27', title: 'HR Dept Outperformers & Manager Roster', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hr'], orderMatters: true,
      goal: 'Join departments and employees (plus self-join for manager) to list employees earning MORE than their department average. Return d.dept_name, ds.name, ds.salary, mgr (COALESCE(m.name, \'None\')), sorted by ds.salary DESC, ds.name.',
      hints: ['Compute AVG(salary) OVER (PARTITION BY dept_id) in a CTE first.', 'Join departments and managers outside the CTE.'],
      starter: 'SELECT d.dept_name, e.name, e.salary FROM employees e JOIN departments d ON e.dept_id = d.dept_id;',
      solution: "WITH dept_stats AS (SELECT emp_id, name, dept_id, manager_id, salary, AVG(salary) OVER (PARTITION BY dept_id) AS d_avg FROM employees WHERE salary IS NOT NULL AND dept_id IS NOT NULL) SELECT d.dept_name, ds.name, ds.salary, COALESCE(m.name, 'None') AS mgr FROM dept_stats ds JOIN departments d ON ds.dept_id = d.dept_id LEFT JOIN employees m ON ds.manager_id = m.emp_id WHERE ds.salary > ds.d_avg ORDER BY ds.salary DESC, ds.name;"
    },
    {
      id: 'cmp-28', title: 'Branch Fraud Alert Matrix', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For every branch (LEFT JOIN all the way to fraud_alerts), count alerts (COUNT(fa.alert_id)) and avg_risk (ROUND(COALESCE(AVG(fa.risk_score), 0), 1)), ordered by alerts DESC, b.branch_id.',
      hints: ['Chain branches -> clients -> accounts -> transactions -> fraud_alerts with LEFT JOINs.', 'Order by alerts DESC, b.branch_id.'],
      starter: 'SELECT b.branch_id, b.branch_name FROM branches b;',
      solution: 'SELECT b.branch_id, b.branch_name, COUNT(fa.alert_id) AS alerts, ROUND(COALESCE(AVG(fa.risk_score), 0), 1) AS avg_risk FROM branches b LEFT JOIN clients c ON b.branch_id = c.branch_id LEFT JOIN accounts a ON c.client_id = a.client_id LEFT JOIN transactions t ON a.account_id = t.account_id LEFT JOIN fraud_alerts fa ON t.tx_id = fa.tx_id GROUP BY b.branch_id, b.branch_name ORDER BY alerts DESC, b.branch_id;'
    },
    {
      id: 'cmp-29', title: 'Active Inpatients & Prescription Counts', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'Find currently open admissions (a.discharge_date IS NULL) along with patient name, attending doctor, and prescription count (rx_cnt). Order by a.admission_id.',
      hints: ['Join admissions -> patients, doctors, and LEFT JOIN prescriptions.', 'Filter a.discharge_date IS NULL.'],
      starter: 'SELECT a.admission_id FROM admissions a WHERE a.discharge_date IS NULL;',
      solution: 'SELECT a.admission_id, p.full_name AS patient, d.full_name AS doctor, COUNT(pr.rx_id) AS rx_cnt FROM admissions a JOIN patients p ON a.patient_id = p.patient_id JOIN doctors d ON a.doctor_id = d.doctor_id LEFT JOIN prescriptions pr ON a.admission_id = pr.admission_id WHERE a.discharge_date IS NULL GROUP BY a.admission_id, p.full_name, d.full_name ORDER BY a.admission_id;'
    },
    {
      id: 'cmp-30', title: 'Transfers Touching Frozen or Closed Accounts', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find transactions where counterparty_account_id belongs to a \'frozen\' or \'closed\' account, OR the sender account itself is \'frozen\'. Return t.tx_id, a1.status AS src_status, dst_status (COALESCE(a2.status, \'External\')), t.amount, sorted by t.tx_id.',
      hints: ['Join accounts a1 on t.account_id and LEFT JOIN accounts a2 on t.counterparty_account_id.', 'Check a1.status = \'frozen\' OR a2.status IN (\'frozen\', \'closed\').'],
      starter: 'SELECT t.tx_id, t.amount FROM transactions t;',
      solution: "SELECT t.tx_id, a1.status AS src_status, COALESCE(a2.status, 'External') AS dst_status, t.amount FROM transactions t JOIN accounts a1 ON t.account_id = a1.account_id LEFT JOIN accounts a2 ON t.counterparty_account_id = a2.account_id WHERE a1.status = 'frozen' OR a2.status IN ('frozen', 'closed') ORDER BY t.tx_id;"
    },
    {
      id: 'cmp-31', title: 'Highest-Revenue Diagnosis Per Clinic', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'For every clinic with billed admissions, find the diagnosis_code generating the highest SUM(a.total_bill). Return clinic_name, diagnosis_code, diag_rev, sorted by clinic_name, diagnosis_code.',
      hints: ['CTE 1 sums total_bill by (clinic_id, clinic_name, diagnosis_code).', 'CTE 2 ranks by diag_rev DESC.'],
      starter: 'SELECT c.clinic_name, a.diagnosis_code FROM clinics c;',
      solution: 'WITH diag_rev AS (SELECT c.clinic_id, c.clinic_name, a.diagnosis_code, SUM(a.total_bill) AS diag_rev FROM clinics c JOIN doctors d ON c.clinic_id = d.clinic_id JOIN admissions a ON d.doctor_id = a.doctor_id WHERE a.total_bill IS NOT NULL GROUP BY c.clinic_id, c.clinic_name, a.diagnosis_code), r AS (SELECT clinic_name, diagnosis_code, diag_rev, RANK() OVER (PARTITION BY clinic_id ORDER BY diag_rev DESC) AS rnk FROM diag_rev) SELECT clinic_name, diagnosis_code, diag_rev FROM r WHERE rnk = 1 ORDER BY clinic_name, diagnosis_code;'
    },
    {
      id: 'cmp-32', title: 'All-Account Inbound vs Outbound Activity', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For every account (account_id, balance), compute total inbound (credits on account_id + transfers where counterparty_account_id = account_id) and outbound (debit/transfer/fee on account_id) in CTEs. Return account_id, balance, inbound, outbound, ordered by account_id.',
      hints: ['Aggregate credits + incoming transfers via UNION ALL then SUM.', 'Left join inbound and outbound CTEs onto accounts.'],
      starter: 'SELECT a.account_id, a.balance FROM accounts a;',
      solution: "WITH in_amt AS (SELECT account_id, SUM(amount) AS amt FROM transactions WHERE tx_type = 'credit' GROUP BY account_id UNION ALL SELECT counterparty_account_id AS account_id, SUM(amount) AS amt FROM transactions WHERE tx_type = 'transfer' AND counterparty_account_id IS NOT NULL GROUP BY counterparty_account_id), in_sum AS (SELECT account_id, SUM(amt) AS inbound FROM in_amt GROUP BY account_id), out_sum AS (SELECT account_id, SUM(amount) AS outbound FROM transactions WHERE tx_type IN ('debit', 'transfer', 'fee') GROUP BY account_id) SELECT a.account_id, a.balance, COALESCE(i.inbound, 0) AS inbound, COALESCE(o.outbound, 0) AS outbound FROM accounts a LEFT JOIN in_sum i ON a.account_id = i.account_id LEFT JOIN out_sum o ON a.account_id = o.account_id ORDER BY a.account_id;"
    },
    {
      id: 'cmp-33', title: 'High-Value Unflagged Credits Investigation', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find \'credit\' transactions exceeding the overall average \'credit\' amount that currently have NO fraud_alerts entry. Output t.tx_id, c.full_name, t.tx_type, t.amount, ordered by t.amount DESC.',
      hints: ['Use a scalar subquery for AVG(amount) of credits.', 'LEFT JOIN fraud_alerts with fa.alert_id IS NULL.'],
      starter: 'SELECT t.tx_id, t.tx_type, t.amount FROM transactions t;',
      solution: "SELECT t.tx_id, c.full_name, t.tx_type, t.amount FROM transactions t JOIN accounts a ON t.account_id = a.account_id JOIN clients c ON a.client_id = c.client_id LEFT JOIN fraud_alerts fa ON t.tx_id = fa.tx_id WHERE t.tx_type = 'credit' AND fa.alert_id IS NULL AND t.amount > (SELECT AVG(amount) FROM transactions WHERE tx_type = 'credit') ORDER BY t.amount DESC;"
    },
    {
      id: 'cmp-34', title: 'Local vs Travel Patient Admissions by City', difficulty: 'Medium', track: 'Complex Schemas',
      ds: ['hospital'], orderMatters: true,
      goal: 'Compare each patient city\'s local vs out-of-city admissions: return p.city, local_adm (SUM(CASE WHEN p.city = c.city THEN 1 ELSE 0 END)), travel_adm (SUM(CASE WHEN p.city <> c.city THEN 1 ELSE 0 END)), ordered by p.city.',
      hints: ['Join admissions -> patients and doctors -> clinics.', 'Group by p.city.'],
      starter: 'SELECT p.city FROM patients p;',
      solution: 'SELECT p.city, SUM(CASE WHEN p.city = c.city THEN 1 ELSE 0 END) AS local_adm, SUM(CASE WHEN p.city <> c.city THEN 1 ELSE 0 END) AS travel_adm FROM admissions a JOIN patients p ON a.patient_id = p.patient_id JOIN doctors d ON a.doctor_id = d.doctor_id JOIN clinics c ON d.clinic_id = c.clinic_id GROUP BY p.city ORDER BY p.city;'
    },
    {
      id: 'cmp-35', title: 'Top Spender Per Customer Country', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['shop'], orderMatters: true,
      goal: 'For every country having delivered spend, identify the #1 customer (country, name, total_spend) via CTE + RANK(). Order by country, name.',
      hints: ['Aggregate delivered o.amount per (c.country, c.customer_id, c.name) first.', 'Rank within country in CTE 2.'],
      starter: 'SELECT c.country, c.name FROM customers c;',
      solution: "WITH spend AS (SELECT c.country, c.customer_id, c.name, SUM(o.amount) AS total_spend FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' AND o.amount IS NOT NULL GROUP BY c.country, c.customer_id, c.name), r AS (SELECT country, name, total_spend, RANK() OVER (PARTITION BY country ORDER BY total_spend DESC) AS rnk FROM spend) SELECT country, name, total_spend FROM r WHERE rnk = 1 ORDER BY country, name;"
    },
    {
      id: 'cmp-36', title: 'Complete Client Funnel Summary Card', difficulty: 'Hard', track: 'Complex Schemas',
      ds: ['fintech'], orderMatters: true,
      goal: 'For every client (client_id, full_name), compute acct_cnt (COUNT(DISTINCT a.account_id)), tx_cnt (COUNT(DISTINCT t.tx_id)), and alert_cnt (COUNT(DISTINCT fa.alert_id)) WITHOUT join inflation. Sort by client_id.',
      hints: ['Use COUNT(DISTINCT ...) across left joins clients -> accounts -> transactions -> fraud_alerts.', 'Sort by c.client_id.'],
      starter: 'SELECT c.client_id, c.full_name FROM clients c;',
      solution: 'SELECT c.client_id, c.full_name, COUNT(DISTINCT a.account_id) AS acct_cnt, COUNT(DISTINCT t.tx_id) AS tx_cnt, COUNT(DISTINCT fa.alert_id) AS alert_cnt FROM clients c LEFT JOIN accounts a ON c.client_id = a.client_id LEFT JOIN transactions t ON a.account_id = t.account_id LEFT JOIN fraud_alerts fa ON t.tx_id = fa.tx_id GROUP BY c.client_id, c.full_name ORDER BY c.client_id;'
    },

    // =========================================================================
    // DATE & TIME (+30 -> 34 total)
    // =========================================================================
    {
      id: 'dtm-05', title: 'Hires By Calendar Year', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hr'], orderMatters: true,
      goal: 'Count how many employees were hired in each hire_year (YEAR(hire_date)), returning hire_year and hires (COUNT(*)), ordered by hire_year.',
      hints: ['Use YEAR(hire_date) in both SELECT and GROUP BY.', 'Order by hire_year.'],
      starter: 'SELECT hire_date FROM employees;',
      solution: 'SELECT YEAR(hire_date) AS hire_year, COUNT(*) AS hires FROM employees GROUP BY YEAR(hire_date) ORDER BY hire_year;'
    },
    {
      id: 'dtm-06', title: 'Tenure Days vs Cutoff Date', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hr'], orderMatters: true,
      goal: 'Calculate tenure_days (DATEDIFF(\'2025-01-01\', hire_date)) for every employee. Return emp_id, name, hire_date, tenure_days, ordered by tenure_days DESC.',
      hints: ['Use DATEDIFF(\'2025-01-01\', hire_date).', 'Order by tenure_days DESC.'],
      starter: 'SELECT emp_id, name, hire_date FROM employees;',
      solution: "SELECT emp_id, name, hire_date, DATEDIFF('2025-01-01', hire_date) AS tenure_days FROM employees ORDER BY tenure_days DESC;"
    },
    {
      id: 'dtm-07', title: '90-Day Probation End Date', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hr'], orderMatters: true,
      goal: 'For employees hired from 2022-01-01 onward, compute their 90-day probation end date using DATE_ADD(hire_date, INTERVAL 90 DAY). Return name, hire_date, probation_end, sorted by hire_date.',
      hints: ['Filter hire_date >= \'2022-01-01\'.', 'Apply DATE_ADD(hire_date, INTERVAL 90 DAY).'],
      starter: 'SELECT name, hire_date FROM employees;',
      solution: "SELECT name, hire_date, DATE_ADD(hire_date, INTERVAL 90 DAY) AS probation_end FROM employees WHERE hire_date >= '2022-01-01' ORDER BY hire_date;"
    },
    {
      id: 'dtm-08', title: 'Hires by Quarter Breakdown', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hr'], orderMatters: true,
      goal: 'Group employee hires by QUARTER(hire_date) (qtr) to show qtr and hires (COUNT(*)), ordered by qtr.',
      hints: ['Use QUARTER(hire_date) in SELECT and GROUP BY.', 'Order by qtr.'],
      starter: 'SELECT hire_date FROM employees;',
      solution: 'SELECT QUARTER(hire_date) AS qtr, COUNT(*) AS hires FROM employees GROUP BY QUARTER(hire_date) ORDER BY qtr;'
    },
    {
      id: 'dtm-09', title: 'Monthly All-Order Volume Buckets', difficulty: 'Medium', track: 'Date & Time',
      ds: ['shop'], orderMatters: true,
      goal: 'Aggregate ALL orders by DATE_TRUNC(\'month\', order_date) (order_month), returning order_month, order_cnt (COUNT(*)), revenue (COALESCE(SUM(amount), 0)), ordered by order_month.',
      hints: ['Use DATE_TRUNC(\'month\', order_date) in SELECT and GROUP BY.', 'Include cancelled and pending orders too.'],
      starter: 'SELECT order_date, amount FROM orders;',
      solution: "SELECT DATE_TRUNC('month', order_date) AS order_month, COUNT(*) AS order_cnt, COALESCE(SUM(amount), 0) AS revenue FROM orders GROUP BY DATE_TRUNC('month', order_date) ORDER BY order_month;"
    },
    {
      id: 'dtm-10', title: 'Orders Within 250 Days of Customer Signup', difficulty: 'Medium', track: 'Date & Time',
      ds: ['shop'], orderMatters: true,
      goal: 'Find o.order_id, c.name, c.signup_date, o.order_date, days_since_signup (DATEDIFF(o.order_date, c.signup_date)) where DATEDIFF(o.order_date, c.signup_date) BETWEEN 0 AND 250, ordered by o.order_id.',
      hints: ['Join orders and customers.', 'Filter DATEDIFF(o.order_date, c.signup_date) BETWEEN 0 AND 250.'],
      starter: 'SELECT o.order_id, c.name, c.signup_date, o.order_date FROM orders o JOIN customers c ON o.customer_id = c.customer_id;',
      solution: 'SELECT o.order_id, c.name, c.signup_date, o.order_date, DATEDIFF(o.order_date, c.signup_date) AS days_since_signup FROM orders o JOIN customers c ON o.customer_id = c.customer_id WHERE DATEDIFF(o.order_date, c.signup_date) BETWEEN 0 AND 250 ORDER BY o.order_id;'
    },
    {
      id: 'dtm-11', title: 'Quarterly Delivered Revenue Growth', difficulty: 'Medium', track: 'Date & Time',
      ds: ['shop'], orderMatters: true,
      goal: 'For \'delivered\' orders (amount IS NOT NULL), group by YEAR(order_date) (yr) and QUARTER(order_date) (qtr), computing rev (SUM(amount)) and prev_qtr_rev via LAG, ordered by yr, qtr.',
      hints: ['Aggregate in a CTE first.', 'Apply LAG(rev) OVER (ORDER BY yr, qtr).'],
      starter: 'SELECT order_date, amount FROM orders;',
      solution: "WITH q AS (SELECT YEAR(order_date) AS yr, QUARTER(order_date) AS qtr, SUM(amount) AS rev FROM orders WHERE status = 'delivered' AND amount IS NOT NULL GROUP BY YEAR(order_date), QUARTER(order_date)) SELECT yr, qtr, rev, LAG(rev) OVER (ORDER BY yr, qtr) AS prev_qtr_rev FROM q ORDER BY yr, qtr;"
    },
    {
      id: 'dtm-12', title: 'Days Between Consecutive Ananya Orders', difficulty: 'Medium', track: 'Date & Time',
      ds: ['shop'], orderMatters: true,
      goal: 'For customer 1 (Ananya), list order_id, order_date, prev_date (LAG(order_date)), and days_gap (DATEDIFF(order_date, LAG(order_date) OVER (...))), ordered by order_date, order_id.',
      hints: ['Filter customer_id = 1.', 'Apply DATEDIFF(order_date, LAG(order_date) OVER (ORDER BY order_date, order_id)).'],
      starter: 'SELECT order_id, order_date FROM orders WHERE customer_id = 1;',
      solution: 'SELECT order_id, order_date, LAG(order_date) OVER (ORDER BY order_date, order_id) AS prev_date, DATEDIFF(order_date, LAG(order_date) OVER (ORDER BY order_date, order_id)) AS days_gap FROM orders WHERE customer_id = 1 ORDER BY order_date, order_id;'
    },
    {
      id: 'dtm-13', title: 'Hourly Traffic Histogram', difficulty: 'Easy', track: 'Date & Time',
      ds: ['web'], orderMatters: true,
      goal: 'Extract HOUR(view_time) (hr) from page_views and count hits (views) per hour, ordered by hr.',
      hints: ['Use HOUR(view_time) in SELECT, GROUP BY, and ORDER BY.', 'Count rows with COUNT(*).'],
      starter: 'SELECT view_time FROM page_views;',
      solution: 'SELECT HOUR(view_time) AS hr, COUNT(*) AS views FROM page_views GROUP BY HOUR(view_time) ORDER BY hr;'
    },
    {
      id: 'dtm-14', title: 'Daily Page Views & Session Bucket', difficulty: 'Easy', track: 'Date & Time',
      ds: ['web'], orderMatters: true,
      goal: 'Truncate view_time to DATE_TRUNC(\'day\', view_time) (view_day) and return view_day, hits (COUNT(*)), sessions (COUNT(DISTINCT session_id)), sorted by view_day.',
      hints: ['Use DATE_TRUNC(\'day\', view_time).', 'Order by view_day.'],
      starter: 'SELECT view_time, session_id FROM page_views;',
      solution: "SELECT DATE_TRUNC('day', view_time) AS view_day, COUNT(*) AS hits, COUNT(DISTINCT session_id) AS sessions FROM page_views GROUP BY DATE_TRUNC('day', view_time) ORDER BY view_day;"
    },
    {
      id: 'dtm-15', title: 'Morning vs Afternoon Web Traffic', difficulty: 'Medium', track: 'Date & Time',
      ds: ['web'], orderMatters: true,
      goal: 'Bucket page_views into daypart: \'Morning\' (HOUR(view_time) < 12) vs \'Afternoon+\' (>= 12), returning daypart and hits, ordered by daypart.',
      hints: ['Compute HOUR(view_time) inside a CASE in both SELECT and GROUP BY.', 'Order by daypart.'],
      starter: 'SELECT view_time FROM page_views;',
      solution: "SELECT CASE WHEN HOUR(view_time) < 12 THEN 'Morning' ELSE 'Afternoon+' END AS daypart, COUNT(*) AS hits FROM page_views GROUP BY CASE WHEN HOUR(view_time) < 12 THEN 'Morning' ELSE 'Afternoon+' END ORDER BY daypart;"
    },
    {
      id: 'dtm-16', title: 'Day-of-Week Web View Counts', difficulty: 'Medium', track: 'Date & Time',
      ds: ['web'], orderMatters: true,
      goal: 'Show DAYNAME(view_time) (day_name) and hits (COUNT(*)) for every weekday present in page_views, sorted by hits DESC, day_name ASC.',
      hints: ['Use DAYNAME(view_time) in SELECT and GROUP BY.', 'Sort by hits DESC, day_name ASC.'],
      starter: 'SELECT view_time FROM page_views;',
      solution: 'SELECT DAYNAME(view_time) AS day_name, COUNT(*) AS hits FROM page_views GROUP BY DAYNAME(view_time) ORDER BY hits DESC, day_name ASC;'
    },
    {
      id: 'dtm-17', title: 'Transaction Weekly Bucket Summary', difficulty: 'Medium', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'Group transactions by WEEK(tx_time) (wk_no) to display wk_no, tx_cnt (COUNT(*)), total_amt (SUM(amount)), sorted by wk_no.',
      hints: ['Use WEEK(tx_time) in SELECT and GROUP BY.', 'Order by wk_no.'],
      starter: 'SELECT tx_time, amount FROM transactions;',
      solution: 'SELECT WEEK(tx_time) AS wk_no, COUNT(*) AS tx_cnt, SUM(amount) AS total_amt FROM transactions GROUP BY WEEK(tx_time) ORDER BY wk_no;'
    },
    {
      id: 'dtm-18', title: 'Account Opening Lag From Join Date', difficulty: 'Medium', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'Calculate days_after_join (DATEDIFF(a.opened_date, c.joined_date)) and keep accounts opened strictly AFTER the client\'s join date (> 0). Return a.account_id, c.full_name, c.joined_date, a.opened_date, days_after_join, sorted by days_after_join DESC.',
      hints: ['Join accounts and clients.', 'Filter DATEDIFF(a.opened_date, c.joined_date) > 0.'],
      starter: 'SELECT a.account_id, c.full_name, c.joined_date, a.opened_date FROM accounts a JOIN clients c ON a.client_id = c.client_id;',
      solution: 'SELECT a.account_id, c.full_name, c.joined_date, a.opened_date, DATEDIFF(a.opened_date, c.joined_date) AS days_after_join FROM accounts a JOIN clients c ON a.client_id = c.client_id WHERE DATEDIFF(a.opened_date, c.joined_date) > 0 ORDER BY days_after_join DESC;'
    },
    {
      id: 'dtm-19', title: 'Late-Night & Dawn High-Amount Watch', difficulty: 'Easy', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find tx_id, tx_time, tx_type, amount for transactions occurring with (HOUR(tx_time) <= 6 OR HOUR(tx_time) >= 22) AND amount >= 5000, sorted by tx_time.',
      hints: ['Wrap the OR condition in parentheses before AND amount >= 5000.', 'Order by tx_time.'],
      starter: 'SELECT tx_id, tx_time, tx_type, amount FROM transactions;',
      solution: 'SELECT tx_id, tx_time, tx_type, amount FROM transactions WHERE (HOUR(tx_time) <= 6 OR HOUR(tx_time) >= 22) AND amount >= 5000 ORDER BY tx_time;'
    },
    {
      id: 'dtm-20', title: 'Investment Month-End & Annual Review Dates', difficulty: 'Easy', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'For \'investment\' accounts, show account_id, opened_date, month_end (LAST_DAY(opened_date)), and review_date (DATE_ADD(opened_date, INTERVAL 1 YEAR)), ordered by account_id.',
      hints: ['Filter account_type = \'investment\'.', 'Call LAST_DAY(...) and DATE_ADD(..., INTERVAL 1 YEAR).'],
      starter: 'SELECT account_id, opened_date FROM accounts;',
      solution: "SELECT account_id, opened_date, LAST_DAY(opened_date) AS month_end, DATE_ADD(opened_date, INTERVAL 1 YEAR) AS review_date FROM accounts WHERE account_type = 'investment' ORDER BY account_id;"
    },
    {
      id: 'dtm-21', title: 'Longest Discharged Inpatient Stays With Bill', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'For discharged admissions staying at least 3 days (DATEDIFF(discharge_date, admit_date) >= 3), return admission_id, diagnosis_code, total_bill, los_days, ordered by los_days DESC, admission_id.',
      hints: ['DATEDIFF(discharge_date, admit_date) >= 3 automatically skips NULL discharge_date.', 'Order by los_days DESC, admission_id.'],
      starter: 'SELECT admission_id, diagnosis_code, total_bill FROM admissions;',
      solution: 'SELECT admission_id, diagnosis_code, total_bill, DATEDIFF(discharge_date, admit_date) AS los_days FROM admissions WHERE discharge_date IS NOT NULL AND DATEDIFF(discharge_date, admit_date) >= 3 ORDER BY los_days DESC, admission_id;'
    },
    {
      id: 'dtm-22', title: 'Daily Cost Per Inpatient Day', difficulty: 'Medium', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'For discharged, billed admissions staying at least 1 day (DATEDIFF(discharge_date, admit_date) >= 1), compute cost_per_day (ROUND(1.0 * total_bill / DATEDIFF(discharge_date, admit_date), 0)). Output admission_id, diagnosis_code, cost_per_day, sorted by cost_per_day DESC.',
      hints: ['Include discharge_date IS NOT NULL AND total_bill IS NOT NULL AND DATEDIFF(...) >= 1.', 'Order by cost_per_day DESC.'],
      starter: 'SELECT admission_id, diagnosis_code, total_bill FROM admissions;',
      solution: 'SELECT admission_id, diagnosis_code, ROUND(1.0 * total_bill / DATEDIFF(discharge_date, admit_date), 0) AS cost_per_day FROM admissions WHERE discharge_date IS NOT NULL AND total_bill IS NOT NULL AND DATEDIFF(discharge_date, admit_date) >= 1 ORDER BY cost_per_day DESC;'
    },
    {
      id: 'dtm-23', title: 'Monthly Hospital Admissions Volume', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'Group admissions by DATE_TRUNC(\'month\', admit_date) (admit_month) to output admit_month, admits (COUNT(*)), billed_sum (COALESCE(SUM(total_bill), 0)), ordered by admit_month.',
      hints: ['Use DATE_TRUNC(\'month\', admit_date) on admit_date.', 'Order by admit_month.'],
      starter: 'SELECT admit_date, total_bill FROM admissions;',
      solution: "SELECT DATE_TRUNC('month', admit_date) AS admit_month, COUNT(*) AS admits, COALESCE(SUM(total_bill), 0) AS billed_sum FROM admissions GROUP BY DATE_TRUNC('month', admit_date) ORDER BY admit_month;"
    },
    {
      id: 'dtm-24', title: 'Rapid 45-Day Post-Discharge Readmissions', difficulty: 'Hard', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'Using LAG(discharge_date) OVER (PARTITION BY patient_id ORDER BY admit_date, admission_id) in a CTE, find repeat admissions where admit_date was within 45 days of prev_discharge. Return patient_id, admission_id, prev_discharge, admit_date, gap_days, sorted by patient_id, admission_id.',
      hints: ['Filter prev_discharge IS NOT NULL AND DATEDIFF(admit_date, prev_discharge) <= 45 outside the CTE.', 'Sort by patient_id, admission_id.'],
      starter: 'SELECT patient_id, admission_id, admit_date, discharge_date FROM admissions;',
      solution: 'WITH visits AS (SELECT patient_id, admission_id, admit_date, LAG(discharge_date) OVER (PARTITION BY patient_id ORDER BY admit_date, admission_id) AS prev_discharge FROM admissions) SELECT patient_id, admission_id, prev_discharge, admit_date, DATEDIFF(admit_date, prev_discharge) AS gap_days FROM visits WHERE prev_discharge IS NOT NULL AND DATEDIFF(admit_date, prev_discharge) <= 45 ORDER BY patient_id, admission_id;'
    },
    {
      id: 'dtm-25', title: '14-Day Prescription Finish Projection', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'For prescriptions with days_supply = 14, join admissions and compute course_end (DATE_ADD(a.admit_date, INTERVAL 14 DAY)). Return pr.rx_id, pr.drug_name, a.admit_date, course_end, sorted by pr.rx_id.',
      hints: ['Join prescriptions and admissions on admission_id.', 'Filter pr.days_supply = 14.'],
      starter: 'SELECT pr.rx_id, pr.drug_name, a.admit_date FROM prescriptions pr JOIN admissions a ON pr.admission_id = a.admission_id;',
      solution: 'SELECT pr.rx_id, pr.drug_name, a.admit_date, DATE_ADD(a.admit_date, INTERVAL 14 DAY) AS course_end FROM prescriptions pr JOIN admissions a ON pr.admission_id = a.admission_id WHERE pr.days_supply = 14 ORDER BY pr.rx_id;'
    },
    {
      id: 'dtm-26', title: '2024 Month Name Order Seasonality', difficulty: 'Easy', track: 'Date & Time',
      ds: ['shop'], orderMatters: true,
      goal: 'Show MONTH(order_date) (m_num), MONTHNAME(order_date) (m_name), and orders_cnt (COUNT(*)) for 2024 orders, sorted by m_num.',
      hints: ['Filter YEAR(order_date) = 2024.', 'Group by month number and name.'],
      starter: 'SELECT order_date FROM orders;',
      solution: 'SELECT MONTH(order_date) AS m_num, MONTHNAME(order_date) AS m_name, COUNT(*) AS orders_cnt FROM orders WHERE YEAR(order_date) = 2024 GROUP BY MONTH(order_date), MONTHNAME(order_date) ORDER BY m_num;'
    },
    {
      id: 'dtm-27', title: '45-Day Lookback Window via DATE_SUB', difficulty: 'Easy', track: 'Date & Time',
      ds: ['shop'], orderMatters: true,
      goal: 'Find all orders placed within 45 days up to \'2025-02-01\' using order_date >= DATE_SUB(\'2025-02-01\', INTERVAL 45 DAY) AND order_date <= \'2025-02-01\'. Return order_id, order_date, amount, sorted by order_date, order_id.',
      hints: ['Use DATE_SUB(\'2025-02-01\', INTERVAL 45 DAY).', 'Sort by order_date, order_id.'],
      starter: 'SELECT order_id, order_date, amount FROM orders;',
      solution: "SELECT order_id, order_date, amount FROM orders WHERE order_date >= DATE_SUB('2025-02-01', INTERVAL 45 DAY) AND order_date <= '2025-02-01' ORDER BY order_date, order_id;"
    },
    {
      id: 'dtm-28', title: 'Patient Age at Admission Year', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'Calculate approx_age (YEAR(a.admit_date) - p.birth_year) for each admission. Return a.admission_id, p.full_name, approx_age, sorted by approx_age DESC, a.admission_id.',
      hints: ['Join admissions and patients.', 'Subtract p.birth_year from YEAR(a.admit_date).'],
      starter: 'SELECT a.admission_id, p.full_name FROM admissions a JOIN patients p ON a.patient_id = p.patient_id;',
      solution: 'SELECT a.admission_id, p.full_name, (YEAR(a.admit_date) - p.birth_year) AS approx_age FROM admissions a JOIN patients p ON a.patient_id = p.patient_id ORDER BY approx_age DESC, a.admission_id;'
    },
    {
      id: 'dtm-29', title: 'Client Cohort Year-Month Formatting', difficulty: 'Easy', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'Format client joined_date into \'%Y-%m\' using DATE_FORMAT(joined_date, \'%Y-%m\') (join_ym) and count clients per month (new_clients), sorted by join_ym.',
      hints: ['Use DATE_FORMAT(joined_date, \'%Y-%m\').', 'Group and order by join_ym.'],
      starter: 'SELECT joined_date FROM clients;',
      solution: "SELECT DATE_FORMAT(joined_date, '%Y-%m') AS join_ym, COUNT(*) AS new_clients FROM clients GROUP BY DATE_FORMAT(joined_date, '%Y-%m') ORDER BY join_ym;"
    },
    {
      id: 'dtm-30', title: 'First Transaction Timestamp Per Day', difficulty: 'Medium', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'Find the earliest tx_id on each calendar day (DATE_TRUNC(\'day\', tx_time) as tx_day). Return tx_day, tx_id, tx_time, amount, sorted by tx_day.',
      hints: ['Partition ROW_NUMBER() by DATE_TRUNC(\'day\', tx_time) ordered by tx_time ASC, tx_id ASC.', 'Filter rn = 1.'],
      starter: 'SELECT tx_id, tx_time, amount FROM transactions;',
      solution: "WITH daily AS (SELECT DATE_TRUNC('day', tx_time) AS tx_day, tx_id, tx_time, amount, ROW_NUMBER() OVER (PARTITION BY DATE_TRUNC('day', tx_time) ORDER BY tx_time ASC, tx_id ASC) AS rn FROM transactions) SELECT tx_day, tx_id, tx_time, amount FROM daily WHERE rn = 1 ORDER BY tx_day;"
    },
    {
      id: 'dtm-31', title: 'Hire Date Day-of-Week Distribution', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hr'], orderMatters: true,
      goal: 'Check which weekdays employees were hired on: return DAYNAME(hire_date) (weekday) and hires (COUNT(*)), ordered by hires DESC, weekday.',
      hints: ['Group by DAYNAME(hire_date).', 'Order by hires DESC, weekday.'],
      starter: 'SELECT hire_date FROM employees;',
      solution: 'SELECT DAYNAME(hire_date) AS weekday, COUNT(*) AS hires FROM employees GROUP BY DAYNAME(hire_date) ORDER BY hires DESC, weekday;'
    },
    {
      id: 'dtm-32', title: 'Days From Signup to Web Checkout', difficulty: 'Medium', track: 'Date & Time',
      ds: ['web'], orderMatters: true,
      goal: 'Compute days_to_checkout (DATEDIFF(p.view_time, u.signup_date)) for \'/checkout\' views by known users. Return u.user_id, u.country, days_to_checkout, ordered by days_to_checkout ASC, u.user_id.',
      hints: ['Join users and page_views.', 'Filter p.page_url = \'/checkout\'.'],
      starter: 'SELECT u.user_id, u.country, u.signup_date, p.view_time FROM users u JOIN page_views p ON u.user_id = p.user_id;',
      solution: "SELECT u.user_id, u.country, DATEDIFF(p.view_time, u.signup_date) AS days_to_checkout FROM users u JOIN page_views p ON u.user_id = p.user_id WHERE p.page_url = '/checkout' ORDER BY days_to_checkout ASC, u.user_id;"
    },
    {
      id: 'dtm-33', title: 'Open Admissions Snapshot Elapsed Days', difficulty: 'Easy', track: 'Date & Time',
      ds: ['hospital'], orderMatters: true,
      goal: 'Using \'2025-02-01\' as the snapshot date (COALESCE(discharge_date, \'2025-02-01\')), calculate elapsed_days for currently open admissions (discharge_date IS NULL), sorted by admission_id.',
      hints: ['Filter discharge_date IS NULL.', 'Pass COALESCE(discharge_date, \'2025-02-01\') as first argument to DATEDIFF.'],
      starter: 'SELECT admission_id, admit_date FROM admissions WHERE discharge_date IS NULL;',
      solution: "SELECT admission_id, admit_date, DATEDIFF(COALESCE(discharge_date, '2025-02-01'), admit_date) AS elapsed_days FROM admissions WHERE discharge_date IS NULL ORDER BY admission_id;"
    },
    {
      id: 'dtm-34', title: 'Daily Cumulative Debits Running Sum', difficulty: 'Hard', track: 'Date & Time',
      ds: ['fintech'], orderMatters: true,
      goal: 'Sum \'debit\' transactions per DATE_TRUNC(\'day\', tx_time) (tx_day) in a CTE, then compute cum_debits (SUM(day_debit) OVER (ORDER BY tx_day)). Output tx_day, day_debit, cum_debits, sorted by tx_day.',
      hints: ['Aggregate to daily granularity in CTE 1.', 'Apply window sum in the outer SELECT.'],
      starter: 'SELECT tx_time, amount FROM transactions WHERE tx_type = \'debit\';',
      solution: "WITH d AS (SELECT DATE_TRUNC('day', tx_time) AS tx_day, SUM(amount) AS day_debit FROM transactions WHERE tx_type = 'debit' GROUP BY DATE_TRUNC('day', tx_time)) SELECT tx_day, day_debit, SUM(day_debit) OVER (ORDER BY tx_day) AS cum_debits FROM d ORDER BY tx_day;"
    },

    // =========================================================================
    // BUG HUNTS (+26 -> 40 total) — every starter MUST FAIL grading!
    // =========================================================================
    {
      id: 'bug-15', title: 'Bug Hunt: Integer Division Truncates Share', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hr'], orderMatters: true,
      goal: 'The starter computes each department\'s headcount percentage using integer division (100 * ... / ...), truncating percentages into 0 or whole integers! Fix it using 100.0 * and ROUND(..., 1) ordered by dept_id.',
      hints: ['Multiply by 100.0 instead of 100 before dividing.', 'Keep ROUND(..., 1) and ORDER BY dept_id.'],
      starter: 'SELECT dept_id, ROUND(100 * COUNT(*) / (SELECT COUNT(*) FROM employees WHERE dept_id IS NOT NULL), 1) AS pct\nFROM employees\nWHERE dept_id IS NOT NULL\nGROUP BY dept_id\nORDER BY dept_id;',
      solution: 'SELECT dept_id, ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM employees WHERE dept_id IS NOT NULL), 1) AS pct FROM employees WHERE dept_id IS NOT NULL GROUP BY dept_id ORDER BY dept_id;'
    },
    {
      id: 'bug-16', title: 'Bug Hunt: AND Precedence Bypasses OR Filter', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hr'], orderMatters: true,
      goal: 'We want employees in dept 1 OR dept 2 who earn < 100000. Missing parentheses around the OR let dept 1 executives earning >= 100000 slip through! Fix it sorted by emp_id.',
      hints: ['AND binds tighter than OR in SQL.', 'Wrap (dept_id = 1 OR dept_id = 2) in parentheses.'],
      starter: 'SELECT emp_id, name, dept_id, salary\nFROM employees\nWHERE dept_id = 1 OR dept_id = 2 AND salary < 100000\nORDER BY emp_id;',
      solution: 'SELECT emp_id, name, dept_id, salary FROM employees WHERE (dept_id = 1 OR dept_id = 2) AND salary < 100000 ORDER BY emp_id;'
    },
    {
      id: 'bug-17', title: 'Bug Hunt: COUNT(*) Over-Counts Empty Department', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hr'], orderMatters: true,
      goal: 'Using COUNT(*) after a LEFT JOIN reports Finance (dept_id = 5) as having 1 employee because the NULL-padded row gets counted! Fix it to COUNT(e.emp_id) ordered by d.dept_id.',
      hints: ['COUNT(column) ignores NULLs, whereas COUNT(*) counts NULL-padded outer-join rows.', 'Change COUNT(*) to COUNT(e.emp_id).'],
      starter: 'SELECT d.dept_id, d.dept_name, COUNT(*) AS emp_cnt\nFROM departments d\nLEFT JOIN employees e ON d.dept_id = e.dept_id\nGROUP BY d.dept_id, d.dept_name\nORDER BY d.dept_id;',
      solution: 'SELECT d.dept_id, d.dept_name, COUNT(e.emp_id) AS emp_cnt FROM departments d LEFT JOIN employees e ON d.dept_id = e.dept_id GROUP BY d.dept_id, d.dept_name ORDER BY d.dept_id;'
    },
    {
      id: 'bug-18', title: 'Bug Hunt: OR Precedence Leaks Low Orders', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['shop'], orderMatters: true,
      goal: 'We want orders that are EITHER \'delivered\' OR \'pending\' AND exceed amount 200. Missing parentheses let delivered orders under 200 leak through! Wrap the OR clause in parentheses, sorted by order_id.',
      hints: ['AND binds tighter than OR in SQL.', 'Use (status = \'delivered\' OR status = \'pending\') AND amount > 200.'],
      starter: "SELECT order_id, status, amount\nFROM orders\nWHERE status = 'delivered' OR status = 'pending' AND amount > 200\nORDER BY order_id;",
      solution: "SELECT order_id, status, amount FROM orders WHERE (status = 'delivered' OR status = 'pending') AND amount > 200 ORDER BY order_id;"
    },
    {
      id: 'bug-19', title: 'Bug Hunt: NOT IN Returns Zero Rows on NULL Counterparty', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'We want accounts that NEVER received an incoming peer transfer (counterparty_account_id), sorted by account_id. Because non-transfer rows have counterparty_account_id = NULL, NOT IN silently returns 0 rows! Fix it.',
      hints: ['Exclude NULL inside the subquery (WHERE counterparty_account_id IS NOT NULL) or use NOT EXISTS.', 'Order by account_id.'],
      starter: 'SELECT account_id, account_type\nFROM accounts\nWHERE account_id NOT IN (SELECT counterparty_account_id FROM transactions)\nORDER BY account_id;',
      solution: 'SELECT account_id, account_type FROM accounts WHERE account_id NOT IN (SELECT counterparty_account_id FROM transactions WHERE counterparty_account_id IS NOT NULL) ORDER BY account_id;'
    },
    {
      id: 'bug-20', title: 'Bug Hunt: NULL Arithmetic Wipes Order Discount', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['shop'], orderMatters: true,
      goal: 'For orders 105..108, compute order_id and net_amount (amount - 20), substituting 0 when amount IS NULL (order_id = 107). Currently 107 returns NULL! Wrap amount in COALESCE(amount, 0) ordered by order_id.',
      hints: ['NULL - 20 evaluates to NULL.', 'Wrap amount in COALESCE(amount, 0).'],
      starter: 'SELECT order_id, (amount - 20) AS net_amount\nFROM orders\nWHERE order_id BETWEEN 105 AND 108\nORDER BY order_id;',
      solution: 'SELECT order_id, (COALESCE(amount, 0) - 20) AS net_amount FROM orders WHERE order_id BETWEEN 105 AND 108 ORDER BY order_id;'
    },
    {
      id: 'bug-21', title: 'Bug Hunt: Missing PARTITION BY Leaks Across Depts', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hr'], orderMatters: true,
      goal: 'The starter wanted the rank of each salaried employee INSIDE their dept_id, but omitted PARTITION BY dept_id, producing global ranks instead! Add PARTITION BY dept_id ordered by dept_id, rnk, name.',
      hints: ['Insert PARTITION BY dept_id inside OVER (...).', 'Keep ORDER BY dept_id, rnk, name.'],
      starter: 'SELECT dept_id, name, salary, RANK() OVER (ORDER BY salary DESC) AS rnk\nFROM employees\nWHERE salary IS NOT NULL AND dept_id IS NOT NULL\nORDER BY dept_id, rnk, name;',
      solution: 'SELECT dept_id, name, salary, RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk FROM employees WHERE salary IS NOT NULL AND dept_id IS NOT NULL ORDER BY dept_id, rnk, name;'
    },
    {
      id: 'bug-22', title: 'Bug Hunt: WHERE Filter Breaks Fintech LEFT JOIN', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'We want ALL 10 clients and their count of \'active\' accounts (0 for client 9 or clients without active accounts). Putting a.status = \'active\' in WHERE turns the LEFT JOIN into an INNER JOIN! Move it into ON ordered by c.client_id.',
      hints: ['Move AND a.status = \'active\' into the LEFT JOIN accounts a ON ... clause.', 'Order by c.client_id.'],
      starter: "SELECT c.client_id, c.full_name, COUNT(a.account_id) AS active_accts\nFROM clients c\nLEFT JOIN accounts a ON c.client_id = a.client_id\nWHERE a.status = 'active'\nGROUP BY c.client_id, c.full_name\nORDER BY c.client_id;",
      solution: "SELECT c.client_id, c.full_name, COUNT(a.account_id) AS active_accts FROM clients c LEFT JOIN accounts a ON c.client_id = a.client_id AND a.status = 'active' GROUP BY c.client_id, c.full_name ORDER BY c.client_id;"
    },
    {
      id: 'bug-23', title: 'Bug Hunt: COALESCE Inside AVG Pulls Down Mean', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hr'], orderMatters: true,
      goal: 'Marketing (dept_id = 3) has Gita (70000) and Hari (NULL). Wrapping e.salary in COALESCE(e.salary, 0) inside AVG() pulls the mean down to 35000! Fix AVG to ignore NULLs (AVG(e.salary)), sorted by d.dept_id.',
      hints: ['SQL aggregates ignore NULL unless you replace NULL with 0.', 'Use AVG(e.salary).'],
      starter: 'SELECT d.dept_id, d.dept_name, ROUND(AVG(COALESCE(e.salary, 0)), 0) AS avg_sal\nFROM departments d\nJOIN employees e ON d.dept_id = e.dept_id\nGROUP BY d.dept_id, d.dept_name\nORDER BY d.dept_id;',
      solution: 'SELECT d.dept_id, d.dept_name, ROUND(AVG(e.salary), 0) AS avg_sal FROM departments d JOIN employees e ON d.dept_id = e.dept_id GROUP BY d.dept_id, d.dept_name ORDER BY d.dept_id;'
    },
    {
      id: 'bug-24', title: 'Bug Hunt: Order Items Join Inflates Order Total', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['shop'], orderMatters: true,
      goal: 'Joining orders to order_items duplicates o.amount once per SKU in the order! Fix this query to sum delivered non-NULL o.amount ONCE per order for customers 1..4 (total_spend), pre-checking line items via EXISTS or aggregating o directly, sorted by c.customer_id.',
      hints: ['Don\'t join order_items when summing order-level o.amount (or use EXISTS if filtering for orders having items).', 'Group by c.customer_id, c.name.'],
      starter: "SELECT c.customer_id, c.name, SUM(o.amount) AS total_spend\nFROM customers c\nJOIN orders o ON c.customer_id = o.customer_id\nJOIN order_items oi ON o.order_id = oi.order_id\nWHERE o.status = 'delivered' AND o.amount IS NOT NULL AND c.customer_id <= 4\nGROUP BY c.customer_id, c.name\nORDER BY c.customer_id;",
      solution: "SELECT c.customer_id, c.name, SUM(o.amount) AS total_spend FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' AND o.amount IS NOT NULL AND c.customer_id <= 4 AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.order_id) GROUP BY c.customer_id, c.name ORDER BY c.customer_id;"
    },
    {
      id: 'bug-25', title: 'Bug Hunt: Reversed DATEDIFF Arguments', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hospital'], orderMatters: true,
      goal: 'The starter passed (admit_date, discharge_date) to DATEDIFF, returning negative numbers! Swap the arguments to DATEDIFF(discharge_date, admit_date) for discharged stays, ordered by admission_id.',
      hints: ['DATEDIFF(end, start) returns end - start.', 'Swap admit_date and discharge_date.'],
      starter: 'SELECT admission_id, DATEDIFF(admit_date, discharge_date) AS los_days\nFROM admissions\nWHERE discharge_date IS NOT NULL\nORDER BY admission_id;',
      solution: 'SELECT admission_id, DATEDIFF(discharge_date, admit_date) AS los_days FROM admissions WHERE discharge_date IS NOT NULL ORDER BY admission_id;'
    },
    {
      id: 'bug-26', title: 'Bug Hunt: Running Sum Sorted by Wrong Column', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'For account 101, the starter computed a running sum with OVER (ORDER BY tx_type), creating ties across identical transaction types! Fix the window order to OVER (ORDER BY tx_time, tx_id) sorted by tx_time, tx_id.',
      hints: ['Change ORDER BY tx_type inside OVER (...) to ORDER BY tx_time, tx_id.', 'Keep account_id = 101.'],
      starter: 'SELECT tx_id, tx_time, amount, SUM(amount) OVER (ORDER BY tx_type) AS running_sum\nFROM transactions\nWHERE account_id = 101\nORDER BY tx_time, tx_id;',
      solution: 'SELECT tx_id, tx_time, amount, SUM(amount) OVER (ORDER BY tx_time, tx_id) AS running_sum FROM transactions WHERE account_id = 101 ORDER BY tx_time, tx_id;'
    },
    {
      id: 'bug-27', title: 'Bug Hunt: Wrong Join Key Collides Client & Account', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'The starter joined transactions t directly onto clients c via t.account_id = c.client_id — colliding account IDs (101..114) with client IDs! Route through accounts a for tx_id <= 1005, ordered by t.tx_id.',
      hints: ['Traverse transactions -> accounts -> clients.', 'Join on t.account_id = a.account_id AND a.client_id = c.client_id.'],
      starter: 'SELECT t.tx_id, c.full_name, t.amount\nFROM transactions t\nJOIN clients c ON t.account_id = c.client_id\nWHERE t.tx_id <= 1005\nORDER BY t.tx_id;',
      solution: 'SELECT t.tx_id, c.full_name, t.amount FROM transactions t JOIN accounts a ON t.account_id = a.account_id JOIN clients c ON a.client_id = c.client_id WHERE t.tx_id <= 1005 ORDER BY t.tx_id;'
    },
    {
      id: 'bug-28', title: 'Bug Hunt: GROUP BY Clinic Instead of Doctor', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hospital'], orderMatters: true,
      goal: 'The starter grouped by d.clinic_id while selecting d.doctor_id and d.full_name, collapsing all doctors in a clinic into one arbitrary row! Group properly by d.doctor_id, d.full_name ordered by d.doctor_id.',
      hints: ['Every non-aggregated column in SELECT belongs in GROUP BY.', 'Replace GROUP BY d.clinic_id with GROUP BY d.doctor_id, d.full_name.'],
      starter: 'SELECT d.doctor_id, d.full_name, COUNT(a.admission_id) AS cases\nFROM doctors d\nLEFT JOIN admissions a ON d.doctor_id = a.doctor_id\nGROUP BY d.clinic_id\nORDER BY d.doctor_id;',
      solution: 'SELECT d.doctor_id, d.full_name, COUNT(a.admission_id) AS cases FROM doctors d LEFT JOIN admissions a ON d.doctor_id = a.doctor_id GROUP BY d.doctor_id, d.full_name ORDER BY d.doctor_id;'
    },
    {
      id: 'bug-29', title: 'Bug Hunt: Missing DISTINCT Duplicates Repeat Buyers', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['shop'], orderMatters: true,
      goal: 'We want unique customers who placed a delivered order > 100, sorted by c.customer_id. Currently SELECT c.customer_id, c.name emits repeat rows! Add DISTINCT.',
      hints: ['Use SELECT DISTINCT c.customer_id, c.name.', 'Keep ORDER BY c.customer_id.'],
      starter: "SELECT c.customer_id, c.name\nFROM customers c\nJOIN orders o ON c.customer_id = o.customer_id\nWHERE o.status = 'delivered' AND o.amount > 100\nORDER BY c.customer_id;",
      solution: "SELECT DISTINCT c.customer_id, c.name FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.status = 'delivered' AND o.amount > 100 ORDER BY c.customer_id;"
    },
    {
      id: 'bug-30', title: 'Bug Hunt: Empty String Check Fails for NULL Plan', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hospital'], orderMatters: true,
      goal: 'The starter checks insurance_plan = \'\' to find uninsured patients, returning 0 rows because missing insurance is NULL! Fix it to insurance_plan IS NULL ordered by patient_id.',
      hints: ['Always test NULL using IS NULL.', 'Never compare NULL with = \'\' or = NULL.'],
      starter: "SELECT patient_id, full_name\nFROM patients\nWHERE insurance_plan = ''\nORDER BY patient_id;",
      solution: 'SELECT patient_id, full_name FROM patients WHERE insurance_plan IS NULL ORDER BY patient_id;'
    },
    {
      id: 'bug-31', title: 'Bug Hunt: CASE Order Shadows Platinum Tier', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'The starter checks balance >= 10000 -> \'Gold\' BEFORE balance >= 100000 -> \'Platinum\', misclassifying high-balance accounts! Reorder CASE thresholds highest-first, sorted by account_id.',
      hints: ['SQL evaluates CASE branches top-to-bottom and picks the first match.', 'Put >= 100000 before >= 10000.'],
      starter: "SELECT account_id, balance, CASE WHEN balance >= 10000 THEN 'Gold' WHEN balance >= 100000 THEN 'Platinum' ELSE 'Standard' END AS tier\nFROM accounts\nORDER BY account_id;",
      solution: "SELECT account_id, balance, CASE WHEN balance >= 100000 THEN 'Platinum' WHEN balance >= 10000 THEN 'Gold' ELSE 'Standard' END AS tier FROM accounts ORDER BY account_id;"
    },
    {
      id: 'bug-32', title: 'Bug Hunt: Row Filter Placed in HAVING Instead of WHERE', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['web'], orderMatters: true,
      goal: 'The starter counts \'/home\' and \'/checkout\' hits per country, but put p.page_url IN (...) inside HAVING instead of WHERE! Move the row predicate to WHERE ordered by u.country.',
      hints: ['Row-level conditions on ungrouped columns belong in WHERE before GROUP BY runs.', 'Remove HAVING and add WHERE p.page_url IN (...).'],
      starter: "SELECT u.country, COUNT(*) AS hits\nFROM users u\nJOIN page_views p ON u.user_id = p.user_id\nGROUP BY u.country\nHAVING p.page_url IN ('/home', '/checkout')\nORDER BY u.country;",
      solution: "SELECT u.country, COUNT(*) AS hits FROM users u JOIN page_views p ON u.user_id = p.user_id WHERE p.page_url IN ('/home', '/checkout') GROUP BY u.country ORDER BY u.country;"
    },
    {
      id: 'bug-33', title: 'Bug Hunt: Scalar = Subquery Drops Multiple Depts', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hr'], orderMatters: true,
      goal: 'We want employees in \'Bengaluru\' OR \'Mumbai\' departments using a subquery, but WHERE dept_id = (SELECT ...) only matches the first returned dept! Replace = with IN ordered by emp_id.',
      hints: ['Multi-row subqueries require IN (...), not scalar = (...).', 'Order by emp_id.'],
      starter: "SELECT emp_id, name, dept_id\nFROM employees\nWHERE dept_id = (SELECT dept_id FROM departments WHERE location IN ('Bengaluru', 'Mumbai'))\nORDER BY emp_id;",
      solution: "SELECT emp_id, name, dept_id FROM employees WHERE dept_id IN (SELECT dept_id FROM departments WHERE location IN ('Bengaluru', 'Mumbai')) ORDER BY emp_id;"
    },
    {
      id: 'bug-34', title: 'Bug Hunt: Rolling Frame Misses Next Row', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'We wanted a centered 3-tx moving average (1 PRECEDING AND 1 FOLLOWING) on account 101, but the starter omitted 1 FOLLOWING (`ROWS BETWEEN 1 PRECEDING AND CURRENT ROW`), looking backwards only! Fix the frame ordered by tx_time, tx_id.',
      hints: ['Change CURRENT ROW to 1 FOLLOWING inside ROWS BETWEEN.', 'Keep ROUND(..., 2).'],
      starter: 'SELECT tx_id, amount, ROUND(AVG(amount) OVER (ORDER BY tx_time, tx_id ROWS BETWEEN 1 PRECEDING AND CURRENT ROW), 2) AS centered_ma\nFROM transactions\nWHERE account_id = 101\nORDER BY tx_time, tx_id;',
      solution: 'SELECT tx_id, amount, ROUND(AVG(amount) OVER (ORDER BY tx_time, tx_id ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING), 2) AS centered_ma FROM transactions WHERE account_id = 101 ORDER BY tx_time, tx_id;'
    },
    {
      id: 'bug-35', title: 'Bug Hunt: LEAD Default Missing Leaves Trailing NULL', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['web'], orderMatters: true,
      goal: 'For session \'s100\', the starter used LEAD(page_url, 1) without a default fallback, leaving the final row\'s next_step as NULL instead of \'Session End\'! Supply \'Session End\' as the 3rd argument to LEAD (or COALESCE), sorted by view_time.',
      hints: ['LEAD(expr, 1, \'Session End\') OVER (...) returns the fallback on the last row of the partition.', 'Sort by view_time.'],
      starter: "SELECT page_url, view_time, LEAD(page_url, 1) OVER (ORDER BY view_time) AS next_step\nFROM page_views\nWHERE session_id = 's100'\nORDER BY view_time;",
      solution: "SELECT page_url, view_time, LEAD(page_url, 1, 'Session End') OVER (ORDER BY view_time) AS next_step FROM page_views WHERE session_id = 's100' ORDER BY view_time;"
    },
    {
      id: 'bug-36', title: 'Bug Hunt: Orphan User Inflates Site View Total', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['web'], orderMatters: true,
      goal: 'The starter counts page_views directly without matching users, including orphan test row user_id = 99! Join users u ON p.user_id = u.user_id so only real users are counted (total_valid_views).',
      hints: ['Inner-join page_views with users on user_id.', 'Return COUNT(*) AS total_valid_views.'],
      starter: 'SELECT COUNT(*) AS total_valid_views FROM page_views;',
      solution: 'SELECT COUNT(*) AS total_valid_views FROM page_views p JOIN users u ON p.user_id = u.user_id;'
    },
    {
      id: 'bug-37', title: 'Bug Hunt: Left Join Exclusion Drops Patient 10', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hospital'], orderMatters: true,
      goal: 'Patient 10 (Nisha, never admitted) disappears because WHERE a.diagnosis_code <> \'J18.9\' rejects NULLs too! Move the exclusion into the LEFT JOIN ON clause. Return p.patient_id, p.full_name, COUNT(a.admission_id) AS non_pneumonia_cnt, sorted by p.patient_id.',
      hints: ['Filter AND a.diagnosis_code <> \'J18.9\' inside ON rather than WHERE.', 'Order by p.patient_id.'],
      starter: "SELECT p.patient_id, p.full_name, COUNT(a.admission_id) AS non_pneumonia_cnt\nFROM patients p\nLEFT JOIN admissions a ON p.patient_id = a.patient_id\nWHERE a.diagnosis_code <> 'J18.9'\nGROUP BY p.patient_id, p.full_name\nORDER BY p.patient_id;",
      solution: "SELECT p.patient_id, p.full_name, COUNT(a.admission_id) AS non_pneumonia_cnt FROM patients p LEFT JOIN admissions a ON p.patient_id = a.patient_id AND a.diagnosis_code <> 'J18.9' GROUP BY p.patient_id, p.full_name ORDER BY p.patient_id;"
    },
    {
      id: 'bug-38', title: 'Bug Hunt: Backwards Referral Self-Join', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'The starter swapped c.referrer_id = r.client_id into c.client_id = r.referrer_id, swapping client and referrer columns! Fix the join key so client is the referred user and referrer is who invited them, sorted by c.client_id.',
      hints: ['c.referrer_id points to r.client_id.', 'Order by c.client_id.'],
      starter: 'SELECT c.client_id, c.full_name AS client, r.full_name AS referrer\nFROM clients c\nJOIN clients r ON c.client_id = r.referrer_id\nORDER BY c.client_id;',
      solution: 'SELECT c.client_id, c.full_name AS client, r.full_name AS referrer FROM clients c JOIN clients r ON c.referrer_id = r.client_id ORDER BY c.client_id;'
    },
    {
      id: 'bug-39', title: 'Bug Hunt: Grouped By Admission Instead of Diagnosis', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['hospital'], orderMatters: true,
      goal: 'We want prescription counts per diagnosis_code, NOT per admission_id! The starter grouped by a.admission_id, splitting the same diagnosis across rows. Group by a.diagnosis_code sorted by rx_cnt DESC, a.diagnosis_code.',
      hints: ['Replace GROUP BY a.admission_id with GROUP BY a.diagnosis_code.', 'Sort by rx_cnt DESC, a.diagnosis_code.'],
      starter: 'SELECT a.diagnosis_code, COUNT(pr.rx_id) AS rx_cnt\nFROM admissions a\nJOIN prescriptions pr ON a.admission_id = pr.admission_id\nGROUP BY a.admission_id\nORDER BY rx_cnt DESC, a.diagnosis_code;',
      solution: 'SELECT a.diagnosis_code, COUNT(pr.rx_id) AS rx_cnt FROM admissions a JOIN prescriptions pr ON a.admission_id = pr.admission_id GROUP BY a.diagnosis_code ORDER BY rx_cnt DESC, a.diagnosis_code;'
    },
    {
      id: 'bug-40', title: 'Bug Hunt: LIMIT Applied Before ORDER BY', difficulty: 'Bug Hunt', track: 'Bug Hunts',
      ds: ['fintech'], orderMatters: true,
      goal: 'The starter grabbed LIMIT 3 ordered by tx_id ASC inside a subquery BEFORE sorting by amount DESC, returning the first 3 IDs instead of the 3 largest transactions! Sort by amount DESC before LIMIT 3. Return tx_id, tx_type, amount.',
      hints: ['Remove the subquery and apply ORDER BY amount DESC LIMIT 3 directly.', 'Keep tx_id, tx_type, amount.'],
      starter: 'SELECT tx_id, tx_type, amount\nFROM (SELECT tx_id, tx_type, amount FROM transactions ORDER BY tx_id ASC LIMIT 3) sub\nORDER BY amount DESC;',
      solution: 'SELECT tx_id, tx_type, amount FROM transactions ORDER BY amount DESC LIMIT 3;'
    }
  ];

  return { EXTRA_CHALLENGES };
});
