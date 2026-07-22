# Handoff: Badeel — affordable Egyptian medicine equivalents

## Overview
**Badeel** (Arabic: بديل, "alternative") is a responsive, mobile-first, bilingual (English + Arabic/RTL) information tool that helps people in Egypt find affordable, locally-made equivalents — same active ingredient, strength and form — for an expensive or imported prescription medicine. It is **information only**: it does not sell, stock, deliver medicine, give medical advice, or require accounts.

Tagline: *"Find your medicine's affordable Egyptian equivalent."*

## About the Design Files
The files in this bundle are **design references created in HTML** — a working prototype demonstrating the intended look, copy, and behavior. They are **not production code to copy directly**.

- `Badeel.dc.html` — the full prototype. It is a "Design Component": the markup lives inside an `<x-dc>` element and the behavior lives in a `class Component extends DCLogic { … }` block, both driven by a proprietary runtime (`support.js`). **Do not ship the runtime or the `.dc.html` format.** Read them to extract markup structure, exact copy, styles, and logic.
- `support.js` — the prototype runtime, included only so the HTML renders if you open it. Ignore it for implementation.

Your task is to **recreate these designs in the target codebase's existing environment** (React, Next.js, Vue, etc.), using its established component library, routing, i18n, and styling patterns. If no environment exists yet, choose an appropriate stack — the design maps cleanly onto React + CSS variables + an i18n library (e.g. `react-i18next`) with `dir="rtl"` switching.

## Fidelity
**High-fidelity.** Final colors, typography, spacing, semantic color system, animations, and both light/dark + LTR/RTL themes are specified. Recreate the UI pixel-accurately using the codebase's libraries. All values needed are in the **Design Tokens** section.

---

