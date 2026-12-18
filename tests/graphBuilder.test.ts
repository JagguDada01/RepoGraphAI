import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildKnowledgeGraph,
  computeBlastRadius,
  parseGithubRepoUrl,
  retrieveGraphRagContext,
} from "../src/lib/graphBuilder.ts";

describe("RepoGraph AI Graph Engine", () => {
  it("parses GitHub URLs and owner/repo shorthand", () => {
    const a = parseGithubRepoUrl("https://github.com/honojs/hono/");
    assert.equal(a?.slug, "honojs/hono");
    assert.equal(a?.owner, "honojs");
    assert.equal(a?.repo, "hono");

    const b = parseGithubRepoUrl("fastapi/fastapi");
    assert.equal(b?.url, "https://github.com/fastapi/fastapi");

    assert.equal(parseGithubRepoUrl("https://gitlab.com/foo/bar"), null);
  });

  it("builds TS/JS dependency graph, detects cycles, and ranks hotspots", () => {
    const graph = buildKnowledgeGraph([
      {
        path: "src/app/page.tsx",
        content: `import { Panel } from "@/components/Panel";\nexport default function Page() {}`,
      },
      {
        path: "src/components/Panel.tsx",
        content: `import { computeMetric } from "../lib/math";\nexport function Panel() {}`,
      },
      {
        path: "src/lib/math.ts",
        content: `import { Panel } from "@/components/Panel";\nexport function computeMetric() { return 1; }`,
      },
    ]);

    assert.equal(graph.nodes.length, 3);
    assert.equal(graph.edges.length, 3);
    assert.equal(graph.metrics.circularDependencies.length, 1);
    assert.ok(graph.metrics.topHotspots.length > 0);
  });

  it("computes BFS 1-hop and transitive blast radius accurately", () => {
    const graph = buildKnowledgeGraph([
      { path: "src/db.ts", content: `export function query() {}` },
      { path: "src/service.ts", content: `import { query } from "./db";\nexport function load() {}` },
      { path: "src/api.ts", content: `import { load } from "./service";\nexport function handler() {}` },
      { path: "src/unrelated.ts", content: `export const x = 1;` },
    ]);

    const blast = computeBlastRadius(graph.nodes, graph.edges, "src/db.ts");
    assert.deepEqual(blast.directDependents, ["src/service.ts"]);
    assert.deepEqual(blast.transitiveDependents, ["src/api.ts"]);
    assert.equal(blast.affectedPct, 67);
    assert.equal(blast.riskLevel, "CRITICAL");
  });

  it("retrieves minimal 1-hop Graph-RAG subgraph with positive token savings", () => {
    const files = [
      { path: "src/core/auth.ts", content: `export function verifyJwt() { return true; }\n`.repeat(10) },
      { path: "src/api/login.ts", content: `import { verifyJwt } from "../core/auth";\nexport function login() {}\n`.repeat(10) },
      ...Array.from({ length: 12 }, (_, i) => ({
        path: `src/widgets/Widget${i}.tsx`,
        content: `export function Widget${i}() { return ${i}; }\n`.repeat(12),
      })),
    ];

    const graph = buildKnowledgeGraph(files);
    const rag = retrieveGraphRagContext(graph.nodes, graph.edges, "how does auth verifyJwt work?", "src/core/auth.ts");
    assert.ok(rag.selectedNodes.some((n) => n.id === "src/core/auth.ts"));
    assert.ok(rag.selectedNodes.some((n) => n.id === "src/api/login.ts"));
    assert.ok(rag.tokenSavingsPct > 40);
  });
});
