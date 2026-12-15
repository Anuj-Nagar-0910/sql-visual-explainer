/* Three themed practice datasets for SQL Visual Explainer + ER relationship metadata. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizDatasets = factory();
})(this, function () {
  'use strict';

  const q = v => v == null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
  const ins = (t, rows) => 'INSERT INTO ' + t + ' VALUES\n' + rows.map(r => '  (' + r.map(q).join(', ') + ')').join(',\n') + ';\n';

  const departments = [
    [1, 'Engineering', 'Bengaluru'],
    [2, 'Sales', 'Mumbai'],
    [3, 'Marketing', 'Delhi'],
    [4, 'HR', 'Pune'],
    [5, 'Finance', null]
  ];
  const employees = [
    [1, 'Asha', 1, null, 150000, '2018-03-12', 'asha@corp.com'],
    [2, 'Bala', 1, 1, 120000, '2019-07-01', 'bala@corp.com'],
    [3, 'Chitra', 1, 1, 120000, '2020-01-15', null],
    [4, 'Dev', 2, 1, 90000, '2019-11-20', 'dev@corp.com'],
    [5, 'Esha', 2, 4, 85000, '2021-02-10', 'esha@corp.com'],
    [6, 'Farhan', 2, 4, 85000, '2022-06-05', 'farhan@corp.com'],
    [7, 'Gita', 3, 1, 70000, '2020-09-09', 'gita@corp.com'],
    [8, 'Hari', 3, 7, null, '2023-01-03', 'hari@corp.com'],
    [9, 'Isha', 4, 1, 60000, '2021-05-17', 'isha@corp.com'],
    [10, 'Jay', null, 1, 55000, '2024-02-01', 'jay@corp.com'],
    [11, 'Kiran', 2, 4, 95000, '2023-08-21', 'kiran@corp.com'],
    [12, 'Lata', 1, 2, 110000, '2022-12-12', 'lata@corp.com']
  ];

  const customers = [
    [1, 'Aarav', 'Mumbai', 'India', '2023-01-10', 'aarav@mail.com'],
    [2, 'Bella', 'New York', 'USA', '2023-02-14', 'bella@mail.com'],
    [3, 'Chen', 'Shanghai', 'China', '2023-03-01', null],
    [4, 'Diya', 'Pune', 'India', '2023-05-20', 'diya@mail.com'],
    [5, 'Ethan', 'London', 'UK', '2023-07-07', 'ethan@mail.com'],
    [6, 'Fatima', 'Dubai', 'UAE', '2024-01-03', 'fatima@mail.com'],
    [7, 'Gabriel', 'Austin', 'USA', '2024-03-18', 'gabriel@mail.com'],
    [8, 'Hana', 'Delhi', 'India', '2024-06-30', null]
  ];
  const orders = [
    [101, 1, '2024-01-05', 250.0, 'delivered'],
    [102, 2, '2024-01-17', 120.5, 'delivered'],
    [103, 1, '2024-02-02', 80.0, 'cancelled'],
    [104, 3, '2024-02-20', 560.0, 'delivered'],
    [105, 4, '2024-03-11', 75.25, 'delivered'],
    [106, 1, '2024-03-29', 310.0, 'delivered'],
    [107, 5, '2024-04-15', null, 'pending'],
    [108, 2, '2024-05-01', 99.99, 'delivered'],
    [109, 7, '2024-05-23', 450.0, 'delivered'],
    [110, 4, '2024-06-09', 130.0, 'cancelled'],
    [111, 1, '2024-07-14', 220.0, 'delivered'],
    [112, 6, '2024-08-02', 640.0, 'delivered'],
    [113, 2, '2024-09-19', 85.0, 'delivered'],
    [114, 3, '2024-10-05', 300.0, 'delivered'],
    [115, 99, '2024-10-30', 42.0, 'delivered'],
    [116, 7, '2024-11-11', 450.0, 'delivered'],
    [117, 1, '2025-01-08', 175.0, 'delivered'],
    [118, 4, '2025-02-14', 95.0, 'pending'],
    [119, 2, '2025-03-03', 210.0, 'delivered'],
    [120, 5, '2025-03-27', 60.0, 'delivered']
  ];
  const products = [
    [1, 'Laptop', 'Electronics', 900.0],
    [2, 'Headphones', 'Electronics', 75.0],
    [3, 'Coffee Mug', 'Kitchen', 12.5],
    [4, 'Desk Lamp', 'Home', 40.0],
    [5, 'Notebook', 'Stationery', 5.0],
    [6, 'Blender', 'Kitchen', 60.0]
  ];
  const order_items = [
    [101, 2, 2], [101, 3, 4], [102, 4, 1], [102, 5, 10], [103, 2, 1], [104, 1, 1],
    [105, 3, 2], [105, 5, 5], [106, 6, 2], [106, 2, 1], [108, 4, 2], [109, 2, 6],
    [110, 6, 1], [111, 5, 20], [111, 3, 6], [112, 1, 1], [113, 3, 3], [114, 4, 3],
    [114, 6, 2], [116, 2, 6], [117, 6, 1], [117, 3, 3], [119, 4, 4], [120, 5, 12]
  ];

  const users = [
    [1, '2024-01-03', 'India'], [2, '2024-01-15', 'India'], [3, '2024-02-02', 'India'],
    [4, '2024-02-10', 'USA'], [5, '2024-03-08', 'USA'], [6, '2024-03-21', 'Germany'],
    [7, '2024-04-04', 'Germany'], [8, '2024-04-19', 'Canada'], [9, '2024-05-05', 'Canada'],
    [10, '2024-05-30', 'UK'], [11, '2024-06-12', 'France'], [12, '2024-07-01', 'Japan']
  ];
  const plan = {
    India: [['/home', 7], ['/product', 4], ['/cart', 2]],
    USA: [['/home', 5], ['/checkout', 2]],
    Germany: [['/home', 3], ['/product', 1]],
    Canada: [['/home', 3], ['/product', 3], ['/about', 1]],
    UK: [['/home', 1]],
    France: [['/home', 1], ['/contact', 1]]
  };
  const page_views = [];
  let minute = 0, sess = 100;
  Object.keys(plan).forEach(country => {
    const us = users.filter(u => u[2] === country).map(u => u[0]);
    let k = 0;
    plan[country].forEach(([page, n]) => {
      for (let i = 0; i < n; i++) {
        const uid = us[k++ % us.length];
        minute += 37;
        const d = new Date(Date.UTC(2025, 0, 1, 8, 0) + minute * 60000);
        page_views.push([uid, page, d.toISOString().slice(0, 19).replace('T', ' '), 's' + (sess + (k % 3))]);
      }
      sess += 3;
    });
  });
  page_views.push([99, '/home', '2025-01-09 10:00:00', 's999']);

  const HR_SQL =
    'CREATE TABLE departments (dept_id INTEGER PRIMARY KEY, dept_name TEXT, location TEXT);\n' +
    'CREATE TABLE employees (emp_id INTEGER PRIMARY KEY, name TEXT, dept_id INTEGER, manager_id INTEGER, salary INTEGER, hire_date TEXT, email TEXT);\n' +
    ins('departments', departments) + ins('employees', employees);

  const SHOP_SQL =
    'CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT, city TEXT, country TEXT, signup_date TEXT, email TEXT);\n' +
    'CREATE TABLE orders (order_id INTEGER PRIMARY KEY, customer_id INTEGER, order_date TEXT, amount REAL, status TEXT);\n' +
    'CREATE TABLE products (product_id INTEGER PRIMARY KEY, name TEXT, category TEXT, price REAL);\n' +
    'CREATE TABLE order_items (order_id INTEGER, product_id INTEGER, quantity INTEGER);\n' +
    ins('customers', customers) + ins('orders', orders) + ins('products', products) + ins('order_items', order_items);

  const WEB_SQL =
    'CREATE TABLE users (user_id INTEGER PRIMARY KEY, signup_date TEXT, country TEXT);\n' +
    'CREATE TABLE page_views (user_id INTEGER, page_url TEXT, view_time TEXT, session_id TEXT);\n' +
    ins('users', users) + ins('page_views', page_views);

  /* ---- Dataset 4: Banking & FinTech (5 tables, self-join, dual FKs, fan-out alerts) ---- */
  const branches = [
    [1, 'Fort Flagship', 'Mumbai', 'West'],
    [2, 'Indiranagar Hub', 'Bengaluru', 'South'],
    [3, 'Connaught Place', 'Delhi', 'North'],
    [4, 'Gift City Desk', 'Ahmedabad', 'West']
  ];
  const clients = [
    [1, 'Ananya Rao', 'Tier-1', 1, null, '2022-04-10'],
    [2, 'Vikram Seth', 'Tier-1', 2, null, '2022-08-19'],
    [3, 'Meera Nair', 'Tier-2', 1, 1, '2023-01-25'],
    [4, 'Rohan Verma', 'Tier-1', 2, 1, '2023-03-14'],
    [5, 'Kabir Malhotra', 'Tier-2', 3, 2, '2023-06-08'],
    [6, 'Sana Mirza', 'Tier-1', 1, 3, '2023-09-12'],
    [7, 'Tarun Bose', 'Tier-3', 3, 4, '2024-01-17'],
    [8, 'Nisha Kulkarni', 'Tier-2', 2, 2, '2024-04-05'],
    [9, 'Omar Farooq', 'Tier-3', 1, 6, '2024-07-22'],
    [10, 'Priya Menon', 'Tier-1', null, 1, '2024-11-03']
  ];
  const accounts = [
    [101, 1, 'checking', 'INR', 142000.0, '2022-04-11', 'active'],
    [102, 1, 'savings', 'INR', 480000.0, '2022-06-01', 'active'],
    [103, 2, 'checking', 'INR', 95000.0, '2022-08-20', 'active'],
    [104, 2, 'investment', 'USD', 18500.0, '2023-02-15', 'active'],
    [105, 3, 'checking', 'INR', 31000.0, '2023-01-26', 'active'],
    [106, 4, 'checking', 'INR', 210000.0, '2023-03-15', 'active'],
    [107, 4, 'savings', 'INR', 75000.0, '2023-05-01', 'frozen'],
    [108, 5, 'checking', 'INR', 12400.0, '2023-06-10', 'active'],
    [109, 6, 'checking', 'USD', 9200.0, '2023-09-13', 'active'],
    [110, 6, 'savings', 'INR', 165000.0, '2024-01-05', 'active'],
    [111, 7, 'checking', 'INR', 4500.0, '2024-01-18', 'closed'],
    [112, 8, 'checking', 'INR', 64000.0, '2024-04-06', 'active'],
    [113, 10, 'checking', 'INR', 320000.0, '2024-11-04', 'active'],
    [114, 10, 'investment', 'USD', 24000.0, '2024-12-01', 'active']
  ];
  const transactions = [
    [1001, 101, null, 'credit', 85000.0, '2025-01-02 09:15:00', 'salary'],
    [1002, 101, null, 'debit', 12500.0, '2025-01-03 14:20:00', 'retail'],
    [1003, 101, 105, 'transfer', 15000.0, '2025-01-04 11:05:00', null],
    [1004, 103, 111, 'transfer', 92000.0, '2025-01-04 23:45:00', null],
    [1005, 102, null, 'credit', 45000.0, '2025-01-05 10:00:00', 'interest'],
    [1006, 104, null, 'debit', 4200.0, '2025-01-06 16:30:00', 'brokerage'],
    [1007, 105, null, 'credit', 15000.0, '2025-01-04 11:06:00', null],
    [1008, 105, null, 'debit', 6400.0, '2025-01-07 19:12:00', 'dining'],
    [1009, 106, null, 'credit', 120000.0, '2025-01-08 09:00:00', 'salary'],
    [1010, 106, 107, 'transfer', 35000.0, '2025-01-08 13:15:00', null],
    [1011, 106, null, 'debit', 48000.0, '2025-01-09 22:10:00', 'electronics'],
    [1012, 108, null, 'debit', 950.0, '2025-01-10 08:40:00', 'groceries'],
    [1013, 108, null, 'fee', 250.0, '2025-01-10 23:59:00', null],
    [1014, 109, null, 'credit', 3400.0, '2025-01-11 12:00:00', 'consulting'],
    [1015, 109, null, 'debit', 2900.0, '2025-01-12 03:18:00', 'crypto'],
    [1016, 110, null, 'credit', 50000.0, '2025-01-12 10:30:00', 'deposit'],
    [1017, 111, 108, 'transfer', 4200.0, '2025-01-13 01:45:00', null],
    [1018, 112, null, 'credit', 42000.0, '2025-01-14 09:30:00', 'salary'],
    [1019, 112, null, 'debit', 8200.0, '2025-01-15 18:05:00', 'travel'],
    [1020, 113, null, 'credit', 195000.0, '2025-01-16 09:05:00', 'salary'],
    [1021, 113, 101, 'transfer', 25000.0, '2025-01-17 15:20:00', null],
    [1022, 113, null, 'debit', 110000.0, '2025-01-18 21:50:00', 'luxury'],
    [1023, 114, null, 'credit', 6000.0, '2025-01-19 11:10:00', 'dividend'],
    [1024, 101, null, 'credit', 18000.0, '2025-01-20 10:15:00', 'refund'],
    [1025, 103, null, 'debit', 3100.0, '2025-01-21 17:45:00', 'utilities'],
    [1026, 106, null, 'debit', 5500.0, '2025-01-22 12:30:00', 'dining']
  ];
  const fraud_alerts = [
    [1, 1004, 88, 'VEL_NIGHT', 0],
    [2, 1004, 95, 'DORMANT_CPTY', 0],
    [3, 1011, 76, 'HIGH_TICKET', 1],
    [4, 1015, 91, 'CRYPTO_NEW', 0],
    [5, 1017, 84, 'CLOSED_ACCT', 0],
    [6, 1022, 69, 'LUX_SPIKE', 1],
    [7, 1010, 52, 'SELF_XFER', 1]
  ];

  const FINTECH_SQL =
    'CREATE TABLE branches (branch_id INTEGER PRIMARY KEY, branch_name TEXT, city TEXT, region TEXT);\n' +
    'CREATE TABLE clients (client_id INTEGER PRIMARY KEY, full_name TEXT, kyc_tier TEXT, branch_id INTEGER, referrer_id INTEGER, joined_date TEXT);\n' +
    'CREATE TABLE accounts (account_id INTEGER PRIMARY KEY, client_id INTEGER, account_type TEXT, currency TEXT, balance REAL, opened_date TEXT, status TEXT);\n' +
    'CREATE TABLE transactions (tx_id INTEGER PRIMARY KEY, account_id INTEGER, counterparty_account_id INTEGER, tx_type TEXT, amount REAL, tx_time TEXT, merchant_cat TEXT);\n' +
    'CREATE TABLE fraud_alerts (alert_id INTEGER PRIMARY KEY, tx_id INTEGER, risk_score INTEGER, rule_code TEXT, resolved INTEGER);\n' +
    ins('branches', branches) + ins('clients', clients) + ins('accounts', accounts) + ins('transactions', transactions) + ins('fraud_alerts', fraud_alerts);

  /* ---- Dataset 5: Healthcare & Clinical (5 tables, self-join, repeat visits, fan-out Rx) ---- */
  const clinics = [
    [1, 'St. Jude Heart Wing', 'Cardiology', 'Mumbai'],
    [2, 'Apex Neuro Center', 'Neurology', 'Bengaluru'],
    [3, 'Lotus General Care', 'General Medicine', 'Delhi'],
    [4, 'Horizon Ortho Annex', 'Orthopedics', 'Jaipur']
  ];
  const doctors = [
    [1, 'Dr. Kavita Sen', 1, null, 1800],
    [2, 'Dr. Arjun Mehta', 1, 1, 1200],
    [3, 'Dr. Neha Kapoor', 1, 1, 1300],
    [4, 'Dr. Suresh Iyer', 2, null, 2000],
    [5, 'Dr. Pooja Deshmukh', 2, 4, 1400],
    [6, 'Dr. Rajeev Khanna', 3, null, 950],
    [7, 'Dr. Anjali Joshi', 3, 6, 850],
    [8, 'Dr. Sameer Ali', 3, 6, 900]
  ];
  const patients = [
    [1, 'Ramesh Gupta', 1962, 'Gold', 'Mumbai'],
    [2, 'Sunita Rao', 1978, 'Basic', 'Bengaluru'],
    [3, 'Karan Singh', 1985, null, 'Delhi'],
    [4, 'Lakshmi Devi', 1954, 'Medicare', 'Mumbai'],
    [5, 'Nitin Bansal', 1991, 'Gold', 'Delhi'],
    [6, 'Farida Begum', 1969, 'Basic', 'Bengaluru'],
    [7, 'Arvind Swami', 1973, 'Medicare', 'Chennai'],
    [8, 'Maya Pillai', 2001, null, 'Mumbai'],
    [9, 'Deepak Chopra', 1965, 'Gold', 'Delhi'],
    [10, 'Zoya Akhtar', 1988, 'Basic', 'Jaipur']
  ];
  const admissions = [
    [201, 1, 2, '2025-01-03', '2025-01-08', 'I10', 42000.0],
    [202, 1, 1, '2025-01-22', '2025-01-27', 'I21', 78000.0],
    [203, 2, 4, '2025-01-05', '2025-01-10', 'G43', 31000.0],
    [204, 2, 5, '2025-02-01', null, 'G40', 54000.0],
    [205, 3, 6, '2025-01-07', '2025-01-09', 'J06', 9500.0],
    [206, 3, 7, '2025-01-18', '2025-01-21', 'J18', 24000.0],
    [207, 4, 1, '2025-01-11', '2025-01-19', 'I50', 92000.0],
    [208, 5, 7, '2025-01-14', '2025-01-16', 'K21', 12000.0],
    [209, 5, 8, '2025-01-29', '2025-02-02', 'K35', 38500.0],
    [210, 6, 4, '2025-01-16', '2025-01-24', 'G45', 67000.0],
    [211, 7, 3, '2025-01-20', '2025-01-23', 'I10', 19500.0],
    [212, 8, 2, '2025-01-25', null, 'I48', 28000.0],
    [213, 9, 6, '2025-01-28', '2025-01-31', 'E11', 15000.0],
    [214, 4, 3, '2025-02-03', null, 'I50', null],
    [215, 6, 5, '2025-02-06', '2025-02-09', 'G43', 21000.0],
    [216, 1, 2, '2025-02-11', '2025-02-14', 'I10', 26000.0]
  ];
  const prescriptions = [
    [301, 201, 'Amlodipine', 5, 30],
    [302, 201, 'Aspirin', 75, 30],
    [303, 201, 'Atorvastatin', 20, 30],
    [304, 202, 'Clopidogrel', 75, 14],
    [305, 202, 'Metoprolol', 50, 30],
    [306, 203, 'Sumatriptan', 50, 10],
    [307, 204, 'Levetiracetam', 500, 30],
    [308, 204, 'Clobazam', 10, 14],
    [309, 205, 'Paracetamol', 500, 5],
    [310, 206, 'Azithromycin', 500, 5],
    [311, 206, 'Amoxicillin', 625, 7],
    [312, 207, 'Furosemide', 40, 20],
    [313, 207, 'Ramipril', 5, 30],
    [314, 208, 'Pantoprazole', 40, 14],
    [315, 209, 'Ceftriaxone', 1000, 7],
    [316, 209, 'Metronidazole', 400, 7],
    [317, 210, 'Aspirin', 150, 30],
    [318, 211, 'Losartan', 50, 30],
    [319, 212, 'Bisoprolol', 5, 15],
    [320, 213, 'Metformin', 500, 30],
    [321, 215, 'Propranolol', 40, 21],
    [322, 216, 'Amlodipine', 10, 30]
  ];

  const HOSPITAL_SQL =
    'CREATE TABLE clinics (clinic_id INTEGER PRIMARY KEY, clinic_name TEXT, specialty TEXT, city TEXT);\n' +
    'CREATE TABLE doctors (doctor_id INTEGER PRIMARY KEY, full_name TEXT, clinic_id INTEGER, supervisor_id INTEGER, consultation_fee INTEGER);\n' +
    'CREATE TABLE patients (patient_id INTEGER PRIMARY KEY, full_name TEXT, birth_year INTEGER, insurance_plan TEXT, city TEXT);\n' +
    'CREATE TABLE admissions (admission_id INTEGER PRIMARY KEY, patient_id INTEGER, doctor_id INTEGER, admit_date TEXT, discharge_date TEXT, diagnosis_code TEXT, total_bill REAL);\n' +
    'CREATE TABLE prescriptions (rx_id INTEGER PRIMARY KEY, admission_id INTEGER, drug_name TEXT, dosage_mg INTEGER, days_supply INTEGER);\n' +
    ins('clinics', clinics) + ins('doctors', doctors) + ins('patients', patients) + ins('admissions', admissions) + ins('prescriptions', prescriptions);

  const DATASETS = {
    hr: {
      id: 'hr',
      label: 'HR & Staff',
      icon: 'users',
      desc: '12 employees, managers, salaries & 5 departments (includes NULLs & ties)',
      tables: ['departments', 'employees'],
      relations: [
        { from: 'employees.dept_id', to: 'departments.dept_id', label: 'works in', fromCard: '0..N', toCard: '0..1' },
        { from: 'employees.manager_id', to: 'employees.emp_id', label: 'reports to', fromCard: '0..N', toCard: '0..1' }
      ],
      sql: HR_SQL
    },
    shop: {
      id: 'shop',
      label: 'E-commerce',
      icon: 'shopping-bag',
      desc: '8 customers, 20 orders, 6 products & 24 order items',
      tables: ['customers', 'orders', 'products', 'order_items'],
      relations: [
        { from: 'orders.customer_id', to: 'customers.customer_id', label: 'placed by', fromCard: '0..N', toCard: '1' },
        { from: 'order_items.order_id', to: 'orders.order_id', label: 'part of', fromCard: '1..N', toCard: '1' },
        { from: 'order_items.product_id', to: 'products.product_id', label: 'item', fromCard: '0..N', toCard: '1' }
      ],
      sql: SHOP_SQL
    },
    web: {
      id: 'web',
      label: 'Web Analytics',
      icon: 'globe',
      desc: '12 users & 36 page views across countries (with ties)',
      tables: ['users', 'page_views'],
      relations: [
        { from: 'page_views.user_id', to: 'users.user_id', label: 'viewed by', fromCard: '0..N', toCard: '1' }
      ],
      sql: WEB_SQL
    },
    fintech: {
      id: 'fintech',
      label: 'Banking & FinTech',
      icon: 'landmark',
      desc: '5-table ledger: branches, clients (referrals), accounts, transfers & fraud alerts',
      tables: ['branches', 'clients', 'accounts', 'transactions', 'fraud_alerts'],
      relations: [
        { from: 'clients.branch_id', to: 'branches.branch_id', label: 'assigned to', fromCard: '0..N', toCard: '0..1' },
        { from: 'clients.referrer_id', to: 'clients.client_id', label: 'referred by', fromCard: '0..N', toCard: '0..1' },
        { from: 'accounts.client_id', to: 'clients.client_id', label: 'owned by', fromCard: '0..N', toCard: '1' },
        { from: 'transactions.account_id', to: 'accounts.account_id', label: 'posted on', fromCard: '0..N', toCard: '1' },
        { from: 'transactions.counterparty_account_id', to: 'accounts.account_id', label: 'sent to', fromCard: '0..N', toCard: '0..1' },
        { from: 'fraud_alerts.tx_id', to: 'transactions.tx_id', label: 'flags', fromCard: '0..N', toCard: '1' }
      ],
      sql: FINTECH_SQL
    },
    hospital: {
      id: 'hospital',
      label: 'Healthcare & Clinical',
      icon: 'heart-pulse',
      desc: '5-table clinical schema: clinics, doctors (supervisors), patients, admissions & Rx',
      tables: ['clinics', 'doctors', 'patients', 'admissions', 'prescriptions'],
      relations: [
        { from: 'doctors.clinic_id', to: 'clinics.clinic_id', label: 'practices at', fromCard: '0..N', toCard: '1' },
        { from: 'doctors.supervisor_id', to: 'doctors.doctor_id', label: 'supervised by', fromCard: '0..N', toCard: '0..1' },
        { from: 'admissions.patient_id', to: 'patients.patient_id', label: 'admitted', fromCard: '0..N', toCard: '1' },
        { from: 'admissions.doctor_id', to: 'doctors.doctor_id', label: 'attending', fromCard: '0..N', toCard: '1' },
        { from: 'prescriptions.admission_id', to: 'admissions.admission_id', label: 'prescribed for', fromCard: '0..N', toCard: '1' }
      ],
      sql: HOSPITAL_SQL
    }
  };

  function seedFor(ids) {
    const list = Array.isArray(ids) && ids.length ? ids : ['hr', 'shop', 'web'];
    const seen = new Set();
    return list.filter(id => DATASETS[id] && !seen.has(id) && seen.add(id)).map(id => DATASETS[id].sql).join('\n');
  }

  const ALL_SEED = seedFor(['hr', 'shop', 'web']);

  return { DATASETS, ORDER: ['hr', 'shop', 'web', 'fintech', 'hospital'], seedFor, ALL_SEED };
});
