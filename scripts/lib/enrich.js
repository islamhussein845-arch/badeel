// Enrichment: derive structured fields from the messy trade-name / scientific-name strings.
// Everything here is best-effort parsing; each record carries flags so we can measure coverage
// and never silently present a guess as fact.

// --- Egyptian-OWNED manufacturers (national companies). Multinationals' local arms are NOT here. ---
// Used for the 🇪🇬 badge + optional "prioritize Egyptian-owned" toggle. Not exhaustive; extend over time.
const EGYPTIAN_OWNED = [
  "EVA PHARMA", "EIPICO", "AMOUN", "PHARCO", "PHAROPHARMA", "MARCYRL", "MASH PREMIERE",
  "GLOBAL NAPI", "SIGMA", "RAMEDA", "MUP", "SEDICO", "ALEXANDRIA", "KAHIRA", "MEMPHIS",
  "ADWIA", "CID", "MISR", "NILE", "ARAB", "PHARAONIA", "MINAPHARM", "AMRIYA", "EGYPHAR",
  "JEDCO", "T3A PHARMA", "ROTABIOGEN", "MACRO", "HI PHARM", "ATCO", "APEX", "EUROPEAN EGYPTIAN",
  "MODERN", "MEDICAL UNION", "PHARMA CURE", "PHARO", "DELTA", "UNITED PHARMA", "INTASHFA",
];

// Multinationals known to also manufacture in Egypt (included in the tool, ranked below Egyptian-owned).
const MULTINATIONAL_LOCAL = [
  "GLAXO", "GSK", "NOVARTIS", "SANOFI", "PFIZER", "HIKMA", "NOVO NORDISK", "ASTRAZENECA",
  "BAYER", "BOEHRINGER", "SERVIER", "ABBOTT", "MERCK", "MSD", "ROCHE", "LILLY", "JANSSEN",
  "MYLAN", "TEVA", "MUNDIPHARMA", "ORGANON", "VIATRIS",
];

