# AGENTS.md

## Repo state

- Pre-development: no application code, manifests, CI, or build/test/lint tooling. Don't go looking for a build pipeline or invent one.
- `INSTRUCTIONS.md` is the project brief (French): product concept + **planned** stack (ASP.NET Core microservices, EF Core code-first + PostgreSQL, Kafka for async events, gRPC for sync calls, Kubernetes; UI: React/TypeScript/Vite/Playwright). It is a plan, not current state — verify before assuming any of it exists.
- Building the app is gated on market research (`market-research/`): validate demand/offer/matching/business model with survey data before writing product code.

## Language

- All project docs, scripts, and generated reports are in French. Write user-facing content (docs, outreach messages, reports) in French.

## market-research/

Workflow (details in `market-research/README.md`): questionnaire → Google Forms → diffuse (goal ≥ 150 responses) → export responses to `data/reponses.csv` → analyze → MVP decisions. Wave 2 (paid panel, ~250 €) is a go/no-go that depends on wave 1 results; track outreach in `data/suivi-vague1.md`.

### Tooling : Node.js (plus de Python)

- All market-research scripts are plain Node.js (v26 on this machine) — **no `package.json`, no npm dependencies, no install step**. Don't add any.
- The old Python scripts (`analyse.py`, `data/gen_test_csv.py`) were ported to JS and removed; WSL is no longer needed for this kit.

### analyse.js

- Node standard library only — zero dependencies.
- Run from `market-research/`:
  ```powershell
  node analyse.js data/reponses.csv data/rapport.md
  ```
- Test without real data: `node data/gen_test_csv.js` writes a synthetic `data/reponses_test.csv` (120 rows, seeded PRNG → reproducible, covers all 13 questions incl. multi-select Q6/Q7/Q11 and the Q13 scale). Run `analyse.js` against it; a good run prints no `⚠️` warnings and the report has all Q1–Q13 sections plus the two cross-tabs.
- CSV format is a Google Forms export: header row = question texts; multi-select questions (Q6/Q7/Q11) get **one column per option**; Q13 is a 1–5 linear scale. Files are read with the UTF-8 BOM stripped (Google exports carry one) — keep CSVs UTF-8.
- Questions are resolved by **case-insensitive substring** match of the header against the `QUESTIONS` table in `analyse.js`. If you reword or renumber a question in `questionnaire.md`, update `QUESTIONS` in the same change (in `analyse.js` and `dashboard.js`), or that section will be missing from the report (a `⚠️` warning is printed).

### dashboard

- `dashboard.html` + `dashboard.css` + `dashboard.js` + `serveur.js` + `lancer-dashboard.bat` : visualize `data/reponses.csv` in the browser (no external dependencies).
- Its `QUESTIONS` table must stay in sync with `analyse.js` (same needles, same types, same cross-tabs Q2×Q5 and Q4×Q8); update both in the same change.
- `fetch()` is blocked under `file://` → serve the folder over HTTP (`lancer-dashboard.bat`, or `node serveur.js` from `market-research/`; binds 127.0.0.1:8000).
- Pure functions (`parseCSV`, `calculerStats`, …) are exported for Node to test the dashboard without a browser.
