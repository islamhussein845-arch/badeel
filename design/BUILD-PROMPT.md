# Badeel — Build Prompt (for Claude / Lovable / Figma Make)

_Paste everything in the "PROMPT" block below into the AI builder. The design direction and references above it are context for you; the builder only needs the prompt._

---

## Design direction (reference — informs the prompt)

- **Feel:** calm, trustworthy, medical-but-warm. Patient-first, not a clinical database. Think "reassuring health utility," not "pharmacist software."
- **Reference patterns:** Hims "Other treatment options" (safety-separated alternatives), Hims product cards (name + price + ingredient/form chips), Navan/Tripadvisor (cheapest-sort + "not available" states), Vercel Domains / Exa (clean centered search hero).
- **Core screen** = the medicine detail + equivalents comparison. Everything else supports it.

---

## PROMPT

Build a responsive, mobile-first **website** called **Badeel** (Arabic: بديل, meaning "alternative"). It helps people in Egypt find affordable, locally-made **equivalent medicines** — same active ingredient, same strength, same form — for an expensive or imported prescription. Audience: **patients and caregivers first**, but data precise enough for pharmacists. Tone: reassuring, plain-language, safety-conscious. It is an **information tool, not medical advice, and does not sell or deliver medicine**.

### Brand & visual style
- **Name:** Badeel. Tagline: "Find your medicine's affordable Egyptian equivalent."
- **Logo:** wordmark "Badeel" with a simple mark — two interlocking pills / an equals-sign motif suggesting equivalence.
- **Palette:** primary calm **teal-green** (health + savings); warm neutral grays; semantic colors used consistently — **green = exact equivalent (safe swap)**, **amber = same-class (ask a professional)**, **muted red/gray = unavailable**. Accessible contrast (WCAG AA).
- **Typography:** clean humanist sans (e.g. Inter for Latin, Cairo for Arabic). Generous spacing, large tap targets.
- **Support light + dark mode.** Support **RTL/Arabic** layout as well as English (English-primary, Arabic secondary).

### Pages
1. **Landing / Search** — centered hero: big headline, one prominent search bar with placeholder "Search a medicine name or active ingredient…", typeahead suggestions. A subtle line under it: "Search by brand name (e.g. Augmentin) or active ingredient (e.g. amoxicillin)." Below the fold: 3 short "how it works" steps and a trust/safety strip. Clean, lots of whitespace (Vercel/Exa vibe).
2. **Medicine detail + equivalents (THE core screen)** — see detailed spec below.
3. **No-results / empty state** — friendly, with a "report a missing medicine" link and search tips.
4. **About & Safety** — what the tool is, how to use it safely, data source & freshness, disclaimer.
5. **Report an error** — simple form (medicine, what's wrong, optional email).

Do **not** build: pharmacy stock/availability maps, cosmetics/supplements, buying/checkout, or user accounts. Out of scope for this version.

### Core screen: Medicine detail + equivalents
Layout top-to-bottom:

**A. Searched-medicine card (anchor).** Shows the medicine the user searched — including if it's the expensive/imported original. Fields: trade name, active ingredient(s), strength, dosage form, manufacturer, pack price, and a small badge: "Imported" or "Made in Egypt". If imported, a gentle line: "Egyptian-made equivalents below can cost far less."

**B. ✅ Exact Egyptian equivalents (the payoff).** Section header with a green check and helper text: "Same active ingredient, same strength, same form. Sorted cheapest first." Then a **list of cards, sorted by price per tablet (cheapest first)**. Each card:
- Trade name + manufacturer
- Active ingredient chip + strength chip + form chip (like Hims cards)
- **Pack price** and **price per tablet** (make per-tablet prominent — that's the fair comparison)
- A **🇪🇬 "Egyptian-owned"** badge on national companies
- A **savings pill** vs the searched product, e.g. "Save 91% / tablet"
- Availability: available items normal; unavailable items visibly **greyed with a "Currently unavailable" tag**, pushed to the bottom
- Controls above the list: a **"Cheapest" default** and a **toggle "Prioritize Egyptian-owned"** (Navan-style sort control). Never hide the cheapest option.

**C. ⚠️ Related options — same class (ask your pharmacist).** Visually **de-emphasized** (muted card style behind an amber note): "These treat similar conditions but are NOT a like-for-like swap. Only change with your pharmacist or doctor." (Model this on Hims "Other treatment options.")

**D. Persistent safety footer on every result:** "Badeel is for information only. Always confirm any switch with your pharmacist or doctor before changing your medicine." Plus a "Report an error on this page" link and a "Prices last updated: June 2026" note.

### Use this REAL sample data so the screens look real (not placeholder)
Searched: **AUGMENTIN 1 GM 14 tabs** — Amoxicillin + Clavulanic acid, 1 g, film-coated tablet, GSK (Imported), pack ≈ 210 EGP (15 EGP/tab).

Exact Egyptian equivalents (sort cheapest per tablet):
| Trade name | Manufacturer | 🇪🇬 | Pack | Per tablet | Save/tab |
|---|---|---|---|---|---|
| E-Moxclav 1g (10 tabs) | EIPICO | yes | 14 EGP | 1.40 EGP | 91% |
| Dexiclave 1g (10 tabs) | Rameda | yes | 38.5 EGP | 3.85 EGP | 74% |
| Magnabiotic 1g (10 tabs) | SEDICO | yes | 46.5 EGP | 4.65 EGP | 69% |
| Amoclawin 1g (7 tabs) | SEDICO | yes | 34.5 EGP | 4.93 EGP | 67% |
| Julmentin 2x 1g (15 tabs) | Julphar | no | 57.5 EGP | 3.83 EGP | 74% |
| Ultramox 1g (12 tabs) | Pharco | yes | 65 EGP | 5.42 EGP | 64% |

Same-class (de-emphasized, "ask a professional"): other antibiotics like Amoxicillin alone, Cefdinir, Azithromycin — clearly marked NOT interchangeable.

### Requirements
- Fully responsive; design mobile layouts for every screen (most users are on phones).
- Accessible: keyboard navigable, screen-reader labels, AA contrast, large tap targets.
- Fast, SEO-friendly pages (patients will arrive via Google searches for drug names).
- Realistic, production-quality visuals — not wireframes.
