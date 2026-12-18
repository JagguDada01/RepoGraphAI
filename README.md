# RepoGraph AI — Codebase Knowledge Graph & Blast-Radius Studio

> **Assignment-8: AI-Powered Startup Replication Challenge**
> Built by **Jagjeet Kumar** ([GitHub](https://github.com/JagguDada01) • [LinkedIn](https://www.linkedin.com/in/jaggudada001/))

## 1. Product Overview

**RepoGraph AI** transforms any public GitHub repository URL into an **interactive codebase dependency knowledge graph**, computes **PageRank hotspot scores**, **DFS circular dependency cycles**, and **BFS Blast-Radius impact reports**, and powers a token-efficient **Graph-RAG Architecture Copilot** and **PR Refactor Impact Simulator** backed by Google Gemini 2.5 Flash.

Instead of feeding an entire repository into an LLM or relying on flat vector chunks that miss call-graph structure, RepoGraph AI parses deterministic import/export relationships across TypeScript, JavaScript, Python, and Go files and retrieves only the 1-hop BFS subgraph relevant to a developer's question.

---

## 2. Problem Statement

Modern AI coding tools and code review workflows rely heavily on flat-file or vector-based RAG, which treats source code like disconnected prose. Because vector similarity ignores **structural edges** (imports, callers, and transitive dependents):
1. Developers refactoring a core utility or DB helper cannot easily see the full **downstream blast radius** before opening a PR.
2. AI assistants burn massive token budgets dumping irrelevant files or miss critical transitive callers, causing silent regressions.

---

## 3. Startup Inspiration & Funding Reference

RepoGraph AI is inspired by two **Y Combinator Summer 2026 (S26)** startups transforming code intelligence via knowledge graphs:

| Startup | Batch & Funding Context | Core Innovation |
|---|---|---|
| **GitNexus (Akon Labs)** | **Y Combinator Summer 2026 (S26)** | Zero-setup codebase knowledge graph engine mapping execution flows, symbol callers, and refactoring blast radius for AI coding agents. |
| **Graphify** (created by Safi Shamsi) | **Y Combinator Summer 2026 (S26)** | Converts codebases, SQL schemas, and docs into traversable knowledge graphs without a vector database, slashing LLM token consumption per query. |

---

## 4. Open-Source Repository Reference & License

- **Reference Projects:**
  - **GitNexus** (`Akon Labs` / `gitnexus.app`) — Licensed under **PolyForm Noncommercial 1.0.0** (free for personal, academic, and research use).
  - **Graphify** (`graphifyy` / GitHub open-source knowledge graph engine) — Open-source AST/Tree-sitter knowledge graph & MCP tooling.
- **How RepoGraph AI differs:** Rather than requiring a local CLI or Node/Python daemon, RepoGraph AI delivers a **zero-install, browser-native Next.js + PostgreSQL + Gemini web studio** where anyone can paste a public GitHub URL, visually explore the dependency graph, click any node to compute its BFS blast radius, and run Graph-RAG Q&A or PR impact simulations persisted in Supabase/PostgreSQL.

---

## 5. Features & Screenshots

### Implemented Features
- **Live GitHub Repository Ingestion (`/api/repos/analyze`):** Paste any public GitHub URL or `owner/repo` shorthand (`honojs/hono`, `expressjs/express`, `pallets/flask`, etc.). Fetches repo metadata, recursive git tree, and up to 40 prioritized source files.
- **Deterministic AST/Import Graph Engine (`src/lib/graphBuilder.ts`):** Parses ES6/CommonJS (`import`/`require`), Python (`from ... import` / `import`), and Go imports; resolves `@/` and relative paths; computes **PageRank centrality hotspots**, **DFS circular dependency detection**, and cluster-grouped force coordinates.
- **Interactive Knowledge Graph Canvas (`KnowledgeGraphCanvas.tsx`):** Pan/zoom SVG graph color-coded by module type (`API`, `Core/Lib`, `Component`, `Page`, `Test`), file/symbol search filter, and one-click `graph.json` export.
- **Real-Time BFS Blast-Radius Analyzer:** Click any file node to highlight **1-hop direct callers** (rose), **transitive dependents** (amber), and **forward dependencies** (sky), with `LOW / MEDIUM / HIGH / CRITICAL` risk classification.
- **Graph-RAG Architecture Copilot (`/api/ai/ask`):** Retrieves only the 1-hop BFS neighborhood around query-matched nodes and displays the exact **prompt token savings %**.
- **PR Refactor Impact Simulator (`/api/ai/impact`):** Combines BFS blast radius with Gemini 2.5 Flash to generate a file-by-file breaking-change & test checklist.
- **Startup Research & Architecture Page (`/research`):** Built-in visual case study for presentations and evaluation.

> _Screenshots / Demo Video: Add captured UI screenshots under `docs/screenshots/` after deployment._

---

## 6. Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Interactive SVG Graph Renderer
- **Backend:** Next.js Route Handlers (`/api/repos`, `/api/repos/analyze`, `/api/ai/ask`, `/api/ai/impact`, `/api/health`) + Zod validation
- **Database:** PostgreSQL / Supabase (`pg` connection pool + `supabase/schema.sql`) with automatic local JSON fallback (`.data/repograph-db.json`)
- **AI Engine:** Google Gemini (`@google/genai`, `gemini-2.5-flash`) with strict JSON `responseSchema`
- **External API:** GitHub REST API + `raw.githubusercontent.com`
- **Deployment:** Vercel + Supabase PostgreSQL

---

## 7. AI Implementation Details

1. **Deterministic Graph First, LLM Second:** Static import/export parsing and BFS/DFS/PageRank run deterministically in TypeScript (`src/lib/graphBuilder.ts`) so graph edges and blast-radius metrics are 100% factual and never hallucinated.
2. **Graph-RAG Subgraph Packing (`retrieveGraphRagContext`):** Scores nodes by keyword + symbol match + PageRank centrality, expands 1 hop along graph edges, and passes only the top ~6–8 high-signal files into Gemini—achieving ~60–85% token reduction compared to full-repo prompting.
3. **Structured JSON Schemas (`src/lib/gemini.ts`):** Architecture summaries, cited file paths, and PR refactor checklists use OpenAPI `responseSchema` for reliable UI rendering.

---

## 8. Installation Instructions

### Prerequisites
- Node.js 20+ (tested on Node 26)
- Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
- Optional: PostgreSQL / Supabase `DATABASE_URL` (auto-bootstraps tables on first query, or run `supabase/schema.sql`)

### Local Setup
```bash
git clone https://github.com/JagguDada01/RepoGraphAI.git
cd RepoGraphAI
npm install
cp .env.example .env.local
# Edit .env.local and set GEMINI_API_KEY (and optionally DATABASE_URL)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification Commands
```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

---

## 9. Live Deployment & Portfolio Links

- **Live Deployment:** _Deploy to Vercel and paste URL here (e.g., `https://repograph-ai.vercel.app`)_
- **Personal Portfolio Domain:** _Connect custom domain (e.g., `jagjeetkumar.dev` / `.tech`) linking to this project_
- **YouTube Demo Video:** _Add 5–10 minute walkthrough link here_

---

## 10. Future Scope

- Tree-sitter WebAssembly call-graph extraction at function/method granularity (not just file-level imports)
- GitHub App webhook integration to automatically post Blast-Radius comments on every Pull Request
- Multi-repository microservice graph stitching across separate backend/frontend repos
- Live Model Context Protocol (MCP) server endpoint so Cursor and Claude Code can query RepoGraph directly
