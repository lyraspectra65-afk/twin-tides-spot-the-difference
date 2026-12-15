// Twin Tides — game state, input and flow.
// States: 'menu' (start card over a live picture), 'playing', 'paused',
// 'levelClear', 'gameOver', 'won'. The pictures keep animating behind cards.
import { LEVELS, buildScene, buildDifferences, twinObjects, W, H } from './levels.js';
import { drawPicture } from './scene.js';
import { sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvasA = $('canvas-a'), canvasB = $('canvas-b');
const ctxA = canvasA.getContext('2d'), ctxB = canvasB.getContext('2d');

const state = {
  mode: 'menu',
  levelIndex: 0,
  level: null, objects: [], twin: [], diffs: [],
  found: new Set(), marks: [],
  score: 0, levelStartScore: 0, combo: 1, bestCombo: 1,
  mistakes: 0, hintsLeft: 0, hintsUsedTotal: 0,
  timeLeft: 0, lastTickSecond: -1,
  cursor: { side: 'a', x: W / 2, y: H / 2, visible: false },
  fxA: {}, fxB: {},
  startedAt: 0, totalFound: 0,
};

function loadLevel(index, keepScore = true) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.objects = buildScene(state.level);
  state.diffs = buildDifferences(state.level, state.objects);
  state.twin = twinObjects(state.objects, state.diffs);
  state.found = new Set();
  state.marks = [];
  state.combo = 1;
  state.mistakes = 0;
  state.hintsLeft = state.level.hints;
  state.timeLeft = state.level.seconds;
  state.lastTickSecond = -1;
  state.fxA = {}; state.fxB = {};
  if (!keepScore) { state.score = 0; state.totalFound = 0; state.bestCombo = 1; state.hintsUsedTotal = 0; }
  state.levelStartScore = state.score;
  syncHud();
}

function remaining() { return state.diffs.length - state.found.size; }
function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function syncHud() {
  $('level-name').textContent = state.level.name;
  $('remaining').textContent = remaining();
  $('remaining-of').textContent = `/ ${state.diffs.length}`;
  $('timer').textContent = fmtTime(state.timeLeft);
  $('timer').classList.toggle('low', state.timeLeft <= 20 && state.mode === 'playing');
  const fill = $('time-fill');
  fill.style.width = `${Math.max(0, Math.min(100, state.timeLeft / state.level.seconds * 100))}%`;
  fill.classList.toggle('low', state.timeLeft <= 20);
  $('score').textContent = state.score.toLocaleString('en-US');
  $('combo').textContent = state.combo > 1 ? `combo ×${state.combo} — keep it alive!` : 'combo ×1';
  $('hints-left').textContent = state.hintsLeft;
  $('btn-hint').disabled = state.mode !== 'playing' || state.hintsLeft <= 0;
  $('btn-pause').textContent = state.mode === 'paused' ? 'Resume' : 'Pause';
  $('progress-label').textContent = `Level ${state.levelIndex + 1} of ${LEVELS.length} — ${state.level.name}`;
  $('mistakes-label').textContent = `Mistakes ${state.mistakes} · wrong clicks cost 5 seconds`;
  $('found-dots').innerHTML = state.diffs.map((d) =>
    `<i class="${state.found.has(d.id) ? 'on' : ''}"></i>`).join('');
  $('level-pips').innerHTML = LEVELS.map((_, i) =>
    `<i class="${i < state.levelIndex ? 'done' : i === state.levelIndex ? 'now' : ''}"></i>`).join('');
}

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
}

function scorePop(points, side, x, y) {
  const stage = $('stage').getBoundingClientRect();
  const canvas = (side === 'a' ? canvasA : canvasB).getBoundingClientRect();
  const el = $('score-pop');
  el.textContent = `+${points}`;
  el.style.left = `${canvas.left - stage.left + x / W * canvas.width}px`;
  el.style.top = `${canvas.top - stage.top + y / H * canvas.height - 12}px`;
  el.classList.remove('show');
  void el.offsetWidth; // restart the animation
  el.classList.add('show');
}

