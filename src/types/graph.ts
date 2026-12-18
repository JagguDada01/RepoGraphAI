import { z } from "zod";

export const NodeKindSchema = z.enum([
  "api",
  "component",
  "lib",
  "page",
  "config",
  "test",
  "module",
]);
export type NodeKind = z.infer<typeof NodeKindSchema>;

export interface GraphNode {
  id: string; // normalized repo file path, e.g. "src/lib/db.ts"
  label: string; // basename, e.g. "db.ts"
  cluster: string; // top-level module folder
  kind: NodeKind;
  language: string;
  sizeBytes: number;
  lineCount: number;
  exports: string[]; // detected exported functions/classes/consts
  inDegree: number;
  outDegree: number;
  centralityScore: number; // 0-100 PageRank-inspired hotspot score
  x: number; // precomputed layout coordinate [0..1000]
  y: number; // precomputed layout coordinate [0..700]
  snippet: string; // truncated real code snippet for inspector & Graph RAG
}

export interface GraphEdge {
  id: string;
  source: string; // importing file id
  target: string; // imported file id
  symbols: string[]; // imported symbols if detected
}

export interface CyclePath {
  nodes: string[];
}

export interface GraphMetrics {
  totalFilesScanned: number;
  totalNodes: number;
  totalEdges: number;
  density: number;
  circularDependencies: CyclePath[];
  topHotspots: Array<{ id: string; label: string; score: number; inDegree: number }>;
  clusterCounts: Array<{ cluster: string; count: number }>;
}

export interface BlastRadiusReport {
  targetId: string;
  directDependents: string[];
  transitiveDependents: string[];
  directDependencies: string[];
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  affectedPct: number;
}

export interface ArchitectureInsight {
  overview: string;
  entryPoints: string[];
  dataFlow: string;
  couplingRisks: Array<{
    file: string;
    severity: "low" | "medium" | "high";
    reason: string;
    recommendation: string;
  }>;
  aiGenerated: boolean;
}

export interface GraphQaMessage {
  id: string;
  repoId: string;
  role: "user" | "assistant";
  content: string;
  citedNodes: string[];
  tokenSavingsPct?: number;
  mode: "qa" | "impact";
  createdAt: string;
}

export interface RepoAnalysis {
  id: string;
  repoSlug: string; // "owner/repo"
  repoUrl: string;
  description: string;
  stars: number;
  primaryLanguage: string;
  defaultBranch: string;
  licenseName: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  metrics: GraphMetrics;
  architecture: ArchitectureInsight;
  qaHistory: GraphQaMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface DbStatus {
  mode: "postgres" | "local-json" | "memory";
  connected: boolean;
  detail: string;
}
