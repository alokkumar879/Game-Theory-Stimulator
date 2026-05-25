/**
 * app.js — Game Theory Simulator Frontend Logic
 * All API calls go to http://localhost:3000/api/...
 */

const API = 'http://localhost:3000/api';

// ── State ─────────────────────────────────────────────────────────────────────
const state = {
  play: { piles: [], playerName: 'Player', turn: 'player', active: false }
};

// ── Utilities ─────────────────────────────────────────────────────────────────

function $(id) { return document.getElementById(id); }

function showToast(msg, duration = 2800) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), duration);
}

function spinner(html = '') {
  return html || `<div class="spinner-overlay"><div class="spinner"></div><span>Computing…</span></div>`;
}

async function api(endpoint, body = null) {
  const opts = body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { method: 'GET' };
  const res = await fetch(API + endpoint, opts);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── Splash ────────────────────────────────────────────────────────────────────

(function runSplash() {
  const fill   = $('splashFill');
  const status = $('splashStatus');
  const msgs   = ['Initializing engine…', 'Loading algorithms…', 'Building Grundy tables…', 'Ready!'];
  let pct = 0, step = 0;
  const iv = setInterval(() => {
    pct += 2;
    fill.style.width = pct + '%';
    if (pct % 25 === 0 && step < msgs.length) status.textContent = msgs[step++];
    if (pct >= 100) {
      clearInterval(iv);
      setTimeout(() => {
        $('splash').classList.add('fade-out');
        setTimeout(() => { $('splash').style.display = 'none'; $('app').classList.remove('hidden'); }, 600);
      }, 300);
    }
  }, 20);
})();

// ── Navigation ────────────────────────────────────────────────────────────────

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pg = $('page-' + page);
  const nv = $('nav-' + page);
  if (pg) pg.classList.add('active');
  if (nv) nv.classList.add('active');
  $('sidebar').classList.remove('open');
  if (page === 'leaderboard') loadLeaderboard();
}

document.querySelectorAll('.nav-item').forEach(el => {
  el.addEventListener('click', () => navigate(el.dataset.page));
});
document.querySelectorAll('.card').forEach(el => {
  el.addEventListener('click', () => navigate(el.dataset.page));
});
$('menuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));

// ── Pile Input Builder ────────────────────────────────────────────────────────

function buildPileInputs(containerId, count, prefix, defaultVal = 3) {
  const c = $(containerId);
  c.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const g = document.createElement('div');
    g.className = 'pile-input-group';
    g.innerHTML = `<label>Pile ${i}</label><input id="${prefix}Pile${i}" type="number" min="0" value="${defaultVal}" />`;
    c.appendChild(g);
  }
}

function getPileValues(count, prefix) {
  return Array.from({ length: count }, (_, i) => parseInt($(prefix + 'Pile' + i)?.value) || 0);
}

function makeStepper(decId, incId, countId, containerId, prefix, min = 1, max = 8, defaultCount = 3) {
  let count = defaultCount;
  buildPileInputs(containerId, count, prefix);
  $(decId).addEventListener('click', () => {
    if (count <= min) return;
    count--;
    $(countId).textContent = count;
    buildPileInputs(containerId, count, prefix);
  });
  $(incId).addEventListener('click', () => {
    if (count >= max) return;
    count++;
    $(countId).textContent = count;
    buildPileInputs(containerId, count, prefix);
  });
  return () => count;
}

// ── NIM ANALYSIS ─────────────────────────────────────────────────────────────

const getNimCount = makeStepper('nimDecPiles', 'nimIncPiles', 'nimPileCount', 'nimPileInputs', 'nim');

$('nimAnalyzeBtn').addEventListener('click', async () => {
  const piles = getPileValues(getNimCount(), 'nim');
  const res = $('nimResult');
  res.innerHTML = spinner();
  res.classList.remove('hidden');
  try {
    const data = await api('/nim-analysis', { piles });
    $('nimSumVal').textContent = data.nimSum;
    const v = $('nimVerdict');
    v.textContent   = data.result === 'win' ? '✅ Winning Position' : '❌ Losing Position';
    v.className     = 'verdict ' + data.result;
    $('nimVerdictDesc').textContent = data.result === 'win'
      ? 'The current player has a guaranteed win with optimal play.'
      : 'The current player will lose with perfect play from the opponent.';
    res.innerHTML = '';
    res.appendChild(buildNimResultEl(data));
  } catch (e) {
    res.innerHTML = `<p style="color:var(--red)">Error: ${e.message}. Is the server running?</p>`;
  }
});

function buildNimResultEl(data) {
  const d = document.createElement('div');
  d.innerHTML = `
    <div class="nim-sum-display">
      <span class="result-label">NIM-SUM (XOR)</span>
      <span class="result-value" style="color:${data.result==='win'?'var(--green)':'var(--red)'}">${data.nimSum}</span>
    </div>
    <div class="verdict ${data.result}">${data.result === 'win' ? '✅ Winning Position' : '❌ Losing Position'}</div>
    <div class="verdict-desc">${data.result === 'win'
      ? 'The current player has a guaranteed win with optimal play.'
      : 'The current player will lose with perfect play from the opponent.'}</div>`;
  return d;
}

