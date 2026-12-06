// The alchemy: racks, brewing, chains, potion meter and rounds.
// Pure logic — no DOM here — so the rules can be read and tested on their own.
import { GOLDEN_BONUS, LETTER_POINTS, MAX_WORD, MIN_WORD, POTION_TARGET, RACK_SIZE, ROUND_SECONDS, ROUNDS } from './config.js';
import { SEED_WORDS, WORDS } from './dictionary.js';

const FILLERS = 'AEIOUAEIOUBCDFGHLMNPRST';

export function letterPoints(letter) {
  return LETTER_POINTS[letter] ?? 1;
}

/** Can any word in the book be spelled from these tiles? */
export function canBrew(rack) {
  const counts = {};
  for (const t of rack) counts[t] = (counts[t] ?? 0) + 1;
  for (const word of WORDS) {
    if (word.length < MIN_WORD || word.length > rack.length) continue;
    const need = {};
    let ok = true;
    for (const ch of word.toUpperCase()) {
      need[ch] = (need[ch] ?? 0) + 1;
      if (need[ch] > (counts[ch] ?? 0)) { ok = false; break; }
    }
    if (ok) return word;
  }
  return null;
}

function shuffled(letters, random) {
  const a = [...letters];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A fresh rack: one seed word's letters, shuffled, topped up to 7 tiles. */
export function freshRack(random) {
  for (let tries = 0; tries < 40; tries++) {
    const seed = SEED_WORDS[Math.floor(random() * SEED_WORDS.length)];
    const letters = seed.toUpperCase().split('');
    while (letters.length < RACK_SIZE) {
      letters.push(FILLERS[Math.floor(random() * FILLERS.length)]);
    }
    const rack = shuffled(letters, random);
    if (canBrew(rack)) return rack;
  }
  return shuffled('LETTER'.split(''), random);
}

export function createGame(random) {
  const state = {
    screen: 'title', // title | play | end
    round: 1,
    timeLeft: ROUND_SECONDS,
    score: 0,
    rack: freshRack(random),
    picked: [], // indexes into rack, in order
    brewed: [], // {word, points, chain}
    lastWord: '',
    chain: 0,
    potion: 0,
    message: '',
    messageKind: '',
    bestWord: null,
    roundsDone: 0,
  };

  function currentWord() {
    return state.picked.map((i) => state.rack[i]).join('');
  }

  function pick(index) {
    if (state.screen !== 'play') return;
    const at = state.picked.indexOf(index);
    if (at >= 0) state.picked.splice(at, 1);
    else if (state.picked.length < MAX_WORD) state.picked.push(index);
  }

  function unpickLast() {
    state.picked.pop();
  }

  function clearPicked() {
    state.picked = [];
  }

  /** Brew the picked word. Returns {ok, points, reason}. */
  function brew() {
    const word = currentWord();
    if (word.length < MIN_WORD) {
      state.message = `Too short — brew at least ${MIN_WORD} letters.`;
      state.messageKind = 'bad';
      return { ok: false, reason: 'short' };
    }
    if (!WORDS.has(word.toLowerCase())) {
      state.message = `"${word}" is not in the wordbook — try another brew.`;
      state.messageKind = 'bad';
      return { ok: false, reason: 'unknown' };
    }
    let points = [...word].reduce((s, ch) => s + letterPoints(ch), 0);
    points += (word.length - MIN_WORD + 1) * 2; // length bonus
    const shares = state.lastWord && [...word].some((ch) => state.lastWord.includes(ch));
    let chainBonus = 0;
    if (shares) {
      state.chain += 1;
      chainBonus = 5 * state.chain;
      points += chainBonus;
    } else {
      state.chain = 0;
    }
    state.score += points;
    state.brewed.push({ word, points, chain: state.chain });
    if (!state.bestWord || points > state.bestWord.points) state.bestWord = { word, points };
    state.lastWord = word;
    state.potion += word.length;
    let golden = false;
    if (state.potion >= POTION_TARGET) {
      state.potion -= POTION_TARGET;
      state.score += GOLDEN_BONUS;
      golden = true;
    }
    // Consume the picked tiles, refill, and keep the rack always brewable.
    const used = new Set(state.picked);
    state.rack = state.rack.filter((_, i) => !used.has(i));
    while (state.rack.length < RACK_SIZE) {
      state.rack.push(FILLERS[Math.floor(random() * FILLERS.length)]);
    }
    state.rack = shuffled(state.rack, random);
    if (!canBrew(state.rack)) state.rack = freshRack(random);
    state.picked = [];
    state.message = golden
      ? `Golden Potion! "${word}" brewed for ${points} + ${GOLDEN_BONUS} bonus.`
      : shares
        ? `Chain x${state.chain}! "${word}" brewed for ${points} points.`
        : `"${word}" brewed for ${points} points.`;
    state.messageKind = 'good';
    return { ok: true, points, chainBonus, golden };
  }

  function start() {
    state.screen = 'play';
    state.round = 1;
    state.timeLeft = ROUND_SECONDS;
    state.score = 0;
    state.brewed = [];
    state.lastWord = '';
    state.chain = 0;
    state.potion = 0;
    state.bestWord = null;
    state.roundsDone = 0;
    state.rack = freshRack(random);
    state.picked = [];
    state.message = 'Brew your first word — click tiles or type letters.';
    state.messageKind = '';
  }

  function tick(dt) {
    if (state.screen !== 'play') return;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.roundsDone += 1;
      if (state.round >= ROUNDS) {
        state.screen = 'end';
        state.timeLeft = 0;
      } else {
        state.round += 1;
        state.timeLeft = ROUND_SECONDS;
        state.rack = freshRack(random);
        state.picked = [];
        state.message = `Round ${state.round} — a fresh rack, keep brewing!`;
        state.messageKind = '';
      }
    }
  }

  return { state, currentWord, pick, unpickLast, clearPicked, brew, start, tick, freshRack: () => freshRack(random) };
}
