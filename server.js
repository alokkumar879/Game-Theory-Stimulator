/**
 * server.js — Node.js / Express API Server
 * Game Theory Simulator Backend
 *
 * Bridges the frontend with C++ game logic by:
 *   1. Receiving HTTP JSON requests from the browser
 *   2. Spawning game_api.exe as a child process
 *   3. Piping inputs via stdin, capturing stdout JSON
 *   4. Returning the result to the browser
 *
 * Port: 3000
 */

const express  = require('express');
const cors     = require('cors');
const { spawn } = require('child_process');
const fs       = require('fs');
const path     = require('path');

const app  = express();
const PORT = 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// Serve the frontend from ../frontend
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ─── Helpers ──────────────────────────────────────────────────────────────────

const LEADERBOARD_FILE = path.join(__dirname, 'leaderboard.txt');
const CPP_EXE          = path.join(__dirname, 'game_api.exe');

/**
 * Calls the C++ game_api.exe with the given stdin input.
 * Returns a Promise that resolves with the parsed JSON result.
 */
function callCpp(stdinData) {
    return new Promise((resolve, reject) => {
        const proc = spawn(CPP_EXE, [], { stdio: ['pipe', 'pipe', 'pipe'] });

        let output = '';
        let errOutput = '';

        proc.stdout.on('data', (chunk) => { output += chunk.toString(); });
        proc.stderr.on('data', (chunk) => { errOutput += chunk.toString(); });

        proc.on('close', (code) => {
            const raw = output.trim();
            if (!raw) {
                return reject(new Error('No output from C++ process. ' + errOutput));
            }
            try {
                resolve(JSON.parse(raw));
            } catch (e) {
                reject(new Error(`JSON parse error: ${raw}`));
            }
        });

        proc.on('error', (err) => {
            reject(new Error(`Failed to spawn game_api.exe: ${err.message}`));
        });

        proc.stdin.write(stdinData);
        proc.stdin.end();
    });
}

/** Load leaderboard from file into a sorted array */
function loadLeaderboard() {
    if (!fs.existsSync(LEADERBOARD_FILE)) return [];
    const lines = fs.readFileSync(LEADERBOARD_FILE, 'utf8').trim().split('\n');
    const board = [];
    for (const line of lines) {
        const parts = line.trim().split(' ');
        if (parts.length >= 2) {
            board.push({ name: parts[0], wins: parseInt(parts[1], 10) || 0 });
        }
    }
    board.sort((a, b) => b.wins - a.wins);
    return board;
}

/** Save leaderboard array to file */
function saveLeaderboard(board) {
    const text = board.map(e => `${e.name} ${e.wins}`).join('\n');
    fs.writeFileSync(LEADERBOARD_FILE, text, 'utf8');
}

/** Increment wins for a player */
function addWin(name) {
    const board = loadLeaderboard();
    const entry = board.find(e => e.name === name);
    if (entry) { entry.wins++; }
    else       { board.push({ name, wins: 1 }); }
    saveLeaderboard(board);
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/nim-analysis
 * Body: { piles: [3, 4, 5] }
 * Returns: { nimSum, result: "win"|"lose" }
 */
app.post('/api/nim-analysis', async (req, res) => {
    try {
        const { piles } = req.body;
        if (!Array.isArray(piles) || piles.length === 0)
            return res.status(400).json({ error: 'piles must be a non-empty array' });

        const input = `nim_analysis\n${piles.length}\n${piles.join(' ')}\n`;
        const result = await callCpp(input);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/player-move
 * Body: { piles: [3,4,5], pileIndex: 0, amount: 2 }
 * Returns: { valid, piles, gameOver, winner }
 */
app.post('/api/player-move', async (req, res) => {
    try {
        const { piles, pileIndex, amount } = req.body;
        const input = `player_move\n${piles.length}\n${piles.join(' ')}\n${pileIndex} ${amount}\n`;
        const result = await callCpp(input);

        if (result.gameOver && result.winner === 'player') {
            const name = req.body.playerName || 'Player';
            addWin(name);
        }

        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/ai-move
 * Body: { piles: [3,4,5] }
 * Returns: { piles, gameOver, winner }
 */
app.post('/api/ai-move', async (req, res) => {
    try {
        const { piles } = req.body;
        const input = `ai_move\n${piles.length}\n${piles.join(' ')}\n`;
        const result = await callCpp(input);

        if (result.gameOver && result.winner === 'ai') {
            addWin('AI');
        }

        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/misere
 * Body: { piles: [3,4,5] }
 * Returns: { winner: "Player 1"|"Player 2" }
 */
app.post('/api/misere', async (req, res) => {
    try {
        const { piles } = req.body;
        const input = `misere\n${piles.length}\n${piles.join(' ')}\n`;
        const result = await callCpp(input);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/grundy
 * Body: { stones: 10, moves: [1, 3, 4] }
 * Returns: { finalGrundy, result, table: [{n,g},...] }
 */
app.post('/api/grundy', async (req, res) => {
    try {
        const { stones, moves } = req.body;
        const input = `grundy_game\n${stones}\n${moves.length}\n${moves.join(' ')}\n`;
        const result = await callCpp(input);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/multi-game
 * Body: { games: [5, 3, 7] }   (array of stone counts per game)
 * Returns: { combinedXOR, result, grundyValues }
 */
app.post('/api/multi-game', async (req, res) => {
    try {
        const { games } = req.body;
        const input = `multi_game\n${games.length}\n${games.join(' ')}\n`;
        const result = await callCpp(input);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * GET /api/leaderboard
 * Returns: [{ name, wins }, ...]  sorted descending
 */
app.get('/api/leaderboard', (req, res) => {
    res.json(loadLeaderboard());
});

/**
 * POST /api/leaderboard/add-win
 * Body: { name: "Alice" }
 */
app.post('/api/leaderboard/add-win', (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });
    addWin(name);
    res.json({ success: true, leaderboard: loadLeaderboard() });
});

// ─── Fallback: serve frontend index.html ─────────────────────────────────────
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`\n🎮 Game Theory Simulator API running at http://localhost:${PORT}`);
    console.log(`📁 Serving frontend from ../frontend`);
    console.log(`⚙️  C++ binary: ${CPP_EXE}\n`);
});
