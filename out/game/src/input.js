// Keyboard and mouse input: typing picks rack tiles, Enter brews,
// Backspace unpicks, Escape clears, ? opens help, P pauses.
export function createInput(game, actions) {
  function onKey(event) {
    if (game.state.screen !== 'play') {
      if (event.key === 'Enter' && game.state.screen !== 'play') actions.start();
      return;
    }
    const key = event.key;
    if (key === 'Enter') { actions.brew(); event.preventDefault(); }
    else if (key === 'Backspace') { game.unpickLast(); actions.redraw(); event.preventDefault(); }
    else if (key === 'Escape') { game.clearPicked(); actions.redraw(); }
    else if (key === '?') { actions.how(); }
    else if (/^[a-zA-Z]$/.test(key)) {
      const letter = key.toUpperCase();
      const index = game.state.rack.findIndex((t, i) => t === letter && !game.state.picked.includes(i));
      if (index >= 0) { game.pick(index); actions.redraw(); }
    }
  }
  window.addEventListener('keydown', onKey);
  return { destroy() { window.removeEventListener('keydown', onKey); } };
}