// ── PLAY VS AI ────────────────────────────────────────────────────────────────

const getPlayCount = makeStepper('playDecPiles', 'playIncPiles', 'playPileCount', 'playPileInputs', 'play');

$('playStartBtn').addEventListener('click', () => {
  const piles = getPileValues(getPlayCount(), 'play');
  if (piles.every(p => p === 0)) { showToast('All piles are empty!'); return; }
  state.play.piles = piles;
  state.play.playerName = $('playerName').value.trim() || 'Player';
  state.play.turn = 'player';
  state.play.active = true;
  $('playSetup').classList.add('hidden');
  $('playBoard').classList.remove('hidden');
  renderBoard();
});

function renderBoard() {
  const { piles, turn } = state.play;
  const ti = $('turnIndicator');
  ti.textContent = turn === 'player' ? `⚔️ Your Turn` : '🤖 AI Thinking…';
  ti.className = 'turn-indicator' + (turn === 'ai' ? ' ai' : '');

  const disp = $('pilesDisplay');
  disp.innerHTML = '';
  piles.forEach((count, i) => {
    const col = document.createElement('div');
    col.className = 'pile-col';
    const stones = Array.from({ length: count }, () => `<div class="stone"></div>`).join('');
    col.innerHTML = `<div class="stones-col">${stones || '<span style="color:var(--text-muted);font-size:.8rem">Empty</span>'}</div>
      <div class="pile-col-label">Pile ${i}</div>
      <div class="pile-col-count">${count} 🪨</div>`;
    disp.appendChild(col);
  });

  $('moveControls').classList.toggle('hidden', turn === 'ai');
  $('gameMessage').classList.add('hidden');
}

$('makeMoveBtn').addEventListener('click', async () => {
  const pileIdx = parseInt($('movePile').value);
  const amount  = parseInt($('moveAmount').value);
  const msg = $('gameMessage');

  if (isNaN(pileIdx) || isNaN(amount)) {
    msg.textContent = 'Please enter valid numbers.';
    msg.className = 'game-msg error'; msg.classList.remove('hidden'); return;
  }

  try {
    const data = await api('/player-move', {
      piles: state.play.piles, pileIndex: pileIdx, amount,
      playerName: state.play.playerName
    });

    if (!data.valid) {
      msg.textContent = data.error || 'Invalid move!';
      msg.className = 'game-msg error'; msg.classList.remove('hidden'); return;
    }

    state.play.piles = data.piles;
    if (data.gameOver) { endGame('player'); return; }

    state.play.turn = 'ai';
    renderBoard();
    await doAiMove();

  } catch (e) {
    msg.textContent = 'Server error: ' + e.message;
    msg.className = 'game-msg error'; msg.classList.remove('hidden');
  }
});

async function doAiMove() {
  await new Promise(r => setTimeout(r, 800));
  try {
    const data = await api('/ai-move', { piles: state.play.piles });
    state.play.piles = data.piles;
    if (data.gameOver) { endGame('ai'); return; }
    state.play.turn = 'player';
    renderBoard();
  } catch (e) { showToast('AI move error: ' + e.message); }
}

function endGame(winner) {
  const playerWon = winner === 'player';
  $('modalEmoji').textContent  = playerWon ? '🎉' : '🤖';
  $('modalTitle').textContent  = playerWon ? `${state.play.playerName} Wins!` : 'AI Wins!';
  $('modalDesc').textContent   = playerWon
    ? 'Excellent strategy! You outplayed the AI.'
    : 'The AI played optimally. Try again!';
  $('winModal').classList.remove('hidden');
  loadLeaderboard();
}

$('modalClose').addEventListener('click', () => {
  $('winModal').classList.add('hidden');
  state.play.active = false;
  $('playSetup').classList.remove('hidden');
  $('playBoard').classList.add('hidden');
});

// ── MISERE ────────────────────────────────────────────────────────────────────

const getMisCount = makeStepper('misDecPiles', 'misIncPiles', 'misPileCount', 'misPileInputs', 'mis');

$('misAnalyzeBtn').addEventListener('click', async () => {
  const piles = getPileValues(getMisCount(), 'mis');
  const res = $('misResult');
  res.innerHTML = spinner(); res.classList.remove('hidden');
  try {
    const data = await api('/misere', { piles });
    res.innerHTML = `
      <div class="verdict ${data.winner === 'Player 1' ? 'win' : 'lose'}">
        ${data.winner === 'Player 1' ? '✅' : '❌'} ${data.winner} Wins
      </div>
      <div class="verdict-desc">Under Misère rules (last stone loses), <strong>${data.winner}</strong> has the winning strategy.</div>`;
  } catch (e) {
    res.innerHTML = `<p style="color:var(--red)">Error: ${e.message}</p>`;
  }
});

// ── GRUNDY ────────────────────────────────────────────────────────────────────

