// Every tuning number and colour in one place.
export const RACK_SIZE = 7;
export const ROUND_SECONDS = 90;
export const ROUNDS = 3;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const POTION_TARGET = 40; // letters brewed to fill the potion meter
export const GOLDEN_BONUS = 25;

/** Secret Recipe: brewing the round's riddle word. */
export const SECRET_BONUS = 40;
/** Distill: a staked brew pays back this many times its points if the next word chains. */
export const DISTILL_MULTIPLIER = 2;
/** Catalyst tile: a wild tile, one per rack. */
export const CATALYST = '★';

/** Scrabble-like letter points: rare letters are the strong reagents. */
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

export const PALETTE = {
  backdrop: '#f5f5f7',
  panel: '#ffffff',
  panel2: '#f5f5f7',
  gold: '#92400e',
  ember: '#0071e3',
  mint: '#007a3d',
  sky: '#0071e3',
  text: '#1d1d1f',
  muted: '#6e6e73',
  tile: '#ffffff',
  tileUsed: '#f5f5f7',
};

export const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", Arial, sans-serif';

export const BEST_KEY = 'letter-alchemy.best';

export const RANKS = [
  [0, 'Apprentice'],
  [60, 'Brewer'],
  [120, 'Potion Maker'],
  [200, 'Master Alchemist'],
  [300, 'Grand Alchemist'],
];
