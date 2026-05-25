# 🎮 Game Theory Simulator

A full-stack Game Theory Simulator with a **C++ backend** and a **modern gaming dashboard frontend**.

---

## 📁 Folder Structure

```
cpProject/
├── backend/
│   ├── game_api.cpp      ← C++ core logic (API mode)
│   ├── game_api.exe      ← Compiled binary (auto-generated)
│   ├── server.js         ← Node.js / Express REST API
│   ├── package.json
│   └── leaderboard.txt   ← Persistent score storage
├── frontend/
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
└── README.md
```

---

## 🚀 Quick Start

### Step 1 — Compile the C++ backend
```bash
cd backend
g++ -O2 -o game_api.exe game_api.cpp
```

### Step 2 — Install Node.js dependencies
```bash
cd backend
npm install
```

### Step 3 — Start the server
```bash
npm start
```

### Step 4 — Open the app
Visit **http://localhost:3000** in your browser.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/nim-analysis` | Compute nim-sum and position |
| POST | `/api/player-move` | Make a player move |
| POST | `/api/ai-move` | Get AI's optimal move |
| POST | `/api/misere` | Analyze Misère Nim |
| POST | `/api/grundy` | Compute Grundy values table |
| POST | `/api/multi-game` | Combined XOR of multiple games |
| GET  | `/api/leaderboard` | Get sorted leaderboard |
| POST | `/api/leaderboard/add-win` | Add a win for a player |

---

## 🎯 Features

- **Nim Analysis** — XOR nim-sum, win/lose detection
- **Play vs AI** — Visual board, optimal AI strategy
- **Misère Nim** — Last-stone-loses variant analysis
- **Grundy Game** — Sprague-Grundy table for custom moves
- **Multi Game** — Combined XOR across independent games
- **Leaderboard** — Persistent file-based score tracking

---

## 🔧 Requirements

- **g++** (MinGW or similar) for C++ compilation
- **Node.js** v16+ and **npm**
