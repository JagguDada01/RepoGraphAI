import type {
  BlastRadiusReport,
  CyclePath,
  GraphEdge,
  GraphMetrics,
  GraphNode,
  NodeKind,
} from "@/types/graph";

export interface SourceFileInput {
  path: string;
  content: string;
  sizeBytes?: number;
}

export function parseGithubRepoUrl(input: string): {
  owner: string;
  repo: string;
  slug: string;
  url: string;
} | null {
  const trimmed = input.trim().replace(/\/+$/, "").replace(/\.git$/, "");
  if (!trimmed) return null;

  // Match owner/repo directly
  const shortMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  if (shortMatch) {
    const [, owner, repo] = shortMatch;
    return {
      owner,
      repo,
      slug: `${owner}/${repo}`,
      url: `https://github.com/${owner}/${repo}`,
    };
  }

  try {
    const normalized = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
    const u = new URL(normalized);
    if (!u.hostname.toLowerCase().includes("github.com")) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    const [owner, repo] = parts;
    return {
      owner,
      repo,
      slug: `${owner}/${repo}`,
      url: `https://github.com/${owner}/${repo}`,
    };
  } catch {
    return null;
  }
}

export function detectLanguage(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".tsx") || lower.endsWith(".ts")) return "TypeScript";
  if (lower.endsWith(".jsx") || lower.endsWith(".js") || lower.endsWith(".mjs"))
    return "JavaScript";
  if (lower.endsWith(".py")) return "Python";
  if (lower.endsWith(".go")) return "Go";
  if (lower.endsWith(".rs")) return "Rust";
  if (lower.endsWith(".sql")) return "SQL";
  if (lower.endsWith(".json")) return "JSON";
  return "Text";
}

export function inferNodeKind(filePath: string): NodeKind {
  const lower = filePath.toLowerCase();
  if (lower.includes("test") || lower.includes("__tests__") || lower.endsWith(".spec.ts"))
    return "test";
  if (lower.includes("/api/") || lower.includes("route.") || lower.includes("routes/") || lower.includes("router"))
    return "api";
  if (lower.includes("component") || lower.endsWith(".tsx") || lower.endsWith(".jsx")) {
    if (lower.endsWith("page.tsx") || lower.endsWith("layout.tsx") || lower.includes("/pages/"))
      return "page";
    return "component";
  }
  if (lower.includes("/lib/") || lower.includes("/utils/") || lower.includes("/services/") || lower.includes("/core/"))
    return "lib";
  if (lower.endsWith(".config.ts") || lower.endsWith(".config.js") || lower.endsWith("package.json") || lower.endsWith(".sql"))
    return "config";
  return "module";
}

export function inferCluster(filePath: string): string {
  const parts = filePath.split("/").filter(Boolean);
  if (parts.length <= 1) return "root";
  if (parts[0] === "src" && parts.length >= 3) return `${parts[0]}/${parts[1]}`;
  return parts[0];
}

export interface ParsedDependencies {
  imports: Array<{ specifier: string; symbols: string[] }>;
  exports: string[];
}

