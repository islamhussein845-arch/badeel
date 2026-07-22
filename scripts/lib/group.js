// Builds equivalence groups from enriched records and exposes a search/lookup that mimics
// the product's core behavior: find a drug, then list same-active + same-strength + same-form
// Egyptian alternatives sorted cheapest-first.

function strengthKey(r) {
  if (r.strength_kind === "mass" && r.strength_mg != null) return `${r.strength_mg}mg`;
  if (r.strength_raw) return r.strength_raw.replace(/\s+/g, "").toUpperCase();
  return "";
}

function groupKey(r) {
  return `${r.active_key} | ${strengthKey(r)} | ${r.form_family}`;
}

function buildGroups(enriched) {
  const groups = new Map();
  for (const r of enriched) {
    if (!r.is_medicine || !r.active_key || !r.strength_raw || r.form_family === "unknown") continue;
    const k = groupKey(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return groups;
}

// Effective price used for ranking: price-per-tablet when known, else pack price.
function effPrice(r) {
  if (r.price_per_unit != null) return r.price_per_unit;
  return r.price_egp_num == null ? Infinity : r.price_egp_num;
}

// Ranking: available first, then cheapest (per-unit) first. Egyptian-owned only as a
// tiebreaker — unless preferEgyptian=true, which floats Egyptian-owned above others.
function sortMembers(members, preferEgyptian = false) {
  return [...members].sort((a, b) => {
    if (a.is_available !== b.is_available) return a.is_available ? -1 : 1;
    if (preferEgyptian && a.is_egyptian_owned !== b.is_egyptian_owned)
      return a.is_egyptian_owned ? -1 : 1;
    const pa = effPrice(a), pb = effPrice(b);
    if (pa !== pb) return pa - pb;
    if (a.is_egyptian_owned !== b.is_egyptian_owned) return a.is_egyptian_owned ? -1 : 1; // tiebreak
    return 0;
  });
}

// Find records whose brand name or active ingredient matches the query (case-insensitive substring).
function search(enriched, query) {
  const q = query.toUpperCase().trim();
  return enriched.filter(
    (r) => r.name_en.toUpperCase().includes(q) || (r.active_key && r.active_key.includes(q))
  );
}

module.exports = { buildGroups, groupKey, strengthKey, sortMembers, search, effPrice };
