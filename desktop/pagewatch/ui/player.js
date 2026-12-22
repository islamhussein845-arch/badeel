let clip;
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
pw.onState(({ tone }) => {
  if (clip) clip.pause();
  if (tone !== 'gta') return chime();
  clip = new Audio('personal/sound.mp3');
  clip.play().then(() => { document.title = 'played'; }, chime);
});
