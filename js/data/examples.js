/* 50 curated example queries across every major SQL feature, tagged with required datasets. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizExamples = factory();
})(this, function () {
  'use strict';

  const EXAMPLES = [
    // ---- Start here ----
    { g: 'Start here', t: 'Filter, sort, limit', ds: ['hr'], sql: `SELECT name, salary
FROM employees
WHERE salary > 80000
ORDER BY salary DESC
LIMIT 3;` },
    { g: 'Start here', t: 'CASE and COALESCE (computed columns)', ds: ['hr'], sql: `SELECT
    name,
    COALESCE(email, 'no email') AS contact,
    CASE
        WHEN salary >= 100000 THEN 'High'
        WHEN salary >= 70000 THEN 'Medium'
        ELSE 'Low'
    END AS salary_band
FROM employees;` },
    { g: 'Start here', t: 'The NULL trap: = NULL vs IS NULL', ds: ['hr'], sql: `SELECT name, dept_id
FROM employees
WHERE dept_id = NULL;` },
    { g: 'Start here', t: 'IS NULL and IS NOT NULL', ds: ['hr'], sql: `SELECT name, email, salary
FROM employees
WHERE email IS NULL OR salary IS NOT NULL AND dept_id IS NULL;` },
    { g: 'Start here', t: 'WHERE with AND / OR / NOT', ds: ['hr'], sql: `SELECT name, dept_id, salary
FROM employees
WHERE (dept_id = 1 OR dept_id = 2)
  AND NOT salary < 90000;` },
    { g: 'Start here', t: 'BETWEEN range filter', ds: ['shop'], sql: `SELECT order_id, order_date, amount
FROM orders
WHERE amount BETWEEN 100 AND 350
ORDER BY amount;` },
    { g: 'Start here', t: 'LIKE pattern matching', ds: ['hr'], sql: `SELECT name, email
FROM employees
WHERE name LIKE '_a%' OR email LIKE '%corp.com';` },
    { g: 'Start here', t: 'IN list filter', ds: ['shop'], sql: `SELECT name, country
FROM customers
WHERE country IN ('India', 'USA', 'UK');` },
    { g: 'Start here', t: 'ORDER BY multiple columns with NULLs', ds: ['hr'], sql: `SELECT name, dept_id, salary
FROM employees
ORDER BY dept_id ASC, salary DESC;` },
    { g: 'Start here', t: 'LIMIT with OFFSET (pagination)', ds: ['shop'], sql: `SELECT order_id, customer_id, amount
FROM orders
WHERE amount IS NOT NULL
ORDER BY amount DESC
LIMIT 4 OFFSET 3;` },

    // ---- Expressions & NULL handling ----
    { g: 'Expressions & NULLs', t: 'NULLIF to prevent division by zero', ds: ['shop'], sql: `SELECT
    order_id,
    amount,
    NULLIF(amount, 0) AS safe_amount,
    ROUND(1000.0 / NULLIF(amount - 80, 0), 2) AS ratio
FROM orders
WHERE customer_id = 1;` },
    { g: 'Expressions & NULLs', t: 'CAST between types', ds: ['shop'], sql: `SELECT
    order_id,
    amount,
    CAST(amount AS INTEGER) AS whole_dollars,
    CAST(order_id AS TEXT) || '-' || status AS tag
FROM orders
LIMIT 6;` },
    { g: 'Expressions & NULLs', t: 'COALESCE after a LEFT JOIN', ds: ['hr'], sql: `SELECT
    e.name,
    COALESCE(d.dept_name, 'Unassigned') AS department,
    COALESCE(d.location, 'Remote') AS city
FROM employees e
LEFT JOIN departments d
    ON d.dept_id = e.dept_id;` },
    { g: 'Expressions & NULLs', t: 'Arithmetic, Ratios & Float Division (ROUND)', ds: ['hospital'], sql: `SELECT
    d.doctor_id,
    d.full_name,
    d.consultation_fee AS fees,
    SUM(a.total_bill) AS total_billed,
    ROUND(SUM(a.total_bill) * 1.0 / d.consultation_fee, 2) AS bill_to_fee_ratio
FROM admissions a
JOIN doctors d ON d.doctor_id = a.doctor_id
GROUP BY d.doctor_id, d.full_name, d.consultation_fee
ORDER BY bill_to_fee_ratio DESC;` },
    { g: 'Expressions & NULLs', t: 'String Expressions: UPPER, LOWER, SUBSTR & Concat', ds: ['hr'], sql: `SELECT
    name,
    UPPER(SUBSTR(name, 1, 3)) || '-' || CAST(emp_id AS TEXT) AS staff_code,
    LOWER(COALESCE(email, name || '@corp.local')) AS clean_email
FROM employees
LIMIT 8;` },

    /* ---- Date & Time (6) ---- */
    { g: 'Date & Time', t: 'Extract Year, Month, Quarter & Day Name', ds: ['shop'], sql: `SELECT
    order_id,
    order_date,
    YEAR(order_date) AS yr,
    QUARTER(order_date) AS qtr,
    MONTHNAME(order_date) AS month_name,
    DAYNAME(order_date) AS weekday_name,
    DATE_FORMAT(order_date, '%Y-%m') AS ym
FROM orders
ORDER BY order_date ASC
LIMIT 8;` },
    { g: 'Date & Time', t: 'Length of Stay With DATEDIFF', ds: ['hospital'], sql: `SELECT
    a.admission_id,
    p.full_name AS patient,
    a.admit_date,
    a.discharge_date,
    COALESCE(DATEDIFF(a.discharge_date, a.admit_date), 0) AS stay_days
FROM admissions a
JOIN patients p ON p.patient_id = a.patient_id
ORDER BY stay_days DESC;` },
    { g: 'Date & Time', t: 'Monthly Revenue Buckets (DATE_TRUNC)', ds: ['shop'], sql: `SELECT
    DATE_TRUNC('month', order_date) AS month_start,
    COUNT(*) AS orders_cnt,
    ROUND(SUM(amount), 2) AS monthly_revenue
FROM orders
WHERE status = 'delivered'
GROUP BY DATE_TRUNC('month', order_date)
ORDER BY month_start ASC;` },
    { g: 'Date & Time', t: 'Date Arithmetic & Rolling Windows (DATE_ADD / DATE_SUB)', ds: ['hospital'], sql: `SELECT
    admission_id,
    patient_id,
    admit_date,
    DATE_ADD(admit_date, INTERVAL 14 DAY) AS followup_due,
    DATEDIFF('2025-02-15', admit_date) AS days_since_admit
FROM admissions
WHERE admit_date >= DATE_SUB('2025-02-15', INTERVAL 30 DAY)
ORDER BY admit_date DESC;` },
    { g: 'Date & Time', t: 'Hourly & Off-Hours Fraud Traffic (HOUR + CASE)', ds: ['fintech'], sql: `SELECT
    tx_id,
    tx_time,
    HOUR(tx_time) AS tx_hour,
    amount,
    CASE
        WHEN HOUR(tx_time) < 6 OR HOUR(tx_time) >= 22 THEN 'Off-Hours'
        ELSE 'Business Hours'
    END AS time_window
FROM transactions
ORDER BY tx_hour ASC
LIMIT 12;` },
    { g: 'Date & Time', t: 'Days Between Repeat Visits (LAG + DATEDIFF)', ds: ['hospital'], sql: `WITH visits AS (
    SELECT
        patient_id,
        admission_id,
        admit_date,
        LAG(admit_date) OVER (PARTITION BY patient_id ORDER BY admit_date ASC, admission_id ASC) AS prev_admit
    FROM admissions
)
SELECT
    patient_id,
    admission_id,
    prev_admit,
    admit_date,
    DATEDIFF(admit_date, prev_admit) AS days_between_visits
FROM visits
WHERE prev_admit IS NOT NULL
ORDER BY days_between_visits ASC;` },

    // ---- Joins ----
    { g: 'Joins', t: 'INNER JOIN', ds: ['hr'], sql: `SELECT e.name, d.dept_name
FROM employees e
JOIN departments d
    ON d.dept_id = e.dept_id;` },
    { g: 'Joins', t: 'LEFT JOIN: customers with no orders', ds: ['shop'], sql: `SELECT c.name, o.order_id
FROM customers c
LEFT JOIN orders o
    ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;` },
    { g: 'Joins', t: 'LEFT JOIN mistake: filter in WHERE', ds: ['shop'], sql: `SELECT c.name, o.order_id, o.status
FROM customers c
LEFT JOIN orders o
    ON o.customer_id = c.customer_id
WHERE o.status = 'delivered';` },
    { g: 'Joins', t: 'RIGHT JOIN (keeps unmatched right rows)', ds: ['hr'], sql: `SELECT e.name, d.dept_name, d.location
FROM employees e
RIGHT JOIN departments d
    ON d.dept_id = e.dept_id;` },
    { g: 'Joins', t: 'FULL JOIN (keeps unmatched from both sides)', ds: ['hr'], sql: `SELECT e.name, d.dept_name
FROM employees e
FULL JOIN departments d
    ON d.dept_id = e.dept_id;` },
    { g: 'Joins', t: 'CROSS JOIN (all pairs)', ds: ['hr'], sql: `SELECT e.name, d.dept_name
FROM employees e
CROSS JOIN departments d
WHERE e.emp_id <= 3;` },
    { g: 'Joins', t: 'Self join: employee and manager', ds: ['hr'], sql: `SELECT
    e.name AS employee,
    COALESCE(m.name, '(Top Boss)') AS manager
FROM employees e
LEFT JOIN employees m
    ON m.emp_id = e.manager_id;` },
    { g: 'Joins', t: 'JOIN ... USING (shared key name)', ds: ['hr'], sql: `SELECT e.name, d.dept_name
FROM employees e
JOIN departments d USING (dept_id);` },
    { g: 'Joins', t: 'Three tables: revenue per category', ds: ['shop'], sql: `SELECT
    p.category,
    SUM(oi.quantity * p.price) AS revenue
FROM orders o
JOIN order_items oi
    ON oi.order_id = o.order_id
JOIN products p
    ON p.product_id = oi.product_id
WHERE o.status = 'delivered'
GROUP BY p.category
ORDER BY revenue DESC;` },
    { g: 'Joins', t: 'One-to-many join fan-out', ds: ['shop'], sql: `SELECT
    c.name,
    COUNT(*) AS order_rows,
    SUM(o.amount) AS total_spent
FROM customers c
JOIN orders o
    ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.name
ORDER BY total_spent DESC;` },

    // ---- Grouping ----
    { g: 'Grouping', t: 'GROUP BY + HAVING', ds: ['shop'], sql: `SELECT
    customer_id,
    COUNT(*) AS orders_count,
    SUM(amount) AS total_spent
FROM orders
WHERE status <> 'cancelled'
GROUP BY customer_id
HAVING COUNT(*) >= 3
ORDER BY total_spent DESC;` },
    { g: 'Grouping', t: 'COUNT(*) vs COUNT(col) vs COUNT(DISTINCT)', ds: ['hr'], sql: `SELECT
    COUNT(*) AS total_employees,
    COUNT(dept_id) AS with_dept,
    COUNT(email) AS with_email,
    COUNT(DISTINCT dept_id) AS unique_depts
FROM employees;` },
    { g: 'Grouping', t: 'GROUP BY multiple columns', ds: ['shop'], sql: `SELECT
    c.country,
    o.status,
    COUNT(*) AS orders_cnt,
    SUM(o.amount) AS total_amt
FROM orders o
JOIN customers c
    ON c.customer_id = o.customer_id
GROUP BY c.country, o.status
ORDER BY c.country, o.status;` },
    { g: 'Grouping', t: 'HAVING with SUM and AVG', ds: ['shop'], sql: `SELECT
    c.country,
    COUNT(*) AS orders_cnt,
    ROUND(AVG(o.amount), 2) AS avg_order
FROM orders o
JOIN customers c
    ON c.customer_id = o.customer_id
GROUP BY c.country
HAVING SUM(o.amount) > 500;` },
    { g: 'Grouping', t: 'GROUP BY a CASE bucket', ds: ['hr'], sql: `SELECT
    CASE
        WHEN salary >= 100000 THEN 'Senior'
        WHEN salary >= 70000 THEN 'Mid'
        WHEN salary IS NOT NULL THEN 'Junior'
        ELSE 'Unknown'
    END AS tier,
    COUNT(*) AS people,
    ROUND(AVG(salary), 0) AS avg_salary
FROM employees
GROUP BY tier;` },
    { g: 'Grouping', t: 'Error 1055: column not in GROUP BY', ds: ['web'], sql: `SELECT
    country,
    page_url,
    MAX(cnt)
FROM (
    SELECT u.country, p.page_url, COUNT(*) AS cnt
    FROM page_views p
    JOIN users u
        ON u.user_id = p.user_id
    GROUP BY u.country, p.page_url
) AS page_counts
GROUP BY country;` },

    // ---- Top page per country (Crio) ----
    { g: 'Top page per country (Crio)', t: 'Version 1: correlated subquery in HAVING', ds: ['web'], sql: `SELECT u.country AS country, p.page_url AS page_url, COUNT(*) AS views
FROM page_views p
JOIN users u ON u.user_id = p.user_id
GROUP BY u.country, p.page_url
HAVING COUNT(*) = (
    SELECT MAX(x.cnt)
    FROM (
        SELECT u2.country AS country, COUNT(*) AS cnt
        FROM page_views p2
        JOIN users u2 ON u2.user_id = p2.user_id
        GROUP BY u2.country, p2.page_url
    ) x
    WHERE x.country = u.country
);` },
    { g: 'Top page per country (Crio)', t: 'Version 2: two CTEs + join', ds: ['web'], sql: `WITH page_counts AS (
    SELECT
        u.country AS country,
        p.page_url AS page_url,
        COUNT(*) AS cnt
    FROM page_views p
        JOIN users u
            ON u.user_id = p.user_id
    GROUP BY u.country, p.page_url
),
top_count AS (
    SELECT
        country,
        MAX(cnt) AS max_cnt
    FROM page_counts
    GROUP BY country
)
SELECT
    pc.country AS country,
    pc.page_url AS page_url,
    pc.cnt AS views
FROM page_counts pc
    JOIN top_count tc
        ON tc.country = pc.country
        AND tc.max_cnt = pc.cnt;` },
    { g: 'Top page per country (Crio)', t: 'Version 3: RANK() window function', ds: ['web'], sql: `WITH page_counts AS (
    SELECT
        u.country AS country,
        p.page_url AS page_url,
        COUNT(*) AS cnt
    FROM page_views p
        JOIN users u
            ON u.user_id = p.user_id
    GROUP BY u.country, p.page_url
),
ranked AS (
    SELECT
        country,
        page_url,
        cnt,
        RANK() OVER (
            PARTITION BY country
            ORDER BY cnt DESC
        ) AS rnk
    FROM page_counts
)
SELECT
    country,
    page_url,
    cnt AS views
FROM ranked
WHERE rnk = 1;` },

    // ---- Window functions ----
    { g: 'Window functions', t: 'ROW_NUMBER vs RANK vs DENSE_RANK', ds: ['hr'], sql: `SELECT
    name,
    dept_id,
    salary,
    ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS row_num,
    RANK()       OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk,
    DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS dense_rnk
FROM employees
WHERE dept_id IS NOT NULL;` },
    { g: 'Window functions', t: 'Running total per customer', ds: ['shop'], sql: `SELECT
    customer_id,
    order_date,
    amount,
    SUM(amount) OVER (
        PARTITION BY customer_id
        ORDER BY order_date
    ) AS running_total
FROM orders
WHERE customer_id IN (1, 2);` },
    { g: 'Window functions', t: 'Month over month with LAG', ds: ['shop'], sql: `WITH monthly AS (
    SELECT
        strftime('%Y-%m', order_date) AS month,
        SUM(amount) AS revenue
    FROM orders
    WHERE status = 'delivered'
    GROUP BY strftime('%Y-%m', order_date)
)
SELECT
    month,
    revenue,
    LAG(revenue) OVER (ORDER BY month) AS prev_revenue,
    revenue - LAG(revenue) OVER (ORDER BY month) AS change
FROM monthly;` },
    { g: 'Window functions', t: 'Second highest salary per department', ds: ['hr'], sql: `SELECT dept_id, name, salary
FROM (
    SELECT
        dept_id,
        name,
        salary,
        DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk
    FROM employees
) AS ranked
WHERE rnk = 2;` },
    { g: 'Window functions', t: 'NTILE salary quartiles', ds: ['hr'], sql: `SELECT
    name,
    salary,
    NTILE(4) OVER (ORDER BY salary DESC) AS quartile
FROM employees
WHERE salary IS NOT NULL;` },
    { g: 'Window functions', t: 'LEAD: next order date per customer', ds: ['shop'], sql: `SELECT
    customer_id,
    order_id,
    order_date,
    LEAD(order_date) OVER (PARTITION BY customer_id ORDER BY order_date) AS next_order
FROM orders
WHERE customer_id IN (1, 2, 4);` },
    { g: 'Window functions', t: 'FIRST_VALUE: top earner in each dept', ds: ['hr'], sql: `SELECT
    dept_id,
    name,
    salary,
    FIRST_VALUE(name) OVER (PARTITION BY dept_id ORDER BY salary DESC) AS top_earner
FROM employees
WHERE dept_id IS NOT NULL;` },
    { g: 'Window functions', t: 'Moving average (ROWS BETWEEN 2 PRECEDING)', ds: ['shop'], sql: `SELECT
    order_id,
    order_date,
    amount,
    ROUND(AVG(amount) OVER (
        ORDER BY order_date
        ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
    ), 2) AS moving_avg_3
FROM orders
WHERE status = 'delivered';` },
    { g: 'Window functions', t: 'PERCENT_RANK across salaries', ds: ['hr'], sql: `SELECT
    name,
    salary,
    ROUND(PERCENT_RANK() OVER (ORDER BY salary), 2) AS pct_rank
FROM employees
WHERE salary IS NOT NULL;` },

    // ---- Subqueries ----
    { g: 'Subqueries', t: 'Above-average salary (scalar subquery)', ds: ['hr'], sql: `SELECT name, salary
FROM employees
WHERE salary > (
    SELECT AVG(salary)
    FROM employees
);` },
    { g: 'Subqueries', t: 'EXISTS (correlated)', ds: ['shop'], sql: `SELECT c.name
FROM customers c
WHERE EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.customer_id = c.customer_id
      AND o.amount > 400
);` },
    { g: 'Subqueries', t: 'NOT IN with a NULL (trap)', ds: ['hr'], sql: `SELECT dept_name
FROM departments
WHERE dept_id NOT IN (
    SELECT dept_id
    FROM employees
);` },
    { g: 'Subqueries', t: 'IN subquery (customers with Electronics)', ds: ['shop'], sql: `SELECT name, city
FROM customers
WHERE customer_id IN (
    SELECT DISTINCT o.customer_id
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    JOIN products p ON p.product_id = oi.product_id
    WHERE p.category = 'Electronics'
);` },
    { g: 'Subqueries', t: 'Scalar subquery in SELECT list', ds: ['hr'], sql: `SELECT
    name,
    salary,
    ROUND(salary - (SELECT AVG(salary) FROM employees), 0) AS diff_from_avg
FROM employees
WHERE salary IS NOT NULL;` },
    { g: 'Subqueries', t: 'Derived table in FROM', ds: ['shop'], sql: `SELECT
    summary.customer_id,
    summary.total_spent
FROM (
    SELECT customer_id, SUM(amount) AS total_spent
    FROM orders
    WHERE status = 'delivered'
    GROUP BY customer_id
) AS summary
WHERE summary.total_spent > 400
ORDER BY summary.total_spent DESC;` },

    // ---- Set operations, DML & more ----
    { g: 'Set operations & more', t: 'UNION vs UNION ALL', ds: ['hr', 'shop'], sql: `SELECT city FROM customers WHERE country = 'India'
UNION
SELECT location FROM departments;` },
    { g: 'Set operations & more', t: 'INTERSECT (cities in both tables)', ds: ['hr', 'shop'], sql: `SELECT city FROM customers
INTERSECT
SELECT location FROM departments;` },
    { g: 'Set operations & more', t: 'EXCEPT (customer cities without an office)', ds: ['hr', 'shop'], sql: `SELECT city FROM customers
EXCEPT
SELECT location FROM departments;` },
    { g: 'Set operations & more', t: 'DISTINCT', ds: ['shop'], sql: `SELECT DISTINCT country
FROM customers
ORDER BY country;` },
    { g: 'Set operations & more', t: 'Recursive CTE: reporting chain', ds: ['hr'], sql: `WITH RECURSIVE chain AS (
    SELECT emp_id, name, manager_id, 1 AS level
    FROM employees
    WHERE manager_id IS NULL
    UNION ALL
    SELECT e.emp_id, e.name, e.manager_id, c.level + 1
    FROM employees e
    JOIN chain c
        ON e.manager_id = c.emp_id
)
SELECT name, level
FROM chain
ORDER BY level, name;` },
    { g: 'Set operations & more', t: 'MySQL date functions', ds: ['shop'], sql: `SELECT
    order_id,
    order_date,
    YEAR(order_date) AS yr,
    DATE_FORMAT(order_date, '%b %Y') AS month_label,
    DATEDIFF('2025-03-31', order_date) AS days_ago
FROM orders
WHERE order_date >= DATE_SUB('2025-03-31', INTERVAL 90 DAY);` },
    { g: 'Set operations & more', t: 'UPDATE (changes the data)', ds: ['hr'], sql: `UPDATE employees
SET salary = salary * 1.10
WHERE dept_id = 3;

SELECT name, dept_id, salary
FROM employees
WHERE dept_id = 3;` },
    { g: 'Set operations & more', t: 'DELETE (removes matching rows)', ds: ['shop'], sql: `DELETE FROM orders
WHERE status = 'cancelled';

SELECT order_id, status, amount
FROM orders;` },
    { g: 'Set operations & more', t: 'CREATE VIEW and query it', ds: ['hr'], sql: `CREATE VIEW high_earners AS
SELECT name, dept_id, salary
FROM employees
WHERE salary >= 100000;

SELECT name, salary
FROM high_earners
ORDER BY salary DESC;` },

    // ---- Multi-dialect & Advanced (Release 2) ----
    { g: 'Multi-dialect & Advanced', t: 'PostgreSQL: ::cast, DATE_TRUNC & FILTER', ds: ['shop'], sql: `SELECT
    c.name,
    DATE_TRUNC('month', o.order_date) AS order_month,
    COUNT(*) FILTER (WHERE o.status = 'delivered') AS delivered_cnt,
    SUM(o.amount)::INTEGER AS total_int
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE c.name ILIKE '%a%'
GROUP BY c.name, DATE_TRUNC('month', o.order_date)
ORDER BY order_month;` },
    { g: 'Multi-dialect & Advanced', t: 'SQL Server: TOP, ISNULL & OFFSET FETCH', ds: ['hr'], sql: `SELECT
    [name],
    ISNULL([email], 'no email') AS contact,
    salary
FROM [employees]
ORDER BY emp_id
OFFSET 2 ROWS FETCH NEXT 5 ROWS ONLY;` },
    { g: 'Multi-dialect & Advanced', t: 'Oracle: NVL & DECODE', ds: ['hr'], sql: `SELECT
    name,
    NVL(email, 'missing') AS contact,
    DECODE(dept_id, 1, 'Engineering', 2, 'Sales', 3, 'Marketing', 'Other') AS team
FROM employees;` },
    { g: 'Multi-dialect & Advanced', t: 'QUALIFY: top page per country (1 query)', ds: ['web'], sql: `WITH page_counts AS (
    SELECT u.country, p.page_url, COUNT(*) AS cnt
    FROM page_views p
    JOIN users u ON u.user_id = p.user_id
    GROUP BY u.country, p.page_url
)
SELECT
    country,
    page_url,
    cnt,
    RANK() OVER (PARTITION BY country ORDER BY cnt DESC) AS rnk
FROM page_counts
QUALIFY rnk = 1;` },
    { g: 'Multi-dialect & Advanced', t: 'GROUP BY ROLLUP (subtotals + grand total)', ds: ['shop'], sql: `SELECT
    c.country,
    o.status,
    COUNT(*) AS orders_cnt,
    ROUND(SUM(o.amount), 2) AS total_amount
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY ROLLUP(c.country, o.status);` },
    { g: 'Multi-dialect & Advanced', t: 'Unsupported syntax fallback (PIVOT)', ds: ['shop'], expectStructure: true, sql: `SELECT *
FROM orders
PIVOT (
    SUM(amount) FOR status IN ('delivered', 'pending', 'cancelled')
);` }
  ];

  return { EXAMPLES };
});