## Architecture at a glance
Single-page app with **five in-app routes** switched by a `route` state value (no URL router in the prototype — use the codebase's real router: `/`, `/m/:id` or `/search?q=`, `/about`, `/report`, plus an empty-results state). A sticky header + footer wrap every route.

Global UI state:
- `route`: `'search' | 'detail' | 'empty' | 'about' | 'report'`
- `lang`: `'en' | 'ar'` — flips document `dir` between `ltr`/`rtl` and swaps the Cairo/Inter font stack and all copy
- `theme`: `'light' | 'dark'` — flips a `data-theme` attribute that re-points CSS variables
- `query`, `lastQuery`, `showSuggest` — search box + typeahead
- `sortDir`: `'asc' | 'desc'` — price sort
- `prioritizeEg`: boolean — "Prioritize Egyptian-owned" toggle
- report form: `rMed`, `rIssue`, `rDetails`, `rEmail`, `reportSubmitted`

**RTL:** all directional spacing uses logical properties (`padding-inline-start`, `inset-inline-start`, `margin-inline-start`, `text-align: start/end`). The back-arrow glyph is mirrored with `transform: scaleX(-1)` in Arabic. Reproduce with logical properties, not `left`/`right`.

---

## Screens / Views

### 1. Header (persistent)
- **Layout:** sticky top, translucent surface with `backdrop-filter: blur(10px)`, 1px bottom border. Max-width 1080px content, `12px 20px` padding, flex row, wraps on mobile.
- **Logo (left/start):** button → home. 34×34 rounded (9px) `--primary-soft` tile holding the **Bowl of Hygieia** mark (cup + snake, drawn as SVG strokes in `--primary`/`--primary-strong`), followed by a wordmark that switches text by language: **"Badeel"** (EN) / **"بديل"** (AR), 19px/700. The tile tilts (`rotate(-6deg) scale(1.08)`) on hover.
- **Nav:** Search / About & Safety / Report an error. Active item gets `--primary-soft` bg + `--primary` text; inactive is `--muted`. 14px, 8–13px padding, 9px radius.
- **Right/end controls:**
  - Language pill group: `EN` / `ع`, active segment filled `--primary` on `--on-primary`. Pill container 999px radius.
  - Theme toggle: pill button, small half-shaded dot + label ("Dark"/"Light" — shows the mode it switches *to*'s opposite label as current). `aria-label` describes the action.

### 2. Landing / Search (`route: 'search'`)
- **Layout:** centered column, max-width 760px, generous vertical padding `clamp(40px,8vw,88px)` top.
- **Hero:** relative container with 6 **ambient floating shapes** (rounded pills, circles, dots in `--primary-soft`/`--green-soft`/solid accents at low opacity) absolutely positioned behind the text, animated with `floatA`/`floatB` (7–10s ease-in-out infinite, translateY ±12–16px). Foreground text fades up in sequence (`fadeUp`, 0.5s, staggered 0/0.06/0.12s):
  - Eyebrow pill: tagline, `--primary` on `--primary-soft`, 13px/600, 999px.
  - `h1`: `clamp(30px,6vw,50px)`, 700, `letter-spacing:-.02em`, `line-height:1.08`, `text-wrap:balance`. EN copy: *"The same medicine, made in Egypt — for less."*
  - Sub `p`: `clamp(16px,2.4vw,19px)`, `--muted`, max-width 540px. *"Search by brand name (e.g. Augmentin) or active ingredient (e.g. amoxicillin)."*
- **Search bar:** `--surface`, 1.5px border, 16px radius, `--shadow-lg`. Leading search icon (absolutely positioned, `inset-inline-start:18px`). Input `role="combobox"`, `aria-expanded`, `aria-controls="bd-suggest"`, padding uses logical props (`padding-inline-start:52px` to clear the icon). Trailing solid `--primary` "Search" button (11px radius).
- **Typeahead:** dropdown `ul role="listbox"` under the input, `--shadow-lg`, only shown when query is non-empty AND matches. Each `li role="option"` has label + sub, hover `--surface-2`, keyboard-selectable (`Enter`). **Only Augmentin returns results** — matcher keys: `augment`, `amoxicillin`, `clavulan`, `e-moxclav`, `moxclav`. Picking any suggestion or submitting a matching query → detail screen; a non-matching non-empty submit → empty state.
- **Sample link:** "Try: Augmentin 1 GM" underlined `--primary` button.
- **How-it-works:** responsive grid `repeat(auto-fit,minmax(200px,1fr))`, gap 16px, 64px top margin. Three cards (`--surface`, 1px border, 16px radius, `--shadow`), stagger in (`fadeUp` delay 0.08/0.18/0.28s) and lift on hover (`translateY(-4px)` + `--shadow-lg`). Each has a 46×46 `--primary-soft` icon tile (12px radius) that gently bobs (`bob` 5s), holding an **animated SVG**: (1) magnifier, (2) two sliding equals-bars (`<animate>` on `x`), (3) a check that draws itself in (`drawIn` via `stroke-dasharray`). **No step numbers** (removed per design). Titles 16px/600, body 14px `--muted`.
- **Trust strip:** `--surface-2` rounded box, centered flex-wrap of 4 items, each a small check + `--muted` 13.5px label: "Independent & non-commercial", "We don't sell or deliver medicine", "Prices updated June 2026", "Information only — not medical advice".

### 3. Medicine detail + equivalents (`route: 'detail'`) — THE core screen
Max-width 900px. Top: back button (mirrored arrow in RTL) + "Results for "Augmentin 1 GM"" caption.

**A. Searched anchor card** — `--surface`, 1.5px border, 18px radius, `--shadow`.
- Header row: trade name `h1` `clamp(22px,4vw,28px)`/700 + active ingredients `--muted`; right/end a status badge. **Imported** badge = amber (`--amber-strong` on `--amber-soft`, `--amber-border`); "Made in Egypt" would be green.
- Spec grid `repeat(auto-fit,minmax(130px,1fr))`, gap 14px: Strength, Form, Manufacturer, **Pack price (emphasized: 18px/700)**, Per tablet (de-emphasized: `--muted`/500). Each cell has an uppercase 12px `--muted` label.
- If imported: `--primary-soft` note strip — *"Egyptian-made equivalents below can cost far less."*
- Sample data: **Augmentin 1 GM** · Amoxicillin + Clavulanic acid · 1 g · Film-coated tablet · GSK · Imported · pack 210 EGP (14 tabs) · 15.00 EGP/tab.

**B. Exact Egyptian equivalents**
- Section header: 30px green check-circle (icon draws in via `drawIn`) + `h2` 22px/700 "Exact Egyptian equivalents". Sub: *"Same active ingredient, same strength, same form."*
- **Controls row** (flex, space-between, wraps):
  - **Sort by price** `select`: `asc` = "Cheapest first", `desc` = "Most expensive first". Sorts by **pack price**.
  - **Prioritize Egyptian-owned** switch (`role="switch"`, `aria-checked`): a 46×26 track (999px), `--primary` when on, 20px white thumb sliding via `inset-inline-start`. When on, Egyptian-owned float to the top (stable within price order); never hides the cheapest — the cheapest always keeps its highlight.
- **Equivalent cards** (flex column, gap 14px). Each `article`: flex row, `flex-wrap`, `gap:20px 40px`, `justify-content:space-between`, 16px radius, 20px padding. Cascade in (`fadeUp`, stagger `0.05 + i*0.06`s) and lift on hover (`translateY(-3px)` + `--shadow-lg`).
  - **Cheapest card** gets a 1.5px `--green` border, a green-tinted shadow, and a **"Cheapest" pill** absolutely positioned at `top:-11px; inset-inline-start:20px`, `--green`/white, with a soft pulsing glow (`glowPulse` 2.6s).
  - **Leading media cell:** 76×76, 14px radius. Shows the pack image (`<img>` `object-fit:cover`) when an `img` URL exists; otherwise a **medicine icon** (SVG, `--green` stroke) centered in a **`--green-soft` container** with `--green-border`. *No real photos in the prototype — all show the fallback. Wire the `img` field to real pack images.*
  - **Middle column:** trade name `h3` 18px/700; optional **"🇪🇬 Egyptian-owned"** badge (green). Manufacturer line preceded by a **small circular monogram** (20px circle, white first-letter on a per-manufacturer deterministic color — see `mfrColor`). Chips row: active / strength / form, each `--surface-2` with 1px border, 8px radius, 12.5px `--muted`.
  - **Price column (text-align:end):** **pack price prominent** — 28px/800 (green if cheapest, else `--text`); under it `per pack · N tabs`; then the smaller per-tablet line; then a green **savings pill** ("Save 91% / tab", `popIn`).
  - **Unavailable items:** `opacity:0.6`, "Currently unavailable" label, and **sorted to the bottom** (appended after available items regardless of sort direction).
- **Sample equivalents** (pack price, count, per-tab, save%, Egyptian-owned):
  - E-Moxclav 1g — EIPICO 🇪🇬 — 14 EGP / 10 tabs / 1.40 EGP-tab / Save 91% — **cheapest**
  - Julmentin 2× 1g — Julphar — 57.5 EGP / 15 / 3.83 / 74%
  - Dexiclave 1g — Rameda 🇪🇬 — 38.5 EGP / 10 / 3.85 / 74%
  - Magnabiotic 1g — SEDICO 🇪🇬 — 46.5 EGP / 10 / 4.65 / 69%
  - Ultramox 1g — Pharco 🇪🇬 — 65 EGP / 12 / 5.42 / 64%
  - Clavimox 1g — Amoun 🇪🇬 — 29 EGP / 14 / 2.07 / 86% — **currently unavailable**

**C. Related options — same class** (de-emphasized)
- Amber section header + `h2` 20px/700 in `--muted`.
- Amber note box (`--amber-soft`/`--amber-border`/`--amber-strong`): *"These treat similar conditions but are NOT a like-for-like swap. Only change with your pharmacist or doctor."*
- Grid `repeat(auto-fit,minmax(230px,1fr))`, `opacity:.9`. Cards use a **dashed** border, lift + amber border on hover. Items: Amoxicillin (alone), Cefdinir, Azithromycin — each with a one-line explanation of why it is not interchangeable.

**D. Safety footer** (on the results screen)
- `--surface-2` rounded box: *"Badeel is for information only. Always confirm any switch with your pharmacist or doctor before changing your medicine."* + "Report an error" link + "Prices last updated: June 2026".

### 4. Empty / no-results (`route: 'empty'`)
Centered, max-width 620px. Large muted magnifier in a circle; `h1` "No exact match found"; body interpolates the query: *"We couldn't find "{q}" in our database yet. Check the spelling or try the active ingredient."* A second search bar; a **Search tips** card (`ul` of 3 tips); a "Report a missing medicine" link → report; and the muted safety note.

### 5. About & Safety (`route: 'about'`)
Max-width 720px. `h1` `clamp(28px,5vw,38px)`; intro `p`. Stacked cards (`--surface`): "What Badeel is", "Using equivalents safely", "Data source & freshness" (last reviewed June 2026). Closing amber disclaimer box: *"Badeel is not a substitute for professional medical advice…"*

### 6. Report an error (`route: 'report'`)
Max-width 560px. Two states:
- **Form:** medicine name (text, required), "What's wrong?" (`select`: Wrong price / Wrong or missing equivalent / Medicine not in database / Something else), Details (`textarea`), Email (optional, with helper). Fields: `--surface`, 1.5px border, 11px radius, 13px padding. Submit = solid `--primary`, 12px radius. **Front-end only in the prototype** — wire to your backend/endpoint.
- **Success:** green check circle, "Thank you", body, and "Submit another" (resets the form).

### Footer (persistent)
1px top border; max-width 1080px; brand mark + wordmark on the start side, "Independent, non-commercial. Information only — not medical advice." on the end side. 13px `--muted`.

---

## Interactions & Behavior
- **Routing:** header logo/nav + in-body links/buttons set `route` and scroll to top. Use the real router; map states to URLs.
- **Search submit:** trim query → if it matches the Augmentin key list, set query to "Augmentin 1 GM" and go to detail; else go to empty with `lastQuery`. `Enter` submits. Typeahead closes on blur (150ms delay so option `mousedown` registers).
- **Sort:** `select` change re-sorts equivalents by pack price asc/desc; unavailable always appended last; chealpest badge/highlight always marks the globally lowest available pack price regardless of sort order.
- **Prioritize Egyptian-owned:** stable secondary sort floating `egyptian` items up; never removes the cheapest.
- **Language:** toggling `lang` swaps every string, font stack, numerals (Arabic-Indic for step numbers/percentages in AR), document `dir`, and mirrors the back arrow.
- **Theme:** toggling `theme` flips `data-theme` on the root wrapper; all colors are CSS variables so the swap is instant.
- **Animations** (respect `prefers-reduced-motion: reduce` — the prototype disables all animation/transition under it):
  - `fadeUp` 0.5s (hero text, cards) · `floatA`/`floatB` 7–10s (hero shapes) · `bob` 5s (step icons) · `drawIn` 0.7s (check strokes via `stroke-dasharray:36`) · `popIn` 0.5s (savings pill) · `glowPulse` 2.6s (cheapest pill) · card hover lifts 0.2s ease.
- **Accessibility:** keyboard nav throughout, `role`/`aria-*` on combobox/listbox/switch/select, visible `:focus-visible` outline (3px `--primary`, 2px offset), AA contrast, large tap targets. Preserve all of this.

## State Management
See "Architecture at a glance". No async data in the prototype — the medicine catalog is a hard-coded array. In production: fetch the searched medicine + its equivalents + same-class list by id/query; compute cheapest/sort/prioritize client-side (logic is documented above). The report form should POST to an endpoint.

## Design Tokens

### Colors — Light (`:root`)
```
--bg:#f6f8f7        --surface:#ffffff     --surface-2:#eef2f0
--text:#16211d      --muted:#566661       --border:#e3e8e5
--primary:#0e7c6b   --primary-strong:#0a5d50  --primary-soft:#e0f1ed  --on-primary:#ffffff
--green:#157f45     --green-soft:#e2f3e8   --green-border:#bfe3ca      (exact equivalent / safe)
--amber:#8f5d0f     --amber-strong:#734b0d --amber-soft:#fbf0d9  --amber-border:#ecd6a6  (same-class / caution)
--danger:#b23a30    --danger-soft:#f7e6e4  (unavailable/error)
--shadow: 0 1px 2px rgba(16,32,28,.04), 0 6px 20px rgba(16,32,28,.06)
--shadow-lg: 0 8px 40px rgba(16,32,28,.12)
```

### Colors — Dark (`[data-theme="dark"]`)
```
--bg:#0e1512        --surface:#15201c     --surface-2:#1c2925
--text:#e9f1ee      --muted:#9fb2ab       --border:#263631
--primary:#37bda6   --primary-strong:#63d2c0  --primary-soft:#10302a  --on-primary:#06231e
--green:#57c67f     --green-soft:#12301f   --green-border:#1f4a30
--amber:#e2ab52     --amber-strong:#f0c47a --amber-soft:#2c2412  --amber-border:#4a3c1c
--danger:#ec8079    --danger-soft:#2f1a18
--shadow: 0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.35)
--shadow-lg: 0 10px 44px rgba(0,0,0,.5)
```
**Semantic rule (keep consistent):** green = exact equivalent (safe swap); amber = same-class (ask a professional); muted/danger = unavailable.

### Manufacturer monogram color
Deterministic hue from the name: `oklch(0.62 0.11 <hue>)`, hue chosen from `[172,150,200,130,260,24,340]` by a simple char-code hash of the manufacturer string (see `mfrColor` in the logic).

### Typography
- **Latin:** Inter (400/500/600/700). **Arabic:** Cairo (400/500/600/700). Stack: `'Inter','Cairo',system-ui,sans-serif`. Google Fonts.
- Scale used: h1 `clamp(22–50px)` per screen / 700 / `-.02em`; h2 20–22px/700; h3 15.5–18px/600–700; body 14–19px; labels 12–13px (uppercase `.04em` for spec labels). `line-height:1.08` on big headings, ~1.5 body. `text-wrap: balance` on hero h1, `pretty` on paragraphs.

### Radii & spacing
Radii: chips 8px · buttons/inputs 9–12px · cards 14–18px · pills/toggles 999px. Card padding 16–22px. Common gaps 7/12/14/16/20/40px. Content max-widths: 560 (report) / 620 (empty) / 720 (about) / 760 (landing) / 900 (detail) / 1080 (header+footer).

## Assets
- **Logo mark:** Bowl of Hygieia (cup + snake), hand-authored inline SVG strokes — recreate as an SVG/icon component in `--primary`/`--primary-strong`.
- **Icons:** inline stroked SVGs (magnifier, check, equals-bars, warning triangle, medicine/first-aid box, sort, sliders). Swap for the codebase's icon set (e.g. Lucide) with matching stroke weight (~2–2.6).
- **Pack images:** none provided — every card uses the medicine-icon + `--green-soft` fallback. Add real pack photos (JPG or transparent PNG) via each medicine's `img` field; the card swaps automatically.
- **Fonts:** Inter + Cairo via Google Fonts (or self-host).

## Files
- `Badeel.dc.html` — full prototype (markup in `<x-dc>`, logic in the `Component` class). Primary reference for structure, copy, styles, and behavior.
- `support.js` — prototype runtime only; **do not port**.
