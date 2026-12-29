# SQL Visual Studio — the SQL Visual Explainer

**Live Studio:** https://sqlvisualstudio.com

An interactive, zero-backend **SQL Execution & Learning Studio** that runs 100% inside the browser via WebAssembly (`sql.js` / SQLite). Paste any SQL query—or build one visually—to see every execution clause, intermediate table, row journey, performance waterfall, flaw diagnosis, and Crow's Foot ER diagram live.

![SQL Visual Explainer Studio](docs/preview-visualizer.png)

## Key Features

- **Step-by-Step Execution Visualizer**
  - Always displays real SQL evaluation order (`FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> QUALIFY -> SELECT -> DISTINCT -> UNION/SET -> ORDER BY -> LIMIT`).
  - Renders interactive DAG query plans for CTEs, nested/correlated subqueries, window functions, `ROLLUP`, and set operations.
  - **Row Journey Tracer**, **Plain-English Query Story**, **What-If Clause Toggles**, **Structure-Only Mode**, **EXPLAIN & 5k-Row Performance Waterfall**, and **Multi-Dialect Translation** (PostgreSQL, MySQL, SQL Server, Oracle, Snowflake/BigQuery `QUALIFY`, Date & Time functions).
  - **Automatic Flaw Detector** with one-click fixes for common SQL traps (`= NULL`, outer-join `WHERE` filters, `NOT IN` NULL pitfalls, integer division, join fan-out, alias reuse).

- **260 Live-Graded Challenges & Bug Hunts**
  - 7 structured tracks: **Foundations (36)**, **Joins (38)**, **Grouping (38)**, **Windows & CTEs (38)**, **Complex Schemas (36)**, **Date & Time (34)**, and **Bug Hunts (40)**.
  - Live search, difficulty/dataset/status filters, progressive hints, **Next Unsolved** navigation, and embedded **Crow's Foot ER Diagrams** with click-to-insert column chips and table row peeks.

![Challenges & Bug Hunts with ER Diagram](docs/preview-challenges.png)

- **Beginner guides** (`guides/`, generated): 24 plain-English SQL guides (what SQL is, SELECT and WHERE, JOINs, GROUP BY, NULL, order of execution, window functions, CTEs, subqueries, date functions, CASE, UNION / INTERSECT / EXCEPT, the history of SQL, installing SQLite, INSERT / UPDATE / DELETE, CREATE TABLE, primary and foreign keys, DISTINCT and duplicates, string functions, indexes and EXPLAIN, analyzing a CSV, a cheat sheet, top N per group, and which database to learn first), plus About, Contact, Privacy and Terms pages. Every example is run on SQLite while building, so the shown results are real.
- **SQL Interview Practice** (`interview.html`)
  - **48 interview questions** across 10 topics, each answered as notes you can zoom from a one-line answer to the full detail: key points, verified example queries with their output, traps and follow-up questions.
  - A **mock Interview room** where the notes double as a scoring checklist (or self-check mode that spots the points you typed), and a **Feedback** report you can copy or share as a code.

- **The Query Spellbook** (`sql-game.html`)
  - A short SQL game in an original story world. Six rooms in a magic tower teach `SELECT`, `WHERE`, `ORDER BY`, `GROUP BY`, `JOIN` and `IS NULL`.
  - Each room acts out the player's own query, right or wrong: potions that pass `WHERE` float and glow, books fly into piles for `GROUP BY`, and a spider ties threads for `JOIN`.

- **Learn SQL Concept Atlas & Flashcard Mode**
  - **51 interactive concept cards** across **10 topics** (including Date & Time functions, Expressions & NULLs, Window frames, CTEs, and Set Operations), each with a runnable example you can open in the Visualizer in one click.

- **Pipeline Visual Query Builder**
  - Assemble multi-stage queries visually in SQL execution order—complete with `WITH` CTE pipelines, multi-JOINs (INNER, LEFT, RIGHT, FULL, CROSS), subqueries, `GROUP BY` + `HAVING`, `WINDOW OVER()`, `CASE` / `COALESCE` / Math / Date & Time expressions, `UNION`/`INTERSECT`/`EXCEPT`, 5 starter Blueprints, and **bidirectional SQL import**.
  - Import keeps the query's meaning: parts the visual controls cannot express (`OR` / `IN` / `BETWEEN` filters, extra sort keys, `OFFSET`, correlated subqueries…) stay as editable SQL rows, and the builder runs your SQL and the rebuilt SQL side by side to confirm they return the same rows.

![Visual Query Builder](docs/preview-builder.png)

- **5 Built-In Practice Datasets & 70 Runnable Examples**
  - **HR & Staff** (`departments`, `employees` — self-join hierarchy, NULLs & salary ties)
  - **E-commerce** (`customers`, `orders`, `products`, `order_items` — orphan order & multi-SKU receipts)
  - **Web Analytics** (`users`, `page_views` — session funnels & timestamp logs)
  - **Banking & FinTech** (5 tables: `branches`, `clients`, `accounts`, `transactions`, `fraud_alerts`)
  - **Healthcare & Clinical** (5 tables: `clinics`, `doctors`, `patients`, `admissions`, `prescriptions`)

