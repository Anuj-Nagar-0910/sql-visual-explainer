# SQL Visual Explainer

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

- **Learn SQL Concept Atlas & Flashcard Mode**
  - **51 interactive concept cards** across **10 topics** (including Date & Time functions, Expressions & NULLs, Window frames, CTEs, and Set Operations), each with a runnable example you can open in the Visualizer in one click.

- **Pipeline Visual Query Builder**
  - Assemble multi-stage queries visually in SQL execution order—complete with `WITH` CTE pipelines, multi-JOINs, subqueries, `GROUP BY` + `HAVING`, `WINDOW OVER()`, `CASE` / `COALESCE` / Math / Date & Time expressions, `UNION`/`INTERSECT`/`EXCEPT`, 5 starter Blueprints, and **bidirectional SQL import**.

![Visual Query Builder](docs/preview-builder.png)

- **5 Built-In Practice Datasets & 70 Runnable Examples**
  - **HR & Staff** (`departments`, `employees` — self-join hierarchy, NULLs & salary ties)
  - **E-commerce** (`customers`, `orders`, `products`, `order_items` — orphan order & multi-SKU receipts)
  - **Web Analytics** (`users`, `page_views` — session funnels & timestamp logs)
  - **Banking & FinTech** (5 tables: `branches`, `clients`, `accounts`, `transactions`, `fraud_alerts`)
  - **Healthcare & Clinical** (5 tables: `clinics`, `doctors`, `patients`, `admissions`, `prescriptions`)

---

## Architecture

- **100% Static & Client-Side:** Pure HTML, CSS, and vanilla JavaScript with bundled `vendor/sql-wasm.js` + `vendor/sql-wasm.wasm`—no backend, no build step, no external CDN dependencies, and works offline.
- **Zero Server Risk:** Every visitor runs queries inside an isolated in-memory WebAssembly SQLite database in their own browser tab.

```text
.
├── index.html              # Studio shell + SEO, Open Graph, JSON-LD & PWA links
├── favicon.svg / .png      # Vector & raster app icons
├── og-preview.png          # Social sharing preview card image
├── manifest.webmanifest    # Installable PWA web manifest
├── _headers                # Cloudflare Pages security, WASM MIME & cache headers
├── robots.txt              # Search crawler policy
├── sitemap.xml             # XML sitemap for Google Search Console
├── css/                    # Theme tokens (Dark/Light) & Studio layout styles
├── js/
│   ├── engine/             # Execution tracer, dialect translator, structure parser, flaw analyzer
│   ├── data/               # 5 datasets, 70 examples, 51 concepts, 260 challenges
│   └── ui/                 # Visualizer canvas, Crow's Foot ER renderer, Learn, Challenges, Builder
├── vendor/                 # Bundled SQLite WebAssembly runtime (sql.js)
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

---

## Deploy on Cloudflare Pages

This repository is preconfigured for zero-build deployment on **Cloudflare Pages**:

| Setting | Value |
| :--- | :--- |
| **Framework preset** | `None` |
| **Build command** | *(leave blank)* |
| **Build output directory** | `/` *(root)* |

`_headers` automatically configures `Content-Type: application/wasm` and long-term immutable caching for `/vendor/sql-wasm.wasm`, plus standard security headers.

### Google Search Console & SEO Setup

1. After connecting this repository to Cloudflare Pages, update the domain inside `robots.txt` and `sitemap.xml` (replace `https://sql-visual-explainer.pages.dev/` with your live `*.pages.dev` URL or custom domain).
2. Open [Google Search Console](https://search.google.com/search-console) and add your site as a **Domain property** (custom domain via Cloudflare DNS TXT) or **URL-prefix property** (`*.pages.dev` via HTML verification tag in `index.html`).
3. Submit `/sitemap.xml` under **Indexing -> Sitemaps**.

---

## License

Released under the [MIT License](LICENSE).
