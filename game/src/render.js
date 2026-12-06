// The renderer: turns game state into the page the player sees.
// All text on screen is plain and readable at a glance: rules, controls,
// the current word, the score, the potion meter and the last brew's feedback.
import { LETTER_POINTS, POTION_TARGET, RANKS, ROUND_SECONDS, ROUNDS } from './config.js';

export function rankFor(score) {
  let rank = RANKS[0][1];
  for (const [min, name] of RANKS) if (score >= min) rank = name;
  return rank;
}

export function createRenderer(root) {
  root.innerHTML = `
  <header class="top">
    <div class="brand">⚗️ LETTER ALCHEMY</div>
    <div class="stats">
      <span>Round <b id="round">1/${ROUNDS}</b></span>
      <span>⏱ <b id="time">${ROUND_SECONDS}s</b></span>
      <span>Score <b id="score">0</b></span>
      <span>Best <b id="best">0</b></span>
    </div>
  </header>
  <div class="meter"><div id="potion" class="fill"></div><span id="potionLabel">Potion 0/${POTION_TARGET} — fill it for a +25 Golden Potion</span></div>
  <main class="board">
    <section class="cauldron">
      <div class="label">Your word — click tiles or type</div>
      <div id="word" class="word">—</div>
      <div id="rack" class="rack"></div>
      <div class="actions">
        <button id="brewBtn">⚗️ Brew (Enter)</button>
        <button id="clearBtn">Clear (Esc)</button>
        <button id="howBtn">How to play (?)</button>
      </div>
      <div id="message" class="message">Brew your first word — click tiles or type letters.</div>
    </section>
    <aside class="side">
      <h2>🧪 Brewed words</h2>
      <ol id="brewed" class="brewed"><li class="empty">Nothing brewed yet.</li></ol>
      <div class="tip"><b>The twist — chains:</b> a word that shares a letter with the last brewed word starts a chain. Chain x2, x3… each adds +5, +10… Brew long words to fill the potion meter.</div>
    </aside>
  </main>
  <div id="overlay" class="overlay"></div>
  <p id="status" class="sr" role="status" aria-live="polite"></p>`;

  const el = (id) => root.querySelector(`#${id}`);
  const overlay = el('overlay');

  function tile(letter, index, used, onPick) {
    const b = document.createElement('button');
    b.className = 'tile' + (used ? ' used' : '');
    b.textContent = letter;
    b.innerHTML = `${letter}<span class="pts">${LETTER_POINTS[letter] ?? 1}</span>`;
    b.setAttribute('aria-label', `letter ${letter}`);
    b.addEventListener('click', () => onPick(index));
    return b;
  }

  function draw(game, best, onPick, onBrew, onClear, onHow, onStart) {
    const s = game.state;
    el('round').textContent = `${Math.min(s.round, ROUNDS)}/${ROUNDS}`;
    el('time').textContent = `${Math.max(0, Math.ceil(s.timeLeft))}s`;
    el('score').textContent = s.score;
    el('best').textContent = best;
    el('potion').style.width = `${Math.min(100, (s.potion / POTION_TARGET) * 100)}%`;
    el('potionLabel').textContent = `Potion ${s.potion}/${POTION_TARGET} — fill it for a +25 Golden Potion`;
    el('word').textContent = game.currentWord() || '—';
    const rackEl = el('rack');
    rackEl.replaceChildren();
    s.rack.forEach((letter, i) => rackEl.appendChild(tile(letter, i, s.picked.includes(i), onPick)));
    el('brewBtn').onclick = onBrew;
    el('clearBtn').onclick = onClear;
    el('howBtn').onclick = onHow;
    const msg = el('message');
    msg.textContent = s.message;
    msg.className = 'message ' + (s.messageKind || '');
    const brewed = el('brewed');
    brewed.replaceChildren();
    if (s.brewed.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Nothing brewed yet.';
      brewed.appendChild(li);
    } else {
      for (const b of [...s.brewed].slice(-8).reverse()) {
        const li = document.createElement('li');
        li.textContent = `${b.word} — ${b.points} pts${b.chain > 0 ? ` (chain x${b.chain})` : ''}`;
        brewed.appendChild(li);
      }
    }
    el('status').textContent = s.message;

    if (s.screen === 'title') {
      overlay.className = 'overlay show';
      overlay.innerHTML = `
        <div class="card">
          <h1>⚗️ Letter Alchemy</h1>
          <p class="tag">Brew words from a rack of letters. Chain them. Fill the potion.</p>
          <h2>How to play</h2>
          <ol class="rules">
            <li><b>Pick letters</b> — click the tiles or type on your keyboard. Backspace removes the last letter.</li>
            <li><b>Brew a word</b> — 3 to 8 letters, in the wordbook. Press <b>Enter</b> or Brew.</li>
            <li><b>Chain it</b> — a word sharing a letter with the last brew starts a chain: +5, +10, +15…</li>
            <li><b>Fill the potion</b> — every brewed letter fills the meter. Full meter: +25 Golden Potion.</li>
            <li><b>3 rounds × 90 seconds.</b> Brewed tiles are replaced, so the rack never runs dry.</li>
          </ol>
          <p class="controls">Controls: mouse / keyboard — type letters, Enter to brew, Backspace to undo, Esc to clear, ? for help.</p>
          <button id="startBtn" class="big">▶ Start brewing</button>
          <p class="fine">Best score on this browser: ${best} · No install, no network — just this page.</p>
        </div>`;
      overlay.querySelector('#startBtn').addEventListener('click', onStart);
    } else if (s.screen === 'end') {
      overlay.className = 'overlay show';
      const words = s.brewed.length;
      overlay.innerHTML = `
        <div class="card">
          <h1>🏆 The cauldron cools</h1>
          <p class="tag">Final score: <b>${s.score}</b> — ${rankFor(s.score)}</p>
          <p>Words brewed: <b>${words}</b> · Best brew: <b>${s.bestWord ? `${s.bestWord.word} (+${s.bestWord.points})` : '—'}</b></p>
          <p class="controls">Beat your best? Brew again and chain longer words.</p>
          <button id="startBtn" class="big">↻ Brew again</button>
          <p class="fine">Best score on this browser: ${best}</p>
        </div>`;
      overlay.querySelector('#startBtn').addEventListener('click', onStart);
    } else {
      overlay.className = 'overlay';
      overlay.innerHTML = '';
    }
  }

  function showHow(onClose) {
    overlay.className = 'overlay show';
    overlay.innerHTML = `
      <div class="card">
        <h1>How to play</h1>
        <ol class="rules">
          <li><b>Pick letters</b> — click tiles or type. Backspace removes the last letter.</li>
          <li><b>Brew</b> — 3–8 letters in the wordbook, Enter to brew.</li>
          <li><b>Chain</b> — share a letter with the last brew for +5, +10, +15…</li>
          <li><b>Potion</b> — brewed letters fill the meter; a full meter is +25.</li>
          <li><b>3 rounds × 90 seconds.</b> Used tiles are replaced.</li>
        </ol>
        <button id="closeBtn" class="big">Back to the cauldron</button>
      </div>`;
    overlay.querySelector('#closeBtn').addEventListener('click', onClose);
  }

  return { draw, showHow };
}
