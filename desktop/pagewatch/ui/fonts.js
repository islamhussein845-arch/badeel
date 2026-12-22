// Font choices per role. Files in ui/personal are the owner's own copies and are not in the repository;
// a choice whose file is missing is hidden, and the free font that ships with the app is used instead.
const FONTS = {
  dot: { name: 'Dot-matrix font', free: 'Doto', rest: '"Geist Mono",monospace', own: { 'Ndot 77': ['ndot77'], 'Ndot 57': ['ndot57'], 'Ndot 55': ['ndot55'], 'NDot 47': ['ndot47'] } },
  title: { name: 'Title font', free: 'Geist', rest: '"Segoe UI",sans-serif', own: { 'NType 82 Headline': ['ntype82-headline'], 'NType 82': ['ntype82'], Poppins: ['poppins', 'poppins-medium'] } },
  sans: { name: 'Text font', free: 'Geist', rest: '"Segoe UI",sans-serif', own: { Poppins: ['poppins', 'poppins-medium'] } },
  mono: { name: 'Label font', free: 'Geist Mono', rest: 'Consolas,monospace', own: { 'Lettera Mono': ['lettera', 'lettera-medium'], 'PP Lettra Mono': ['lettra'], 'NType 82 Mono': ['ntype82-mono'] } },
};
const loadedFonts = new Set();
const fontChoices = (role, files) => {
  const own = Object.keys(FONTS[role].own).filter(n => FONTS[role].own[n].every(f => files.includes(f + '.woff2')));
  return role === 'sans' ? [FONTS[role].free, ...own] : [...own, FONTS[role].free]; // the first one is the default
};
const fontFor = (role, s) => {
  const all = fontChoices(role, s.personal || []), chosen = s.settings.fonts?.[role];
  return all.includes(chosen) ? chosen : all[0];
};
function applyFonts(s) {
  for (const role of Object.keys(FONTS)) {
    const name = fontFor(role, s), files = FONTS[role].own[name];
    if (files && !loadedFonts.has(name)) {
      loadedFonts.add(name);
      for (const f of files) {
        const face = new FontFace(name, `url(personal/${f}.woff2)`, { weight: f.endsWith('medium') ? '500 900' : '100 400' });
        document.fonts.add(face);
        face.load().catch(() => {});
      }
    }
    document.documentElement.style.setProperty('--' + role, `"${name}",${FONTS[role].rest}`);
  }
}
