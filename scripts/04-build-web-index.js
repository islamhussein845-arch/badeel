// Builds a compact client-side search index for the Badeel site from enriched.json.
// Output: web/data/badeel-index.json — { meta, drugs: [...] }
// Short keys keep the payload small; the browser rebuilds group/class maps on load.
const path = require("path");
const fs = require("fs");
const { groupKey } = require("./lib/group");

const enriched = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "enriched.json"), "utf8"));
const OUT_DIR = path.join(__dirname, "..", "web", "data");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Keep real medicines with a name. Group-ready ones get a group key (g); others g:"".
const drugs = [];
for (const r of enriched) {
  if (!r.is_medicine || !r.name_en) continue;
  const groupReady = r.active_key && r.strength_raw && r.form_family !== "unknown";
  drugs.push({
    n: r.name_en,
    n2: r.commercial_name_ar || "",
    a: r.active_key || "",
    s: r.strength_raw || "",
    f: r.form_family || "unknown",
    m: r.manufacturer || "",
    c: r.drug_class || "",
    e: r.is_egyptian_owned ? 1 : 0,
    x: r.is_multinational ? 1 : 0,
    p: r.price_egp_num,
    k: r.pack_count || null,
    u: r.price_per_unit != null ? Math.round(r.price_per_unit * 100) / 100 : null,
    av: r.is_available ? 1 : 0,
    g: groupReady ? groupKey(r) : "",
  });
}

// De-duplicate exact duplicate rows (same name+manufacturer+strength+price) that appear in the source.
const seen = new Set();
const deduped = drugs.filter((d) => {
  const key = `${d.n}|${d.m}|${d.s}|${d.p}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

const groupsWithAlts = new Set();
const counts = {};
deduped.forEach((d) => { if (d.g) counts[d.g] = (counts[d.g] || 0) + 1; });
Object.entries(counts).forEach(([g, c]) => { if (c > 1) groupsWithAlts.add(g); });

const payload = {
  meta: {
    generated: new Date().toISOString().slice(0, 10),
    source: "karem505/egyptian-drug-database (CC0, June 2026 snapshot)",
    pricesUpdated: "June 2026",
    total: deduped.length,
    groupsWithAlternatives: groupsWithAlts.size,
  },
  drugs: deduped,
};

const outFile = path.join(OUT_DIR, "badeel-index.json");
fs.writeFileSync(outFile, JSON.stringify(payload));
const kb = (fs.statSync(outFile).size / 1024).toFixed(0);
console.log(`Wrote ${outFile}`);
console.log(`records: ${deduped.length}  |  groups w/ alternatives: ${groupsWithAlts.size}  |  size: ${kb} KB`);