$('grundyComputeBtn').addEventListener('click', async () => {
  const stones = parseInt($('grundyStones').value);
  const movesRaw = $('grundyMoves').value.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n) && n > 0);

  if (!stones || movesRaw.length === 0) { showToast('Enter valid stones and moves.'); return; }

  const res = $('grundyResult');
  res.innerHTML = spinner(); res.classList.remove('hidden');

  try {
    const data = await api('/grundy', { stones, moves: movesRaw });
    const isWin = data.result === 'win';
    let tableHtml = `<table class="grundy-table"><thead><tr><th>n (Stones)</th><th>G(n) Value</th><th>Outcome</th></tr></thead><tbody>`;
    data.table.forEach(row => {
      const win = row.g !== 0;
      tableHtml += `<tr class="${win ? 'g-win' : 'g-lose'}">
        <td>${row.n}</td><td>${row.g}</td>
        <td>${win ? '✅ Win' : '❌ Lose'}</td></tr>`;
    });
    tableHtml += `</tbody></table>`;
    res.innerHTML = `
      <div class="verdict ${data.result}">
        ${isWin ? '✅ First Player Wins' : '❌ First Player Loses'}
      </div>
      <div class="verdict-desc" style="margin-bottom:1rem">
        G(${stones}) = <strong style="color:var(--cyan)">${data.finalGrundy}</strong> — 
        ${isWin ? 'Non-zero Grundy value means winning position.' : 'Zero Grundy value means losing position.'}
      </div>
      <div class="grundy-table-wrap">${tableHtml}</div>`;
  } catch (e) {
    res.innerHTML = `<p style="color:var(--red)">Error: ${e.message}</p>`;
  }
});

// ── MULTI GAME ────────────────────────────────────────────────────────────────

let multiCount = 3;
buildPileInputs('multiGameInputs', multiCount, 'multi', 5);

$('multiDecGames').addEventListener('click', () => {
  if (multiCount <= 1) return;
  multiCount--;
  $('multiGameCount').textContent = multiCount;
  buildPileInputs('multiGameInputs', multiCount, 'multi', 5);
});
$('multiIncGames').addEventListener('click', () => {
  if (multiCount >= 8) return;
  multiCount++;
  $('multiGameCount').textContent = multiCount;
  buildPileInputs('multiGameInputs', multiCount, 'multi', 5);
});

$('multiAnalyzeBtn').addEventListener('click', async () => {
  const games = getPileValues(multiCount, 'multi');
  const res = $('multiResult');
  res.innerHTML = spinner(); res.classList.remove('hidden');

  try {
    const data = await api('/multi-game', { games });
    const isWin = data.result === 'win';

    const pills = data.grundyValues.map((g, i) =>
      `<div class="g-pill">Game ${i + 1}: <span>G=${g}</span></div>`).join('');

    res.innerHTML = `
      <div class="nim-sum-display">
        <span class="result-label">COMBINED XOR</span>
        <span class="result-value" style="color:${isWin ? 'var(--green)' : 'var(--red)'}">${data.combinedXOR}</span>
      </div>
      <div class="grundy-pills">${pills}</div>
      <div class="verdict ${data.result}">${isWin ? '✅ Winning Setup' : '❌ Losing Setup'}</div>
      <div class="verdict-desc">${isWin
        ? 'The combined XOR is non-zero — the first player wins this multi-game.'
        : 'The combined XOR is zero — the first player loses with optimal opponent play.'}</div>`;
  } catch (e) {
    res.innerHTML = `<p style="color:var(--red)">Error: ${e.message}</p>`;
  }
});

// ── LEADERBOARD ───────────────────────────────────────────────────────────────

async function loadLeaderboard() {
  const lb = $('lbTable');
  lb.innerHTML = spinner();
  try {
    const data = await api('/leaderboard');
    if (data.length === 0) { lb.innerHTML = '<div class="lb-empty">No scores yet. Play a game!</div>'; return; }
    const rankClass = i => i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
    const medals    = ['🥇', '🥈', '🥉'];
    lb.innerHTML = data.map((p, i) => `
      <div class="lb-row">
        <div class="lb-rank ${rankClass(i)}">${medals[i] || (i + 1)}</div>
        <div class="lb-name">${p.name}</div>
        <div><span class="lb-wins">${p.wins}</span> <span class="lb-label">wins</span></div>
      </div>`).join('');
  } catch (e) {
    lb.innerHTML = `<div class="lb-empty" style="color:var(--red)">Server not reachable.<br/>Start the backend first.</div>`;
  }
}

$('lbRefreshBtn').addEventListener('click', loadLeaderboard);

$('lbAddWinBtn').addEventListener('click', async () => {
  const name = $('lbAddName').value.trim();
  if (!name) { showToast('Enter a player name'); return; }
  try {
    await api('/leaderboard/add-win', { name });
    showToast(`Win added for ${name}!`);
    $('lbAddName').value = '';
    loadLeaderboard();
  } catch (e) { showToast('Error: ' + e.message); }
});