// ---------- overlay cards ----------
function showCard({ kicker, title, text, stats = [], buttons = [] }) {
  $('overlay-kicker').textContent = kicker;
  $('overlay-title').textContent = title;
  $('overlay-text').textContent = text;
  $('overlay-stats').innerHTML = stats.map(([v, l]) =>
    `<div class="stat-chip"><b>${v}</b><span>${l}</span></div>`).join('');
  const box = $('overlay-buttons');
  box.innerHTML = '';
  buttons.forEach(({ label, primary, onClick }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (primary) b.className = 'primary';
    b.addEventListener('click', () => { sound.unlock(); sound.click(); onClick(); });
    box.appendChild(b);
  });
  $('overlay').hidden = false;
  box.querySelector('button.primary, button')?.focus();
}
function hideCard() { $('overlay').hidden = true; }

function showMenu() {
  state.mode = 'menu';
  showCard({
    kicker: 'Twin Tides · spot the difference',
    title: 'Two pictures. One liar.',
    text: 'Picture B looks like Picture A — except a few things quietly changed. ' +
      'Click each difference on either picture before the clock runs out. ' +
      'Chain finds for combo points, spend hints wisely, and mind the 5-second cost of a wrong click. ' +
      'Six scenes, rising from 5 differences to 10.',
    stats: [[LEVELS.length, 'scenes'], ['5 → 10', 'differences'], ['2:30+', 'per scene']],
    buttons: [{ label: 'Start spotting', primary: true, onClick: () => startRun() }],
  });
  syncHud();
}

function startRun() {
  loadLevel(0, false);
  state.mode = 'playing';
  state.startedAt = performance.now();
  hideCard();
  toast(`${state.level.name} — find ${state.diffs.length} differences!`);
  syncHud();
}

function levelClear() {
  const timeBonus = Math.round(state.timeLeft) * 10;
  const noMistakeBonus = state.mistakes === 0 ? 250 : 0;
  state.score += timeBonus + noMistakeBonus;
  const last = state.levelIndex === LEVELS.length - 1;
  state.mode = last ? 'won' : 'levelClear';
  if (last) sound.win(); else sound.levelClear();
  const recap = state.diffs.map((d) => d.label).join(' · ');
  if (last) {
    showCard({
      kicker: 'Festival Finale cleared',
      title: 'You caught every lie. 🏆',
      text: `All six scenes solved. Final scene changes: ${recap}.`,
      stats: [[state.score.toLocaleString('en-US'), 'final score'],
              [`×${state.bestCombo}`, 'best combo'],
              [state.hintsUsedTotal, 'hints used']],
      buttons: [{ label: 'Play again', primary: true, onClick: startRun }],
    });
  } else {
    showCard({
      kicker: `${state.level.name} cleared`,
      title: state.mistakes === 0 ? 'Flawless eyes!' : 'Scene solved!',
      text: `The changes were: ${recap}. Next: ${LEVELS[state.levelIndex + 1].name} — ${LEVELS[state.levelIndex + 1].blurb}`,
      stats: [[`+${timeBonus}`, 'time bonus'],
              [noMistakeBonus ? `+${noMistakeBonus}` : '—', 'no-mistake bonus'],
              [state.score.toLocaleString('en-US'), 'score']],
      buttons: [
        { label: `Next scene: ${LEVELS[state.levelIndex + 1].name}`, primary: true,
          onClick: () => { loadLevel(state.levelIndex + 1); state.mode = 'playing'; hideCard();
            toast(`${state.level.name} — find ${state.diffs.length}!`); syncHud(); } },
        { label: 'Replay scene', onClick: () => restartLevel() },
      ],
    });
  }
  syncHud();
}

