-- RepoGraph AI — PostgreSQL / Supabase Schema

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
