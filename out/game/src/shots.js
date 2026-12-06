// Staged scenes for screenshots: deterministic, readable at a glance.
// start: the title card with the rules. play: a round in progress, a word
// half-picked, brews already on the board. end: the final score card.
export function stageShot(name, game) {
  if (name === 'play') {
    game.start();
    // Brew two real words first so the board shows feedback and a chain.
    game.state.rack = ['C', 'A', 'N', 'D', 'L', 'E', 'S'];
    game.state.picked = [0, 1, 2, 3, 4, 5];
    game.brew(); // CANDLE
    game.state.rack = ['S', 'E', 'A', 'L', 'T', 'R', 'O'];
    game.state.picked = [0, 1, 2, 3];
    game.brew(); // SEAL — shares S/E/A/L with CANDLE, so a chain
    game.state.rack = ['L', 'E', 'M', 'O', 'N', 'A', 'D'];
    game.state.picked = [0, 1, 2, 3, 4];
    game.state.timeLeft = 64;
    game.state.message = 'LEMON is picked — press Enter to brew it.';
    game.state.messageKind = '';
    return { best: 42 };
  }
  if (name === 'end') {
    game.start();
    game.state.rack = ['C', 'A', 'N', 'D', 'L', 'E', 'S'];
    game.state.picked = [0, 1, 2, 3, 4, 5];
    game.brew();
    game.state.score = 128;
    game.state.brewed.push({ word: 'LEMON', points: 24, chain: 1 });
    game.state.bestWord = { word: 'CANDLE', points: 31 };
    game.state.screen = 'end';
    return { best: 128 };
  }
  // start
  game.state.screen = 'title';
  return { best: 42 };
}