export function extractSourceImportsAndExports(
  filePath: string,
  content: string
): ParsedDependencies {
  const lang = detectLanguage(filePath);
  const imports: Array<{ specifier: string; symbols: string[] }> = [];
  const exports = new Set<string>();

  if (lang === "TypeScript" || lang === "JavaScript") {
    // import Foo, { a, b as c } from 'spec'
    const esImportRe =
      /import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = esImportRe.exec(content)) !== null) {
      const clause = m[1].trim();
      const spec = m[2].trim();
      const syms = clause
        .replace(/[{}\n\r*]/g, " ")
        .split(/[,\s]+/)
        .filter((s) => s && s !== "as" && s !== "type");
      imports.push({ specifier: spec, symbols: syms.slice(0, 6) });
    }

    // side-effect import 'spec'
    const sideEffectRe = /import\s+['"]([^'"]+)['"]/g;
    while ((m = sideEffectRe.exec(content)) !== null) {
      imports.push({ specifier: m[1].trim(), symbols: [] });
    }

    // require('spec') or dynamic import('spec')
    const reqRe = /(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((m = reqRe.exec(content)) !== null) {
      imports.push({ specifier: m[1].trim(), symbols: [] });
    }

    // export function / class / const / type / interface
    const expRe =
      /export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|type|interface|enum)\s+([a-zA-Z0-9_$]+)/g;
    while ((m = expRe.exec(content)) !== null) {
      exports.add(m[1]);
    }
  } else if (lang === "Python") {
    const fromRe = /^from\s+([a-zA-Z0-9_.]+)\s+import\s+([^\n#]+)/gm;
    let m: RegExpExecArray | null;
    while ((m = fromRe.exec(content)) !== null) {
      const spec = m[1].trim();
      const syms = m[2]
        .split(",")
        .map((s) => s.trim().split(/\s+/)[0])
        .filter(Boolean);
      imports.push({ specifier: spec, symbols: syms.slice(0, 6) });
    }

    const impRe = /^import\s+([a-zA-Z0-9_.,\s]+)/gm;
    while ((m = impRe.exec(content)) !== null) {
      for (const mod of m[1].split(",")) {
        const clean = mod.trim().split(/\s+/)[0];
        if (clean) imports.push({ specifier: clean, symbols: [] });
      }
    }

    const defRe = /^(?:async\s+)?(?:def|class)\s+([a-zA-Z0-9_]+)/gm;
    while ((m = defRe.exec(content)) !== null) {
      if (!m[1].startsWith("_")) exports.add(m[1]);
    }
  } else if (lang === "Go") {
    const goSingleRe = /import\s+(?:[a-zA-Z0-9_]+\s+)?"([^"]+)"/g;
    let m: RegExpExecArray | null;
    while ((m = goSingleRe.exec(content)) !== null) {
      imports.push({ specifier: m[1], symbols: [] });
    }
    const goFuncRe = /^func\s+([A-Z][a-zA-Z0-9_]*)\s*\(/gm;
    while ((m = goFuncRe.exec(content)) !== null) {
      exports.add(m[1]);
    }
  }

  return { imports, exports: Array.from(exports).slice(0, 14) };
}

