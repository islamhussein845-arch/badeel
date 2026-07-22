// Profiles the raw Egyptian drug dataset: counts, field completeness, distinct values,
// and a peek at how strength/form are encoded in the trade name.
const path = require("path");
const { loadDrugs } = require("./lib/csv");

const CSV = path.join(__dirname, "..", "data", "egyptian-drugs.csv");
const { header, rows } = loadDrugs(CSV);

const n = rows.length;
console.log("=== SCHEMA ===");
console.log("columns:", header.join(", "));
console.log("total records:", n);

const nonEmpty = (k) => rows.filter((r) => (r[k] || "").trim() !== "").length;
console.log("\n=== COMPLETENESS ===");
for (const k of header) {
  const c = nonEmpty(k);
  console.log(`${k.padEnd(20)} ${c.toString().padStart(6)}  (${((c / n) * 100).toFixed(1)}%)`);
}

// price parsing: are prices numeric and present?
let priceNum = 0, priceZero = 0, priceEmpty = 0;
let min = Infinity, max = -Infinity;
for (const r of rows) {
  const raw = (r.price_egp || "").trim();
  if (raw === "" || raw.toLowerCase() === "null") { priceEmpty++; continue; }
  const v = Number(raw);
  if (Number.isNaN(v)) { priceEmpty++; continue; }
  if (v === 0) priceZero++;
  priceNum++;
  if (v < min) min = v;
  if (v > max) max = v;
}
console.log("\n=== PRICE ===");
console.log("parseable numeric:", priceNum, " zero:", priceZero, " empty/null:", priceEmpty);
console.log("min:", min, " max:", max);

// distinct manufacturers, routes, classes
const distinct = (k) => new Set(rows.map((r) => (r[k] || "").trim()).filter(Boolean));
console.log("\n=== CARDINALITY ===");
console.log("distinct manufacturers:", distinct("manufacturer").size);
console.log("distinct routes:", distinct("route").size);
console.log("distinct scientific_name:", distinct("scientific_name").size);
console.log("distinct drug_class:", distinct("drug_class").size);

console.log("\n=== ROUTE VALUES (top 20) ===");
const routeCounts = {};
rows.forEach((r) => { const v = (r.route || "").trim() || "(empty)"; routeCounts[v] = (routeCounts[v] || 0) + 1; });
Object.entries(routeCounts).sort((a, b) => b[1] - a[1]).slice(0, 20)
  .forEach(([k, v]) => console.log(`${v.toString().padStart(6)}  ${k}`));

console.log("\n=== TOP 15 MANUFACTURERS ===");
const mCounts = {};
rows.forEach((r) => { const v = (r.manufacturer || "").trim() || "(empty)"; mCounts[v] = (mCounts[v] || 0) + 1; });
Object.entries(mCounts).sort((a, b) => b[1] - a[1]).slice(0, 15)
  .forEach(([k, v]) => console.log(`${v.toString().padStart(6)}  ${k}`));

console.log("\n=== SAMPLE TRADE NAMES (how strength/form are encoded) ===");
rows.slice(0, 25).forEach((r) =>
  console.log(`  ${r.commercial_name_en}  ||  sci=${r.scientific_name}  ||  route=${r.route}  ||  ${r.price_egp}`)
);