- **Your own data**
  - Load a CSV, a `.sql` script or a SQLite `.db` file on the **Data** screen: you get an ER diagram, every row, and an instant analysis (missing values, ranges, top values, ready-made queries). Everything stays in your browser.
  - Try it with [`examples/sample-sales.csv`](examples/sample-sales.csv): 60 orders with dates, regions, prices, discounts and a few blanks.

- **SQLiey, the scroll robot** (`js/ui/sqliey.js`, `css/sqliey.css`, on every page)
  - A small robot on a rope at the right edge takes the place of the page scrollbar: its height on the rope shows how far down you are. Drag it to scroll, click the rope to jump, or tap it on a phone to go back to the top.
  - It swings when you scroll, says short lines (which page you are on, a SQL tip when you click it), does a trick after 45 seconds without scrolling or mouse movement, then dozes off.
  - The robot button next to the theme switch hides or shows it (remembered per device); hidden, the slim scrollbar in the theme colours comes back. With reduced motion turned on it stays still.
  - For about two weeks around Christmas, Uttarayan, Holi and Diwali it wears a festive look. Holi and Diwali dates are listed up to 2031 in `js/ui/sqliey.js`; add later years there. Preview a look with `?sqliey-fest=xmas`, `kite`, `holi` or `diwali`.

---

## Architecture

- **100% Static & Client-Side:** Plain HTML, CSS and JavaScript with bundled `vendor/sql-wasm.js` + `vendor/sql-wasm.wasm` and a vendored copy of Preact (`vendor/preact.min.js`, MIT). No backend, no deploy-time build step, no external CDN, and it works offline.
- **Screens:** Visualize, Learn, Practice, Build and Data are written as templates in `src/pages/*.dc.html`. `tools/build-pages.js` compiles them into `js/pages.js`, which `js/runtime.js` renders. `js/app.js` starts the SQL engine and routes between screens (`#/visualize`, `#/learn`, `#/practice`, `#/build`, `#/data`).
- **Zero Server Risk:** Every visitor runs queries inside an isolated in-memory WebAssembly SQLite database in their own browser tab.

```text
.
├── index.html              # Studio shell + SEO, Open Graph, JSON-LD & PWA links
├── interview.html          # SQL interview practice (standalone page, same header and theme)
├── sql-game.html           # The Query Spellbook, a SQL game (standalone page, written by hand)
├── guides/ about.html …    # Generated by tools/build-guides.js: guides, About, Contact, Privacy, Terms
├── sql-explainer.html      # Generated from index.html by tools/build-guides.js (text in tools/guides/explainer.js)
├── images/                 # Generated: the SQL pictures on /sql-visuals (drawn by tools/guides/visuals.js)
├── favicon.svg / .png      # Vector & raster app icons
├── og-preview.png          # Social sharing preview card image
├── manifest.webmanifest    # Installable PWA web manifest
├── _headers                # Cloudflare Pages security, WASM MIME & cache headers
├── robots.txt              # Search crawler policy
├── sitemap.xml             # XML sitemap for Google Search Console
├── css/site.css            # Fonts, page background, slim scrollbars, mobile layout
├── css/ui.css              # Shared colours and parts (buttons, tables, menus) with dark and light values
├── css/sqliey.css          # SQLiey, the scroll robot (all pages)
├── src/pages/              # Screen templates: Main (Visualize), Learn, Practice, Build, Data, ErDiagram
├── tools/build-pages.js    # Compiles src/pages into js/pages.js (run after editing a screen)
├── tools/build-guides.js   # Builds the guide and information pages and sitemap.xml (content in tools/guides/)
├── js/
│   ├── app.js              # Engine start-up, routing, settings migration
│   ├── runtime.js          # Renders the compiled screens; dark/light theme
│   ├── pages.js            # Generated from src/pages (do not edit by hand)
│   ├── engine/             # Execution tracer, dialect translator, structure parser, flaw analyzer
│   ├── data/               # 5 datasets, 70 examples, 51 concepts, 260 challenges
│   └── ui/                 # Visual query builder model + SQL import, Visualize helpers, sqliey.js (scroll robot)
├── examples/               # sample-sales.csv to try the Data screen
├── vendor/                 # sql.js (SQLite WebAssembly), Preact, self-hosted fonts
└── docs/                   # README preview screenshots
```

---

## Run Locally

No build tools required:

1. Open `index.html` directly in any modern browser, **or**
2. Serve locally with any static server:
   ```bash
   npx serve .
   ```

After editing a screen in `src/pages/`, regenerate `js/pages.js` (Node 18+, no dependencies) and commit both:

```bash
node tools/build-pages.js
```

The guides and information pages are written in `tools/guides/` and built with `node tools/build-guides.js` (Node 22+, no dependencies). It runs every SQL example on SQLite, writes the HTML files and regenerates `sitemap.xml`. It also makes `sql-explainer.html` from `index.html`, so run it after editing `index.html` too. Commit the generated files together with the source.

---

## License

Released under the [MIT License](LICENSE).
