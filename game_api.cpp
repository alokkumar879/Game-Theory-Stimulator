/*
 * game_api.cpp
 * C++ Game Theory Simulator - API Mode
 * Reads commands from stdin, writes JSON results to stdout.
 * Called by Node.js Express server as a child process.
 *
 * Protocol:
 *   Line 1: command name
 *   Line 2+: command-specific arguments
 * Output: one JSON line to stdout
 */

#include <bits/stdc++.h>
using namespace std;

// ─── Core Algorithms ────────────────────────────────────────────────────────

int mex(set<int> s) {
    int m = 0;
    while (s.count(m)) m++;
    return m;
}

int grundy(int n, vector<int>& dp, vector<int>& moves) {
    if (n == 0) return 0;
    if (dp[n] != -1) return dp[n];
    set<int> s;
    for (int m : moves)
        if (n - m >= 0)
            s.insert(grundy(n - m, dp, moves));
    return dp[n] = mex(s);
}

void optimalMove(vector<int>& p) {
    int x = 0;
    for (int v : p) x ^= v;
    for (int i = 0; i < (int)p.size(); i++) {
        int t = p[i] ^ x;
        if (t < p[i]) { p[i] = t; return; }
    }
    // Fallback: remove one stone from first non-empty pile
    for (int i = 0; i < (int)p.size(); i++) {
        if (p[i] > 0) { p[i]--; return; }
    }
}

// ─── JSON Helpers ────────────────────────────────────────────────────────────

string jsonStr(const string& k, const string& v) {
    return "\"" + k + "\":\"" + v + "\"";
}
string jsonInt(const string& k, int v) {
    return "\"" + k + "\":" + to_string(v);
}
string jsonBool(const string& k, bool v) {
    return "\"" + k + "\":" + (v ? "true" : "false");
}
string jsonIntArr(const string& k, const vector<int>& arr) {
    string s = "\"" + k + "\":[";
    for (int i = 0; i < (int)arr.size(); i++) {
        s += to_string(arr[i]);
        if (i + 1 < (int)arr.size()) s += ",";
    }
    return s + "]";
}

// ─── Command Handlers ────────────────────────────────────────────────────────

// nim_analysis
// stdin: n\npile0 pile1 ...\n
void handleNimAnalysis() {
    int n; cin >> n;
    vector<int> piles(n);
    for (int i = 0; i < n; i++) cin >> piles[i];

    int nimSum = 0;
    for (int v : piles) nimSum ^= v;

    string result = (nimSum == 0) ? "lose" : "win";
    cout << "{" << jsonInt("nimSum", nimSum) << ","
         << jsonStr("result", result) << "}" << endl;
}

// ai_move
// stdin: n\npile0 pile1 ...\n
void handleAiMove() {
    int n; cin >> n;
    vector<int> piles(n);
    for (int i = 0; i < n; i++) cin >> piles[i];

    int total = 0;
    for (int v : piles) total += v;

    if (total == 0) {
        cout << "{" << jsonIntArr("piles", piles) << ","
             << jsonBool("gameOver", true) << ","
             << jsonStr("winner", "player") << "}" << endl;
        return;
    }

    optimalMove(piles);

    total = 0;
    for (int v : piles) total += v;
    bool gameOver = (total == 0);

    cout << "{" << jsonIntArr("piles", piles) << ","
         << jsonBool("gameOver", gameOver) << ","
         << jsonStr("winner", gameOver ? "ai" : "") << "}" << endl;
}

// player_move
// stdin: n\npile0 pile1 ...\npile_index amount\n
void handlePlayerMove() {
    int n; cin >> n;
    vector<int> piles(n);
    for (int i = 0; i < n; i++) cin >> piles[i];

    int idx, amount; cin >> idx >> amount;

    // Validate move
    if (idx < 0 || idx >= n || amount <= 0 || amount > piles[idx]) {
        cout << "{" << jsonBool("valid", false) << ","
             << jsonStr("error", "Invalid move") << "}" << endl;
        return;
    }

    piles[idx] -= amount;

    int total = 0;
    for (int v : piles) total += v;
    bool gameOver = (total == 0);

    cout << "{" << jsonBool("valid", true) << ","
         << jsonIntArr("piles", piles) << ","
         << jsonBool("gameOver", gameOver) << ","
         << jsonStr("winner", gameOver ? "player" : "") << "}" << endl;
}

// misere
// stdin: n\npile0 pile1 ...\n
void handleMisere() {
    int n; cin >> n;
    vector<int> piles(n);
    for (int i = 0; i < n; i++) cin >> piles[i];

    int ones = 0;
    for (int x : piles) if (x == 1) ones++;

    string winner;
    if (ones == n) {
        winner = (n % 2 == 0) ? "Player 1" : "Player 2";
    } else {
        int x = 0;
        for (int v : piles) x ^= v;
        winner = (x == 0) ? "Player 2" : "Player 1";
    }

    cout << "{" << jsonStr("winner", winner) << "}" << endl;
}

// grundy_game
// stdin: n\nk\nmove0 move1 ...\n
void handleGrundy() {
    int n, k; cin >> n >> k;
    vector<int> moves(k);
    for (int i = 0; i < k; i++) cin >> moves[i];

    vector<int> dp(n + 1, -1);
    vector<int> values(n + 1);
    for (int i = 0; i <= n; i++)
        values[i] = grundy(i, dp, moves);

    int finalVal = values[n];
    string result = (finalVal == 0) ? "lose" : "win";

    // Build grundy table as JSON array of objects
    string table = "\"table\":[";
    for (int i = 0; i <= n; i++) {
        table += "{\"n\":" + to_string(i) + ",\"g\":" + to_string(values[i]) + "}";
        if (i < n) table += ",";
    }
    table += "]";

    cout << "{" << jsonInt("finalGrundy", finalVal) << ","
         << jsonStr("result", result) << ","
         << table << "}" << endl;
}

// multi_game
// stdin: g\nn0 n1 ...\n
void handleMultiGame() {
    int g; cin >> g;
    int combinedXOR = 0;
    vector<int> grundyVals(g);

    for (int i = 0; i < g; i++) {
        int n; cin >> n;
        vector<int> dp(n + 1, -1);
        vector<int> moves = {1, 2, 3};
        grundyVals[i] = grundy(n, dp, moves);
        combinedXOR ^= grundyVals[i];
    }

    string result = (combinedXOR == 0) ? "lose" : "win";

    cout << "{" << jsonInt("combinedXOR", combinedXOR) << ","
         << jsonStr("result", result) << ","
         << jsonIntArr("grundyValues", grundyVals) << "}" << endl;
}

// ─── Main ────────────────────────────────────────────────────────────────────

int main() {
    string command;
    cin >> command;

    if      (command == "nim_analysis")  handleNimAnalysis();
    else if (command == "ai_move")       handleAiMove();
    else if (command == "player_move")   handlePlayerMove();
    else if (command == "misere")        handleMisere();
    else if (command == "grundy_game")   handleGrundy();
    else if (command == "multi_game")    handleMultiGame();
    else {
        cout << "{\"error\":\"Unknown command: " << command << "\"}" << endl;
    }

    return 0;
}
