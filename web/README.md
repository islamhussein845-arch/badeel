# Badeel — web app

A free, patient-first tool to find affordable Egyptian medicine equivalents. Built as a
**self-contained static site** (no framework, no backend) that searches a prebuilt index of
~22,000 real Egyptian medicines entirely in the browser.

## Run locally
It must be served over HTTP (not opened as a `file://`), because it `fetch`es the data index.

```bash
npx serve web -l 4321
```

Then open http://localhost:4321. (Any static server works: `python -m http.server`, VS Code Live Server, etc.)

## Files
- `index.html` — shell (loads Google Fonts: Inter + Cairo).
- `styles.css` — all design tokens + components (light/dark, RTL-ready via logical properties).
- `app.js` — state, routing, search, equivalence logic, i18n (EN/AR). No dependencies.
- `data/badeel-index.json` — the medicine index (generated; ~6 MB, ~1.5 MB gzipped).

## Regenerate the data index
The index is built from the enriched pipeline output:

```bash
node scripts/02-enrich.js        # parse raw CSV -> data/enriched.json
node scripts/04-build-web-index.js   # -> web/data/badeel-index.json
```

## Deploy (free)
Drop the `web/` folder on any static host — **GitHub Pages, Netlify, Cloudflare Pages, Vercel**.
No build step. Enable gzip/brotli (all these do automatically) so the index downloads small.

## Implemented (from the Claude Design handoff)
- 5 views: Search / Detail+equivalents / Empty / About & Safety / Report.
- Real typeahead + search across all 22k medicines (English + active ingredient + Arabic alias).
- Equivalence grouping (same active + strength + form), price sort, "Prioritize Egyptian-owned"
  toggle, cheapest highlight, per-unit pricing, savings %, availability handling.
- Same-class "ask a professional" section; persistent safety framing.
- Light/dark themes; full English + Arabic with RTL and Arabic-Indic numerals.
- Accessibility: combobox/listbox/switch roles, keyboard nav, reduced-motion support.

## Known limitations (see ../data/DATA-FINDINGS.md)
- Data is a June 2026 CC0 snapshot (Drug-Eye-derived) — show "last updated", verify vs EDA.
- "Imported vs Made in Egypt" on the anchor is a heuristic; refine with real origin data.
- Report form is front-end only — wire to an endpoint (e.g. a form service or Supabase) later.
- No real pack photos yet (cards use the medicine-icon fallback; wire an `img` field when available).
