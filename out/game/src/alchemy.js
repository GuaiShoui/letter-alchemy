// The alchemy: racks, brewing, chains, potion meter and rounds.
// Pure logic — no DOM here — so the rules can be read and tested on their own.
// Three creative mechanics on top of the core spelling loop:
//  - Secret Recipe: each round hides a riddle word (the round's seed word).
//    Brewing it pays +40; every other brew reveals one of its letters.
//  - Distill: after a brew, stake its points — the next word must chain to
//    double the stake, or the stake is lost.
//  - Catalyst: one wild ★ tile per round. A word brewed with it earns no
//    chain and fills no potion, but it can stand for any letter.
import { CATALYST, DISTILL_MULTIPLIER, GOLDEN_BONUS, LETTER_POINTS, MAX_WORD, MIN_WORD, POTION_TARGET, RACK_SIZE, ROUND_SECONDS, ROUNDS, SECRET_BONUS } from './config.js';
import { RIDDLES, SEED_WORDS, WORDS } from './dictionary.js';

const FILLERS = 'AEIOUAEIOUBCDFGHLMNPRST';

export function letterPoints(letter) {
  return LETTER_POINTS[letter] ?? 1;
}

/** Can any word in the book be spelled from these tiles? ★ counts as any letter. */
export function canBrew(rack) {
  const counts = {};
  let wild = 0;
  for (const t of rack) {
    if (t === CATALYST) wild += 1;
    else counts[t] = (counts[t] ?? 0) + 1;
  }
  for (const word of WORDS) {
    if (word.length < MIN_WORD || word.length > rack.length) continue;
    const need = {};
    let missing = 0;
    for (const ch of word.toUpperCase()) {
      need[ch] = (need[ch] ?? 0) + 1;
      if (need[ch] > (counts[ch] ?? 0)) missing += 1;
    }
    if (missing <= wild) return word;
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

/**
 * Deal a round's rack: one seed word's letters (kept intact, so the round's
 * Secret Recipe is always spellable from the opening rack), topped up with
 * filler letters to 7 tiles, one tile swapped for the wild ★ catalyst.
 */
export function dealRack(random) {
  for (let tries = 0; tries < 40; tries++) {
    const seed = SEED_WORDS[Math.floor(random() * SEED_WORDS.length)];
    const seedLetters = seed.toUpperCase().split('');
    const fillers = [];
    while (seedLetters.length + fillers.length < RACK_SIZE) {
      fillers.push(FILLERS[Math.floor(random() * FILLERS.length)]);
    }
    const rack = shuffled([...seedLetters], random);
    rack.push(...fillers);
    if (fillers.length > 0) {
      rack[seedLetters.length + Math.floor(random() * fillers.length)] = CATALYST;
    } else {
      rack[Math.floor(random() * rack.length)] = CATALYST;
    }
    const dealt = shuffled(rack, random);
    if (canBrew(dealt)) return { rack: dealt, seed: seed.toUpperCase() };
  }
  const rack = shuffled('LETTER'.split(''), random);
  rack[0] = CATALYST;
  return { rack, seed: 'LETTER' };
}

/** A fresh rack: one seed word's letters, shuffled, topped up to 7 tiles. */
export function freshRack(random) {
  return dealRack(random).rack;
}

function makeSecret(seed) {
  return {
    word: seed,
    clue: RIDDLES[seed.toLowerCase()] ?? 'Brew the round’s hidden word',
    revealed: 0,
    solved: false,
  };
}

/** Best word in the book matching a pattern where ★ stands for any letter. */
export function bestWildcardMatch(pattern) {
  let best = null;
  let bestScore = -1;
  for (const w of WORDS) {
    const word = w.toUpperCase();
    if (word.length !== pattern.length) continue;
    let ok = true;
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i] !== CATALYST && pattern[i] !== word[i]) { ok = false; break; }
    }
    if (!ok) continue;
    const pts = [...word].reduce((s, ch) => s + letterPoints(ch), 0) + (word.length - MIN_WORD + 1) * 2;
    if (pts > bestScore || (pts === bestScore && (best === null || word < best))) {
      best = word;
      bestScore = pts;
    }
  }
  return best;
}

