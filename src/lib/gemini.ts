import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { computeBlastRadius, retrieveGraphRagContext } from "@/lib/graphBuilder";
import type {
  ArchitectureInsight,
  GraphEdge,
  GraphMetrics,
  GraphNode,
  RepoAnalysis,
} from "@/types/graph";

function tryGetGeminiClient(apiKeyOverride?: string): {
  ai: GoogleGenAI;
  model: string;
} | null {
  const key = (apiKeyOverride?.trim() || process.env.GEMINI_API_KEY?.trim() || "");
  if (!key || key === "your_gemini_api_key_here") {
    return null;
  }
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  return { ai: new GoogleGenAI({ apiKey: key }), model };
}

function requireGeminiClient(apiKeyOverride?: string): {
  ai: GoogleGenAI;
  model: string;
} {
  const client = tryGetGeminiClient(apiKeyOverride);
  if (!client) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add it to .env.local or paste your Google AI Studio key in Studio Settings."
    );
  }
  return client;
}

const architectureSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    overview: { type: Type.STRING },
    entryPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
    dataFlow: { type: Type.STRING },
    couplingRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          file: { type: Type.STRING },
          severity: { type: Type.STRING },
          reason: { type: Type.STRING },
          recommendation: { type: Type.STRING },
        },
        required: ["file", "severity", "reason", "recommendation"],
      },
    },
  },
  required: ["overview", "entryPoints", "dataFlow", "couplingRisks"],
};

export async function generateArchitectureInsight(params: {
  repoSlug: string;
  description: string;
  primaryLanguage: string;
  readmeSnippet: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  metrics: GraphMetrics;
  apiKeyOverride?: string;
}): Promise<ArchitectureInsight> {
  const client = tryGetGeminiClient(params.apiKeyOverride);

  const fallback: ArchitectureInsight = {
    overview: `${params.repoSlug} (${params.primaryLanguage}) was parsed into ${params.metrics.totalNodes} code nodes and ${params.metrics.totalEdges} directed dependency edges across ${params.metrics.clusterCounts.length} module clusters.`,
    entryPoints: params.nodes
      .filter((n) => n.kind === "api" || n.kind === "page" || n.inDegree === 0)
      .slice(0, 4)
      .map((n) => n.id),
    dataFlow:
      params.metrics.topHotspots.length > 0
        ? `Primary dependency hubs center around ${params.metrics.topHotspots
            .slice(0, 3)
            .map((h) => h.id)
            .join(", ")}.`
        : "Modular flat structure with low inter-file coupling.",
    couplingRisks: params.metrics.topHotspots.slice(0, 2).map((h) => ({
      file: h.id,
      severity: h.inDegree >= 4 ? "high" : "medium",
      reason: `Referenced by ${h.inDegree} files (centrality score ${h.score}/100).`,
      recommendation:
        "Protect exported interfaces with unit tests before modifying signatures.",
    })),
    aiGenerated: false,
  };

  if (!client) return fallback;

  const hotspotSnippets = params.nodes
    .filter((n) => params.metrics.topHotspots.some((h) => h.id === n.id))
    .slice(0, 5)
    .map((n) => `### ${n.id} (inDegree=${n.inDegree}, exports=${n.exports.join(",")})\n${n.snippet.slice(0, 700)}`)
    .join("\n\n");

  const edgeSample = params.edges
    .slice(0, 30)
    .map((e) => `${e.source} -> ${e.target}`)
    .join("\n");

  const prompt = `You are RepoGraph AI Architect (inspired by GitNexus & Graphify).
Analyze the following deterministic codebase dependency graph for "${params.repoSlug}" (${params.primaryLanguage}).

Repo Description: ${params.description}
Graph Stats: ${params.metrics.totalNodes} nodes, ${params.metrics.totalEdges} edges, ${params.metrics.circularDependencies.length} circular dependencies.
Clusters: ${JSON.stringify(params.metrics.clusterCounts)}
Top Centrality Hotspots: ${JSON.stringify(params.metrics.topHotspots)}

Sample Dependency Edges:
${edgeSample}

README Excerpt:
${params.readmeSnippet.slice(0, 1400)}

Top Hotspot Snippets:
${hotspotSnippets}

Return a crisp, accurate architectural breakdown:
1. overview (2-3 sentences explaining the exact system design)
2. entryPoints (top 2-5 entry-point file paths from the graph)
3. dataFlow (how requests/data flow across clusters)
4. couplingRisks (2-3 real files from the graph with severity in ["low","medium","high"], reason, and concrete recommendation).`;

  try {
    const res = await client.ai.models.generateContent({
      model: client.model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: architectureSchema,
        temperature: 0.25,
      },
    });
    if (!res.text) return fallback;
    const parsed = JSON.parse(res.text) as {
      overview: string;
      entryPoints: string[];
      dataFlow: string;
      couplingRisks: Array<{
        file: string;
        severity: string;
        reason: string;
        recommendation: string;
      }>;
    };

    return {
      overview: parsed.overview || fallback.overview,
      entryPoints: parsed.entryPoints?.length ? parsed.entryPoints : fallback.entryPoints,
      dataFlow: parsed.dataFlow || fallback.dataFlow,
      couplingRisks: (parsed.couplingRisks ?? []).map((r) => ({
        file: r.file,
        severity:
          r.severity === "high" || r.severity === "low" ? r.severity : "medium",
        reason: r.reason,
        recommendation: r.recommendation,
      })),
      aiGenerated: true,
    };
  } catch {
    return fallback;
  }
}

const qaSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    citedNodes: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["answer", "citedNodes"],
};

export async function askGraphCopilot(params: {
  repo: RepoAnalysis;
  question: string;
  focusNodeId?: string;
  apiKeyOverride?: string;
}): Promise<{ answer: string; citedNodes: string[]; tokenSavingsPct: number }> {
  const { ai, model } = requireGeminiClient(params.apiKeyOverride);
  const { selectedNodes, tokenSavingsPct } = retrieveGraphRagContext(
    params.repo.nodes,
    params.repo.edges,
    params.question,
    params.focusNodeId
  );

  const selectedIds = new Set(selectedNodes.map((n) => n.id));
  const relevantEdges = params.repo.edges
    .filter((e) => selectedIds.has(e.source) || selectedIds.has(e.target))
    .slice(0, 25)
    .map((e) => `${e.source} -> ${e.target} [${e.symbols.join(", ")}]`)
    .join("\n");

  const contextBlocks = selectedNodes
    .map(
      (n) =>
        `=== FILE: ${n.id} (kind=${n.kind}, inDegree=${n.inDegree}, outDegree=${n.outDegree}, exports=${n.exports.join(", ")}) ===\n${n.snippet}`
    )
    .join("\n\n");

  const prompt = `You are RepoGraph AI Architecture Copilot.
Instead of reading all ${params.repo.nodes.length} files, Graph-RAG retrieved the ${selectedNodes.length} highest-signal 1-hop graph neighbors (${tokenSavingsPct}% token savings).

Repository: ${params.repo.repoSlug}
Focus File: ${params.focusNodeId || "None"}
User Question: "${params.question}"

Graph Edges in Subgraph:
${relevantEdges}

Subgraph Source Context:
${contextBlocks}

Answer accurately and concisely referencing real file paths and exported symbols from the context above. Populate citedNodes with exact file paths you relied on.`;

  const res = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: qaSchema,
      temperature: 0.25,
    },
  });

  if (!res.text) {
    throw new Error("Gemini Copilot returned an empty response.");
  }

  const parsed = JSON.parse(res.text) as {
    answer: string;
    citedNodes: string[];
  };

  return {
    answer: parsed.answer,
    citedNodes:
      parsed.citedNodes?.length > 0
        ? parsed.citedNodes
        : selectedNodes.slice(0, 3).map((n) => n.id),
    tokenSavingsPct,
  };
}

export async function simulateImpactPlan(params: {
  repo: RepoAnalysis;
  targetNodeId: string;
  proposedChange: string;
  apiKeyOverride?: string;
}): Promise<{ answer: string; citedNodes: string[]; tokenSavingsPct: number }> {
  const { ai, model } = requireGeminiClient(params.apiKeyOverride);
  const blast = computeBlastRadius(
    params.repo.nodes,
    params.repo.edges,
    params.targetNodeId
  );

  const affectedSet = new Set([
    params.targetNodeId,
    ...blast.directDependents,
    ...blast.transitiveDependents.slice(0, 5),
    ...blast.directDependencies.slice(0, 3),
  ]);

  const contextNodes = params.repo.nodes.filter((n) => affectedSet.has(n.id));
  const totalChars = Math.max(
    1,
    params.repo.nodes.reduce((a, n) => a + n.snippet.length, 0)
  );
  const usedChars = contextNodes.reduce((a, n) => a + n.snippet.length, 0);
  const tokenSavingsPct = Math.max(
    0,
    Math.min(95, Math.round((1 - usedChars / totalChars) * 100))
  );

  const contextBlocks = contextNodes
    .map(
      (n) =>
        `=== ${n.id === params.targetNodeId ? "TARGET" : "DEPENDENT/DEP"}: ${n.id} (exports: ${n.exports.join(", ")}) ===\n${n.snippet.slice(0, 900)}`
    )
    .join("\n\n");

  const prompt = `You are RepoGraph AI Refactor & Blast-Radius Simulator.
A developer proposes modifying "${params.targetNodeId}" in "${params.repo.repoSlug}".
Proposed Change: "${params.proposedChange}"

Deterministic BFS Blast-Radius Analysis:
- Risk Level: ${blast.riskLevel} (${blast.affectedPct}% of codebase affected)
- 1-Hop Direct Dependents (${blast.directDependents.length}): ${blast.directDependents.join(", ") || "None"}
- Transitive Dependents (${blast.transitiveDependents.length}): ${blast.transitiveDependents.join(", ") || "None"}
- Direct Dependencies: ${blast.directDependencies.join(", ") || "None"}

Code Context:
${contextBlocks}

Generate a practical, concise PR Impact & Safe-Refactor Plan:
1. Breaking Change Risk Summary
2. File-by-File Required Updates (specifically addressing the direct & transitive dependents)
3. Verification & Test Checklist.`;

  const res = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: qaSchema,
      temperature: 0.25,
    },
  });

  if (!res.text) {
    throw new Error("Gemini Impact Simulator returned an empty response.");
  }

  const parsed = JSON.parse(res.text) as {
    answer: string;
    citedNodes: string[];
  };

  return {
    answer: parsed.answer,
    citedNodes:
      parsed.citedNodes?.length > 0
        ? parsed.citedNodes
        : Array.from(affectedSet).slice(0, 6),
    tokenSavingsPct,
  };
}
