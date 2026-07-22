# Data Findings — Phase 0 (Egyptian Medicine Replacement Finder)

_Generated 2026-07-21 from the CC0 dataset `karem505/egyptian-drug-database` (updated June 2026)._

## TL;DR — the concept is validated on real data

Searching a branded/expensive medicine reliably surfaces cheaper **same-active + same-strength + same-form** Egyptian equivalents, with honest **price-per-tablet** comparison. Real examples:

| Searched | Cheapest available equivalent | Per-tablet saving |
|---|---|---|
| Augmentin 1g | E-MOXCLAV 1g (EIPICO) — 1.40 EGP/tab | ~91% |
| Brufen 400mg | Dajuanofen 400mg — 0.25 EGP/tab | ~90% |
| Zithromax 500mg | multiple azithromycin generics | large |
| Panadol 500mg | Febrimol (Pharco) | large |
| Prednisolone 5mg (steroid) | Hostacortin H — 0.40 EGP/tab | ~67% |
| Rifampicin 150mg (bone-infection antibiotic) | El Nasr generic — 0.81 EGP/tab | — |

## Dataset shape

- **25,070 records**, 7 columns: `commercial_name_en`, `commercial_name_ar` (phonetic), `scientific_name`, `manufacturer`, `drug_class`, `route`, `price_egp`.
- License **CC0** (public domain) — free to use, no attribution required.
- Prices: 100% present, numeric, 0.3–375,504 EGP.
- Active ingredient present in **90.8%**; drug class in 99.6%.
- **Strength, dosage form, and pack size are NOT columns** — they are embedded inside the English trade-name string (e.g. `AUGMENTIN 1 GM 14 F.C.TABS.`). Parsing them out is the core engineering effort.

## What the pipeline derives (in `scripts/`)

- `01-profile.js` — raw profiling.
- `lib/enrich.js` + `02-enrich.js` — per record: normalized **active-ingredient key** (combos split on `+`, synonyms/strengths stripped), **strength** (mass→mg, concentration, %, IU), **dosage-form family** (with IR vs **modified-release** kept separate — safety-critical), **pack count** → **price-per-unit**, **status flags** (`not_available`/`cancelled`/`illegal_import`…), and **manufacturer classification** (`is_egyptian_owned` vs multinational-local).
- `lib/group.js` + `03-validate.js` — builds **equivalence groups** keyed by `active + strength + form_family`; ranks members available-first, then cheapest per-unit, with an optional "prioritize Egyptian-owned" mode.

## Coverage (honest numbers)

- **88.7%** of records are likely real medicines (rest = cosmetics, soap, skincare, devices — excluded).
- **67%** of medicines are fully "group-ready" (active + strength + form all parsed). The ~33% gap is mostly topicals and combination products where no strength appears in the name.
- **6,498 equivalence groups**; **2,192 (33.7%) contain more than one product** — i.e. real, actionable alternatives. This is the addressable core, concentrated in common oral solids/liquids.
- Egyptian-owned tagged on 33% of records (seed list of ~40 national companies; expandable).

## Known limitations / decisions to make (product-level)

1. **Tablet ≈ Capsule** — currently collapsed into one oral-solid family (more alternatives, generally interchangeable). Confirm this is desired.
2. **Orodispersible / dispersible tablets** are merged with normal tablets — usually bioequivalent but a different experience. Consider separating or badging.
3. **Modified-release detection** relies on tokens (SR/XR/CR/ER/retard…); two-letter tokens risk occasional false positives — needs a curation pass before production.
4. **Manufacturer field is messy** (`maker > parent`, ~5,565 distinct incl. importers) — needs normalization; the Egyptian-owned list must be expanded and verified.
5. **Search** must treat active-ingredient and strength as **separate filters** (a single-string "CIPROFLOXACIN 500" query missed).
6. **Accuracy is not guaranteed** — data is community-sourced CC0. Before production: spot-check against the official **EDA registry**, show "last verified" dates, and provide a user "report an error" path. Never present as medical advice.

## Files produced

```
data/
├── egyptian-drugs.csv        # raw CC0 source (25,070 rows)
├── egyptian-drugs.json       # (available from source, not downloaded)
├── SOURCE-README.md          # upstream dataset docs
├── enriched.json             # parsed/enriched records (pipeline output)
└── DATA-FINDINGS.md          # this file
scripts/
├── lib/{csv,enrich,group}.js
├── 01-profile.js  02-enrich.js  03-validate.js
```

Run: `node scripts/02-enrich.js` then `node scripts/03-validate.js "AUGMENTIN 1"`.
