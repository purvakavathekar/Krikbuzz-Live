<div align="center">

# 🏏 Krikbuzz Live

### A real-time cricket match centre with AI ✨

**Built by Purva Kavathekar** 👩‍💻

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![WebSockets](https://img.shields.io/badge/WebSockets-010101?style=for-the-badge&logo=socketdotio&logoColor=white)

<img src="docs/Scoreboard.png" alt="Live scoreboard: Mumbai Indians v Chennai Super Kings" width="800" />

</div>

---

## 📖 About

Krikbuzz Live streams a simulated IPL match ball by ball. Every fan sees each delivery at once, predicts the
next over, chats with other fans and asks questions about the match.

## ✨ Features

| | Feature | What it does |
|---|---|---|
| ⚡ | **Live scoreboard** | Ball-by-ball updates over WebSockets |
| 🔁 | **No missed balls** | A reconnecting fan gets every missed ball, in order |
| 🎯 | **Predictions** | Guess the runs in the next over and climb the leaderboard |
| 🎉 | **Celebrations** | Poppers when you win, a cheerful message when you miss |
| 💬 | **Fan chat** | Emojis, quick reactions, rate limit and moderation |
| 🤖 | **AI commentary and Ask** | Answers come only from match data |
| 🎤 | **Voice questions** | Speak your question (Chrome or Edge) |
| 📋 | **Scorecard and squads** | Full figures and all 10 IPL teams (2026 squads) |
| 🔐 | **Secure login** | Hashed passwords, fan and admin roles |

## 📸 Screenshots

<div align="center">

### 📺 Ball-by-ball feed
<img src="docs/Feed.png" alt="Ball-by-ball feed with commentary" width="800" />

### 📊 Live scorecard
<img src="docs/Scorecard.png" alt="Batting scorecard" width="800" />

### 💬 Fan chat
<img src="docs/Chat.png" alt="Fan chat with emojis and quick reactions" width="800" />

### 🤖 Ask the match
<img src="docs/Ask.png" alt="Ask the match answering from match data" width="800" />

### 🏆 IPL squads
<img src="docs/Sqauds.png" alt="Mumbai Indians squad" width="800" />

</div>

## 🏗️ Architecture

```mermaid
flowchart LR
  S[🎲 Ball simulator] --> DB[(🗄️ Postgres)]
  S --> R[📡 Redis pub/sub]
  R --> H[🔌 WebSocket hub]
  H -->|every ball| W[📱 React web app]
  W -->|login, predict, chat, ask| API[⚙️ Node API]
  API --> DB
  API --> AI[🤖 LLM]
  S -.commentary.-> AI
```

## 🚀 Getting started

You need **Node.js 22.9 or newer**.

```bash
# 1️⃣ Backend
cd backend
cp .env.example .env
npm install
npm run dev

# 2️⃣ Frontend (second terminal)
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** 🎊

> 💡 It runs without a database or AI key: data stays in memory, and templates and a word filter are used.

## ⚙️ Environment variables (`backend/.env`)

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Signs login tokens |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creates the admin account |
| `DATABASE_URL` | Postgres storage |
| `REDIS_URL` | Needed for 2 or more instances |
| `LLM_API_KEY` | Turns on AI features |

## 🔌 API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/signup`, `/api/auth/login` | Get a token |
| GET | `/api/matches` | List matches |
| GET | `/api/matches/:id/balls?since=<seq>` | Balls after `seq` |
| GET | `/api/matches/:id/leaderboard` | Leaderboard |
| POST | `/api/matches/:id/predictions` | Predict an over |
| POST | `/api/matches/:id/chat` | Send a message |
| POST | `/api/matches/:id/ask` | Ask a question |
| POST | `/api/matches/:id/simulate` | 🔒 Admin only |
| WS | `/ws?matchId=demo&since=<seq>` | Live ball stream |

## 🎯 Scoring rules

- ✅ Right bucket (`0-5`, `6-10`, `11+`): **10 points**
- 🤏 Neighbouring bucket: **3 points**
- 🔒 Predictions lock when the over starts, one per fan per over

## 🧪 Testing

```bash
cd backend
npm test            # unit and API contract tests
npm run typecheck
npm run loadtest -- http://localhost:4000 50 30
```

## ☁️ Deployment

- **Build:** `cd frontend && npm ci --include=dev && npm run build && cd ../backend && npm install`
- **Start:** `cd backend && npm start`
- **Docker (2 instances with Redis):** `docker compose up --build`, then open http://localhost:8080

## 🧠 How it works

**🔁 How does a reconnecting fan get missed balls?** The browser sends its last `seq`. The server buffers new
balls, replays everything after that number from storage, then switches to live without duplicates.

**🛡️ How is the AI stopped from inventing stats?** In Ask, the model only picks a type of query and code writes
the answer. Commentary that states a number not found in that ball is replaced by a template.

**📈 What breaks first at 100,000 fans?** The number of live connections per server, then reconnect storms on
the database. The fixes are more instances behind a load balancer, Redis pub/sub and caching recent balls.

## 🔮 Future work

- 🔔 Push notifications for wickets
- 🏟️ More than one live match

---

<div align="center">

**Made with ❤️ by Purva Kavathekar**

*Unofficial student project with simulated scores. Not affiliated with the IPL or any team.*

</div>