// Staged scenes for screenshots: deterministic, readable at a glance.
// start: the title card with the rules. play: a round in progress, a word
// half-picked, brews already on the board. end: the final score card.
export function stageShot(name, game) {
  if (name === 'play') {
    game.start();
    // This round's Secret Recipe is LEMON — two brews have revealed "L E _ _ _".
    game.state.secret = { word: 'LEMON', clue: 'Sour and yellow, in the tea', revealed: 0, solved: false };
    game.state.rack = ['C', 'A', 'N', 'D', 'L', 'E', 'S'];
    game.state.picked = [0, 1, 2, 3, 4, 5];
    game.brew(); // CANDLE — 17 pts, reveals one secret letter
    game.state.rack = ['S', 'E', 'A', 'L', 'T', 'R', 'O'];
    game.state.picked = [0, 1, 2, 3];
    game.brew(); // SEAL — shares S/E/A/L with CANDLE, so a chain, 13 pts
    game.distill(); // stake SEAL's 13 pts: the next word must chain to double them
    game.state.rack = ['L', 'E', 'M', 'O', 'N', '★', 'D'];
    game.state.picked = [0, 1, 2, 3, 4];
    game.state.timeLeft = 64;
    game.state.message = 'LEMON is picked — brew it to settle the distill, or lose the bet.';
    game.state.messageKind = '';
    return { best: 42 };
  }
  if (name === 'end') {
    game.start();
    game.state.secret = { word: 'CANDLE', clue: 'Light lives here', revealed: 0, solved: false };
    game.state.rack = ['C', 'A', 'N', 'D', 'L', 'E', 'S'];
    game.state.picked = [0, 1, 2, 3, 4, 5];
    game.brew(); // CANDLE — also solves the Secret Recipe, +40
    game.state.score = 128;
    game.state.brewed.push({ word: 'LEMON', points: 24, chain: 1 });
    game.state.bestWord = { word: 'CANDLE', points: 17 };
    game.state.screen = 'end';
    return { best: 128 };
  }
  // start
  game.state.screen = 'title';
  return { best: 42 };
}