function gameOver() {
  state.mode = 'gameOver';
  sound.gameOver();
  showCard({
    kicker: `${state.level.name} · time up`,
    title: `${remaining()} still hiding…`,
    text: `You found ${state.found.size} of ${state.diffs.length}. ` +
      'The unfound changes pulse on both pictures — study them, then run it back. ' +
      'Hints reset every scene, so spend them before the last 20 seconds.',
    stats: [[`${state.found.size}/${state.diffs.length}`, 'found'],
            [state.score.toLocaleString('en-US'), 'score'],
            [state.mistakes, 'mistakes']],
    buttons: [
      { label: 'Retry scene', primary: true, onClick: () => restartLevel() },
      { label: 'Back to start', onClick: () => { loadLevel(0, false); showMenu(); } },
    ],
  });
  // Pulse the ones that got away.
  const now = performance.now();
  const missed = state.diffs.filter((d) => !state.found.has(d.id));
  missed.forEach((d, i) => setTimeout(() => {
    state.fxA.hint = { x: d.x, y: d.y, at: performance.now() };
    state.fxB.hint = { x: d.x, y: d.y, at: performance.now() };
  }, i * 650));
  void now;
  syncHud();
}

function restartLevel() {
  state.score = state.levelStartScore;
  loadLevel(state.levelIndex);
  state.mode = 'playing';
  hideCard();
  toast(`${state.level.name} — fresh eyes, ${state.diffs.length} to find.`);
  syncHud();
}

function togglePause(force) {
  if (state.mode === 'playing' || force === true) {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    showCard({
      kicker: 'Paused',
      title: 'Clock stopped.',
      text: `${remaining()} differences still hiding in ${state.level.name}. ` +
        'The pictures are dimmed while paused — no free studying!',
      stats: [[fmtTime(state.timeLeft), 'time left'], [state.score.toLocaleString('en-US'), 'score']],
      buttons: [
        { label: 'Resume', primary: true, onClick: () => togglePause(false) },
        { label: 'Restart scene', onClick: () => restartLevel() },
      ],
    });
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    hideCard();
  }
  syncHud();
}

// ---------- core action: mark a point on either picture ----------
function mark(side, x, y) {
  if (state.mode !== 'playing') return;
  const fx = side === 'a' ? state.fxA : state.fxB;
  // Nearest unfound difference within its radius wins (forgiving targets).
  let best = null, bestDist = Infinity;
  for (const d of state.diffs) {
    if (state.found.has(d.id)) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.radius && dist < bestDist) { best = d; bestDist = dist; }
  }
  if (best) {
    state.found.add(best.id);
    state.totalFound++;
    const points = 100 * state.combo;
    state.score += points;
    state.marks.push({ x: best.x, y: best.y, radius: Math.max(24, best.radius * 0.82), at: performance.now() });
    sound.found(state.combo);
    scorePop(points, side, best.x, best.y);
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.combo = Math.min(8, state.combo + 1);
    toast(remaining() === 0 ? 'That was the last one!' :
      `Found — ${best.label}. ${remaining()} to go.`);
    syncHud();
    if (remaining() === 0) setTimeout(levelClear, 650);
  } else {
    // Clicking an already-found ring is free; anything else costs time.
    const already = state.marks.some((m) => Math.hypot(m.x - x, m.y - y) <= m.radius + 6);
    if (already) { toast('Already marked — that one is yours.'); return; }
    state.mistakes++;
    state.combo = 1;
    state.timeLeft = Math.max(0, state.timeLeft - 5);
    fx.wrong = { x, y, at: performance.now() };
    sound.wrong();
    const panel = side === 'a' ? $('panel-a') : $('panel-b');
    panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
    toast('Nothing changed there. −5 seconds.');
    syncHud();
    if (state.timeLeft <= 0) gameOver();
  }
}

function useHint() {
  if (state.mode !== 'playing' || state.hintsLeft <= 0) return;
  const left = state.diffs.filter((d) => !state.found.has(d.id));
  if (!left.length) return;
  const d = left[Math.floor(Math.random() * left.length)];
  state.hintsLeft--;
  state.hintsUsedTotal++;
  state.combo = 1;
  const at = performance.now();
  state.fxA.hint = { x: d.x, y: d.y, at };
  state.fxB.hint = { x: d.x, y: d.y, at };
  sound.hint();
  toast('Hint: watch the golden pulse…');
  syncHud();
}

// ---------- input ----------
function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
for (const [canvas, side] of [[canvasA, 'a'], [canvasB, 'b']]) {
  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    const p = canvasPoint(canvas, e);
    state.cursor = { side, x: p.x, y: p.y, visible: false };
    mark(side, p.x, p.y);
  });
  canvas.addEventListener('focus', () => {
    state.cursor.side = side;
    state.cursor.visible = true;
  });
}

