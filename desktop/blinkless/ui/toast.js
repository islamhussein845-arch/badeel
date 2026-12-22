document.getElementById('x').onclick = () => pw.call('dismiss');
pw.onState(({ alerts }) => {
  document.getElementById('list').replaceChildren(...alerts.map(a => {
    const card = document.createElement('button');
    card.className = 'alert';
    card.append(owlCanvas(a.mood || 'alert'));
    for (const [tag, text] of [['b', a.title], ['span', a.body], ['small', new Date(a.at).toLocaleTimeString('en-US')]]) {
      const el = document.createElement(tag);
      el.textContent = text;
      card.append(el);
    }
    card.onclick = () => pw.call('openAlert', a);
    return card;
  }));
  pw.call('state').then(applyFonts);
});
