// Minimal RFC-4180 CSV parser (handles quoted fields, embedded commas, quotes, newlines).
// Returns { header: string[], rows: object[] }.
const fs = require("fs");

function parseCsv(text) {
  const rows = [];
  let field = "";
  let record = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      record.push(field); field = "";
    } else if (c === "\r") {
      // ignore; handled by \n
    } else if (c === "\n") {
      record.push(field); field = "";
      rows.push(record); record = [];
    } else field += c;
  }
  if (field.length > 0 || record.length > 0) { record.push(field); rows.push(record); }
  const header = rows.shift();
  const objects = rows
    .filter((r) => r.length > 1 || (r.length === 1 && r[0] !== ""))
    .map((r) => {
      const o = {};
      header.forEach((h, idx) => (o[h] = r[idx] !== undefined ? r[idx] : ""));
      return o;
    });
  return { header, rows: objects };
}

function loadDrugs(path) {
  const text = fs.readFileSync(path, "utf8");
  return parseCsv(text);
}

module.exports = { parseCsv, loadDrugs };
