import { buildKnowledgeGraph, type SourceFileInput } from "@/lib/graphBuilder";
import type { RepoAnalysis } from "@/types/graph";

const NEXTJS_SAMPLE_FILES: SourceFileInput[] = [
  {
    path: "src/app/page.tsx",
    content: `import { RiskDashboard } from "@/components/RiskDashboard";
import { GeoMap } from "@/components/GeoMap";
import { fetchConstituencyMetrics } from "@/lib/analytics";
export default async function HomePage() { return null; }`,
  },
  {
    path: "src/app/api/audit/route.ts",
    content: `import { NextResponse } from "next/server";
import { runAnomalyAudit } from "@/lib/anomalyEngine";
import { queryDistrictProjects } from "@/lib/db";
export async function POST() { return NextResponse.json({ ok: true }); }`,
  },
  {
    path: "src/app/api/projects/route.ts",
    content: `import { NextResponse } from "next/server";
import { queryDistrictProjects, saveAuditReport } from "@/lib/db";
export async function GET() { return NextResponse.json({ projects: [] }); }`,
  },
  {
    path: "src/components/RiskDashboard.tsx",
    content: `import { AnomalyBadge } from "@/components/AnomalyBadge";
import { formatCurrency } from "@/lib/formatters";
import { runAnomalyAudit } from "@/lib/anomalyEngine";
export function RiskDashboard() { return null; }`,
  },
  {
    path: "src/components/GeoMap.tsx",
    content: `import { computeRiskScore } from "@/lib/riskScoring";
import { formatCurrency } from "@/lib/formatters";
export function GeoMap() { return null; }`,
  },
  {
    path: "src/components/AnomalyBadge.tsx",
    content: `import { computeRiskScore } from "@/lib/riskScoring";
export function AnomalyBadge() { return null; }`,
  },
  {
    path: "src/lib/anomalyEngine.ts",
    content: `import { computeRiskScore } from "@/lib/riskScoring";
import { callExplainableAi } from "@/lib/aiClient";
import { queryDistrictProjects } from "@/lib/db";
export async function runAnomalyAudit() { return []; }`,
  },
  {
    path: "src/lib/analytics.ts",
    content: `import { queryDistrictProjects } from "@/lib/db";
import { computeRiskScore } from "@/lib/riskScoring";
export async function fetchConstituencyMetrics() { return {}; }`,
  },
  {
    path: "src/lib/riskScoring.ts",
    content: `import { formatCurrency } from "@/lib/formatters";
export function computeRiskScore(budget: number, delayDays: number) { return budget * delayDays; }`,
  },
  {
    path: "src/lib/aiClient.ts",
    content: `export async function callExplainableAi(prompt: string) { return prompt; }`,
  },
  {
    path: "src/lib/db.ts",
    content: `export async function queryDistrictProjects() { return []; }
export async function saveAuditReport() { return true; }`,
  },
  {
    path: "src/lib/formatters.ts",
    content: `export function formatCurrency(amount: number) { return "INR " + amount; }`,
  },
  {
    path: "tests/riskScoring.test.ts",
    content: `import { computeRiskScore } from "../src/lib/riskScoring";
import { runAnomalyAudit } from "../src/lib/anomalyEngine";`,
  },
];

const FASTAPI_AGENT_FILES: SourceFileInput[] = [
  {
    path: "app/main.py",
    content: `from app.routers import auth, agents, traces
from app.core.config import settings
def create_app(): pass`,
  },
  {
    path: "app/routers/auth.py",
    content: `from app.services.token_service import verify_jwt
from app.db.session import get_db
def login(): pass`,
  },
  {
    path: "app/routers/agents.py",
    content: `from app.services.agent_runner import execute_graph_agent
from app.services.token_service import verify_jwt
from app.db.session import get_db
def run_agent(): pass`,
  },
  {
    path: "app/routers/traces.py",
    content: `from app.db.session import get_db
from app.services.telemetry import record_span
def list_traces(): pass`,
  },
  {
    path: "app/services/agent_runner.py",
    content: `from app.services.telemetry import record_span
from app.services.llm_gateway import invoke_model
from app.core.config import settings
async def execute_graph_agent(): pass`,
  },
  {
    path: "app/services/llm_gateway.py",
    content: `from app.core.config import settings
from app.services.telemetry import record_span
async def invoke_model(): pass`,
  },
  {
    path: "app/services/telemetry.py",
    content: `from app.db.session import get_db
def record_span(): pass`,
  },
  {
    path: "app/services/token_service.py",
    content: `from app.core.config import settings
def verify_jwt(): pass`,
  },
  {
    path: "app/db/session.py",
    content: `from app.core.config import settings
def get_db(): pass`,
  },
  {
    path: "app/core/config.py",
    content: `class Settings:
    DATABASE_URL = ""
settings = Settings()`,
  },
];

