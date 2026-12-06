// The renderer: turns game state into the page the player sees.
// All text on screen is plain and readable at a glance: rules, controls,
// the current word, the score, the potion meter and the last brew's feedback.
import { LETTER_POINTS, MIN_WORD, POTION_TARGET, RANKS, ROUND_SECONDS, ROUNDS } from './config.js';

export function rankFor(score) {
  let rank = RANKS[0][1];
  for (const [min, name] of RANKS) if (score >= min) rank = name;
  return rank;
}

const flaskSvg = (stroke) => `<svg viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 3h5"/><path d="M10.5 3v4.8L5.9 16a2.8 2.8 0 0 0 2.5 4.2h7.2a2.8 2.8 0 0 0 2.5-4.2L13.5 7.8V3"/><path d="M8.5 14.5h7"/></svg>`;

/** Base points of a word before any chain bonus (display only; scoring lives in alchemy.js). */
function basePoints(word) {
  if (!word) return 0;
  const letters = [...word].reduce((s, ch) => s + (LETTER_POINTS[ch] ?? 1), 0);
  return word.length >= MIN_WORD ? letters + (word.length - MIN_WORD + 1) * 2 : letters;
}

export function createRenderer(root) {
  root.innerHTML = `
  <header class="top">
    <div class="brand-block">
      <div class="mark">${flaskSvg('#fff')}</div>
      <div>
        <div class="eyebrow">A word game · ${ROUNDS} rounds × ${ROUND_SECONDS} seconds</div>
        <div class="brand">Letter <span>Alchemy</span></div>
      </div>
    </div>
    <div class="stats">
      <div class="stat" id="statRound"><span class="k">Round</span><span class="v" id="round">1/${ROUNDS}</span></div>
      <div class="stat" id="statTime"><span class="k">Time</span><span class="v" id="time">${ROUND_SECONDS}s</span></div>
      <div class="stat score" id="statScore"><span class="k">Score</span><span class="v" id="score">0</span></div>
      <div class="stat"><span class="k">Best</span><span class="v" id="best">0</span></div>
    </div>
  </header>
  <div class="potion-wrap">
    <div class="flask-ic">${flaskSvg('#0071e3')}</div>
    <div class="meter">
      <div class="meter-top"><span class="meter-title">Potion</span><span class="pct" id="potionPct">0%</span></div>
      <div class="track"><div id="potion" class="fill"></div><i class="tick" style="left:25%"></i><i class="tick" style="left:50%"></i><i class="tick" style="left:75%"></i></div>
      <div class="meter-sub"><span id="potionLabel">0/${POTION_TARGET} — fill it for a +25 Golden Potion</span></div>
    </div>
    <span class="gold-chip">Golden +25</span>
  </div>
  <main class="board">
    <section class="cauldron">
      <div class="panel-head"><span class="label">Your word — click tiles or type</span><span id="chainBadge" class="chain-badge idle">No chain yet</span></div>
      <div class="word-tray">
        <div id="word" class="word empty">—</div>
        <div class="word-pts"><b id="wordPts">—</b><span id="wordPtsLabel">need 3+ letters</span></div>
      </div>
      <div id="rack" class="rack"></div>
      <div class="actions">
        <button id="brewBtn">Brew (Enter)</button>
        <button id="clearBtn">Clear (Esc)</button>
        <button id="howBtn">How to Play (?)</button>
      </div>
      <div id="message" class="message">Brew your first word — click tiles or type letters.</div>
    </section>
    <aside class="side">
      <div class="panel-head"><h2>Brewed words</h2><span class="count-pill" id="brewCount">0</span></div>
      <ol id="brewed" class="brewed"></ol>
      <div class="tip"><b>The twist — chains:</b> a word that shares a letter with the last brewed word starts a chain. Chain x2, x3… each adds +5, +10… Brew long words to fill the potion meter.</div>
    </aside>
  </main>
  <div id="overlay" class="overlay"></div>
  <p id="status" class="sr" role="status" aria-live="polite"></p>`;

  const el = (id) => root.querySelector(`#${id}`);
  const overlay = el('overlay');

  // The play loop redraws every animation frame, so DOM that carries an
  // animation is only rebuilt when its content actually changes — otherwise
  // each rebuild would restart the animation and it would never be seen.
  let lastRackKey = '';
  let lastBrewedKey = '';
  let lastMsgKey = '';
  let lastWord = '';
  let lastScore = -1;
  let lastRound = -1;
  let prevPicked = new Set();

  function bump(statEl) {
    statEl.classList.remove('bump');
    void statEl.offsetWidth;
    statEl.classList.add('bump');
  }

  function tile(letter, index, used, order, justPicked, onPick) {
    const b = document.createElement('button');
    b.className = 'tile' + (used ? ' used' : '') + (justPicked ? ' pop' : '');
    b.innerHTML = `${used ? `<span class="ord">${order}</span>` : ''}${letter}<span class="pts">${LETTER_POINTS[letter] ?? 1}</span>`;
    b.setAttribute('aria-pressed', used ? 'true' : 'false');
    b.setAttribute('aria-label', `letter ${letter}, ${LETTER_POINTS[letter] ?? 1} point${(LETTER_POINTS[letter] ?? 1) === 1 ? '' : 's'}${used ? `, selected, position ${order}` : ''}`);
    b.addEventListener('click', () => onPick(index));
    return b;
  }

  function draw(game, best, onPick, onBrew, onClear, onHow, onStart) {
    const s = game.state;
    const roundEl = el('round');
    const timeEl = el('time');
    const scoreEl = el('score');
    roundEl.textContent = `${Math.min(s.round, ROUNDS)}/${ROUNDS}`;
    timeEl.textContent = `${Math.max(0, Math.ceil(s.timeLeft))}s`;
    scoreEl.textContent = s.score;
    el('best').textContent = best;
    if (s.score !== lastScore) {
      if (lastScore >= 0) bump(el('statScore'));
      lastScore = s.score;
    }
    if (s.round !== lastRound) {
      if (lastRound >= 0) bump(el('statRound'));
      lastRound = s.round;
    }
    const lowTime = s.screen === 'play' && s.timeLeft <= 10;
    el('statTime').classList.toggle('low', lowTime);
    el('statTime').querySelector('.k').textContent = lowTime ? 'Time · Low' : 'Time';

    const pct = Math.min(100, (s.potion / POTION_TARGET) * 100);
    const fill = el('potion');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('near', pct >= 75);
    el('potionPct').textContent = `${Math.round(pct)}%`;
    el('potionLabel').textContent = `${s.potion}/${POTION_TARGET} — fill it for a +25 Golden Potion`;

    const badge = el('chainBadge');
    if (s.chain > 0) {
      badge.textContent = `Chain ×${s.chain}`;
      badge.classList.remove('idle');
    } else {
      badge.textContent = 'No chain yet';
      badge.classList.add('idle');
    }

    const word = game.currentWord();
    if (word !== lastWord) {
      const wordEl = el('word');
      wordEl.textContent = word || '—';
      wordEl.classList.toggle('empty', !word);
      wordEl.classList.remove('swap');
      void wordEl.offsetWidth;
      wordEl.classList.add('swap');
      lastWord = word;
    }
    el('wordPts').textContent = word.length >= MIN_WORD ? String(basePoints(word)) : '—';
    el('wordPtsLabel').textContent = word.length >= MIN_WORD ? 'base pts' : 'need 3+ letters';

    const rackKey = `${s.rack.join('')}|${s.picked.join(',')}`;
    if (rackKey !== lastRackKey) {
      const rackEl = el('rack');
      rackEl.replaceChildren();
      s.rack.forEach((letter, i) => {
        const used = s.picked.includes(i);
        rackEl.appendChild(tile(letter, i, used, used ? s.picked.indexOf(i) + 1 : 0, used && !prevPicked.has(i), onPick));
      });
      prevPicked = new Set(s.picked);
      lastRackKey = rackKey;
    }

    el('brewBtn').onclick = onBrew;
    el('clearBtn').onclick = onClear;
    el('howBtn').onclick = onHow;

    const msgKey = `${s.message}|${s.messageKind || ''}`;
    if (msgKey !== lastMsgKey) {
      const msg = el('message');
      msg.textContent = s.message;
      msg.className = 'message ' + (s.messageKind || '');
      msg.classList.remove('swap');
      void msg.offsetWidth;
      msg.classList.add('swap');
      lastMsgKey = msgKey;
    }

    const brewedKey = s.brewed.map((b) => `${b.word}:${b.points}:${b.chain}`).join('|');
    if (brewedKey !== lastBrewedKey) {
      const brewed = el('brewed');
      brewed.replaceChildren();
      if (s.brewed.length === 0) {
        const li = document.createElement('li');
        li.className = 'brewed-empty';
        li.textContent = 'Nothing brewed yet — your first word will appear here.';
        brewed.appendChild(li);
      } else {
        [...s.brewed].slice(-8).reverse().forEach((b, i) => {
          const li = document.createElement('li');
          li.className = 'brew-row' + (i === 0 ? ' fresh' : '');
          li.innerHTML = `<span class="rank">${s.brewed.length - i}</span><span class="w">${b.word}</span>${b.chain > 0 ? `<span class="chain-tag">chain ×${b.chain}</span>` : ''}<span class="p">+${b.points} pts</span>`;
          brewed.appendChild(li);
        });
      }
      el('brewCount').textContent = String(s.brewed.length);
      lastBrewedKey = brewedKey;
    }
    el('status').textContent = s.message;

    if (s.screen === 'title') {
      overlay.className = 'overlay show';
      overlay.innerHTML = `
        <div class="card">
          <div class="hero">${flaskSvg('#fff')}</div>
          <div class="eyebrow">A word game · ${ROUNDS} rounds × ${ROUND_SECONDS} seconds</div>
          <h1>Letter <span class="blue">Alchemy</span></h1>
          <p class="tag">Brew words from a rack of letters. Chain them. Fill the potion.</p>
          <div class="chips">
            <span class="chip"><b>Chain</b> +5, +10, +15…</span>
            <span class="chip"><b>Golden Potion</b> +25</span>
            <span class="chip"><b>Rank</b> up to Grand Alchemist</span>
          </div>
          <h2>How to Play</h2>
          <ol class="rules">
            <li><b>Pick letters</b> — click the tiles or type on your keyboard. Backspace removes the last letter.</li>
            <li><b>Brew a word</b> — 3 to 8 letters, in the wordbook. Press <b>Enter</b> or Brew.</li>
            <li><b>Chain it</b> — a word sharing a letter with the last brew starts a chain: +5, +10, +15…</li>
            <li><b>Fill the potion</b> — every brewed letter fills the meter. Full meter: +25 Golden Potion.</li>
            <li><b>3 rounds × 90 seconds.</b> Brewed tiles are replaced, so the rack never runs dry.</li>
          </ol>
          <p class="controls">Controls: mouse / keyboard — type letters, Enter to brew, Backspace to undo, Esc to clear, ? for help.</p>
          <button id="startBtn" class="big">Start Brewing</button>
          <p class="fine">Best score on this browser: ${best} · No install, no network — just this page.</p>
        </div>`;
      overlay.querySelector('#startBtn').addEventListener('click', onStart);
    } else if (s.screen === 'end') {
      overlay.className = 'overlay show';
      const words = s.brewed.length;
      overlay.innerHTML = `
        <div class="card">
          <div class="hero">${flaskSvg('#fff')}</div>
          <h1>The cauldron cools</h1>
          <p class="tag">Final score: <b>${s.score}</b> — <span class="rank-pill">${rankFor(s.score)}</span></p>
          <div class="result-grid">
            <div class="result-box"><div class="k">Final score</div><div class="v blue">${s.score}</div></div>
            <div class="result-box"><div class="k">Words brewed</div><div class="v">${words}</div></div>
            <div class="result-box"><div class="k">Best brew</div><div class="v">${s.bestWord ? s.bestWord.word : '—'}</div>${s.bestWord ? `<div class="sub">+${s.bestWord.points} pts</div>` : ''}</div>
          </div>
          <p class="controls">Beat your best? Brew again and chain longer words.</p>
          <button id="startBtn" class="big">Brew Again</button>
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
        <h1>How to Play</h1>
        <ol class="rules">
          <li><b>Pick letters</b> — click the tiles or type. Backspace removes the last letter.</li>
          <li><b>Brew</b> — 3–8 letters in the wordbook, Enter to brew.</li>
          <li><b>Chain</b> — share a letter with the last brew for +5, +10, +15…</li>
          <li><b>Potion</b> — brewed letters fill the meter; a full meter is +25.</li>
          <li><b>3 rounds × 90 seconds.</b> Used tiles are replaced.</li>
        </ol>
        <button id="closeBtn" class="big secondary">Back to the Cauldron</button>
      </div>`;
    overlay.querySelector('#closeBtn').addEventListener('click', onClose);
  }

  return { draw, showHow };
}
