// Runs enrichment over the full dataset, writes enriched JSON, and reports coverage stats
// so we can judge honestly how usable the parsed fields are.
const path = require("path");
const fs = require("fs");
const { loadDrugs } = require("./lib/csv");
const { enrichRecord } = require("./lib/enrich");

const CSV = path.join(__dirname, "..", "data", "egyptian-drugs.csv");
const OUT = path.join(__dirname, "..", "data", "enriched.json");

const { rows } = loadDrugs(CSV);
const enriched = rows.map(enrichRecord);
fs.writeFileSync(OUT, JSON.stringify(enriched));

const n = enriched.length;
const pct = (c) => `${c} (${((c / n) * 100).toFixed(1)}%)`;

const medicines = enriched.filter((r) => r.is_medicine);
const m = medicines.length;
const pctm = (c) => `${c} (${((c / m) * 100).toFixed(1)}%)`;

console.log("=== ENRICHMENT COVERAGE (all", n, "records) ===");
console.log("is_medicine:", pct(medicines.length));
console.log("has active_key:", pct(enriched.filter((r) => r.active_key).length));
console.log("has strength_raw:", pct(enriched.filter((r) => r.strength_raw).length));
console.log("form=unknown:", pct(enriched.filter((r) => r.form === "unknown").length));
console.log("modified_release:", pct(enriched.filter((r) => r.modified_release).length));
console.log("status flags (any):", pct(enriched.filter((r) => r.status_flags.length).length));
console.log("egyptian_owned:", pct(enriched.filter((r) => r.is_egyptian_owned).length));
console.log("multinational:", pct(enriched.filter((r) => r.is_multinational).length));

console.log("\n=== AMONG MEDICINES (", m, ") ===");
console.log("has strength:", pctm(medicines.filter((r) => r.strength_raw).length));
console.log("has usable form_family (not unknown):", pctm(medicines.filter((r) => r.form_family !== "unknown").length));
console.log("has active+strength+form (group-ready):",
  pctm(medicines.filter((r) => r.active_key && r.strength_raw && r.form_family !== "unknown").length));

console.log("\n=== FORM FAMILY DISTRIBUTION (medicines) ===");
const ff = {};
medicines.forEach((r) => (ff[r.form_family] = (ff[r.form_family] || 0) + 1));
Object.entries(ff).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`${v.toString().padStart(6)}  ${k}`));

console.log("\n=== STRENGTH_KIND DISTRIBUTION (medicines) ===");
const sk = {};
medicines.forEach((r) => (sk[r.strength_kind] = (sk[r.strength_kind] || 0) + 1));
Object.entries(sk).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`${v.toString().padStart(6)}  ${k}`));

console.log("\nWrote", OUT);
