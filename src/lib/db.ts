import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { createSeedRepos } from "@/lib/seedRepos";
import type { DbStatus, GraphQaMessage, RepoAnalysis } from "@/types/graph";

interface JsonStore {
  repos: RepoAnalysis[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), ".data", "repograph-db.json");

let pgPool: Pool | null = null;
let pgBootstrapped = false;
let memoryStore: JsonStore | null = null;

function getPool(): Pool | null {
  const conn = process.env.DATABASE_URL?.trim();
  if (!conn) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: conn,
      ssl:
        conn.includes("localhost") || conn.includes("127.0.0.1")
          ? undefined
          : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pgPool;
}

async function ensurePgSchema(pool: Pool): Promise<void> {
  if (pgBootstrapped) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS repos (
      id TEXT PRIMARY KEY,
      repo_slug TEXT NOT NULL,
      repo_url TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      stars INTEGER NOT NULL DEFAULT 0,
      primary_language TEXT NOT NULL DEFAULT 'TypeScript',
      default_branch TEXT NOT NULL DEFAULT 'main',
      license_name TEXT NOT NULL DEFAULT 'Unknown',
      nodes JSONB NOT NULL,
      edges JSONB NOT NULL,
      metrics JSONB NOT NULL,
      architecture JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_repos_slug ON repos(repo_slug);
    CREATE TABLE IF NOT EXISTS repo_messages (
      id TEXT PRIMARY KEY,
      repo_id TEXT NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      cited_nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
      token_savings_pct INTEGER,
      mode TEXT NOT NULL DEFAULT 'qa',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_repo_messages_repo_id ON repo_messages(repo_id);
  `);

  const countRes = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM repos"
  );
  if (Number(countRes.rows[0]?.count ?? "0") === 0) {
    for (const repo of createSeedRepos()) {
      await insertRepoPg(pool, repo);
    }
  }
  pgBootstrapped = true;
}

async function insertRepoPg(pool: Pool, r: RepoAnalysis): Promise<void> {
  await pool.query(
    `INSERT INTO repos (id, repo_slug, repo_url, description, stars, primary_language, default_branch, license_name, nodes, edges, metrics, architecture, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb, $13, $14)
     ON CONFLICT (id) DO NOTHING`,
    [
      r.id,
      r.repoSlug,
      r.repoUrl,
      r.description,
      r.stars,
      r.primaryLanguage,
      r.defaultBranch,
      r.licenseName,
      JSON.stringify(r.nodes),
      JSON.stringify(r.edges),
      JSON.stringify(r.metrics),
      JSON.stringify(r.architecture),
      r.createdAt,
      r.updatedAt,
    ]
  );

  for (const m of r.qaHistory) {
    await pool.query(
      `INSERT INTO repo_messages (id, repo_id, role, content, cited_nodes, token_savings_pct, mode, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)
       ON CONFLICT (id) DO NOTHING`,
      [
        m.id,
        m.repoId,
        m.role,
        m.content,
        JSON.stringify(m.citedNodes),
        m.tokenSavingsPct ?? null,
        m.mode,
        m.createdAt,
      ]
    );
  }
}

function readLocalStore(): JsonStore {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const raw = fs.readFileSync(LOCAL_DB_PATH, "utf-8");
      const parsed = JSON.parse(raw) as JsonStore;
      if (Array.isArray(parsed.repos) && parsed.repos.length > 0) {
        memoryStore = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore and seed
  }
  const seeded: JsonStore = { repos: createSeedRepos() };
  writeLocalStore(seeded);
  return seeded;
}

function writeLocalStore(store: JsonStore): void {
  memoryStore = store;
  try {
    const dir = path.dirname(LOCAL_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // read-only serverless fs uses memoryStore
  }
}

export async function getDbStatus(): Promise<DbStatus> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePgSchema(pool);
      await pool.query("SELECT 1");
      return {
        mode: "postgres",
        connected: true,
        detail: "PostgreSQL / Supabase connected",
      };
    } catch (err) {
      return {
        mode: "memory",
        connected: false,
        detail: `PostgreSQL error (${err instanceof Error ? err.message : "unknown"}); using local fallback`,
      };
    }
  }
  readLocalStore();
  return {
    mode: "local-json",
    connected: true,
    detail: "Local JSON store (.data/repograph-db.json) — add DATABASE_URL for Supabase/PostgreSQL",
  };
}

export async function listRepos(): Promise<RepoAnalysis[]> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePgSchema(pool);
      const repoRes = await pool.query<{
        id: string;
        repo_slug: string;
        repo_url: string;
        description: string;
        stars: number;
        primary_language: string;
        default_branch: string;
        license_name: string;
        nodes: RepoAnalysis["nodes"];
        edges: RepoAnalysis["edges"];
        metrics: RepoAnalysis["metrics"];
        architecture: RepoAnalysis["architecture"];
        created_at: Date;
        updated_at: Date;
      }>("SELECT * FROM repos ORDER BY updated_at DESC");

      const msgRes = await pool.query<{
        id: string;
        repo_id: string;
        role: "user" | "assistant";
        content: string;
        cited_nodes: string[];
        token_savings_pct: number | null;
        mode: "qa" | "impact";
        created_at: Date;
      }>("SELECT * FROM repo_messages ORDER BY created_at ASC");

      return repoRes.rows.map((r) => ({
        id: r.id,
        repoSlug: r.repo_slug,
        repoUrl: r.repo_url,
        description: r.description,
        stars: r.stars,
        primaryLanguage: r.primary_language,
        defaultBranch: r.default_branch,
        licenseName: r.license_name,
        nodes: r.nodes,
        edges: r.edges,
        metrics: r.metrics,
        architecture: r.architecture,
        qaHistory: msgRes.rows
          .filter((m) => m.repo_id === r.id)
          .map((m) => ({
            id: m.id,
            repoId: m.repo_id,
            role: m.role,
            content: m.content,
            citedNodes: m.cited_nodes ?? [],
            tokenSavingsPct: m.token_savings_pct ?? undefined,
            mode: m.mode,
            createdAt: new Date(m.created_at).toISOString(),
          })),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      }));
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  return [...store.repos].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getRepoById(id: string): Promise<RepoAnalysis | null> {
  const all = await listRepos();
  return all.find((r) => r.id === id) ?? null;
}

export async function saveRepoAnalysis(repo: RepoAnalysis): Promise<RepoAnalysis> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePgSchema(pool);
      await insertRepoPg(pool, repo);
      return repo;
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  store.repos = [repo, ...store.repos.filter((r) => r.id !== repo.id)];
  writeLocalStore(store);
  return repo;
}

export async function deleteRepoById(id: string): Promise<boolean> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePgSchema(pool);
      const res = await pool.query("DELETE FROM repos WHERE id = $1", [id]);
      return (res.rowCount ?? 0) > 0;
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  const prevLen = store.repos.length;
  store.repos = store.repos.filter((r) => r.id !== id);
  writeLocalStore(store);
  return store.repos.length < prevLen;
}

export async function appendRepoMessages(messages: GraphQaMessage[]): Promise<void> {
  if (messages.length === 0) return;
  const pool = getPool();
  if (pool) {
    try {
      await ensurePgSchema(pool);
      for (const m of messages) {
        await pool.query(
          `INSERT INTO repo_messages (id, repo_id, role, content, cited_nodes, token_savings_pct, mode, created_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)`,
          [
            m.id,
            m.repoId,
            m.role,
            m.content,
            JSON.stringify(m.citedNodes),
            m.tokenSavingsPct ?? null,
            m.mode,
            m.createdAt,
          ]
        );
      }
      await pool.query("UPDATE repos SET updated_at = NOW() WHERE id = $1", [
        messages[0].repoId,
      ]);
      return;
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  for (const m of messages) {
    const repo = store.repos.find((r) => r.id === m.repoId);
    if (repo) {
      repo.qaHistory.push(m);
      repo.updatedAt = m.createdAt;
    }
  }
  writeLocalStore(store);
}
