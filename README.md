# weTalk

Real-time one-to-one chat application: accounts, private conversations, live messaging, presence and calls.

<p align="center"><img src="docs/screenshot.jpg" alt="weTalk sign-in page" /></p>

**Live app:** https://we-talk-bay.vercel.app

## Features

- Cookie-based JWT authentication (register, login, logout, password reset)
- Username availability check and user search
- Private one-to-one conversations
- Real-time messages, typing indicators, read receipts and online presence over Socket.IO
- Message edit, delete and reactions, notifications
- Voice and video calls in the browser (PeerJS / WebRTC)
- Avatar uploads with size and type limits
- Redis caching for presence, sessions, message history and rate limits

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 18, Vite, React Router, Zustand, Axios, Tailwind CSS, Socket.IO client |
| Backend | Node.js, Express, Socket.IO, Prisma, Zod, bcryptjs |
| Data | PostgreSQL (Prisma), Redis |
| Delivery | Docker Compose, Vercel (frontend) |

## Project layout

```text
weTalk/
├── backend/
│   ├── prisma/              # schema and SQL migrations
│   ├── src/
│   │   ├── config/          # Prisma client, Redis client, CORS origin parsing
│   │   ├── controllers/     # auth, users, conversations, messages, calls, password reset
│   │   ├── middleware/      # JWT auth (HTTP and Socket.IO), upload handling
│   │   ├── routes/          # Express routers mounted under /api
│   │   ├── socket/          # Socket.IO event handlers
│   │   └── server.js        # HTTP server, Socket.IO setup, graceful shutdown
│   └── tests/               # node:test unit tests
├── frontend/
│   └── src/                 # pages, components, Zustand stores, WebRTC hook
└── docker-compose.yml       # postgres, redis, backend, frontend
```

## Run with Docker Compose

```bash
git clone https://github.com/yemizerfe/weTalk.git
cd weTalk
# create backend/.env and set JWT_SECRET (see Environment variables below)
docker compose up --build
```

Open http://localhost:3000. The API listens on http://localhost:5001.

## Run locally without Docker

Requirements: Node.js 20+, PostgreSQL 15+, Redis 7+.

```bash
# Backend
cd backend
# create .env and set the variables listed below
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev            # http://localhost:5001

# Frontend (second terminal)
cd frontend
npm ci
npm run dev            # http://localhost:5173
```

### Environment variables

Backend (`backend/.env`):

| Variable | Purpose | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:password@localhost:5432/wetalk?schema=public` |
| `JWT_SECRET` | Signs session cookies | long random string |
| `JWT_EXPIRES_IN` | Session lifetime | `7d` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `PORT` | API port | `5001` |
| `NODE_ENV` | `development` or `production` | `development` |
| `CLIENT_URL` / `CLIENT_URLS` | Allowed browser origins (comma-separated) | `http://localhost:5173` |

Frontend build variables: `VITE_API_URL` (default `http://localhost:5001/api`) and `VITE_SOCKET_URL` (default `http://localhost:5001`).

## Architecture notes

- The browser holds the JWT in an `httpOnly` cookie. HTTP requests are checked by `middleware/auth.js`; Socket.IO connections are checked by `authenticateSocket` in the same file. Both use one shared field list (`USER_SELECT`), so a password hash can never leak into a response.
- CORS origins are parsed in `src/config/cors.js` and reused by Express and Socket.IO.
- Redis is optional at read time: cache helpers catch errors and return `null` / `false`, so the app keeps working if a cache call fails.
- Uploads are stored on disk under `backend/src/uploads` (mounted as a volume in Compose).

## Tests and checks

```bash
cd backend
npm test                      # node:test unit tests
for f in $(find src -name '*.js'); do node --check "$f"; done
```

CI (`.github/workflows/ci.yml`) runs the backend tests, a syntax check of every backend file, and a frontend production build on each push and pull request.

## API overview

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Start a session |
| `POST` | `/api/auth/logout` | End a session |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/auth/username-availability` | Check a username |
| `GET` | `/api/users` | List other users |
| `GET/POST` | `/api/conversations` | List or start conversations |
| `GET/POST/PATCH/DELETE` | `/api/messages` | Message history and edits |
| `GET/POST` | `/api/calls` | Call records |
| `POST` | `/api/password-reset` | Request and complete a reset |
| `POST` | `/api/upload` | Upload an avatar (authentication required) |
| `GET` | `/api/health` | Health check |

## License

MIT
