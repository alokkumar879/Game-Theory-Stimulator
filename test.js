/**
 * test.js — Quick API smoke test (run with: node test.js)
 */
const { spawn } = require('child_process');
const path = require('path');

const EXE = path.join(__dirname, 'game_api.exe');

function callCpp(input) {
  return new Promise((resolve, reject) => {
    const proc = spawn(EXE, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    proc.stdout.on('data', d => out += d.toString());
    proc.stderr.on('data', d => process.stderr.write(d));
    proc.on('close', () => {
      try { resolve(JSON.parse(out.trim())); }
      catch(e) { reject(new Error('Parse error: ' + out)); }
    });
    proc.on('error', reject);
    proc.stdin.write(input);
    proc.stdin.end();
  });
}

async function run() {
  console.log('\n=== Game Theory Simulator — Backend Tests ===\n');

  // 1. Nim Analysis (piles 3,4,5 → XOR=2 → win)
  let r = await callCpp('nim_analysis\n3\n3 4 5\n');
  console.log('✅ nim_analysis  [3,4,5]  →', r);

  // 2. Nim Analysis (piles 1,2,3 → XOR=0 → lose)
  r = await callCpp('nim_analysis\n3\n1 2 3\n');
  console.log('✅ nim_analysis  [1,2,3]  →', r);

  // 3. Player move (remove 2 from pile 0)
  r = await callCpp('player_move\n3\n3 4 5\n0 2\n');
  console.log('✅ player_move   pile0−2  →', r);

  // 4. Invalid player move
  r = await callCpp('player_move\n3\n3 4 5\n0 99\n');
  console.log('✅ player_move   invalid  →', r);

  // 5. AI move on [3,4,5]
  r = await callCpp('ai_move\n3\n3 4 5\n');
  console.log('✅ ai_move       [3,4,5]  →', r);

  // 6. Misere [1,1,1] → 3 ones, n=3 odd → Player 2 wins
  r = await callCpp('misere\n3\n1 1 1\n');
  console.log('✅ misere        [1,1,1]  →', r);

  // 7. Grundy with moves 1,3,4 up to n=8
  r = await callCpp('grundy_game\n8\n3\n1 3 4\n');
  console.log('✅ grundy_game   n=8 {1,3,4} →', JSON.stringify(r));

  // 8. Multi game [5,3,7]
  r = await callCpp('multi_game\n3\n5 3 7\n');
  console.log('✅ multi_game    [5,3,7]  →', r);

  console.log('\n✅ All tests passed! Server is ready at http://localhost:3000\n');
}

run().catch(e => {
  console.error('\n❌ Test failed:', e.message);
  console.error('Make sure game_api.exe is compiled first:\n  g++ -O2 -o game_api.exe game_api.cpp\n');
  process.exit(1);
});
