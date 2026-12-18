import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Cpu,
  GitBranch,
  Globe,
  Network,
  Rocket,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

export default function ResearchPage() {
  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#09090e]/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Studio
          </Link>
          <span className="font-mono text-xs text-amber-400">
            ASSIGNMENT-8 • STARTUP RESEARCH &amp; ARCHITECTURE
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
        {/* Hero */}
        <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#141324] via-[#0c0c12] to-[#08080b] p-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <Network className="h-3.5 w-3.5" />
            AI-Powered Startup Replication Challenge
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            RepoGraph AI: Codebase Knowledge Graph &amp; Blast-Radius Studio
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-300">
            Inspired by Y Combinator Summer 2026 (S26) code-intelligence startups{" "}
            <strong className="text-white">GitNexus (Akon Labs)</strong> and{" "}
            <strong className="text-white">Graphify</strong>. Transforms any live
            GitHub repository into a deterministic AST/import dependency graph,
            computes PageRank hotspots &amp; BFS blast radius, and powers a
            token-efficient Graph-RAG Gemini Architecture Copilot.
          </p>
        </section>

        {/* Startup Inspiration Cards */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-6">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                GitNexus (Akon Labs)
              </span>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
                Y Combinator S26 • PolyForm Noncommercial 1.0.0
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              YC S26 startup building a zero-setup codebase knowledge graph engine
              for AI coding agents. Maps execution flows, symbol callers, and
              refactoring blast radius so developers and agents never break hidden
              downstream dependents.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-6">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                Graphify (Safi Shamsi)
              </span>
              <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] text-sky-300">
                Y Combinator S26 • Open Source (`graphifyy`)
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Turns codebases, schemas, and docs into traversable knowledge graphs
              with no vector database required. Proves that querying structural
              1-hop graph neighborhoods drastically reduces LLM token tax compared
              to naive flat-file RAG.
            </p>
          </div>
        </section>

        {/* Problem Statement, Target Audience, Business Model */}
        <section className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <TrendingUp className="h-4 w-4 text-rose-400" />
              Problem Statement
            </h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Vector RAG treats code like flat prose, missing call-graph edges,
              circular imports, and transitive dependents. When engineers or AI
              agents refactor a shared utility or database module, they suffer
              silent regressions and massive LLM token bills from dumping entire
              repositories into context.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <Globe className="h-4 w-4 text-sky-400" />
              Target Audience
            </h2>
            <ul className="space-y-1.5 text-xs text-zinc-400">
              <li>• Software engineers onboarding onto unfamiliar repositories</li>
              <li>• Tech leads reviewing high-risk PRs and shared-module refactors</li>
              <li>• Open-source contributors mapping issue impact before coding</li>
              <li>• AI engineering teams cutting context window token bloat</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <Rocket className="h-4 w-4 text-emerald-400" />
              Business Model
            </h2>
            <ul className="space-y-1.5 text-xs text-zinc-400">
              <li>
                • <strong className="text-zinc-200">Free OSS Tier:</strong> Public
                GitHub repo graph exploration &amp; blast radius.
              </li>
              <li>
                • <strong className="text-zinc-200">Pro Team ($29/seat/mo):</strong>{" "}
                Private repos, GitHub PR bot blast-radius comments, &amp; persistent
                team graphs.
              </li>
              <li>
                • <strong className="text-zinc-200">Enterprise VPC:</strong>{" "}
                Self-hosted graph engine + CI regression gate.
              </li>
            </ul>
          </div>
        </section>

        {/* Competitive Matrix */}
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d12]">
          <div className="border-b border-white/10 px-6 py-4">
            <h2 className="text-sm font-bold text-white">
              Differentiation Matrix
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-zinc-300">
                <tr>
                  <th className="px-5 py-3">Feature</th>
                  <th className="px-5 py-3">Standard Vector RAG</th>
                  <th className="px-5 py-3">GitNexus / Graphify CLI</th>
                  <th className="px-5 py-3 text-amber-300">RepoGraph AI (Ours)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-zinc-400">
                <tr>
                  <td className="px-5 py-3 font-medium text-zinc-200">Zero-Install Web Demo</td>
                  <td className="px-5 py-3">Requires local indexing</td>
                  <td className="px-5 py-3">Local CLI / Node binary</td>
                  <td className="px-5 py-3 text-emerald-300">Paste any GitHub URL in browser</td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-medium text-zinc-200">Graph Algorithms</td>
                  <td className="px-5 py-3">Cosine similarity only</td>
                  <td className="px-5 py-3">AST + Graph traversal</td>
                  <td className="px-5 py-3 text-emerald-300">PageRank Hotspots, DFS Cycles, BFS Blast Radius</td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-medium text-zinc-200">Refactor Impact</td>
                  <td className="px-5 py-3">Guesses callers</td>
                  <td className="px-5 py-3">Structural diff check</td>
                  <td className="px-5 py-3 text-emerald-300">Interactive Blast-Radius + Gemini PR Impact Plan</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Architecture */}
        <section className="rounded-2xl border border-white/10 bg-[#0d0d12] p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
            <Cpu className="h-4 w-4 text-amber-400" />
            End-to-End Architecture Pipeline
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Globe,
                title: "1. GitHub Tree Fetcher",
                desc: "Fetches repo metadata, recursive tree, and up to 40 core TypeScript/JavaScript/Python/Go files via GitHub REST + raw endpoints.",
              },
              {
                icon: GitBranch,
                title: "2. Deterministic Graph Engine",
                desc: "Parses imports/exports, resolves @/ and relative paths, computes PageRank centrality, DFS circular cycles, and cluster force layout.",
              },
              {
                icon: ShieldAlert,
                title: "3. BFS Blast-Radius & RAG",
                desc: "Reverse-BFS calculates 1-hop & transitive dependents on click and retrieves minimal 1-hop subgraphs saving up to 85% LLM tokens.",
              },
              {
                icon: Bot,
                title: "4. Gemini 2.5 + PostgreSQL",
                desc: "Gemini generates architecture insights, Graph-RAG Q&A, and PR refactor plans, persisted in Supabase/PostgreSQL.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-white/10 bg-zinc-950/70 p-4"
              >
                <item.icon className="mb-2 h-5 w-5 text-amber-400" />
                <div className="text-xs font-bold text-white">{item.title}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
