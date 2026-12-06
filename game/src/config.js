// Every tuning number and colour in one place.
export const RACK_SIZE = 7;
export const ROUND_SECONDS = 90;
export const ROUNDS = 3;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const POTION_TARGET = 40; // letters brewed to fill the potion meter
export const GOLDEN_BONUS = 25;

/** Scrabble-like letter points: rare letters are the strong reagents. */
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

export const PALETTE = {
  backdrop: '#171226',
  panel: '#241c3d',
  panel2: '#2e2450',
  gold: '#f2c94c',
  ember: '#ff7a59',
  mint: '#7fe3b0',
  sky: '#7cc7ff',
  text: '#f4efff',
  muted: '#b3a8d6',
  tile: '#3a2f63',
  tileUsed: '#241c3d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'letter-alchemy.best';

export const RANKS = [
  [0, 'Apprentice'],
  [60, 'Brewer'],
  [120, 'Potion Maker'],
  [200, 'Master Alchemist'],
  [300, 'Grand Alchemist'],
];
