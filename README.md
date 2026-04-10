# Hacktown

A full-stack AI-powered RAG (Retrieval-Augmented Generation) chat application built with React, TypeScript, Node.js, LangGraph, Milvus, and Redis. Deployable on Netlify with a single command.

---

## Table of contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Running locally](#running-locally)
- [Deploying to Netlify](#deploying-to-netlify)
- [Admin panel](#admin-panel)
- [Customizing the AI persona](#customizing-the-ai-persona)
- [Adding documents](#adding-documents)
- [API reference](#api-reference)

---

## Overview

Hacktown is a production-ready RAG chatbot platform. Visitors can chat with an AI assistant that answers questions grounded in a custom knowledge base. A maintainer can log into the admin panel to upload documents, scrape websites, sync Notion pages, monitor analytics, review user feedback, and fully customize the AI persona — all without touching code.

---

## Architecture

```
Browser
  │
  ├── TopNav (Chat / Overview / Objects)
  │
  ├── Chat page
  │     ├── Sidebar (session history)
  │     └── ChatWindow (streaming SSE responses)
  │
  ├── Overview page (stats + welcome video)
  └── Objects page (knowledge base cards)

Server (Node.js / Express)
  │
  ├── /api/agent-stream   ← SSE streaming chat endpoint
  ├── /api/feedback       ← reaction storage
  ├── /api/persona        ← persona config read
  └── /api/admin/*        ← protected admin endpoints

LangGraph pipeline
  loadMemory → retrieve → generate → saveMemory

External services
  ├── LLM provider (OpenAI-compatible)
  ├── Embedder (NVIDIA NIM or OpenAI)
  ├── Milvus / Zilliz Cloud (vector store)
  └── Redis / Redis Cloud (sessions + analytics)
```

---

## Features

### Chat
- Streaming token-by-token responses via Server-Sent Events
- Persistent session history in the sidebar
- Markdown rendering with syntax-highlighted code blocks (VSCode dark/light theme)
- Copy button on every code block and message
- 👍 / 👎 reaction feedback on AI responses
- Light / dark mode toggle
- Suggested questions on the empty state screen
- Graceful error messages (context too long, rate limit, timeout, etc.)

### RAG pipeline
- Vector similarity search via Milvus
- NVIDIA NIM embeddings (or any OpenAI-compatible embedder)
- Chat history loaded from Redis on every request
- Automatic query logging and analytics tracking
- Falls back to LLM general knowledge when no relevant docs are retrieved

### Admin panel (`/admin`)
- **Ingest** — drag-and-drop `.txt` and `.md` files with live streaming progress
- **Sources** — URL scraper (crawls entire websites), PDF ingestion, Notion page sync
- **Documents** — paginated table of all chunks with search, expand, and delete by source
- **Test retrieval** — send a query and inspect exactly which chunks are retrieved with similarity scores
- **Analytics** — 14-day query volume chart, top questions, miss rate, knowledge gaps
- **Feedback** — review all 👍/👎 reactions with full query + answer context
- **Persona** — live-preview editor for name, avatar, accent color, system prompt, welcome message, suggested questions

### Pages
- **Overview** — welcome message and video placeholder
- **Objects** — customizable card grid (image + title + description array)

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 5, Tailwind CSS 4 |
| Backend | Node.js, Express, LangGraph, LangChain |
| Vector DB | Milvus (Zilliz Cloud in production) |
| Cache / Sessions | Redis (Redis Cloud in production) |
| Embeddings | NVIDIA NIM `nv-embedqa-e5-v5` (or any OpenAI-compatible) |
| LLM | Any OpenAI-compatible API |
| Deployment | Netlify (frontend + serverless functions) |
| Scheduled jobs | Netlify Scheduled Functions (daily re-crawl) |

---

## Project structure

```
Hacktown/
├── src/
│   └── frontend/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── components/
│       │   ├── AdminLayout.tsx
│       │   ├── AdminLogin.tsx
│       │   ├── ChatWindow.tsx
│       │   ├── LoginButton.tsx
│       │   ├── Message.tsx
│       │   ├── Sidebar.tsx
│       │   ├── ThemeToggle.tsx
│       │   └── TopNav.tsx
│       ├── hooks/
│       │   ├── useAdminAuth.ts
│       │   ├── useChat.ts
│       │   ├── usePersona.ts
│       │   └── useTheme.ts
│       ├── pages/
│       │   ├── AdminAnalyticsPage.tsx
│       │   ├── AdminDocsPage.tsx
│       │   ├── AdminFeedbackPage.tsx
│       │   ├── AdminPage.tsx
│       │   ├── AdminSettingsPage.tsx
│       │   ├── AdminSourcesPage.tsx
│       │   ├── AdminTestPage.tsx
│       │   ├── ChatPage.tsx
│       │   ├── ObjectsPage.tsx
│       │   └── OverviewPage.tsx
│       └── types/
│           └── index.ts
│
├── netlify/
│   └── functions/
│       ├── agent.ts
│       ├── ingest.ts
│       ├── scheduled-recrawl.ts
│       └── lib/
│           ├── graph.ts
│           ├── memory.ts
│           ├── retriever.ts
│           ├── security.ts
│           └── types.ts
│
├── server/
│   ├── index.ts            ← standalone Express server
│   └── setup-milvus.ts     ← one-time collection setup
│
├── index.html
├── vite.config.ts
├── netlify.toml
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── package.json
├── .env                    ← never commit this
└── .env.example            ← commit this
```

---

## Getting started

### Prerequisites

- Node.js 18+
- A [Zilliz Cloud](https://cloud.zilliz.com) account (free tier works)
- A [Redis Cloud](https://app.redislabs.com) account (free tier works)
- An OpenAI-compatible LLM API key
- A [NVIDIA NIM](https://build.nvidia.com) API key (for embeddings) or any OpenAI-compatible embedder

### 1. Clone and install

```bash
git clone https://github.com/your-username/hacktown.git
cd hacktown
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env
```

Fill in all values in `.env` — see the [Environment variables](#environment-variables) section below.

### 3. Create the Milvus collection

Run this once to create the vector collection with the correct schema:

```bash
npm run setup:milvus
```

### 4. Start the development server

```bash
npm run dev
```

This starts both the Vite frontend on port `5173` and the Express backend on port `3001` concurrently. Open `http://localhost:5173` in your browser.

---

## Environment variables

Copy `.env.example` to `.env` and fill in all values.

### LLM

| Variable | Description | Example |
|---|---|---|
| `LLM_BASE_URL` | Base URL of your OpenAI-compatible LLM API | `https://api.openai.com/v1` |
| `LLM_API_KEY` | API key for the LLM | `sk-...` |
| `LLM_MODEL` | Model name to use | `gpt-4o` |
| `LLM_TEMPERATURE` | Response creativity (0–1) | `0.3` |
| `LLM_MAX_TOKENS` | Max tokens per response | `6000` |
| `LLM_TIMEOUT_MS` | Request timeout in ms | `30000` |

### Embedder

| Variable | Description | Example |
|---|---|---|
| `EMBEDDER_BASE_URL` | Base URL of your embedding API | `https://integrate.api.nvidia.com/v1` |
| `EMBEDDER_API_KEY` | API key for the embedder | `nvapi-...` |
| `EMBEDDER_MODEL` | Embedding model name | `nvidia/nv-embedqa-e5-v5` |
| `EMBEDDER_DIMENSIONS` | Vector dimensions — must match Milvus collection | `1024` |
| `EMBEDDER_BATCH_SIZE` | Documents per embedding batch | `32` |

### Milvus

| Variable | Description | Example |
|---|---|---|
| `MILVUS_ADDRESS` | Zilliz Cloud cluster endpoint | `https://in03-xxx.zillizcloud.com` |
| `MILVUS_TOKEN` | Zilliz Cloud API token | `abc123...` |
| `MILVUS_COLLECTION` | Collection name | `hacktown_docs` |
| `MILVUS_TOP_K` | Number of chunks to retrieve per query | `5` |
| `MILVUS_METRIC_TYPE` | Similarity metric | `COSINE` |

### Redis

| Variable | Description | Example |
|---|---|---|
| `REDIS_URL` | Redis connection string | `redis://default:pass@host:port` |
| `REDIS_SESSION_TTL_SECONDS` | Session expiry in seconds | `7200` |
| `REDIS_MAX_HISTORY_TURNS` | Max chat turns kept per session | `10` |
| `REDIS_RATE_LIMIT_WINDOW_MS` | Rate limit window | `60000` |
| `REDIS_RATE_LIMIT_MAX_REQUESTS` | Max requests per window per IP | `20` |

### Ingest

| Variable | Description | Example |
|---|---|---|
| `INGEST_SECRET` | Secret header for the ingest endpoint | `openssl rand -hex 32` |
| `INGEST_CHUNK_SIZE` | Characters per chunk | `500` |
| `INGEST_CHUNK_OVERLAP` | Overlap between chunks | `50` |

### App

| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | Environment | `development` |
| `PORT` | Express server port | `3001` |
| `FRONTEND_URL` | Frontend URL for CORS | `http://localhost:5173` |
| `VITE_ADMIN_PASSWORD` | Admin panel password | `your-secure-password` |
| `VITE_INGEST_SECRET` | Must match `INGEST_SECRET` | same value |

### Observability (optional)

| Variable | Description |
|---|---|
| `LANGCHAIN_TRACING_V2` | Set to `true` to enable LangSmith tracing |
| `LANGCHAIN_API_KEY` | LangSmith API key |
| `LANGCHAIN_PROJECT` | LangSmith project name |

---

## Running locally

```bash
# Start everything (frontend + backend)
npm run dev

# Frontend only (Vite on port 5173)
npm run dev:client

# Backend only (Express on port 3001)
npm run dev:server

# Build for production
npm run build

# Create Milvus collection (run once)
npm run setup:milvus
```

---

## Deploying to Netlify

### 1. Push to GitHub

```bash
git add .
git commit -m "initial commit"
git push origin master
```

### 2. Login and create a Netlify site

```bash
npx netlify-cli login
npx netlify-cli sites:create --name your-site-name
npx netlify-cli link
```

### 3. Push environment variables

```bash
npx netlify-cli env:import .env
```

### 4. Deploy

```bash
npm run deploy
```

Or connect your GitHub repo in the Netlify dashboard for automatic deploys on every push.

### Auto-deploy on push

Once GitHub is connected, every `git push` to `master` triggers a full rebuild and deploy automatically. The live URL is visible in the Netlify dashboard.

---

## Admin panel

Access the admin panel at `/admin`. The default password is set via `VITE_ADMIN_PASSWORD` in your `.env` file.

> **Security note:** The admin password is checked client-side for simplicity. For production use, replace this with a server-side JWT flow.

### Tabs

| Tab | What it does |
|---|---|
| **Ingest** | Upload `.txt` and `.md` files. Streams live progress (splitting → embedding → inserting). |
| **Sources** | Scrape URLs, upload PDFs, sync Notion pages. All sources are registered for scheduled re-crawling. |
| **Documents** | Browse all chunks in the vector database. Search, expand, paginate, delete by source. |
| **Test retrieval** | Enter a query and see exactly which chunks are retrieved with their similarity scores. |
| **Analytics** | 14-day query chart, top questions, miss rate, knowledge gaps (queries with no retrieval). |
| **Feedback** | All 👍/👎 reactions with the full query and answer. Filter by helpful/unhelpful. |
| **Persona** | Live-preview editor — name, avatar, accent color, system prompt, welcome message, suggested questions. |

---

## Customizing the AI persona

Go to `/admin/settings` and edit:

- **Name** — shown in the sidebar, chat header, and message bubbles
- **Avatar** — 1–2 characters displayed in the avatar circle
- **Accent color** — used for the avatar, send button, user bubbles, and active states
- **System prompt** — the instruction sent to the LLM on every request. The retrieved context is automatically appended — do not add a "Context:" placeholder
- **Welcome message** — the headline on the empty chat screen
- **Suggested questions** — clickable prompts shown before the first message

Changes are saved to Redis and take effect immediately for all users.

---

## Adding documents

### Via the admin panel

1. Go to `/admin`
2. Drag and drop `.txt` or `.md` files into the upload area
3. Watch the live progress bar as documents are chunked, embedded, and inserted

### Via URL scraping

1. Go to `/admin/sources`
2. Enter a URL, set max pages and crawl depth
3. The crawler follows links on the same domain and ingests all found text

### Via PDF

1. Go to `/admin/sources` → PDF tab
2. Upload one or more PDF files
3. Text is extracted and ingested with the same pipeline

### Via Notion

1. Go to `/admin/sources` → Notion tab
2. Create a Notion integration at notion.so/my-integrations
3. Share your page with the integration
4. Paste the integration token and page ID

### Via API

```bash
curl -X POST https://your-site.netlify.app/api/ingest \
  -H "Content-Type: application/json" \
  -H "x-ingest-secret: your-ingest-secret" \
  -d '{
    "documents": [
      { "content": "Your document text here..." }
    ]
  }'
```

---

## API reference

All endpoints are available at `http://localhost:3001` in development and `https://your-site.netlify.app` in production.

### Chat

```
POST /api/agent-stream
Content-Type: application/json

{ "query": "Your question", "sessionId": "optional-session-id" }
```

Returns a Server-Sent Events stream with events: `status`, `token`, `done`, `error`.

### Feedback

```
POST /api/feedback
Content-Type: application/json

{ "messageId": "...", "sessionId": "...", "reaction": "up" | "down", "query": "...", "answer": "..." }
```

### Persona

```
GET /api/persona
→ Returns the current persona config

POST /api/admin/persona
x-ingest-secret: your-secret
Content-Type: application/json

{ "name": "...", "systemPrompt": "...", ... }
```

### Ingest

```
POST /api/ingest
x-ingest-secret: your-secret
Content-Type: application/json

{ "documents": [{ "content": "..." }] }
```

### Admin (all require `x-ingest-secret` header)

```
GET  /api/admin/documents          → list chunks (paginated)
GET  /api/admin/analytics          → query stats
GET  /api/admin/feedback           → all reactions
GET  /api/admin/sources            → registered crawl sources
DELETE /api/admin/docs             → delete chunks by source
POST /api/admin/scrape             → crawl a URL (SSE stream)
POST /api/admin/ingest-pdf         → ingest PDFs (SSE stream)
POST /api/admin/notion-sync        → sync a Notion page (SSE stream)
POST /api/admin/ingest-stream      → ingest text docs (SSE stream)
POST /api/admin/test-retrieval     → test vector search
POST /api/admin/persona            → save persona config
```

---

## License

MIT
## Asset setup

Large media files (videos, audio) are not stored in Git. They are downloaded automatically from Google Drive when you run `npm run dev` or `npm run build`.

**First time setup:**
```bash
pip install gdown
npm run dev   # assets download automatically before Vite starts
```

**Force re-download:**
```bash
rm src/assets/.downloaded
npm run dev
```