export function createSeedRepos(): RepoAnalysis[] {
  const now = new Date().toISOString();

  const nextjsGraph = buildKnowledgeGraph(NEXTJS_SAMPLE_FILES, 13);
  const fastApiGraph = buildKnowledgeGraph(FASTAPI_AGENT_FILES, 10);

  return [
    {
      id: "repo_nextjs_sample",
      repoSlug: "demo/nextjs-analytics-starter",
      repoUrl: "https://github.com/vercel/next.js",
      description:
        "Next.js App Router Full-Stack Analytics Starter (Sample Seed Graph — paste any public GitHub URL above to analyze in real time!)",
      stars: 42,
      primaryLanguage: "TypeScript",
      defaultBranch: "main",
      licenseName: "MIT",
      nodes: nextjsGraph.nodes,
      edges: nextjsGraph.edges,
      metrics: nextjsGraph.metrics,
      architecture: {
        overview:
          "Next.js App Router full-stack vigilance architecture separating presentation components (RiskDashboard, GeoMap) from domain scoring engines (anomalyEngine, riskScoring) and PostgreSQL persistence (db.ts).",
        entryPoints: ["src/app/page.tsx", "src/app/api/audit/route.ts", "src/app/api/projects/route.ts"],
        dataFlow:
          "UI routes trigger /api/audit -> anomalyEngine merges DB records (db.ts) with deterministic riskScoring -> calls explainable AI client -> returns auditable risk reports.",
        couplingRisks: [
          {
            file: "src/lib/riskScoring.ts",
            severity: "high",
            reason: "Imported directly by 5 modules across UI, analytics, and anomalyEngine.",
            recommendation: "Freeze its public RiskScoreInput interface and add contract tests before refactoring.",
          },
          {
            file: "src/lib/db.ts",
            severity: "medium",
            reason: "Central persistence hub called by both API routes and analytics.",
            recommendation: "Introduce read-only repository interfaces to decouple analytics queries.",
          },
        ],
        aiGenerated: false,
      },
      qaHistory: [
        {
          id: "qa_seed_1",
          repoId: "repo_nextjs_sample",
          role: "assistant",
          content:
            "Loaded the dependency graph (13 files, 18 edges). Notice how `src/lib/riskScoring.ts` and `src/lib/db.ts` have the highest PageRank centrality — click any node on the canvas to inspect its BFS blast radius, or paste any live GitHub URL to analyze a real repo!",
          citedNodes: ["src/lib/riskScoring.ts", "src/lib/db.ts", "src/lib/anomalyEngine.ts"],
          tokenSavingsPct: 72,
          mode: "qa",
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "repo_fastapi_sample",
      repoSlug: "demo/fastapi-agent-core",
      repoUrl: "https://github.com/fastapi/fastapi",
      description:
        "Python FastAPI Multi-Agent Backend (Sample Seed Graph demonstrating Python module & relative import resolution)",
      stars: 128,
      primaryLanguage: "Python",
      defaultBranch: "main",
      licenseName: "MIT",
      nodes: fastApiGraph.nodes,
      edges: fastApiGraph.edges,
      metrics: fastApiGraph.metrics,
      architecture: {
        overview:
          "Modular FastAPI service separating HTTP routers (auth, agents, traces) from orchestration services (agent_runner, llm_gateway, telemetry) and shared config/DB layers.",
        entryPoints: ["app/main.py", "app/routers/agents.py", "app/routers/auth.py"],
        dataFlow:
          "app/main.py mounts routers -> agents router verifies JWT (token_service) and runs execute_graph_agent -> invokes llm_gateway + records OpenTelemetry spans via telemetry.py.",
        couplingRisks: [
          {
            file: "app/core/config.py",
            severity: "high",
            reason: "Transitive dependency of almost every service and router.",
            recommendation: "Keep settings immutable and inject dependency overrides in FastAPI tests.",
          },
        ],
        aiGenerated: false,
      },
      qaHistory: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