function normalizePosix(p: string): string {
  const parts = p.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

export function resolveImportTarget(
  sourcePath: string,
  specifier: string,
  fileSet: Set<string>
): string | null {
  const candidates: string[] = [];
  const exts = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".go"];
  const indexExts = ["/index.ts", "/index.tsx", "/index.js", "/__init__.py"];

  if (specifier.startsWith(".")) {
    // JS/TS relative or Python relative (.foo)
    if (sourcePath.endsWith(".py") && !specifier.startsWith("./") && !specifier.startsWith("../")) {
      const dots = specifier.match(/^\.+/)?.[0].length ?? 1;
      const rest = specifier.slice(dots).replace(/\./g, "/");
      const dirParts = sourcePath.split("/").slice(0, -dots);
      const base = [...dirParts, rest].filter(Boolean).join("/");
      candidates.push(base);
    } else {
      const sourceDir = sourcePath.split("/").slice(0, -1).join("/");
      const base = normalizePosix(sourceDir ? `${sourceDir}/${specifier}` : specifier);
      candidates.push(base);
    }
  } else if (specifier.startsWith("@/") || specifier.startsWith("~/")) {
    const rest = specifier.slice(2);
    const srcIdx = sourcePath.indexOf("/src/");
    if (srcIdx !== -1) {
      const subRoot = sourcePath.slice(0, srcIdx);
      candidates.push(`${subRoot}/src/${rest}`, `${subRoot}/${rest}`);
    } else {
      const firstSeg = sourcePath.split("/")[0];
      if (firstSeg && sourcePath.includes("/")) {
        candidates.push(`${firstSeg}/src/${rest}`, `${firstSeg}/${rest}`);
      }
    }
    candidates.push(`src/${rest}`, rest);
  } else if (sourcePath.endsWith(".py")) {
    const dotted = specifier.replace(/\./g, "/");
    const appIdx = sourcePath.indexOf("/app/");
    if (appIdx !== -1) {
      const pyRoot = sourcePath.slice(0, appIdx);
      candidates.push(`${pyRoot}/${dotted}`, `${pyRoot}/app/${dotted}`);
    }
    const firstSeg = sourcePath.split("/")[0];
    if (firstSeg && sourcePath.includes("/")) {
      candidates.push(`${firstSeg}/${dotted}`, `${firstSeg}/src/${dotted}`);
    }
    candidates.push(dotted, `src/${dotted}`, `app/${dotted}`);
  } else {
    // Check if internal workspace path match exists
    const clean = specifier.replace(/^@[^/]+\//, "");
    if (clean.includes("/")) {
      candidates.push(clean, `src/${clean}`);
    }
  }

  for (const base of candidates) {
    for (const ext of exts) {
      const tryPath = `${base}${ext}`;
      if (fileSet.has(tryPath) && tryPath !== sourcePath) return tryPath;
    }
    for (const idx of indexExts) {
      const tryPath = `${base}${idx}`;
      if (fileSet.has(tryPath) && tryPath !== sourcePath) return tryPath;
    }
  }

  return null;
}

function detectCycles(nodes: GraphNode[], edges: GraphEdge[]): CyclePath[] {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) adj.get(e.source)?.push(e.target);

  const state = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 done
  const stack: string[] = [];
  const cycles: CyclePath[] = [];
  const seenSig = new Set<string>();

  const dfs = (u: string) => {
    if (cycles.length >= 6) return;
    state.set(u, 1);
    stack.push(u);

    for (const v of adj.get(u) ?? []) {
      const st = state.get(v) ?? 0;
      if (st === 1) {
        const idx = stack.indexOf(v);
        if (idx !== -1) {
          const cycle = [...stack.slice(idx), v];
          const sig = [...cycle].sort().join("|");
          if (!seenSig.has(sig)) {
            seenSig.add(sig);
            cycles.push({ nodes: cycle });
          }
        }
      } else if (st === 0) {
        dfs(v);
      }
    }

    stack.pop();
    state.set(u, 2);
  };

  for (const n of nodes) {
    if ((state.get(n.id) ?? 0) === 0) dfs(n.id);
  }
  return cycles;
}

function computePageRank(nodes: GraphNode[], edges: GraphEdge[]): Map<string, number> {
  const n = nodes.length;
  const scores = new Map<string, number>();
  if (n === 0) return scores;

  const incoming = new Map<string, string[]>();
  const outCount = new Map<string, number>();
  for (const node of nodes) {
    scores.set(node.id, 1 / n);
    incoming.set(node.id, []);
    outCount.set(node.id, 0);
  }
  for (const edge of edges) {
    incoming.get(edge.target)?.push(edge.source);
    outCount.set(edge.source, (outCount.get(edge.source) ?? 0) + 1);
  }

  const d = 0.85;
  for (let iter = 0; iter < 14; iter++) {
    const next = new Map<string, number>();
    for (const node of nodes) {
      let sum = 0;
      for (const src of incoming.get(node.id) ?? []) {
        const deg = outCount.get(src) || 1;
        sum += (scores.get(src) ?? 0) / deg;
      }
      next.set(node.id, (1 - d) / n + d * sum);
    }
    for (const [k, v] of next) scores.set(k, v);
  }

  const maxVal = Math.max(...scores.values(), 1e-6);
  const minVal = Math.min(...scores.values());
  const span = Math.max(1e-6, maxVal - minVal);
  for (const [k, v] of scores) {
    const normalized = Math.round(15 + ((v - minVal) / span) * 85);
    scores.set(k, normalized);
  }
  return scores;
}

