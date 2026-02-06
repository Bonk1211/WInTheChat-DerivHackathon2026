# WInTheChat — How to Run

## Prerequisites

- **Python** >= 3.11
- **Node.js** >= 18
- **uv** — Python package manager ([install](https://docs.astral.sh/uv/getting-started/installation/))

```bash
# Install uv if not already installed
curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
```

---

## 1. Environment Setup

All services read from a single `.env` file at the project root.

```bash
cp .env.example .env
```

Then fill in your keys:

| Variable | Required | Where to get it |
|----------|----------|-----------------|
| `GEMINI_API_KEY` | Yes | [Google AI Studio](https://aistudio.google.com/apikey) |
| `SUPABASE_URL` | Yes* | [Supabase Dashboard](https://supabase.com/dashboard) → Project Settings → API |
| `SUPABASE_KEY` | Yes* | Same page, use the `anon` / `public` key |
| `NEWSDATA_API_KEY` | No | [NewsData.io](https://newsdata.io/) — free tier available |
| `MCP_SERVER_URL` | No | Default `http://localhost:9000` — only change if running MCP elsewhere |
| `BACKEND_PORT` | No | Default `8000` |

\* Supabase is optional for basic demo. All tools and endpoints have mock/in-memory fallbacks that activate when Supabase is unavailable. For full functionality, create a Supabase project and run the schema in `docs/schema.sql`.

---

## 2. Running Everything (Recommended)

### Install all dependencies

```bash
make install
```

This runs `uv sync --all-packages` (Python) and `cd frontend && npm install` (Node).

### Start all 3 services in parallel

```bash
make dev
```

This starts:

| Service | URL | What it does |
|---------|-----|-------------|
| FastMCP Tool Server | http://localhost:9000 | Provides 5 MCP tools (price data, news, correlation, user patterns) |
| FastAPI Backend | http://localhost:8000 | REST API gateway + WebSocket events |
| Next.js Frontend | http://localhost:3000 | User Portal + Manager Portal |

Press **Ctrl+C** to stop all services at once.

### Seed demo data (optional, requires Supabase)

```bash
make seed
```

Creates a demo user with 17 trades and 3 pre-generated content drafts.

---

## 3. Running Individual Services

Use these when you need to run or debug a single stack in its own terminal.

### FastMCP Tool Server

```bash
# From root (uses Makefile env injection)
make mcp

# Or directly from root
uv run python -m fastmcp_server.server

# Or from its own directory
cd fastmcp_server
uv run python -m fastmcp_server.server
```

**Env vars needed when running standalone:**

| Variable | Required |
|----------|----------|
| `NEWSDATA_API_KEY` | No (mock fallback) |
| `SUPABASE_URL` | No (mock fallback) |
| `SUPABASE_KEY` | No (mock fallback) |

The MCP server works fully offline with mock data. API keys only needed for live market data.

---

### FastAPI Backend

```bash
# From root (uses Makefile env injection)
make api

# Or directly from root
uv run uvicorn backend.app.main:app --reload --port 8000

# Or from its own directory
cd backend
uv run uvicorn backend.app.main:app --reload --port 8000
```

**Env vars needed when running standalone:**

| Variable | Required | Used for |
|----------|----------|----------|
| `GEMINI_API_KEY` | Yes | Chat coaching, content reprompting |
| `SUPABASE_URL` | No (in-memory fallback) | Trade storage, content drafts, newsletter |
| `SUPABASE_KEY` | No (in-memory fallback) | Same |
| `MCP_SERVER_URL` | No (defaults to `http://localhost:9000`) | Only if MCP runs on a different host/port |

Note: The backend imports `langgraph_agent` and `fastmcp_server` as Python packages. These are installed via `uv sync --all-packages` and don't need to be running as separate processes — only the FastMCP server needs to be running on port 9000 for MCP tool calls to work.

---

### Next.js Frontend

```bash
# From root (uses Makefile env injection)
make frontend

# Or from its own directory
cd frontend
npm run dev
```

**Env vars needed when running standalone:**

None. The frontend has no server-side API keys. All API calls go through the Next.js proxy (configured in `next.config.ts`):

- `/api/*` → `http://localhost:8000/api/*`
- `/ws/*` → `http://localhost:8000/ws/*`

The frontend expects the backend to be running on port 8000. If you change the backend port, update the `destination` URLs in `frontend/next.config.ts`.

---

## 4. All Makefile Commands

```
make help
```

| Command | Description |
|---------|-------------|
| `make dev` | Start all 3 services in parallel |
| `make mcp` | Start FastMCP tool server (:9000) |
| `make api` | Start FastAPI backend (:8000) |
| `make frontend` | Start Next.js dev server (:3000) |
| `make install` | Install all dependencies (Python + Node) |
| `make install-python` | Install Python deps only |
| `make install-frontend` | Install Node deps only |
| `make seed` | Seed Supabase with demo data |
| `make build-frontend` | Build Next.js for production |
| `make typecheck` | Run TypeScript type checking |
| `make lint` | Lint Python code with ruff |
| `make format` | Format Python code with ruff |
| `make clean` | Remove build caches |

---

## 5. Service Dependency Graph

```
Frontend (:3000)
   └── requires → Backend (:8000)
                     └── requires → FastMCP (:9000)
```

**Startup order matters for `make dev`:** FastMCP starts first, then Backend (after 2s delay), then Frontend (after 1s delay). If running individually, start them in this order:

1. FastMCP (`make mcp`)
2. FastAPI (`make api`)
3. Frontend (`make frontend`)

---

## 6. Troubleshooting

### "Module not found" errors

```bash
# Re-install all workspace packages
uv sync --all-packages
```

### Frontend proxy not working

Make sure the backend is running on port 8000. The proxy is configured in `frontend/next.config.ts`.

### WebSocket not connecting

The frontend connects to `ws://localhost:8000/ws/events`. If you see the red dot in Manager Portal, the backend isn't reachable. Check that the backend is running and CORS is configured.

### Mock data vs live data

All FastMCP tools have built-in mock fallbacks. If you see demo data (NVDA DeepSeek scenario), it means either:
- The API key is missing or invalid
- The external API is rate-limited
- Network is unreachable

To use live data, ensure `NEWSDATA_API_KEY` is set in `.env` and the FastMCP server is restarted.