document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (key === 'm') { toggleMute(); return; }
  if (key === 'p' || key === 'escape') { togglePause(); return; }
  if (state.mode === 'menu' && (key === 'enter' || key === ' ')) { startRun(); return; }
  if (state.mode !== 'playing') return;
  const step = e.shiftKey ? 34 : 15;
  const c = state.cursor;
  if (key.startsWith('arrow')) {
    c.visible = true;
    if (key === 'arrowleft') c.x -= step;
    if (key === 'arrowright') c.x += step;
    if (key === 'arrowup') c.y -= step;
    if (key === 'arrowdown') c.y += step;
    // Crossing an edge hops the ring to the other picture.
    if (c.x < 0 && c.side === 'b') { c.side = 'a'; c.x = W - 8; }
    if (c.x > W && c.side === 'a') { c.side = 'b'; c.x = 8; }
    c.x = Math.max(4, Math.min(W - 4, c.x));
    c.y = Math.max(4, Math.min(H - 4, c.y));
    (c.side === 'a' ? canvasA : canvasB).focus({ preventScroll: true });
  } else if (key === 'enter' || key === ' ') {
    sound.unlock();
    mark(c.side, c.x, c.y);
  } else if (key === 'h') useHint();
  else if (key === 'r') restartLevel();
  else if (key === 'tab') { /* let focus move naturally between pictures */ }
});

function toggleMute() {
  const muted = sound.toggleMute();
  $('btn-mute').textContent = muted ? 'Sound off' : 'Sound on';
  $('btn-mute').setAttribute('aria-pressed', String(muted));
}
$('btn-hint').addEventListener('click', () => { sound.unlock(); useHint(); });
$('btn-pause').addEventListener('click', () => togglePause());
$('btn-restart').addEventListener('click', () => { if (state.mode !== 'menu') restartLevel(); });
$('btn-mute').addEventListener('click', toggleMute);

// ---------- main loop ----------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.mode === 'playing') {
    state.timeLeft -= dt;
    const whole = Math.ceil(state.timeLeft);
    if (whole !== state.lastTickSecond) {
      state.lastTickSecond = whole;
      if (whole <= 10 && whole > 0) sound.tick();
      syncHud();
    }
    if (state.timeLeft <= 0) { state.timeLeft = 0; syncHud(); gameOver(); }
  }
  const dim = state.mode === 'paused';
  const cursorFx = (side) => state.cursor.visible && state.cursor.side === side && state.mode === 'playing'
    ? { x: state.cursor.x, y: state.cursor.y } : null;
  drawPicture(ctxA, state.level, state.objects, state.marks,
    { ...state.fxA, cursor: cursorFx('a'), dim }, now);
  drawPicture(ctxB, state.level, state.twin, state.marks,
    { ...state.fxB, cursor: cursorFx('b'), dim }, now);
  requestAnimationFrame(frame);
}

loadLevel(0, false);
showMenu();
requestAnimationFrame(frame);

// Playtest hook: lets automated checks drive the real game (same code paths
// as clicks) and read state, without any test-only rendering.
window.__twinTides = {
  state: () => ({
    mode: state.mode, level: state.levelIndex + 1, levelName: state.level.name,
    remaining: remaining(), total: state.diffs.length, found: state.found.size,
    score: state.score, combo: state.combo, mistakes: state.mistakes,
    hintsLeft: state.hintsLeft, timeLeft: Math.round(state.timeLeft),
  }),
  differences: () => state.diffs.map((d) => ({ id: d.id, type: d.type, label: d.label, x: d.x, y: d.y, found: state.found.has(d.id) })),
  start: () => startRun(),
  goToLevel: (n) => { loadLevel(Math.max(0, Math.min(LEVELS.length - 1, n - 1))); state.mode = 'playing'; hideCard(); syncHud(); },
  markAt: (side, x, y) => mark(side, x, y),
  hint: () => useHint(),
  pause: () => togglePause(),
};