function computeClusterLayout(
  nodes: GraphNode[],
  edges: GraphEdge[]
): void {
  const clusters = Array.from(new Set(nodes.map((n) => n.cluster)));
  const cx = 500;
  const cy = 350;
  const clusterCenters = new Map<string, { x: number; y: number }>();

  clusters.forEach((c, idx) => {
    const angle = (idx / Math.max(1, clusters.length)) * Math.PI * 2 - Math.PI / 2;
    const radiusX = clusters.length <= 1 ? 0 : 280;
    const radiusY = clusters.length <= 1 ? 0 : 190;
    clusterCenters.set(c, {
      x: cx + Math.cos(angle) * radiusX,
      y: cy + Math.sin(angle) * radiusY,
    });
  });

  // Initial deterministic placement around cluster centers
  const perClusterIdx = new Map<string, number>();
  nodes.forEach((node) => {
    const idx = perClusterIdx.get(node.cluster) ?? 0;
    perClusterIdx.set(node.cluster, idx + 1);
    const center = clusterCenters.get(node.cluster) ?? { x: cx, y: cy };
    const ringAngle = idx * 1.45;
    const ringDist = 28 + Math.sqrt(idx) * 34;
    node.x = center.x + Math.cos(ringAngle) * ringDist;
    node.y = center.y + Math.sin(ringAngle) * ringDist;
  });

  // Lightweight spring relaxation (35 deterministic iterations)
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  for (let step = 0; step < 35; step++) {
    // Repulsion between nearby nodes
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.1;
        if (dist < 110) {
          const push = ((110 - dist) / dist) * 0.18;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
    // Attraction along edges
    for (const e of edges) {
      const a = nodeMap.get(e.source);
      const b = nodeMap.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.1;
      if (dist > 130) {
        const pull = ((dist - 130) / dist) * 0.06;
        a.x += dx * pull;
        a.y += dy * pull;
        b.x -= dx * pull;
        b.y -= dy * pull;
      }
    }
    // Clamp within canvas bounds
    for (const n of nodes) {
      n.x = Math.min(930, Math.max(70, Number(n.x.toFixed(1))));
      n.y = Math.min(630, Math.max(70, Number(n.y.toFixed(1))));
    }
  }
}

export function buildKnowledgeGraph(
  files: SourceFileInput[],
  totalFilesScanned = files.length
): { nodes: GraphNode[]; edges: GraphEdge[]; metrics: GraphMetrics } {
  const fileSet = new Set(files.map((f) => f.path));
  const edgeMap = new Map<string, GraphEdge>();

  const nodes: GraphNode[] = files.map((f) => {
    const parsed = extractSourceImportsAndExports(f.path, f.content);
    for (const imp of parsed.imports) {
      const target = resolveImportTarget(f.path, imp.specifier, fileSet);
      if (target) {
        const edgeId = `${f.path}->${target}`;
        if (!edgeMap.has(edgeId)) {
          edgeMap.set(edgeId, {
            id: edgeId,
            source: f.path,
            target,
            symbols: imp.symbols,
          });
        }
      }
    }

    const lines = f.content.split("\n");
    return {
      id: f.path,
      label: f.path.split("/").pop() || f.path,
      cluster: inferCluster(f.path),
      kind: inferNodeKind(f.path),
      language: detectLanguage(f.path),
      sizeBytes: f.sizeBytes ?? f.content.length,
      lineCount: lines.length,
      exports: parsed.exports,
      inDegree: 0,
      outDegree: 0,
      centralityScore: 20,
      x: 500,
      y: 350,
      snippet: lines.slice(0, 45).join("\n").slice(0, 1800),
    };
  });

  const edges = Array.from(edgeMap.values());
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const e of edges) {
    const src = nodeMap.get(e.source);
    const tgt = nodeMap.get(e.target);
    if (src) src.outDegree += 1;
    if (tgt) tgt.inDegree += 1;
  }

  const ranks = computePageRank(nodes, edges);
  for (const node of nodes) {
    node.centralityScore = ranks.get(node.id) ?? 20;
  }

  computeClusterLayout(nodes, edges);

  const cycles = detectCycles(nodes, edges);
  const topHotspots = [...nodes]
    .sort((a, b) => b.centralityScore - a.centralityScore || b.inDegree - a.inDegree)
    .slice(0, 5)
    .map((n) => ({
      id: n.id,
      label: n.label,
      score: n.centralityScore,
      inDegree: n.inDegree,
    }));

  const clusterCountsMap = new Map<string, number>();
  for (const n of nodes) {
    clusterCountsMap.set(n.cluster, (clusterCountsMap.get(n.cluster) ?? 0) + 1);
  }
  const clusterCounts = Array.from(clusterCountsMap.entries())
    .map(([cluster, count]) => ({ cluster, count }))
    .sort((a, b) => b.count - a.count);

  const maxPossibleEdges = Math.max(1, nodes.length * (nodes.length - 1));
  const metrics: GraphMetrics = {
    totalFilesScanned,
    totalNodes: nodes.length,
    totalEdges: edges.length,
    density: Number(((edges.length / maxPossibleEdges) * 100).toFixed(2)),
    circularDependencies: cycles,
    topHotspots,
    clusterCounts,
  };

  return { nodes, edges, metrics };
}

