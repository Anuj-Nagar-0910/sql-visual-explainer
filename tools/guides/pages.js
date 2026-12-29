/* Information pages: About, Contact, Privacy policy, Terms of use.
 * Facts here describe how the site works today (static files, everything runs in the browser, no ads, no accounts).
 * Cloudflare Web Analytics is on (owner decision, 29 Dec 2026) and is described in the privacy policy.
 * If ads or other analytics are added later, update privacy.html's source here and rebuild. */
'use strict';
const REPO = 'https://github.com/Anuj-Nagar-0910/sql-visual-explainer';
const UPDATED = '2026-12-17';
const PRIVACY_UPDATED = '2026-12-29';

const PAGES = [
{
  slug: 'learn-sql', short: 'Learn SQL', pri: '0.9', freq: 'monthly', ldType: 'LearningResource', updated: '2026-12-29', toc: true,
  title: 'Learn SQL: A Free Path for Beginners · SQL Visual Studio',
  h1: 'Learn SQL from the beginning',
  desc: 'Learn SQL for free, step by step. Start with one table, then learn joins, grouping and window functions. Real queries, 260 problems, no sign-up.',
  lede: 'SQL is the language people use to ask questions of a database. You can learn the useful part of it in six steps. In each step you read a little, look at what happens to the rows, and then write a query yourself.',
  blocks: [
    { t: 'note', title: 'In short', x: 'Learn the parts in this order: SELECT and WHERE, then GROUP BY, then JOIN, then CTEs and window functions. Write queries from the first day. Everything on this site is free, there is nothing to install, and you do not need an account.' },

    { t: 'h2', x: 'Your first query' },
    { t: 'p', x: 'A database keeps data in tables, like sheets in a spreadsheet. A query says which table to read, which rows to keep and which columns to show. This one asks: which customers live in Delhi?' },
    { t: 'sql', sql: "SELECT name, city\nFROM customers\nWHERE city = 'Delhi';", pick: { table: 'customers', cols: ['name', 'city'], where: "city = 'Delhi'" }, expectRows: 2 },
    { t: 'p', x: 'You can already read it: show the name and city, from the customers table, where the city is Delhi. Most SQL you will ever write is this idea with more parts added.' },

    { t: 'h2', x: 'Step 1: Read from one table' },
    { t: 'p', x: 'Learn to choose columns, filter rows, sort them and take the first few. Also learn what NULL means early, because it causes many wrong answers later.' },
    { t: 'ul', x: [
      '**Read:** [What is SQL?](/guides/what-is-sql), [SELECT and WHERE](/guides/sql-select-where) and [NULL](/guides/sql-null).',
      '**See it:** the [SELECT, WHERE and NULL pictures](/sql-visuals#select).',
      '**Try it:** the first three rooms of [The Query Spellbook](/sql-game), a small SQL game. Then the 36 [Foundations problems](/sql-practice-problems#foundations).'
    ] },

    { t: 'h2', x: 'Step 2: Count and total' },
    { t: 'p', x: 'Next, turn many rows into one answer: how many orders, how much money, for each city or each month. Reports use this all the time.' },
    { t: 'ul', x: [
      '**Read:** [GROUP BY and HAVING](/guides/sql-group-by-having) and [CASE WHEN](/guides/sql-case-when).',
      '**See it:** the [GROUP BY and HAVING pictures](/sql-visuals#group-by).',
      '**Try it:** the 38 [Grouping problems](/sql-practice-problems#grouping).'
    ] },

    { t: 'h2', x: 'Step 3: Combine tables' },
    { t: 'p', x: 'Real data is spread over many tables. A join connects them: each order to its customer, for example. Take your time here, because joins confuse many beginners at first.' },
    { t: 'ul', x: [
      '**Read:** [SQL JOINs](/guides/sql-joins), then [primary and foreign keys](/guides/sql-primary-foreign-keys).',
      '**See it:** the [INNER JOIN and LEFT JOIN pictures](/sql-visuals#inner-join).',
      '**Try it:** the 38 [Joins problems](/sql-practice-problems#joins).'
    ] },

    { t: 'h2', x: 'Step 4: Understand the order' },
    { t: 'p', x: 'SQL does not run from top to bottom. It starts with FROM and reaches SELECT near the end. Once you know this, many error messages start to make sense.' },
    { t: 'ul', x: [
      '**Read:** [SQL order of execution](/guides/sql-order-of-execution).',
      '**See it:** paste any query into the [SQL visualizer](/) and move through it one step at a time.',
      '**Try it:** the 40 [Bug Hunts](/sql-practice-problems#bug-hunts). Each one is a wrong query for you to fix.'
    ] },

    { t: 'h2', x: 'Step 5: Write bigger queries' },
    { t: 'p', x: 'Now learn to split a hard question into small named parts, and to rank rows or add running totals.' },
    { t: 'ul', x: [
      '**Read:** [Subqueries](/guides/sql-subqueries), [CTEs](/guides/sql-cte-with) and [window functions](/guides/sql-window-functions).',
      '**See it:** the [window function picture](/sql-visuals#window-function).',
      '**Try it:** the 38 [Windows and CTEs problems](/sql-practice-problems#windows-and-ctes).'
    ] },

    { t: 'h2', x: 'Step 6: Use it for something real' },
    { t: 'p', x: 'Pick the goal that fits you:' },
    { t: 'ul', x: [
      '**A job interview:** practise the [48 interview questions](/interview), with model answers and a mock interview.',
      '**Your own data:** follow [How to analyze a CSV file with SQL](/guides/sql-analyze-csv), or load a file on the [Data](/#/data) screen. The file stays in your browser.',
      '**SQL on your computer:** [install SQLite](/guides/install-sqlite), or read [which database to learn first](/guides/which-database-should-i-learn).',
      '**Changing data, not only reading it:** [INSERT, UPDATE and DELETE](/guides/sql-insert-update-delete) and [CREATE TABLE](/guides/sql-create-table).'
    ] },

    { t: 'h2', x: 'How to practise' },
    { t: 'ul', x: [
      '**Write it yourself.** Reading a query feels easy. Writing one from an empty box is what teaches you.',
      '**Guess first.** Before you run a query, say how many rows you expect. When you are wrong, you have found something to learn.',
      '**Look at the middle.** If the result is strange, check the rows after each step, not only at the end.',
      '**Keep it short and regular.** A few problems a day is better than one long day each month.'
    ] },

    { t: 'faq', x: [
      ['Is this really free?', 'Yes. There is no account and no payment, and no part of the site is locked.'],
      ['Do I need to install anything?', 'No. A real SQLite database runs inside your browser. You can install a database later if you want one.'],
      ['Do I need to know how to program?', 'No. SQL is a good first language, because a query reads almost like a sentence. If you have used a spreadsheet, you already know what rows and columns are.'],
      ['How long does it take to learn SQL?', 'It depends on you and on how often you practise. You can write your first queries today. Joins and window functions need more time and more practice, so do not worry if they are slow at first.'],
      ['Which SQL should I learn: MySQL, PostgreSQL or SQL Server?', 'Start with any of them. The basics on this page look the same in all of them. The differences are mostly in dates, text functions and a few special features, and the guides point them out.'],
      ['What should I learn first?', 'SELECT, FROM and WHERE. They are in almost every query. The guide to [SELECT and WHERE](/guides/sql-select-where) explains them with small tables.']
    ] }
  ]
},
{
  slug: 'about', short: 'About', pri: '0.5', ldType: 'AboutPage', updated: '2026-12-29',
  title: 'About SQL Visual Studio (SQL Visual Explainer)',
  h1: 'About SQL Visual Studio',
  desc: 'SQL Visual Studio (SQL Visual Explainer) is a free tool that shows how SQL queries run, with lessons, 260 challenges and interview questions.',
  lede: 'SQL Visual Studio, also called **SQL Visual Explainer**, is a free website for learning SQL by watching it work. It was made for beginners and for people practising on their own.',
  blocks: [
    { t: 'h2', x: 'Why this site exists' },
    { t: 'p', x: 'SQL is easy to start and surprisingly hard to truly understand. Most tutorials show a query and its answer, but not what happened in between. The part that confuses people, such as why a filter removed a row, or why a join returned more rows than expected, is invisible.' },
    { t: 'p', x: 'This site makes that part visible. You write a query, press a button, and watch the database work through it one step at a time, in the order it really runs.' },

    { t: 'h2', x: 'What you can do here' },
    { t: 'ul', x: [
      '**[Visualize](/#/visualize):** replay a query step by step, see the rows after every clause, find common mistakes and compare versions of a query.',
      '**[Learn](/#/learn):** 51 short SQL lessons with live examples.',
      '**[Practice](/#/practice):** 260 graded challenges and "bug hunts" across five sample databases.',
      '**[The Query Spellbook](/sql-game):** a short SQL game. Climb a magic tower and write one real query in each of its six rooms.',
      '**[Interview](/interview):** 48 common SQL interview questions with model answers, a mock interview room and feedback reports.',
      '**[Build](/#/build):** build a query by clicking, and see the SQL it writes.',
      '**[Data](/#/data):** look at the sample databases as diagrams, or load your own CSV file and ask questions of it.',
      '**[Guides](/guides/):** plain-English written guides that explain the core ideas.',
      '**[SQL visuals](/sql-visuals):** 12 pictures that show what each part of a query does to the rows.'
    ] },

    { t: 'h2', x: 'Is this site right for you?' },
    { t: 'table', head: ['You want to', 'Is this the right place?'], rows: [
      ['Understand a query you did not write', 'Yes. Paste it into the [SQL Explainer](/sql-explainer) and go through it step by step.'],
      ['Learn SQL from the beginning', 'Yes. Follow the six steps in [Learn SQL from the beginning](/learn-sql).'],
      ['Practise before an exam or an interview', 'Yes. There are [260 problems](/sql-practice-problems) and [48 interview questions](/interview).'],
      ['Ask questions of a CSV file', 'Yes. Load it on the [Data](/#/data) screen. It stays in your browser.'],
      ['Connect to your company database', 'No. The site cannot connect to MySQL, PostgreSQL or SQL Server. Use a tool made for that database.'],
      ['Get a query written for you by AI', 'No. This site helps you understand SQL, so that you can write it yourself.']
    ] },

    { t: 'h2', x: 'How it works, and why your data stays with you' },
    { t: 'p', x: 'The whole site is a set of static files. When you open it, a real SQLite database engine, compiled to WebAssembly, starts **inside your browser tab**. Your queries run there. If you load a CSV file, it is read by your browser and never uploaded anywhere. There are no accounts and no server that stores what you type. The [privacy policy](/privacy) explains this in more detail.' },

    { t: 'h2', x: 'Who makes it' },
    { t: 'p', x: 'SQL Visual Studio is made and maintained by **Anuj Nagar**. The source code is public on [GitHub](' + REPO + ') under the MIT licence.' },

    { t: 'h2', x: 'How we keep the content correct' },
    { t: 'ul', x: [
      'Every query shown in the guides is **run on a real SQLite database** when the pages are built, so the result tables are the genuine output and not typed by hand.',
      'The sample data is **made up**. It does not describe real people, customers or companies.',
      'Where databases behave differently (for example how they sort missing values), the guides say so instead of assuming one database is the only one.',
      'Mistakes happen. If you spot one, please tell us through the [contact page](/contact) and we will correct it.'
    ] },

    { t: 'h2', x: 'What this site is not' },
    { t: 'p', x: 'It is a learning tool. It is not a production database, and it is not connected to any database that belongs to you or your employer. Do not rely on it for professional advice.' },
    { t: 'p', x: 'Questions or ideas? Visit the [contact page](/contact).' }
  ]
},
{
  slug: 'contact', short: 'Contact', pri: '0.4', ldType: 'ContactPage', updated: UPDATED,
  title: 'Contact · SQL Visual Studio (SQL Visual Explainer)',
  h1: 'Contact',
  desc: 'How to report a bug, suggest a correction to a guide, or ask for a new SQL lesson on SQL Visual Studio (SQL Visual Explainer).',
  lede: 'The best way to reach us is through GitHub. It is public, so other learners can see the answer too.',
  blocks: [
    { t: 'h2', x: 'Open an issue on GitHub' },
    { t: 'p', x: 'Go to the [SQL Visual Studio issues page](' + REPO + '/issues) and choose **New issue**. You need a free GitHub account.' },
    { t: 'p', x: 'Use an issue for any of these:' },
    { t: 'ul', x: [
      '**A bug:** something does not work, or a query gives a result you do not expect.',
      '**A mistake in a guide or lesson:** a wrong explanation, a typo, an example that does not work.',
      '**A request:** a topic you would like explained, or a feature you would like to see.',
      '**A question** about how the site works.'
    ] },

    { t: 'h2', x: 'What to include in a bug report' },
    { t: 'p', x: 'A good report is much quicker to fix. If you can, include:' },
    { t: 'ul', x: [
      'The address of the page you were on.',
      'The SQL query you ran, copied as text.',
      'What you expected to happen, and what happened instead.',
      'Your browser and device, for example Chrome on Windows, or Safari on iPhone.'
    ] },
    { t: 'warn', title: 'Please do not post private data', x: 'Issues on GitHub are public. Do not paste passwords, personal details or confidential company data into an issue. If you need to show a problem with your own CSV, make a small fake version of it.' },

    { t: 'h2', x: 'What to expect' },
    { t: 'p', x: 'This is a small independent project. Every issue is read, but we cannot promise a reply time, and we cannot give personal tutoring or help with homework or job tasks. Reports of mistakes in the guides are treated as the highest priority.' },

    { t: 'h2', x: 'Looking for something else?' },
    { t: 'ul', x: ['How your data is handled: [Privacy policy](/privacy).', 'The rules for using the site: [Terms of use](/terms).', 'Who runs the site: [About](/about).'] }
  ]
},
{
  slug: 'privacy', short: 'Privacy policy', pri: '0.3', updated: PRIVACY_UPDATED,
  title: 'Privacy Policy · SQL Visual Studio (SQL Visual Explainer)',
  h1: 'Privacy policy',
  desc: 'How SQL Visual Studio (SQL Visual Explainer) handles data: queries and files stay in your browser, no accounts, and visits are counted for analytics only.',
  lede: 'Short version: your SQL and your files stay in your browser, there are no accounts, and this site does not sell personal information. Cloudflare counts visits for us, for analytics only.',
  blocks: [
    { t: 'p', x: 'This policy applies to the website at sqlvisualstudio.com (SQL Visual Studio, also called SQL Visual Explainer). It was last updated on ' + PRIVACY_UPDATED + '.' },

    { t: 'h2', x: 'What stays in your browser' },
    { t: 'p', x: 'The site runs a SQL database engine inside your web browser. This means:' },
    { t: 'ul', x: [
      'The SQL you type is run on your own device. It is **not sent to our servers**.',
      'If you load a CSV, SQL or SQLite file with the Data screen, the file is read by your browser. It is **not uploaded**.',
      'We do not ask you to create an account, and we do not ask for your name, email address or any other personal details.'
    ] },

    { t: 'h2', x: 'What is saved on your device' },
    { t: 'p', x: 'To remember your preferences and progress, the site uses your browser\'s local storage. This is stored only on your device, and we cannot read it. It includes:' },
    { t: 'ul', x: [
      'Your choice of light or dark theme.',
      'Which practice challenges you have solved, which lessons you have marked as learned, and your daily streak.',
      'Your saved interview answers, ratings, starred questions and feedback history.',
      'Whether you have already seen the welcome tour, the tips and the invitation to play the SQL game.',
      'Your last-used and draft queries, so you can pick up where you left off.'
    ] },
    { t: 'p', x: 'You can remove all of this at any time by clearing the site data for sqlvisualstudio.com in your browser settings. Local storage is not an advertising or tracking cookie.' },

    { t: 'h2', x: 'Information collected by our hosting provider' },
    { t: 'p', x: 'The site is hosted on Cloudflare Pages. Like almost every website host, Cloudflare processes each request to deliver the page and keeps standard technical records, such as IP address, the page requested, browser type and the time. This is used for delivery, security and reliability. See [Cloudflare\'s privacy policy](https://www.cloudflare.com/privacypolicy/) for how it handles that information.' },

    { t: 'h2', x: 'Website analytics' },
    { t: 'p', x: 'We use Cloudflare Web Analytics to see how many people visit the site and whether pages load quickly. Visitor data collected this way is used **only for analytics**. It is not used for advertising, and we do not sell it.' },
    { t: 'p', x: 'A small Cloudflare script runs on our pages and reports:' },
    { t: 'ul', x: [
      'Which page was opened, and which website linked to it.',
      'How long the page took to load and respond.',
      'The type of browser, operating system and device, and the country of the visit.'
    ] },
    { t: 'p', x: 'Cloudflare says this script does not use cookies or local storage, and does not fingerprint visitors. We see totals, such as the number of visits to a page, not who you are. The SQL you type, your files and your saved progress are not part of these reports. You can read more in [Cloudflare\'s Web Analytics documentation](https://developers.cloudflare.com/web-analytics/).' },

    { t: 'h2', x: 'Third parties' },
    { t: 'ul', x: [
      '**Cloudflare.** Cloudflare hosts the site and provides the analytics script described above. It is the only script that comes from another company\'s server. Our fonts, styles and the rest of the code are served from this site.',
      '**Links to other sites.** Some pages link to other websites, such as GitHub. Those sites have their own privacy policies.',
      '**Search engines.** Search engines such as Google and Bing may index public pages of this site, under their own policies.'
    ] },

    { t: 'h2', x: 'Advertising' },
    { t: 'p', x: 'At the time of writing, this site does not show advertisements and does not use advertising cookies. If we start to show ads, for example through Google AdSense, we will update this page **before** doing so. It will then explain that third-party vendors, including Google, may use cookies to serve ads based on a visitor\'s earlier visits to this and other websites, how to opt out of personalised advertising (for example at [Google Ads Settings](https://adssettings.google.com/)), and how consent is requested where the law requires it.' },

    { t: 'h2', x: 'Children' },
    { t: 'p', x: 'The site is a general educational tool and is not aimed at children under 13. We do not ask anyone for personal details, children included.' },

    { t: 'h2', x: 'Your choices and rights' },
    { t: 'p', x: 'We have no accounts and keep no records that name you, so there is generally nothing for us to look up, correct or delete. If you do not want your visits counted, a browser setting or extension that blocks analytics scripts will stop it, and the site will still work. You control what is stored in your own browser. If you have a question about this policy, please use the [contact page](/contact).' },

    { t: 'h2', x: 'Changes to this policy' },
    { t: 'p', x: 'If this policy changes, the new version will be posted on this page with a new "last updated" date.' }
  ]
},
{
  slug: 'terms', short: 'Terms of use', pri: '0.3', updated: UPDATED,
  title: 'Terms of Use · SQL Visual Studio (SQL Visual Explainer)',
  h1: 'Terms of use',
  desc: 'The rules for using SQL Visual Studio (SQL Visual Explainer): free educational use, no warranty, made-up sample data and how the code is licensed.',
  lede: 'These are the plain terms for using this site. By using it you agree to them.',
  blocks: [
    { t: 'p', x: 'These terms apply to sqlvisualstudio.com (SQL Visual Studio, also called SQL Visual Explainer). Last updated ' + UPDATED + '.' },

    { t: 'h2', x: 'Using the site' },
    { t: 'p', x: 'The site is free to use for learning, teaching and practice. Please do not misuse it, for example by trying to disrupt it, overload it with automated requests, or use it to attack other systems.' },

    { t: 'h2', x: 'It is for learning' },
    { t: 'p', x: 'The guides, lessons, challenges and interview answers are educational material. We work to keep them correct, but they may contain mistakes, and databases behave differently from one another. Check anything important against the documentation for the database you actually use. Do not treat the content as professional, legal or financial advice.' },

    { t: 'h2', x: 'Sample data is fictional' },
    { t: 'p', x: 'The people, companies, accounts, patients and transactions in the sample databases are made up. Any resemblance to real ones is a coincidence.' },

    { t: 'h2', x: 'Your own data' },
    { t: 'p', x: 'Files you load stay in your browser (see the [privacy policy](/privacy)). You are responsible for having the right to use any data you load. Please do not load data you are not permitted to handle, such as confidential records of other people.' },

    { t: 'h2', x: 'No warranty' },
    { t: 'p', x: 'The site is provided "as is", without warranty of any kind. We do not promise that it will always be available, error free or suitable for your purpose. To the extent allowed by law, we are not liable for any loss arising from using it, including from relying on a query result or an explanation shown here.' },

    { t: 'h2', x: 'Licence and ownership' },
    { t: 'p', x: 'The source code of SQL Visual Studio is open source under the [MIT licence](' + REPO + '/blob/main/LICENSE). Third-party components, such as the SQLite engine and the fonts, keep their own licences, which are included with the site files. Unless stated otherwise, the written guides and page text are copyright 2026 Anuj Nagar. You are welcome to link to any page. Please do not republish the guides as your own.' },

    { t: 'h2', x: 'Changes' },
    { t: 'p', x: 'We may change the site or these terms from time to time. The date at the top of this page shows the latest version. Questions? Use the [contact page](/contact).' }
  ]
}
];

module.exports = { PAGES };
