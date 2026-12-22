document.getElementById('x').onclick = () => pw.call('dismiss');
function chime() {
  const ac = new AudioContext();
  [660, 990].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.14;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(ac.destination);
    o.start(t); o.stop(t + 0.4);
  });
}
pw.onState(({ alerts, sound }) => {
  document.getElementById('list').replaceChildren(...alerts.map(a => {
    const card = document.createElement('button');
    card.className = 'alert';
    for (const [tag, text] of [['b', a.title], ['span', a.body], ['small', new Date(a.at).toLocaleTimeString('en-US')]]) {
      const el = document.createElement(tag);
      el.textContent = text;
      card.append(el);
    }
    card.onclick = () => pw.call('openAlert', a);
    return card;
  }));
  if (sound) chime();
});
