import type { SourceFileInput } from "@/lib/graphBuilder";

export interface GithubRepoSnapshot {
  slug: string;
  url: string;
  description: string;
  stars: number;
  primaryLanguage: string;
  defaultBranch: string;
  licenseName: string;
  totalFilesInTree: number;
  readmeSnippet: string;
  files: SourceFileInput[];
}

const CODE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".py",
  ".go",
];

const IGNORED_SEGMENTS = [
  "node_modules/",
  ".next/",
  "dist/",
  "build/",
  "coverage/",
  "__pycache__/",
  ".venv/",
  "venv/",
  ".git/",
  "vendor/",
  "public/",
  "assets/",
  "migrations/",
];

function scoreFilePriority(path: string): number {
  const lower = path.toLowerCase();
  let score = 0;
  if (lower.startsWith("src/")) score += 30;
  if (lower.startsWith("app/")) score += 25;
  if (lower.includes("/api/") || lower.includes("route.") || lower.includes("router")) score += 20;
  if (lower.includes("/lib/") || lower.includes("/core/") || lower.includes("/services/")) score += 20;
  if (lower.includes("/components/")) score += 14;
  if (lower.includes("main.") || lower.includes("index.") || lower.includes("server.") || lower.includes("app.")) score += 18;
  if (lower.includes("test") || lower.includes(".spec.")) score -= 12;
  // Prefer shallower core files first
  score -= path.split("/").length * 2;
  return score;
}

export async function fetchGithubRepoSnapshot(
  owner: string,
  repo: string,
  maxFiles = 40
): Promise<GithubRepoSnapshot> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "RepoGraph-AI-Explorer",
  };
  const ghToken = process.env.GITHUB_TOKEN?.trim();
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
  }

  const metaRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers,
    cache: "no-store",
  });
  if (!metaRes.ok) {
    if (metaRes.status === 404) {
      throw new Error(`Repository "${owner}/${repo}" not found or is private.`);
    }
    if (metaRes.status === 403) {
      throw new Error("GitHub API rate limit reached. Try again shortly or configure GITHUB_TOKEN.");
    }
    throw new Error(`GitHub API error (${metaRes.status})`);
  }

  const meta = (await metaRes.json()) as {
    full_name: string;
    html_url: string;
    description: string | null;
    stargazers_count: number;
    language: string | null;
    default_branch: string;
    license: { spdx_id?: string; name?: string } | null;
  };

  const branch = meta.default_branch || "main";
  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers, cache: "no-store" }
  );
  if (!treeRes.ok) {
    throw new Error(`Failed to fetch repository file tree (${treeRes.status}).`);
  }

  const treeData = (await treeRes.json()) as {
    tree: Array<{ path: string; type: string; size?: number }>;
  };

  const blobs = (treeData.tree || []).filter((item) => item.type === "blob");
  const readmeItem = blobs.find((b) => /^readme\.md$/i.test(b.path));

  const codeBlobs = blobs
    .filter((b) => {
      const lower = b.path.toLowerCase();
      if (IGNORED_SEGMENTS.some((seg) => lower.includes(seg))) return false;
      if ((b.size ?? 0) > 120_000) return false;
      return CODE_EXTENSIONS.some((ext) => lower.endsWith(ext));
    })
    .sort((a, b) => scoreFilePriority(b.path) - scoreFilePriority(a.path))
    .slice(0, maxFiles);

  if (codeBlobs.length === 0) {
    throw new Error(
      `No supported source files (.ts, .tsx, .js, .jsx, .py, .go) found in ${owner}/${repo}.`
    );
  }

  const fetchRaw = async (filePath: string): Promise<string> => {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(
      branch
    )}/${filePath.split("/").map(encodeURIComponent).join("/")}`;
    const r = await fetch(rawUrl, { cache: "no-store" });
    if (!r.ok) return "";
    return r.text();
  };

  const [readmeSnippet, ...contents] = await Promise.all([
    readmeItem ? fetchRaw(readmeItem.path).then((t) => t.slice(0, 2500)) : Promise.resolve(""),
    ...codeBlobs.map((b) => fetchRaw(b.path)),
  ]);

  const files: SourceFileInput[] = [];
  codeBlobs.forEach((b, i) => {
    const content = contents[i];
    if (content && content.trim().length > 0) {
      files.push({
        path: b.path,
        content,
        sizeBytes: b.size ?? content.length,
      });
    }
  });

  return {
    slug: meta.full_name,
    url: meta.html_url,
    description: meta.description || "Public GitHub repository",
    stars: meta.stargazers_count ?? 0,
    primaryLanguage: meta.language || "TypeScript",
    defaultBranch: branch,
    licenseName: meta.license?.spdx_id || meta.license?.name || "Unknown",
    totalFilesInTree: blobs.length,
    readmeSnippet,
    files,
  };
}