export function createGame(random) {
  const first = dealRack(random);
  const state = {
    screen: 'title', // title | play | end
    round: 1,
    timeLeft: ROUND_SECONDS,
    score: 0,
    rack: first.rack,
    picked: [], // indexes into rack, in order
    brewed: [], // {word, points, chain, catalyst?, secret?, staked?, distilled?}
    lastWord: '',
    chain: 0,
    potion: 0,
    message: '',
    messageKind: '',
    bestWord: null,
    roundsDone: 0,
    secret: makeSecret(first.seed),
    secretsSolved: 0,
    pendingDistill: null, // {word, points, entry}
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

  /** Brew the picked word. Returns {ok, points, reason, ...}. */
  function brew() {
    const pickedLetters = state.picked.map((i) => state.rack[i]);
    const hasCatalyst = pickedLetters.includes(CATALYST);
    let word = pickedLetters.join('');
    if (word.length < MIN_WORD) {
      state.message = `Too short — brew at least ${MIN_WORD} letters.`;
      state.messageKind = 'bad';
      return { ok: false, reason: 'short' };
    }
    if (hasCatalyst) {
      const matched = bestWildcardMatch(word);
      if (!matched) {
        state.message = `"${word}" — no word fits that pattern, the ★ can't save it. Try another brew.`;
        state.messageKind = 'bad';
        return { ok: false, reason: 'nomatch' };
      }
      word = matched;
    } else if (!WORDS.has(word.toLowerCase())) {
      state.message = `"${word}" is not in the wordbook — try another brew.`;
      state.messageKind = 'bad';
      return { ok: false, reason: 'unknown' };
    }
    let points = [...word].reduce((s, ch) => s + letterPoints(ch), 0);
    points += (word.length - MIN_WORD + 1) * 2; // length bonus
    // A catalyst brew earns no chain and leaves no chain for the next word.
    const shares = !hasCatalyst && state.lastWord && [...word].some((ch) => state.lastWord.includes(ch));
    let chainBonus = 0;
    if (hasCatalyst) {
      state.chain = 0;
    } else if (shares) {
      state.chain += 1;
      chainBonus = 5 * state.chain;
      points += chainBonus;
    } else {
      state.chain = 0;
    }
    // Settle a running distill bet: this brew must chain to double the stake.
    let distillResult = null;
    if (state.pendingDistill) {
      const bet = state.pendingDistill;
      if (shares) {
        state.score += bet.points * DISTILL_MULTIPLIER;
        bet.entry.distilled = 'won';
        distillResult = { won: true, points: bet.points * DISTILL_MULTIPLIER, word: bet.word };
      } else {
        bet.entry.distilled = 'lost';
        distillResult = { won: false, points: bet.points, word: bet.word };
      }
      state.pendingDistill = null;
    }
    state.score += points;
    const entry = { word, points, chain: state.chain, catalyst: hasCatalyst };
    state.brewed.push(entry);
    if (!state.bestWord || points > state.bestWord.points) state.bestWord = { word, points };
    state.lastWord = hasCatalyst ? '' : word;
    // Secret Recipe: brewing the riddle word pays +40; any other brew reveals a letter.
    let secretSolved = false;
    if (!state.secret.solved && word === state.secret.word) {
      state.secret.solved = true;
      secretSolved = true;
      state.secretsSolved += 1;
      state.score += SECRET_BONUS;
      entry.secret = true;
    } else if (!state.secret.solved) {
      state.secret.revealed = Math.min(state.secret.word.length, state.secret.revealed + 1);
    }
    // Potion: catalyst brews fill nothing.
    let golden = false;
    if (!hasCatalyst) {
      state.potion += word.length;
      if (state.potion >= POTION_TARGET) {
        state.potion -= POTION_TARGET;
        state.score += GOLDEN_BONUS;
        golden = true;
      }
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
    const parts = [];
    if (distillResult?.won) parts.push(`Distilled! "${distillResult.word}" doubled for +${distillResult.points}.`);
    else if (distillResult) parts.push(`Distill failed — the ${distillResult.points} pt stake on "${distillResult.word}" is lost.`);
    parts.push(golden
      ? `Golden Potion! "${word}" brewed for ${points} + ${GOLDEN_BONUS} bonus.`
      : hasCatalyst
        ? `Catalyst brew! "${word}" brewed for ${points} points — no chain, no potion.`
        : shares
          ? `Chain x${state.chain}! "${word}" brewed for ${points} points.`
          : `"${word}" brewed for ${points} points.`);
    if (secretSolved) parts.push(`Secret Recipe solved — +${SECRET_BONUS}!`);
    state.message = parts.join(' ');
    state.messageKind = distillResult && !distillResult.won ? 'bad' : 'good';
    return { ok: true, points, chainBonus, golden, secret: secretSolved, secretBonus: secretSolved ? SECRET_BONUS : 0, catalyst: hasCatalyst, distilled: distillResult };
  }

  /**
   * Distill the most recent brew: stake its points. The next brewed word
   * must chain off it — if it does, the stake pays back double; if not,
   * the stake is lost. Catalyst brews can't be distilled: they leave no chain.
   */
  function distill() {
    if (state.screen !== 'play') return { ok: false, reason: 'not-playing' };
    if (state.pendingDistill) {
      state.message = 'A distill bet is already running — brew the next word to settle it.';
      state.messageKind = 'bad';
      return { ok: false, reason: 'pending' };
    }
    const last = state.brewed[state.brewed.length - 1];
    if (!last || last.staked) {
      state.message = 'Brew a word first, then distill it.';
      state.messageKind = 'bad';
      return { ok: false, reason: 'none' };
    }
    if (last.catalyst) {
      state.message = 'A catalyst brew can’t be distilled — it leaves no chain to bet on.';
      state.messageKind = 'bad';
      return { ok: false, reason: 'catalyst' };
    }
    state.score -= last.points;
    last.staked = true;
    state.pendingDistill = { word: last.word, points: last.points, entry: last };
    state.message = `Distilled "${last.word}" — ${last.points} pts at stake. The next word must chain to double it.`;
    state.messageKind = '';
    return { ok: true, points: last.points, word: last.word };
  }

  function dealNewRound() {
    const dealt = dealRack(random);
    state.rack = dealt.rack;
    state.secret = makeSecret(dealt.seed);
    state.picked = [];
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
    state.secretsSolved = 0;
    state.pendingDistill = null;
    dealNewRound();
    state.message = 'Brew your first word — click tiles or type letters.';
    state.messageKind = '';
  }

  function tick(dt) {
    if (state.screen !== 'play') return;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      // A running distill bet is forfeited when the round ends.
      if (state.pendingDistill) {
        state.pendingDistill.entry.distilled = 'lost';
        state.pendingDistill = null;
      }
      state.roundsDone += 1;
      if (state.round >= ROUNDS) {
        state.screen = 'end';
        state.timeLeft = 0;
      } else {
        state.round += 1;
        state.timeLeft = ROUND_SECONDS;
        dealNewRound();
        state.message = `Round ${state.round} — a fresh rack and a new Secret Recipe. Keep brewing!`;
        state.messageKind = '';
      }
    }
  }

  return { state, currentWord, pick, unpickLast, clearPicked, brew, distill, start, tick, freshRack: () => freshRack(random) };
}
