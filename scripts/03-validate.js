// Validation: simulate the core product experience on real drugs and print readable results.
// Usage: node scripts/03-validate.js  [optional free-text query]
const path = require("path");
const fs = require("fs");
const { buildGroups, groupKey, sortMembers, search, effPrice } = require("./lib/group");

const enriched = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "enriched.json"), "utf8"));
const groups = buildGroups(enriched);

// group stats
const sizes = [...groups.values()].map((g) => g.length);
const multi = sizes.filter((s) => s > 1).length;
console.log("=== GROUP STATS ===");
console.log("total equivalence groups:", groups.size);
console.log("groups with >1 product (real alternatives exist):", multi,
  `(${((multi / groups.size) * 100).toFixed(1)}%)`);
console.log("largest group:", Math.max(...sizes), "products");
console.log("");

function money(v) { return v == null ? "  n/a" : `${v.toFixed(2)} EGP`; }

// Show the product experience for a specific brand: pick the best-matching record, then its group.
function demo(brandQuery, { preferEgyptian = false } = {}) {
  console.log("──────────────────────────────────────────────────────────────");
  console.log(`SEARCH: "${brandQuery}"` + (preferEgyptian ? "   [Prioritize Egyptian-owned ON]" : ""));
  const hits = search(enriched, brandQuery).filter((r) => r.is_medicine && r.strength_raw && r.form_family !== "unknown");
  if (!hits.length) { console.log("  no group-ready match"); return; }
  // choose the hit whose name starts with the query if possible
  const anchor = hits.find((r) => r.name_en.toUpperCase().startsWith(brandQuery.toUpperCase())) || hits[0];
  const g = groups.get(groupKey(anchor)) || [anchor];
  const sorted = sortMembers(g, preferEgyptian);
  const cheapest = sorted.find((r) => r.is_available && effPrice(r) < Infinity);
  console.log(`  matched: ${anchor.name_en}`);
  console.log(`  active:  ${anchor.active_key}  |  strength: ${anchor.strength_raw}  |  form: ${anchor.form_family}`);
  console.log(`  ${sorted.length} equivalent(s)  (price/unit shown when pack size known):`);
  sorted.slice(0, 8).forEach((r) => {
    const flag = r.is_egyptian_owned ? "🇪🇬" : r.is_multinational ? "🌍" : "  ";
    const per = r.price_per_unit != null ? `${r.price_per_unit.toFixed(2)}/u` : "  pack";
    const avail = r.is_available ? "   " : "N/A";
    console.log(`    ${flag} ${avail} ${money(r.price_egp_num).padStart(11)}  ${per.padStart(9)}  ${r.name_en}  — ${r.manufacturer}`);
  });
  if (sorted.length > 8) console.log(`    … and ${sorted.length - 8} more`);
  // per-unit saving vs the searched anchor
  if (cheapest && anchor.price_per_unit != null && cheapest.price_per_unit != null &&
      cheapest.price_per_unit < anchor.price_per_unit) {
    const save = ((anchor.price_per_unit - cheapest.price_per_unit) / anchor.price_per_unit) * 100;
    console.log(`  💡 cheapest available saves ${save.toFixed(0)}% per tablet vs the searched product`);
  }
  console.log("");
}

const cli = process.argv.slice(2).join(" ").trim();
if (cli) {
  demo(cli);
} else {
  // common drugs + antibiotics/steroids relevant to the founder's real case
  demo("AUGMENTIN 1");
  demo("BRUFEN 400");
  demo("ZITHROMAX 500");
  demo("PANADOL");
  demo("CATAFLAM 50");
  demo("CIPROFLOXACIN 500");     // antibiotic
  demo("PREDNISOLONE 5");         // steroid
  demo("DEXAMETHASONE");          // steroid
  demo("RIFAMPICIN");             // used in spondylodiscitis/bone infections
  // show the egyptian-owned toggle effect on one case
  demo("AUGMENTIN 1", { preferEgyptian: true });
}