function normSpace(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

// Status annotations embedded in the trade name, e.g. "(CANCELLED)", "(N/A)", "(ILLEGAL IMPORT)".
function extractStatus(nameEn) {
  const flags = [];
  const up = nameEn.toUpperCase();
  if (/\(N\/?A\)|\bN\/A\b/.test(up)) flags.push("not_available");
  if (/\bCANCELL?ED\b/.test(up)) flags.push("cancelled");
  if (/ILLEGAL\s+IMPORT/.test(up)) flags.push("illegal_import");
  if (/\bDISCONTINUED\b/.test(up)) flags.push("discontinued");
  if (/NOT\s+MARKETED/.test(up)) flags.push("not_marketed");
  if (/UNREGISTERED/.test(up)) flags.push("unregistered");
  return flags;
}

// Pack count = number of tablets/capsules in the pack, needed for honest price-per-unit.
// Only meaningful for solid oral forms; liquids/injections handled separately (volume-based).
// IMPORTANT: strip strength/volume numbers FIRST, or a strength like "400 MG" is mistaken
// for the pack count.
function extractPackCount(nameEn) {
  let s = nameEn.toUpperCase().replace(/\./g, " ");
  // remove strengths / concentrations (spaced or not): "400 MG", "1 GM", "500MG/5ML", "50 000 I U"
  s = s.replace(/\d+(?:\.\d+)?\s*(?:MG|MCG|GM|G|IU|I U|UNITS?|%)\s*(?:\/\s*\d*\s*(?:ML|L|GM|G|DOSE|PUFF|DROP))?/g, " ");
  s = s.replace(/\d+(?:\.\d+)?\s*ML\b/g, " "); // volumes
  // intermediate tokens must be alphabetic (coating words like F C SUGAR COATED DISP ENTERIC),
  // never another number, so a leftover strength can't slip through
  const re = /(\d+)\s+(?:[A-Z][A-Z\-]*\s+){0,3}?(TABLETS?|TABS?|CAPS?|CAPSULES?)\b/g;
  let m, last = null;
  while ((m = re.exec(s)) !== null) last = m;
  return last ? parseInt(last[1], 10) : null;
}

// Canonical dosage-form category from tokens in the trade name (+ route as fallback).
function detectForm(nameEn, route) {
  const s = " " + nameEn.toUpperCase().replace(/\./g, " ") + " ";
  const has = (re) => re.test(s);
  // order matters: most specific first
  if (has(/\bEYE\b/) && has(/\bDROP/)) return "eye_drops";
  if (has(/\bEAR\b/) && has(/\bDROP/)) return "ear_drops";
  if (has(/\bNASAL\b/) || has(/\bNOSE\b/)) return "nasal";
  if (has(/\bSUPP\b|SUPPOSITOR/)) return "suppository";
  if (has(/\bVIAL|AMP(OULE)?S?\b|\bINJ|PREFILLED|CARTRIDGE|\bPEN\b|\bI V\b|\bI M\b|VIALS/)) return "injection";
  if (has(/\bCREAM|OINT|\bGEL\b|LOTION|\bPASTE\b/)) return "topical";
  if (has(/\bSPRAY|INHAL|\bMDI\b|NEBUL|PUFF|ROTACAP|DISKUS/)) return "inhalation_spray";
  if (has(/SYRUP|\bSYR\b|SUSP|SUSPENSION|ELIXIR|\bDROP/)) return "oral_liquid";
  if (has(/\bSOLUTION\b/) && route === "ORAL.LIQUID") return "oral_liquid";
  if (has(/\bSACHET|\bEFF\b|EFFERVESC|GRANULES|\bPOWDER\b/)) return "oral_powder_eff";
  if (has(/CAPS?\b|CAPSULE|SOFTGEL|SOFT GEL/)) return "oral_capsule";
  if (has(/TABLET|\bTABS?\b|F C T\b|\bFCT\b|CHEWABLE/)) return "oral_tablet";
  // route fallback
  const r = (route || "").toUpperCase();
  if (r === "ORAL.SOLID") return "oral_solid_unspec";
  if (r === "ORAL.LIQUID") return "oral_liquid";
  if (r === "INJECTION") return "injection";
  if (r === "TOPICAL") return "topical";
  if (r === "EYE") return "eye_drops";
  if (r === "EFF") return "oral_powder_eff";
  return "unknown";
}

// Modified/extended-release detection — safety-critical: never equate IR with MR.
function detectModifiedRelease(nameEn) {
  const s = " " + nameEn.toUpperCase().replace(/[.\-]/g, " ") + " ";
  return /\b(SR|XR|XL|CR|ER|MR|LA|PR|OD|SA)\b|RETARD|PROLONG|SUSTAINED|EXTENDED|MODIFIED RELEASE|CONTROLLED RELEASE|SLOW RELEASE|DEPOT|CONTINUS/.test(s);
}

// Strength extraction. Returns { raw, mg, perMl, unit } best-effort. mg is normalized to milligrams
// when the unit is a mass; perMl marks concentration forms. Ambiguous → raw only.
function extractStrength(nameEn, scientific) {
  const src = (nameEn + " || " + (scientific || "")).toUpperCase();
  // concentration e.g. 250MG/5ML, 20MG/ML, 100 IU/ML, 5MG/ML
  let m = src.match(/(\d+(?:\.\d+)?)\s*(MG|MCG|G|GM|IU|I\.U\.|UNITS?|U)\s*\/\s*(\d+(?:\.\d+)?)?\s*(ML|L|DOSE|PUFF|DROP|GM|G)/);
  if (m) {
    const val = parseFloat(m[1]);
    const per = m[3] ? parseFloat(m[3]) : 1;
    return { raw: normSpace(m[0]), value: val, unit: m[2].replace(/\./g, ""), perQty: per, perUnit: m[4], kind: "concentration" };
  }
  // percentage
  m = src.match(/(\d+(?:\.\d+)?)\s*%/);
  if (m) return { raw: m[0], value: parseFloat(m[1]), unit: "%", kind: "percent" };
  // IU with thousand-dot e.g. 50.000 I.U.  or 100000 IU
  m = src.match(/(\d{1,3}(?:\.\d{3})+|\d+)\s*(IU|I\.U\.|UNITS?)\b/);
  if (m) {
    const val = parseFloat(m[1].replace(/\./g, "")); // 50.000 -> 50000
    return { raw: normSpace(m[0]), value: val, unit: "IU", kind: "iu" };
  }
  // absolute mass e.g. 500 MG, 1 GM, 400MG, 1.5 G
  m = src.match(/(\d+(?:\.\d+)?)\s*(MG|MCG|GM|G)\b/);
  if (m) {
    let val = parseFloat(m[1]);
    let unit = m[2];
    let mg = unit === "MG" ? val : unit === "MCG" ? val / 1000 : val * 1000; // G/GM -> mg
    return { raw: normSpace(m[0]), value: val, unit, mg, kind: "mass" };
  }
  return null;
}

// Normalize the active-ingredient composition into a stable key.
// Splits combinations on '+', strips parenthetical synonyms and embedded strengths, sorts.
function normalizeActive(scientific) {
  if (!scientific) return { key: "", parts: [] };
  let parts = scientific
    .toUpperCase()
    .split("+")
    .map((p) =>
      p
        .replace(/\([^)]*\)/g, " ")        // drop (ACETAMINOPHEN) synonyms
        .replace(/=.*/g, " ")               // drop "=A.T.G." aliases
        .replace(/\d+(\.\d+)?\s*(MG|MCG|GM|G|IU|I\.U\.|%|ML|UNITS?)\b/g, " ") // drop embedded strengths
        .replace(/[^A-Z0-9\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean);
  parts = Array.from(new Set(parts)).sort();
  return { key: parts.join(" + "), parts };
}

function classifyManufacturer(manufacturer) {
  const up = (manufacturer || "").toUpperCase();
  const isEg = EGYPTIAN_OWNED.some((m) => up.includes(m));
  const isMulti = !isEg && MULTINATIONAL_LOCAL.some((m) => up.includes(m));
  return { isEgyptianOwned: isEg, isMultinational: isMulti };
}

// Heuristic: is this actually a medicine (vs cosmetic/soap/supplement/device)?
function isLikelyMedicine(rec, active) {
  const name = rec.commercial_name_en.toUpperCase();
  const cosmetic = /\bSOAP\b|SHAMPOO|\bTONER\b|\bSERUM\b|FACE CREAM|FACIAL|MAKE ?UP|PERFUME|COLOGNE|LIPSTICK|MASCARA|INTIMATE GEL|BABY WIPES|DIAPER/;
  if (cosmetic.test(name)) return false;
  if (!active.key) return false; // no active ingredient → can't be an equivalence candidate
  return true;
}

function enrichRecord(rec) {
  const nameEn = normSpace(rec.commercial_name_en);
  const active = normalizeActive(rec.scientific_name);
  const form = detectForm(nameEn, rec.route);
  const mr = detectModifiedRelease(nameEn);
  const strength = extractStrength(nameEn, rec.scientific_name);
  const status = extractStatus(nameEn);
  const mfr = classifyManufacturer(rec.manufacturer);
  const price = parseFloat(rec.price_egp);
  const medicine = isLikelyMedicine(rec, active);
  const packCount = extractPackCount(nameEn);
  const priceNum = Number.isFinite(price) ? price : null;
  const isSolid = form === "oral_tablet" || form === "oral_capsule" || form === "oral_solid_unspec";
  const pricePerUnit = isSolid && packCount && priceNum != null ? priceNum / packCount : null;

  // Coarse form family for equivalence (oral solids collapse tablet/capsule? NO — keep separate,
  // but distinguish IR vs MR which is safety-critical).
  const formFamily =
    form === "oral_tablet" || form === "oral_capsule" || form === "oral_solid_unspec"
      ? (mr ? "oral_solid_MR" : "oral_solid_IR")
      : form;

  return {
    ...rec,
    name_en: nameEn,
    active_key: active.key,
    active_parts: active.parts,
    form,
    form_family: formFamily,
    modified_release: mr,
    strength_raw: strength ? strength.raw : "",
    strength_mg: strength && strength.mg != null ? strength.mg : null,
    strength_kind: strength ? strength.kind : "none",
    status_flags: status,
    is_egyptian_owned: mfr.isEgyptianOwned,
    is_multinational: mfr.isMultinational,
    price_egp_num: priceNum,
    pack_count: packCount,
    price_per_unit: pricePerUnit,
    is_available: !status.includes("not_available") && !status.includes("cancelled") &&
      !status.includes("discontinued") && !status.includes("not_marketed"),
    is_medicine: medicine,
  };
}

module.exports = {
  enrichRecord, normalizeActive, extractStrength, detectForm,
  detectModifiedRelease, classifyManufacturer, EGYPTIAN_OWNED,
};