export function computeBlastRadius(
  nodes: GraphNode[],
  edges: GraphEdge[],
  targetId: string
): BlastRadiusReport {
  const reverseAdj = new Map<string, string[]>();
  const forwardAdj = new Map<string, string[]>();
  for (const n of nodes) {
    reverseAdj.set(n.id, []);
    forwardAdj.set(n.id, []);
  }
  for (const e of edges) {
    reverseAdj.get(e.target)?.push(e.source);
    forwardAdj.get(e.source)?.push(e.target);
  }

  const directDependents = Array.from(new Set(reverseAdj.get(targetId) ?? []));
  const directDependencies = Array.from(new Set(forwardAdj.get(targetId) ?? []));

  // BFS for transitive dependents (excluding target and 1-hop direct)
  const visited = new Set<string>([targetId, ...directDependents]);
  const queue = [...directDependents];
  const transitiveDependents: string[] = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const parent of reverseAdj.get(curr) ?? []) {
      if (!visited.has(parent)) {
        visited.add(parent);
        transitiveDependents.push(parent);
        queue.push(parent);
      }
    }
  }

  const totalAffected = directDependents.length + transitiveDependents.length;
  const denom = Math.max(1, nodes.length - 1);
  const affectedPct = Math.round((totalAffected / denom) * 100);

  let riskLevel: BlastRadiusReport["riskLevel"] = "LOW";
  if (affectedPct >= 45 || totalAffected >= 8) riskLevel = "CRITICAL";
  else if (affectedPct >= 22 || totalAffected >= 4) riskLevel = "HIGH";
  else if (totalAffected >= 1) riskLevel = "MEDIUM";

  return {
    targetId,
    directDependents,
    transitiveDependents,
    directDependencies,
    riskLevel,
    affectedPct,
  };
}

export function retrieveGraphRagContext(
  nodes: GraphNode[],
  edges: GraphEdge[],
  query: string,
  focusNodeId?: string
): { selectedNodes: GraphNode[]; tokenSavingsPct: number } {
  if (nodes.length === 0) return { selectedNodes: [], tokenSavingsPct: 0 };

  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9_./-]+/)
    .filter((t) => t.length >= 2);

  const scored = nodes.map((n) => {
    let score = n.centralityScore * 0.15;
    if (focusNodeId && n.id === focusNodeId) score += 200;
    const hay = `${n.id} ${n.exports.join(" ")} ${n.snippet}`.toLowerCase();
    for (const tok of tokens) {
      if (n.id.toLowerCase().includes(tok)) score += 35;
      else if (hay.includes(tok)) score += 12;
    }
    return { node: n, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const seeds = scored.slice(0, 3).map((s) => s.node.id);
  const selectedIds = new Set<string>(seeds);

  // 1-hop neighborhood expansion (Graphify/GitNexus context packing)
  for (const e of edges) {
    if (seeds.includes(e.source)) selectedIds.add(e.target);
    if (seeds.includes(e.target)) selectedIds.add(e.source);
  }

  const selectedNodes = nodes
    .filter((n) => selectedIds.has(n.id))
    .sort((a, b) => b.centralityScore - a.centralityScore)
    .slice(0, 8);

  const totalChars = Math.max(1, nodes.reduce((acc, n) => acc + n.snippet.length, 0));
  const usedChars = selectedNodes.reduce((acc, n) => acc + n.snippet.length, 0);
  const tokenSavingsPct = Math.max(
    0,
    Math.min(95, Math.round((1 - usedChars / totalChars) * 100))
  );

  return { selectedNodes, tokenSavingsPct };
}
