/* ============================================================
   Badeel — app logic (vanilla JS, no framework).
   Recreates the Claude Design handoff and wires it to the REAL
   22k-medicine index built from the data pipeline.
   ============================================================ */
(() => {
  "use strict";

  // ---------- State ----------
  const S = {
    route: "search",
    lang: "en",
    theme: "light",
    query: "",
    lastQuery: "",
    anchorIdx: null,
    sortDir: "asc",
    prioritizeEg: false,
    eqShown: 6, // equivalents visible before "Load more" (batches of 6)
    report: { med: "", issue: "", details: "", email: "", submitted: false },
    suggest: [],
    activeSuggest: -1,
  };

  let DRUGS = [];
  let META = {};
  const groupMap = new Map();   // g -> [idx]
  const classMap = new Map();   // class -> [idx]

  // ---------- i18n ----------
  const T = {
    en: {
      dir: "ltr",
      nav: { search: "Search", about: "About & Safety", report: "Report an error" },
      eyebrow: "Find your medicine's affordable Egyptian equivalent",
      h1: "The same medicine, made in Egypt — for less.",
      sub: "Search by brand name (e.g. Augmentin) or active ingredient (e.g. amoxicillin).",
      placeholder: "Search a medicine name or active ingredient…",
      searchBtn: "Search",
      sample: "Try: Augmentin 1 GM",
      how: [
        ["Search your medicine", "Type the name on the box or its active ingredient."],
        ["See Egyptian equivalents", "Same active ingredient, strength and form — sorted cheapest first."],
        ["Confirm & save", "Check the price difference, then confirm the switch with your pharmacist."],
      ],
      trust: ["Independent & non-commercial", "We don't sell or deliver medicine", "Prices updated June 2026", "Information only — not medical advice"],
      resultsFor: (q) => `Results for “${q}”`,
      imported: "Imported", madeEgypt: "Made in Egypt",
      importedNote: "Egyptian-made equivalents below can cost far less.",
      sp: { strength: "Strength", form: "Form", manufacturer: "Manufacturer", packPrice: "Pack price", perTab: "Pack" },
      exactTitle: "Exact Egyptian equivalents",
      exactSub: "Same active ingredient, same strength, same form.",
      sortBy: "Sort by price", cheapestFirst: "Cheapest first", expensiveFirst: "Most expensive first",
      prioritize: "Prioritize Egyptian-owned",
      cheapest: "Cheapest", egOwned: "Egyptian-owned",
      perPack: (n) => `per pack · ${n} units`, unavailable: "Currently unavailable",
      save: (p) => `Save ${p}% / box`,
      loadMore: (n) => `Load more · ${n} left`,
      noEq: "We found this medicine, but no exact Egyptian equivalent is in our data yet. Please confirm options with your pharmacist.",
      sameTitle: "Related options — same class",
      amberNote: "These treat similar conditions but are NOT a like-for-like swap. Only change with your pharmacist or doctor.",
      scReason: (c) => `Same class${c ? ` (${c})` : ""}, different active ingredient — not interchangeable.`,
      safety: "Badeel is for information only. Always confirm any switch with your pharmacist or doctor before changing your medicine.",
      reportErr: "Report an error", pricesUpdated: (d) => `Prices last updated: ${d}`,
      emptyH1: "No exact match found",
      emptyBody: (q) => `We couldn't find “${q}” in our database yet. Check the spelling or try the active ingredient.`,
      tipsTitle: "Search tips",
      tips: ["Try the active ingredient (e.g. “amoxicillin”) instead of the brand.", "Use the English name on the box.", "Drop the strength and pack size — just the name."],
      reportMissing: "Report a missing medicine",
      about: {
        h1: "About & Safety",
        intro: "Badeel is a free, independent tool that helps people in Egypt find affordable, locally-made equivalents for expensive or imported medicines.",
        cards: [
          ["What Badeel is", "An information tool. It matches a medicine to others with the same active ingredient, strength and dosage form, and shows their prices. It does not sell, stock or deliver medicine, and it is not a pharmacy."],
          ["Using equivalents safely", "An equivalent has the same active ingredient at the same dose. Even so, always confirm a switch with your pharmacist or doctor — especially for antibiotics, steroids, and long-term or narrow-margin medicines. Never change a modified/extended-release medicine without advice."],
          ["Data source & freshness", "Data is built from a public Egyptian medicines dataset (CC0), last reviewed June 2026. Prices and availability change often; always verify with a licensed pharmacist and the Egyptian Drug Authority (EDA)."],
        ],
        disclaimer: "Badeel is not a substitute for professional medical advice, diagnosis or treatment. Always seek the advice of your physician or pharmacist.",
      },
      report: {
        h1: "Report an error",
        intro: "Spotted a wrong price, a missing equivalent, or a mistake? Tell us — it helps keep Badeel accurate.",
        med: "Medicine name", issue: "What's wrong?",
        issues: ["Wrong price", "Wrong or missing equivalent", "Medicine not in database", "Something else"],
        details: "Details", email: "Email", emailHelp: "Optional — only if you'd like a reply.",
        submit: "Submit report",
        thanksH1: "Thank you", thanksBody: "Your report was recorded. It helps make Badeel more accurate for everyone.",
        another: "Submit another",
      },
      footer: "Independent, non-commercial. Information only — not medical advice.",
      egp: (v) => `${v} EGP`,
    },
    ar: {
      dir: "rtl",
      nav: { search: "بحث", about: "عن الموقع والأمان", report: "الإبلاغ عن خطأ" },
      eyebrow: "ابحث عن البديل المصري الأوفر لدوائك",
      h1: "نفس الدواء، صناعة مصرية — بسعر أقل.",
      sub: "ابحث بالاسم التجاري (مثل Augmentin) أو المادة الفعالة (مثل amoxicillin).",
      placeholder: "اكتب اسم الدواء أو المادة الفعالة…",
      searchBtn: "بحث",
      sample: "جرّب: Augmentin 1 GM",
      how: [
        ["ابحث عن دوائك", "اكتب الاسم المكتوب على العلبة أو المادة الفعالة."],
        ["شاهد البدائل المصرية", "نفس المادة الفعالة والتركيز والشكل — مرتبة من الأرخص."],
        ["أكّد ووفّر", "قارن الفرق في السعر ثم أكّد التبديل مع الصيدلي."],
      ],
      trust: ["مستقل وغير تجاري", "لا نبيع ولا نوصّل الدواء", "الأسعار محدّثة يونيو 2026", "معلومات فقط — ليست نصيحة طبية"],
      resultsFor: (q) => `نتائج البحث عن “${q}”`,
      imported: "مستورد", madeEgypt: "صناعة مصرية",
      importedNote: "البدائل المصرية بالأسفل قد تكون أوفر كثيرًا.",
      sp: { strength: "التركيز", form: "الشكل", manufacturer: "الشركة", packPrice: "سعر العلبة", perTab: "العبوة" },
      exactTitle: "بدائل مصرية مطابقة",
      exactSub: "نفس المادة الفعالة، نفس التركيز، نفس الشكل.",
      sortBy: "ترتيب حسب السعر", cheapestFirst: "الأرخص أولًا", expensiveFirst: "الأغلى أولًا",
      prioritize: "إعطاء الأولوية للشركات المصرية",
      cheapest: "الأرخص", egOwned: "شركة مصرية",
      perPack: (n) => `للعلبة · ${n} وحدة`, unavailable: "غير متوفر حاليًا",
      save: (p) => `وفّر ${p}% / علبة`,
      loadMore: (n) => `عرض المزيد · ${n} متبقٍّ`,
      noEq: "وجدنا هذا الدواء، لكن لا يوجد بديل مصري مطابق في بياناتنا بعد. برجاء التأكد من الصيدلي.",
      sameTitle: "خيارات قريبة — نفس التصنيف",
      amberNote: "هذه تُستخدم لحالات مشابهة لكنها ليست بديلًا مطابقًا. لا تغيّرها إلا باستشارة الصيدلي أو الطبيب.",
      scReason: (c) => `نفس التصنيف${c ? ` (${c})` : ""}، مادة فعالة مختلفة — غير قابلة للتبديل المباشر.`,
      safety: "بديل للمعلومات فقط. أكّد دائمًا أي تبديل مع الصيدلي أو الطبيب قبل تغيير دوائك.",
      reportErr: "الإبلاغ عن خطأ", pricesUpdated: (d) => `آخر تحديث للأسعار: ${d}`,
      emptyH1: "لا يوجد تطابق دقيق",
      emptyBody: (q) => `لم نجد “${q}” في قاعدة بياناتنا بعد. تحقق من الكتابة أو جرّب المادة الفعالة.`,
      tipsTitle: "نصائح للبحث",
      tips: ["جرّب المادة الفعالة (مثل “amoxicillin”) بدل الاسم التجاري.", "استخدم الاسم الإنجليزي المكتوب على العلبة.", "احذف التركيز وحجم العلبة — اكتب الاسم فقط."],
      reportMissing: "أبلغ عن دواء ناقص",
      about: {
        h1: "عن الموقع والأمان",
        intro: "بديل أداة مجانية ومستقلة تساعد الناس في مصر على إيجاد بدائل محلية أوفر للأدوية الغالية أو المستوردة.",
        cards: [
          ["ما هو بديل", "أداة معلومات تطابق الدواء بأدوية أخرى لها نفس المادة الفعالة والتركيز والشكل، وتعرض أسعارها. لا نبيع ولا نوصّل الدواء ولسنا صيدلية."],
          ["استخدام البدائل بأمان", "البديل له نفس المادة الفعالة بنفس الجرعة. ومع ذلك أكّد التبديل دائمًا مع الصيدلي أو الطبيب — خاصة المضادات الحيوية والكورتيزون والأدوية طويلة المفعول. لا تغيّر دواءً ممتد المفعول دون استشارة."],
          ["مصدر البيانات وحداثتها", "البيانات مبنية على قاعدة بيانات مصرية عامة (CC0)، آخر مراجعة يونيو 2026. الأسعار والتوفر يتغيران باستمرار؛ تحقق دائمًا مع صيدلي مرخّص وهيئة الدواء المصرية."],
        ],
        disclaimer: "بديل ليس بديلًا عن الاستشارة الطبية المتخصصة أو التشخيص أو العلاج. استشر دائمًا طبيبك أو الصيدلي.",
      },
      report: {
        h1: "الإبلاغ عن خطأ",
        intro: "لاحظت سعرًا خاطئًا أو بديلًا ناقصًا أو خطأً ما؟ أخبرنا — هذا يساعد على دقة بديل.",
        med: "اسم الدواء", issue: "ما الخطأ؟",
        issues: ["سعر خاطئ", "بديل خاطئ أو ناقص", "الدواء غير موجود", "شيء آخر"],
        details: "التفاصيل", email: "البريد الإلكتروني", emailHelp: "اختياري — فقط إن أردت ردًا.",
        submit: "إرسال البلاغ",
        thanksH1: "شكرًا لك", thanksBody: "تم تسجيل بلاغك. هذا يساعد على جعل بديل أكثر دقة للجميع.",
        another: "إرسال بلاغ آخر",
      },
      footer: "مستقل وغير تجاري. معلومات فقط — ليست نصيحة طبية.",
      egp: (v) => `${v} ج.م`,
    },
  };
  const t = () => T[S.lang];

  // ---------- Helpers ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const arDigits = (s) => S.lang === "ar" ? String(s).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]) : String(s);
  const money = (v) => v == null ? "—" : arDigits(t().egp(Number.isInteger(v) ? v : (+v).toFixed(2)));
  const titleCase = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  function mfrColor(name) {
    const hues = [172, 150, 200, 130, 260, 24, 340];
    let h = 0; for (const ch of name) h = (h + ch.charCodeAt(0)) % 997;
    return `oklch(0.62 0.11 ${hues[h % hues.length]})`;
  }
  const effPrice = (d) => d.u != null ? d.u : (d.p == null ? Infinity : d.p);

  // Short, one-line company name (#3, #6). Prefers a parenthesized abbreviation (MPI, ADCO),
  // else the maker before "> parent", with corporate suffixes trimmed.
  function shortMfr(m) {
    if (!m) return "";
    const abbr = m.match(/\(([A-Z0-9&.\-]{2,8})\)/);
    let base = m.split(">")[0].replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    base = base.replace(/\b(PHARMACEUTICAL(S)?|INDUSTRIES|INDUSTRY|COMPANY|CO|S\.?A\.?E|LTD|INC|GROUP|FOR|IMPORT|EXPORT|TRADING)\b\.?/gi, " ")
      .replace(/\s+/g, " ").trim();
    if (abbr && abbr[1].length <= (base.length || 99)) return abbr[1];
    return titleCase(base || m.split(">")[0].trim());
  }

  const amountIn = (name, re) => { const m = name.toUpperCase().match(re); return m ? m[1] : null; };
  const isCapsule = (d) => /CAP/.test(d.n.toUpperCase());
  const isAmp = (d) => /AMP/.test(d.n.toUpperCase());

  // Shape-aware "what's in the box" line (#1). Uses pack count / parsed volume / weight.
  function packDesc(d) {
    const ar = S.lang === "ar", k = d.k;
    const ml = amountIn(d.n, /(\d+(?:\.\d+)?)\s*ML\b/);
    const gm = amountIn(d.n, /(\d+(?:\.\d+)?)\s*(?:GM|G)\b/);
    const N = (v) => arDigits(v);
    switch (d.f) {
      case "oral_solid_IR": case "oral_solid_MR": case "oral_capsule": {
        const cap = isCapsule(d);
        if (!k) return ar ? (cap ? "كبسولات" : "أقراص") : (cap ? "capsules" : "tablets");
        return ar ? `علبة · ${N(k)} ${cap ? "كبسولة" : "قرص"}` : `box · ${N(k)} ${cap ? "capsules" : "tablets"}`;
      }
      case "oral_liquid": return ml ? (ar ? `زجاجة · ${N(ml)} مل` : `bottle · ${N(ml)} mL`) : (ar ? "زجاجة" : "bottle");
      case "oral_powder_eff": return k ? (ar ? `${N(k)} كيس` : `${N(k)} sachets`) : (ar ? "أكياس" : "sachets");
      case "injection": { const a = isAmp(d);
        if (!k) return ar ? (a ? "أمبولات" : "فيالات") : (a ? "ampoules" : "vials");
        return ar ? `${N(k)} ${a ? "أمبول" : "فيال"}` : `${N(k)} ${a ? "ampoules" : "vials"}`; }
      case "topical": return gm ? (ar ? `أنبوبة · ${N(gm)} جم` : `tube · ${N(gm)} g`) : (ar ? "أنبوبة" : "tube");
      case "eye_drops": case "ear_drops": case "nasal":
        return ml ? (ar ? `قطارة · ${N(ml)} مل` : `dropper · ${N(ml)} mL`) : (ar ? "قطارة" : "dropper");
      case "suppository": return k ? (ar ? `${N(k)} لبوس` : `${N(k)} suppositories`) : (ar ? "لبوس" : "suppositories");
      case "inhalation_spray": return ar ? "بخّاخ" : "inhaler";
      default: return k ? (ar ? `علبة · ${N(k)}` : `box · ${N(k)}`) : formLabel(d.f);
    }
  }

  // Shape-aware fallback illustrations (#5) — one per medicine form, drawn in --green.
  const ART = {
    blister: `<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="9" cy="8" r="1.6"/><circle cx="15" cy="8" r="1.6"/><circle cx="9" cy="13" r="1.6"/><circle cx="15" cy="13" r="1.6"/><circle cx="9" cy="18" r="1.6" stroke-opacity=".45"/><circle cx="15" cy="18" r="1.6" stroke-opacity=".45"/></svg>`,
    capsule: `<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-22 12 12)"/><path d="M8.6 6.3 15.4 17.7" stroke-opacity=".55"/></svg>`,
    bottle: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="9.5" y="1.5" width="5" height="2.4" rx="1"/><path d="M9 3.9h6v2.2l1 2v12a1.4 1.4 0 0 1-1.4 1.4H9.4A1.4 1.4 0 0 1 8 20.1v-12l1-2Z"/><path d="M8 12.5h8"/></svg>`,
    sachet: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6 5.5 8 3.5h8l2 2v15H6Z"/><path d="M8 10h8M8 13.5h8"/></svg>`,
    vial: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="8" y="2.5" width="8" height="3.5" rx="1"/><path d="M9 6h6v13a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z"/><path d="M9 12h6"/></svg>`,
    tube: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M10 2h4v2.5h-4z"/><path d="M7.5 4.5h9v3l-1 12.5A1.6 1.6 0 0 1 13.9 21.5h-3.8A1.6 1.6 0 0 1 8.5 20L7.5 7.5Z"/></svg>`,
    dropper: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="8.5" y="2" width="7" height="3.5" rx="1"/><path d="M9 5.5h6v13.5a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z"/><path d="M12 9v6"/></svg>`,
    supp: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3c3.2 3.4 4.5 7.2 4.5 10.2a4.5 4.5 0 0 1-9 0C7.5 10.2 8.8 6.4 12 3Z"/></svg>`,
    inhaler: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M8 8.5h5.5V20a1.5 1.5 0 0 1-1.5 1.5H9.5A1.5 1.5 0 0 1 8 20Z"/><path d="M13.5 10.5H18v4.5h-4.5"/><path d="M9 8.5V5.5h3.2v3"/></svg>`,
    box: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 11v5M9.5 13.5h5"/></svg>`,
  };
  function artKey(d) {
    const f = d.f;
    if (f === "oral_solid_IR" || f === "oral_solid_MR" || f === "oral_capsule") return isCapsule(d) ? "capsule" : "blister";
    return { oral_liquid: "bottle", oral_powder_eff: "sachet", injection: "vial", topical: "tube",
      eye_drops: "dropper", ear_drops: "dropper", nasal: "dropper", suppository: "supp", inhalation_spray: "inhaler" }[f] || "box";
  }

  // Real pack photos for a few common drugs (#5). Drop files in web/assets/drugs/<key>.jpg;
  // any missing file falls back to the shape illustration automatically.
  const DEMO_IMAGES = ["augmentin", "e-moxclav", "panadol", "zithromax", "brufen", "cataflam", "amoclawin", "megamox"];
  function imgFor(d) {
    const n = d.n.toLowerCase();
    const key = DEMO_IMAGES.find((k) => n.includes(k));
    return key ? `assets/drugs/${key}.jpg` : null;
  }

  // ---------- Icons ----------
  const I = {
    logo: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10M8 4c0 3 1 4 4 4s4-1 4-4"/><path d="M12 8v9" stroke="var(--primary-strong)"/><path d="M12 17c-2 0-3.2 1-3.2 2.4M12 17c2 0 3.2 1 3.2 2.4M9 12.5c1.2.8 4.8.8 6 0" stroke="var(--primary-strong)"/></svg>`,
    search: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>`,
    checkCircle: `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="var(--green)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path class="draw" d="m7.5 12.5 3 3 6-6.5"/></svg>`,
    med: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 11v5M9.5 13.5h5"/></svg>`,
    warn: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--amber)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5M12 17.5v.5"/></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 6"/></svg>`,
    arrow: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
    magBig: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>`,
  };

  // ---------- Data load ----------
  async function load() {
    const res = await fetch("data/badeel-index.json");
    const data = await res.json();
    META = data.meta; DRUGS = data.drugs;
    DRUGS.forEach((d, i) => {
      d._i = i;
      d._s = (d.n + " " + d.a + " " + (d.n2 || "")).toLowerCase();
      if (d.g) { if (!groupMap.has(d.g)) groupMap.set(d.g, []); groupMap.get(d.g).push(i); }
      if (d.c) { if (!classMap.has(d.c)) classMap.set(d.c, []); classMap.get(d.c).push(i); }
    });
  }

  // ---------- Search ----------
  function searchIdx(q, limit) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    const starts = [], contains = [];
    for (const d of DRUGS) {
      const pos = d._s.indexOf(q);
      if (pos === -1) continue;
      (d.n.toLowerCase().startsWith(q) || pos === 0 ? starts : contains).push(d._i);
      if (starts.length >= (limit || 9999) && !limit) break;
    }
    const all = starts.concat(contains);
    return limit ? all.slice(0, limit) : all;
  }

  function bestAnchor(q) {
    const hits = searchIdx(q);
    if (!hits.length) return null;
    // prefer a group-ready hit (has equivalents to show)
    const ready = hits.find((i) => DRUGS[i].g && (groupMap.get(DRUGS[i].g) || []).length > 1);
    return ready != null ? ready : hits[0];
  }

  // ---------- Navigation ----------
  function go(route) { S.route = route; render(); document.getElementById("app").focus({ preventScroll: true }); window.scrollTo(0, 0); }
  function submitSearch(q) {
    const query = (q != null ? q : S.query).trim();
    if (!query) return;
    S.lastQuery = query;
    const idx = bestAnchor(query);
    if (idx == null) { go("empty"); return; }
    S.anchorIdx = idx; S.suggest = []; S.activeSuggest = -1; S.eqShown = 6;
    go("detail");
  }

  // ---------- Render ----------
  const app = () => document.getElementById("app");

  function render() {
    const root = document.getElementById("root");
    root.setAttribute("data-theme", S.theme);
    root.setAttribute("dir", t().dir);
    document.documentElement.setAttribute("dir", t().dir);
    document.documentElement.lang = S.lang;
    renderHeader(); renderFooter();
    const v = { search: viewSearch, detail: viewDetail, empty: viewEmpty, about: viewAbout, report: viewReport }[S.route] || viewSearch;
    app().innerHTML = v();
    wire();
  }

  function renderHeader() {
    const n = t().nav;
    const navItem = (key, label) => `<button class="navbtn ${S.route === key || (key === "search" && (S.route === "detail" || S.route === "empty")) ? "active" : ""}" data-go="${key}">${esc(label)}</button>`;
    document.getElementById("site-header").innerHTML = `
      <div class="hd">
        <button class="brand" data-go="search" aria-label="Badeel home">
          <span class="brand-tile">${I.logo}</span>
          <span class="brand-word">${S.lang === "ar" ? "بديل" : "Badeel"}</span>
        </button>
        <nav class="hd-nav" aria-label="Primary">
          ${navItem("search", n.search)} ${navItem("about", n.about)} ${navItem("report", n.report)}
        </nav>
        <div class="hd-spacer"></div>
        <div class="hd-controls">
          <div class="seg" role="group" aria-label="Language">
            <button class="${S.lang === "en" ? "on" : ""}" data-lang="en">EN</button>
            <button class="${S.lang === "ar" ? "on" : ""}" data-lang="ar">ع</button>
          </div>
          <button class="theme-toggle" data-theme-toggle aria-label="Switch to ${S.theme === "light" ? "dark" : "light"} mode">
            <span class="theme-dot"></span>${S.theme === "light" ? (S.lang === "ar" ? "داكن" : "Dark") : (S.lang === "ar" ? "فاتح" : "Light")}
          </button>
        </div>
      </div>`;
  }

  function renderFooter() {
    document.getElementById("site-footer").innerHTML = `
      <div class="ft">
        <span class="brand" style="pointer-events:none"><span class="brand-tile" style="width:26px;height:26px">${I.logo}</span><span class="brand-word">${S.lang === "ar" ? "بديل" : "Badeel"}</span></span>
        <span>${esc(t().footer)}</span>
      </div>`;
  }

  function searchbarHTML(id) {
    return `<div class="searchbar">
      <span class="ico">${I.search}</span>
      <input id="${id}" type="text" role="combobox" aria-expanded="${S.suggest.length ? "true" : "false"}" aria-controls="bd-suggest" aria-autocomplete="list"
        placeholder="${esc(t().placeholder)}" value="${esc(S.query)}" autocomplete="off" />
      <button class="btn-primary go" data-submit>${esc(t().searchBtn)}</button>
      ${S.suggest.length ? `<ul class="suggest" id="bd-suggest" role="listbox">${S.suggest.map((i, k) => {
        const d = DRUGS[i];
        return `<li role="option" aria-selected="${k === S.activeSuggest}" data-pick="${i}">
          <div class="s-name">${esc(titleCase(d.n))}</div>
          <div class="s-sub">${esc(titleCase(d.a || d.c || ""))}${d.m ? " · " + esc(titleCase(d.m)) : ""}</div></li>`;
      }).join("")}</ul>` : ""}
    </div>`;
  }

  const shape = (s) => `<span class="shape ${s.a}" style="${s.st}"></span>`;
  function viewSearch() {
    const shapes = [
      { a: "floatA", st: "width:120px;height:44px;border-radius:999px;background:var(--primary-soft);top:0;inset-inline-start:2%;" },
      { a: "floatB", st: "width:70px;height:70px;border-radius:50%;background:var(--green-soft);top:30px;inset-inline-end:6%;" },
      { a: "floatA", st: "width:16px;height:16px;border-radius:50%;background:var(--primary);opacity:.25;top:120px;inset-inline-start:14%;" },
      { a: "floatB", st: "width:26px;height:26px;border-radius:50%;background:var(--green);opacity:.18;top:8px;inset-inline-end:22%;" },
      { a: "floatA", st: "width:90px;height:32px;border-radius:999px;background:var(--green-soft);top:150px;inset-inline-end:2%;" },
      { a: "floatB", st: "width:12px;height:12px;border-radius:50%;background:var(--primary);opacity:.3;top:60px;inset-inline-start:40%;" },
    ];
    return `<section class="landing">
      <div class="hero">
        <div class="hero-shapes" aria-hidden="true">${shapes.map(shape).join("")}</div>
        <div class="hero-inner">
          <span class="eyebrow fadeUp">${esc(t().eyebrow)}</span>
          <h1 class="fadeUp" style="animation-delay:.06s">${esc(t().h1)}</h1>
          <p class="sub fadeUp" style="animation-delay:.12s">${esc(t().sub)}</p>
          ${searchbarHTML("q-main")}
          <button class="link-btn sample-link" data-sample>${esc(t().sample)}</button>
        </div>
      </div>
      <div class="how">
        ${t().how.map((h, k) => `<div class="how-card fadeUp" style="animation-delay:${.08 + k * .1}s">
          <div class="how-num bob" style="animation-delay:${k * .3}s" aria-hidden="true">${arDigits(k + 1)}</div>
          <h3>${esc(h[0])}</h3><p>${esc(h[1])}</p></div>`).join("")}
      </div>
      <div class="trust">${t().trust.map((x) => `<span>${I.check}${esc(x)}</span>`).join("")}</div>
    </section>`;
  }

  function importedGuess(d) { return !(d.e || d.x); }

  function viewDetail() {
    const a = DRUGS[S.anchorIdx];
    if (!a) return viewSearch();
    const imported = importedGuess(a);
    const members = (a.g ? (groupMap.get(a.g) || []) : []).filter((i) => i !== S.anchorIdx).map((i) => DRUGS[i]);

    // cheapest = lowest available pack price
    const avail = members.filter((d) => d.av);
    const cheapestVal = avail.length ? Math.min(...avail.map((d) => d.p == null ? Infinity : d.p)) : null;

    // sort by pack price, unavailable last; optional egyptian float
    let sorted = members.slice().sort((x, y) => {
      const px = x.p == null ? Infinity : x.p, py = y.p == null ? Infinity : y.p;
      return S.sortDir === "asc" ? px - py : py - px;
    });
    if (S.prioritizeEg) sorted = stableFloat(sorted, (d) => d.e === 1);
    sorted = stableFloat(sorted, (d) => d.av === 1); // available first, then unavailable

    const specCell = (lbl, val, cls = "") => `<div><div class="lbl">${esc(lbl)}</div><div class="val ${cls}">${val}</div></div>`;
    const sp = t().sp;

    const anchorCard = `<div class="anchor fadeUp">
      <div class="anchor-hd">
        <div><h1>${esc(titleCase(a.n))}</h1><div class="act">${esc(titleCase(a.a || ""))}</div></div>
        <span class="badge ${imported ? "amber" : "green"}">${imported ? esc(t().imported) : esc(t().madeEgypt)}</span>
      </div>
      <div class="spec">
        ${specCell(sp.strength, esc(a.s || "—"))}
        ${specCell(sp.form, esc(formLabel(a.f)))}
        ${specCell(sp.manufacturer, `<span title="${esc(a.m || "")}">${esc(shortMfr(a.m) || "—")}</span>`, "nowrap")}
        ${specCell(sp.packPrice, money(a.p), "big")}
        ${specCell(sp.perTab, esc(packDesc(a)), "soft nowrap")}
      </div>
      ${imported ? `<div class="note-strip">${esc(t().importedNote)}</div>` : ""}
    </div>`;

    const exactSection = `
      <div class="sec-hd">${I.checkCircle}<h2>${esc(t().exactTitle)}</h2></div>
      <p class="sec-sub">${esc(t().exactSub)}</p>
      ${members.length ? `
        <div class="controls">
          <label class="ctl">${esc(t().sortBy)}
            <select data-sort>
              <option value="asc" ${S.sortDir === "asc" ? "selected" : ""}>${esc(t().cheapestFirst)}</option>
              <option value="desc" ${S.sortDir === "desc" ? "selected" : ""}>${esc(t().expensiveFirst)}</option>
            </select></label>
          <label class="ctl" style="cursor:pointer">
            <span class="switch" role="switch" tabindex="0" aria-checked="${S.prioritizeEg}" data-prioritize><span class="thumb"></span></span>
            ${esc(t().prioritize)}
          </label>
        </div>
        <div class="eq-list">${sorted.slice(0, S.eqShown).map((d, k) => eqCard(d, a, cheapestVal, k)).join("")}</div>
        ${sorted.length > S.eqShown ? `<div class="load-more-wrap"><button class="load-more" data-loadmore>${esc(t().loadMore(arDigits(sorted.length - S.eqShown)))}</button></div>` : ""}`
        : `<div class="no-eq">${esc(t().noEq)}</div>`}`;

    const sc = sameClass(a);
    const sameSection = sc.length ? `
      <div class="sameclass">
        <div class="sec-hd">${I.warn}<h2>${esc(t().sameTitle)}</h2></div>
        <div class="amber-note">${esc(t().amberNote)}</div>
        <div class="sc-grid">${sc.map((d) => `<div class="sc-card"><h3>${esc(titleCase(d.a || d.n))}</h3><p>${esc(t().scReason(titleCase(a.c || "")))}</p></div>`).join("")}</div>
      </div>` : "";

    return `<section class="detail">
      <button class="back" data-go="search"><span class="arw">${I.arrow}</span>${esc(t().nav.search)}</button>
      <div class="res-cap">${esc(t().resultsFor(titleCase(a.n)))}</div>
      ${anchorCard}
      ${exactSection}
      ${sameSection}
      <div class="safety-foot">
        <span>${esc(t().safety)}</span>
        <span class="sep">·</span><button class="link-btn" data-go="report">${esc(t().reportErr)}</button>
        <span class="sep">·</span><span>${esc(t().pricesUpdated(META.pricesUpdated || "June 2026"))}</span>
      </div>
    </section>`;
  }

  function eqCard(d, anchor, cheapestVal, k) {
    const isCheapest = d.av && d.p != null && d.p === cheapestVal;
    // Savings on box price (matches the "/ box" tag the user chose).
    const save = (anchor.p != null && d.p != null && anchor.p > 0 && d.p < anchor.p)
      ? Math.round((1 - d.p / anchor.p) * 100) : null;
    const mfr = shortMfr(d.m);
    const mono = (mfr || "?").trim()[0] || "?";
    const img = imgFor(d);
    const media = `${img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : ""}${ART[artKey(d)] || ART.box}`;
    return `<article class="eq ${isCheapest ? "cheapest" : ""} ${d.av ? "" : "unavail"} fadeUp" style="animation-delay:${.05 + k * .06}s">
      ${isCheapest ? `<span class="eq-pill">${esc(t().cheapest)}</span>` : ""}
      <div class="eq-main">
        <div class="eq-media">${media}</div>
        <div>
          <div class="eq-name">${esc(titleCase(d.n))} ${d.e ? `<span class="badge green" style="font-size:11.5px;padding:3px 8px">🇪🇬 ${esc(t().egOwned)}</span>` : ""}</div>
          <div class="eq-mfr"><span class="mono" style="background:${mfrColor(d.m || "?")}">${esc(mono.toUpperCase())}</span><span title="${esc(d.m || "")}">${esc(mfr)}</span></div>
          <div class="eq-chips">
            ${d.a ? `<span class="chip">${esc(titleCase(d.a))}</span>` : ""}
            ${d.s ? `<span class="chip">${esc(d.s)}</span>` : ""}
            <span class="chip">${esc(formLabel(d.f))}</span>
          </div>
        </div>
      </div>
      <div class="eq-price">
        <div class="pack">${money(d.p)}</div>
        <div class="per">${esc(packDesc(d))}</div>
        ${d.av
          ? (save != null ? `<div class="save-pill">${esc(t().save(arDigits(save)))}</div>` : "")
          : `<div class="unavail-tag">${esc(t().unavailable)}</div>`}
      </div>
    </article>`;
  }

  function sameClass(a) {
    if (!a.c || !classMap.has(a.c)) return [];
    const seen = new Set([a.a]);
    const out = [];
    for (const i of classMap.get(a.c)) {
      const d = DRUGS[i];
      if (!d.a || seen.has(d.a)) continue;
      if (a.g && d.g === a.g) continue;
      seen.add(d.a); out.push(d);
      if (out.length >= 6) break;
    }
    return out;
  }

  function stableFloat(arr, pred) {
    const yes = [], no = [];
    for (const x of arr) (pred(x) ? yes : no).push(x);
    return yes.concat(no);
  }

  function formLabel(f) {
    const en = {
      oral_solid_IR: "Tablet / Capsule", oral_solid_MR: "Extended-release", oral_liquid: "Syrup / Suspension",
      injection: "Injection", topical: "Cream / Ointment", eye_drops: "Eye drops", ear_drops: "Ear drops",
      nasal: "Nasal", suppository: "Suppository", inhalation_spray: "Inhaler / Spray", oral_powder_eff: "Sachet / Effervescent",
    };
    const ar = {
      oral_solid_IR: "أقراص / كبسولات", oral_solid_MR: "ممتد المفعول", oral_liquid: "شراب / معلّق",
      injection: "حقن", topical: "كريم / مرهم", eye_drops: "قطرة عين", ear_drops: "قطرة أذن",
      nasal: "أنفي", suppository: "لبوس", inhalation_spray: "بخّاخ", oral_powder_eff: "أكياس / فوّار",
    };
    return (S.lang === "ar" ? ar : en)[f] || f;
  }

  function viewEmpty() {
    return `<section class="empty">
      <div class="big-ico">${I.magBig}</div>
      <h1>${esc(t().emptyH1)}</h1>
      <p>${esc(t().emptyBody(S.lastQuery))}</p>
      ${searchbarHTML("q-empty")}
      <div class="tips">
        <h3>${esc(t().tipsTitle)}</h3>
        <ul>${t().tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>
      <p style="margin-top:18px"><button class="link-btn" data-go="report">${esc(t().reportMissing)}</button></p>
      <div class="safety-foot" style="justify-content:center"><span>${esc(t().safety)}</span></div>
    </section>`;
  }

  function viewAbout() {
    const A = t().about;
    return `<section class="doc about">
      <h1>${esc(A.h1)}</h1><p class="intro">${esc(A.intro)}</p>
      ${A.cards.map((c) => `<div class="card"><h2>${esc(c[0])}</h2><p>${esc(c[1])}</p></div>`).join("")}
      <div class="card" style="background:var(--amber-soft);border-color:var(--amber-border)">
        <p style="color:var(--amber-strong)">${esc(A.disclaimer)}</p>
      </div>
    </section>`;
  }

  function viewReport() {
    const R = t().report;
    if (S.report.submitted) {
      return `<section class="doc report"><div class="card success">
        ${I.checkCircle.replace('width="30" height="30"', 'width="56" height="56"')}
        <h1 style="font-size:24px;margin-top:6px">${esc(R.thanksH1)}</h1>
        <p style="margin-top:8px">${esc(R.thanksBody)}</p>
        <p style="margin-top:16px"><button class="btn-primary" data-report-another>${esc(R.another)}</button></p>
      </div></section>`;
    }
    return `<section class="doc report">
      <h1>${esc(R.h1)}</h1><p class="intro">${esc(R.intro)}</p>
      <form class="card" data-report-form>
        <div class="field"><label for="r-med">${esc(R.med)}</label><input id="r-med" required value="${esc(S.report.med)}" /></div>
        <div class="field"><label for="r-issue">${esc(R.issue)}</label>
          <select id="r-issue">${R.issues.map((x, k) => `<option value="${k}" ${S.report.issue == k ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></div>
        <div class="field"><label for="r-details">${esc(R.details)}</label><textarea id="r-details">${esc(S.report.details)}</textarea></div>
        <div class="field"><label for="r-email">${esc(R.email)} <span class="help">${esc(R.emailHelp)}</span></label><input id="r-email" type="email" value="${esc(S.report.email)}" /></div>
        <p style="margin-top:18px"><button class="btn-primary" type="submit">${esc(R.submit)}</button></p>
      </form>
    </section>`;
  }

  // ---------- Wiring ----------
  function wire() {
    document.querySelectorAll("[data-go]").forEach((el) => el.onclick = () => go(el.dataset.go));
    document.querySelectorAll("[data-lang]").forEach((el) => el.onclick = () => { S.lang = el.dataset.lang; render(); });
    const tt = document.querySelector("[data-theme-toggle]");
    if (tt) tt.onclick = () => { S.theme = S.theme === "light" ? "dark" : "light"; render(); };

    const input = document.getElementById("q-main") || document.getElementById("q-empty");
    if (input) {
      input.oninput = () => { S.query = input.value; S.suggest = searchIdx(input.value, 8); S.activeSuggest = -1; refreshSuggest(); };
      input.onkeydown = (e) => {
        if (e.key === "Enter") { e.preventDefault(); if (S.activeSuggest >= 0 && S.suggest[S.activeSuggest] != null) pick(S.suggest[S.activeSuggest]); else submitSearch(input.value); }
        else if (e.key === "ArrowDown") { e.preventDefault(); S.activeSuggest = Math.min(S.activeSuggest + 1, S.suggest.length - 1); refreshSuggest(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); S.activeSuggest = Math.max(S.activeSuggest - 1, -1); refreshSuggest(); }
        else if (e.key === "Escape") { S.suggest = []; refreshSuggest(); }
      };
      input.onblur = () => setTimeout(() => { S.suggest = []; refreshSuggest(); }, 150);
    }
    const submitBtn = document.querySelector("[data-submit]");
    if (submitBtn) submitBtn.onclick = () => submitSearch((document.getElementById("q-main") || document.getElementById("q-empty")).value);
    const sample = document.querySelector("[data-sample]");
    if (sample) sample.onclick = () => { S.query = "Augmentin"; submitSearch("Augmentin 1 GM"); };

    const sortSel = document.querySelector("[data-sort]");
    if (sortSel) sortSel.onchange = () => { S.sortDir = sortSel.value; render(); };
    const loadMore = document.querySelector("[data-loadmore]");
    if (loadMore) loadMore.onclick = () => { S.eqShown += 6; render(); };
    const prio = document.querySelector("[data-prioritize]");
    if (prio) {
      const toggle = () => { S.prioritizeEg = !S.prioritizeEg; render(); };
      prio.onclick = toggle;
      prio.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); } };
    }

    const form = document.querySelector("[data-report-form]");
    if (form) form.onsubmit = (e) => {
      e.preventDefault();
      S.report.med = document.getElementById("r-med").value;
      S.report.issue = document.getElementById("r-issue").value;
      S.report.details = document.getElementById("r-details").value;
      S.report.email = document.getElementById("r-email").value;
      S.report.submitted = true; render();
    };
    const another = document.querySelector("[data-report-another]");
    if (another) another.onclick = () => { S.report = { med: "", issue: "", details: "", email: "", submitted: false }; render(); };

    document.querySelectorAll("[data-pick]").forEach((el) => el.onmousedown = (e) => { e.preventDefault(); pick(+el.dataset.pick); });
  }
  function pick(i) { S.anchorIdx = i; S.query = DRUGS[i].n; S.suggest = []; S.eqShown = 6; go("detail"); }

  function refreshSuggest() {
    const bar = document.querySelector(".searchbar");
    if (!bar) return;
    const old = bar.querySelector(".suggest"); if (old) old.remove();
    const input = bar.querySelector("input");
    input.setAttribute("aria-expanded", S.suggest.length ? "true" : "false");
    if (!S.suggest.length) return;
    const ul = document.createElement("ul");
    ul.className = "suggest"; ul.id = "bd-suggest"; ul.setAttribute("role", "listbox");
    ul.innerHTML = S.suggest.map((i, k) => {
      const d = DRUGS[i];
      return `<li role="option" aria-selected="${k === S.activeSuggest}" data-pick="${i}">
        <div class="s-name">${esc(titleCase(d.n))}</div>
        <div class="s-sub">${esc(titleCase(d.a || d.c || ""))}${d.m ? " · " + esc(titleCase(d.m)) : ""}</div></li>`;
    }).join("");
    bar.appendChild(ul);
    ul.querySelectorAll("[data-pick]").forEach((el) => el.onmousedown = (e) => { e.preventDefault(); pick(+el.dataset.pick); });
  }

  // ---------- Boot ----------
  load().then(render).catch((err) => {
    app().innerHTML = `<div style="max-width:600px;margin:60px auto;padding:20px;text-align:center;color:var(--muted)">
      <p>Could not load the medicine index.</p><p style="font-size:13px">${esc(err.message)}</p>
      <p style="font-size:13px">Serve this folder over HTTP (not file://) — e.g. <code>npx serve web</code>.</p></div>`;
  });
})();
