"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  Database,
  Flame,
  FolderGit2,
  GitBranch,
  Loader2,
  Network,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import { computeBlastRadius } from "@/lib/graphBuilder";
import { KnowledgeGraphCanvas } from "@/components/KnowledgeGraphCanvas";
import { NodeBlastInspector } from "@/components/NodeBlastInspector";
import { SettingsModal } from "@/components/SettingsModal";
import type { DbStatus, GraphQaMessage, RepoAnalysis } from "@/types/graph";

const QUICK_PRESET_REPOS = [
  "honojs/hono",
  "expressjs/express",
  "pallets/flask",
  "fastapi/fastapi",
];

export function RepoGraphStudio() {
  const [repos, setRepos] = useState<RepoAnalysis[]>([]);
  const [activeRepoId, setActiveRepoId] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState("");
  const [loading, setLoading] = useState(true);

  const [repoInput, setRepoInput] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<"blast" | "copilot" | "impact">("blast");

  const [dbStatus, setDbStatus] = useState<DbStatus | null>(null);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [modelName, setModelName] = useState("gemini-2.5-flash");
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const showToast = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/repos", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/health", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(
        ([repoData, healthData]: [
          { repos: RepoAnalysis[] },
          { db: DbStatus; ai: { model: string; serverKeyConfigured: boolean } }
        ]) => {
          if (cancelled) return;
          setRepos(repoData.repos);
          setDbStatus(healthData.db);
          setServerKeyConfigured(healthData.ai.serverKeyConfigured);
          setModelName(healthData.ai.model);
          if (repoData.repos.length > 0) {
            const first = repoData.repos[0];
            setActiveRepoId(first.id);
            setSelectedNodeId(first.metrics.topHotspots[0]?.id ?? first.nodes[0]?.id ?? "");
          }
          setLoading(false);
        }
      )
      .catch(() => {
        if (cancelled) return;
        showToast("err", "Failed to load RepoGraph workspace.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const activeRepo = repos.find((r) => r.id === activeRepoId) ?? repos[0] ?? null;

  const selectedNode = useMemo(() => {
    if (!activeRepo) return null;
    return (
      activeRepo.nodes.find((n) => n.id === selectedNodeId) ??
      activeRepo.nodes[0] ??
      null
    );
  }, [activeRepo, selectedNodeId]);

  const blastReport = useMemo(() => {
    if (!activeRepo || !selectedNode) return null;
    return computeBlastRadius(activeRepo.nodes, activeRepo.edges, selectedNode.id);
  }, [activeRepo, selectedNode]);

  const handleAnalyzeRepo = async (targetInput: string) => {
    const cleaned = targetInput.trim();
    if (!cleaned || analyzing) return;
    setAnalyzing(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (sessionApiKey) headers["x-gemini-api-key"] = sessionApiKey;

      const res = await fetch("/api/repos/analyze", {
        method: "POST",
        headers,
        body: JSON.stringify({ repoInput: cleaned, maxFiles: 40 }),
      });
      const data = (await res.json()) as { repo?: RepoAnalysis; error?: string };
      if (!res.ok || !data.repo) {
        throw new Error(data.error || "Repository analysis failed");
      }

      const created = data.repo;
      setRepos((prev) => [created, ...prev]);
      setActiveRepoId(created.id);
      setSelectedNodeId(
        created.metrics.topHotspots[0]?.id ?? created.nodes[0]?.id ?? ""
      );
      showToast(
        "ok",
        `Built graph for ${created.repoSlug}: ${created.metrics.totalNodes} nodes, ${created.metrics.totalEdges} edges.`
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Failed to analyze repo");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDeleteRepo = async (id: string) => {
    if (repos.length <= 1) {
      showToast("err", "Keep at least one repository in workspace.");
      return;
    }
    const res = await fetch(`/api/repos/${id}`, { method: "DELETE" });
    if (res.ok) {
      const remaining = repos.filter((r) => r.id !== id);
      setRepos(remaining);
      if (activeRepoId === id && remaining[0]) {
        setActiveRepoId(remaining[0].id);
        setSelectedNodeId(
          remaining[0].metrics.topHotspots[0]?.id ?? remaining[0].nodes[0]?.id ?? ""
        );
      }
      showToast("ok", "Repository removed.");
    }
  };

  const handleAskCopilot = async (question: string) => {
    if (!activeRepo) return;
    setAiBusy(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (sessionApiKey) headers["x-gemini-api-key"] = sessionApiKey;

      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers,
        body: JSON.stringify({
          repoId: activeRepo.id,
          question,
          focusNodeId: selectedNode?.id,
        }),
      });
      const data = (await res.json()) as {
        messages?: GraphQaMessage[];
        error?: string;
      };
      if (!res.ok || !data.messages) {
        throw new Error(data.error || "Copilot failed");
      }
      setRepos((prev) =>
        prev.map((r) =>
          r.id === activeRepo.id
            ? { ...r, qaHistory: [...r.qaHistory, ...data.messages!] }
            : r
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Graph Copilot failed";
      showToast("err", msg);
      if (msg.includes("GEMINI_API_KEY")) setSettingsOpen(true);
    } finally {
      setAiBusy(false);
    }
  };

  const handleSimulateImpact = async (proposedChange: string) => {
    if (!activeRepo || !selectedNode) return;
    setAiBusy(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (sessionApiKey) headers["x-gemini-api-key"] = sessionApiKey;

      const res = await fetch("/api/ai/impact", {
        method: "POST",
        headers,
        body: JSON.stringify({
          repoId: activeRepo.id,
          targetNodeId: selectedNode.id,
          proposedChange,
        }),
      });
      const data = (await res.json()) as {
        messages?: GraphQaMessage[];
        error?: string;
      };
      if (!res.ok || !data.messages) {
        throw new Error(data.error || "Impact simulation failed");
      }
      setRepos((prev) =>
        prev.map((r) =>
          r.id === activeRepo.id
            ? { ...r, qaHistory: [...r.qaHistory, ...data.messages!] }
            : r
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Impact simulation failed";
      showToast("err", msg);
      if (msg.includes("GEMINI_API_KEY")) setSettingsOpen(true);
    } finally {
      setAiBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070a] text-zinc-300">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0d0d12] px-5 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
          <span className="text-sm font-medium">Loading RepoGraph AI Knowledge Engine...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#07070a] text-zinc-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090e]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-zinc-950 shadow-lg shadow-amber-500/20">
              <Network className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white">
                  RepoGraph AI
                </span>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  CODEBASE KNOWLEDGE GRAPH
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Inspired by GitNexus (Akon Labs, YC S26) &amp; Graphify (YC S26)
              </p>
            </div>
          </div>

          {/* Live GitHub URL Analyzer Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAnalyzeRepo(repoInput);
            }}
            className="flex flex-1 min-w-[280px] max-w-xl items-center gap-2"
          >
            <div className="relative flex-1">
              <FolderGit2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="Paste any public GitHub URL or owner/repo..."
                className="w-full rounded-xl border border-white/15 bg-zinc-950 pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={analyzing || !repoInput.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Parsing AST...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Build Graph
                </>
              )}
            </button>
          </form>

          {/* Navigation + DB */}
          <div className="flex items-center gap-2">
            <Link
              href="/research"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              Startup Research
            </Link>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              <span>{dbStatus?.mode === "postgres" ? "PostgreSQL" : "Local DB"}</span>
              <Settings className="h-3.5 w-3.5 text-zinc-400" />
            </button>
          </div>
        </div>

        {/* Quick Preset Chips */}
        <div className="mx-auto mt-2 flex max-w-[1640px] flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-zinc-500">Quick Analyze:</span>
          {QUICK_PRESET_REPOS.map((slug) => (
            <button
              key={slug}
              type="button"
              disabled={analyzing}
              onClick={() => {
                setRepoInput(`https://github.com/${slug}`);
                handleAnalyzeRepo(slug);
              }}
              className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-zinc-300 hover:border-amber-500/40 hover:text-amber-200 disabled:opacity-50"
            >
              {slug}
            </button>
          ))}
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-2xl ${
            toast.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-200"
              : "border-rose-500/40 bg-rose-950/90 text-rose-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main 3-Column Workspace */}
      {activeRepo && (
        <main className="mx-auto grid w-full max-w-[1640px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12">
          {/* Left Rail: Saved Repos + Metrics + Architecture Overview */}
          <section className="flex flex-col gap-4 lg:col-span-3">
            {/* Saved Repositories */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-zinc-300 uppercase">
                  Indexed Repositories ({repos.length})
                </span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {repos.map((r) => {
                  const active = r.id === activeRepo.id;
                  return (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                        active
                          ? "border-amber-500/60 bg-amber-500/10"
                          : "border-white/10 bg-zinc-950/60 hover:border-white/20"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRepoId(r.id);
                          setSelectedNodeId(
                            r.metrics.topHotspots[0]?.id ?? r.nodes[0]?.id ?? ""
                          );
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate font-mono text-xs font-semibold text-white">
                          {r.repoSlug}
                        </div>
                        <div className="mt-0.5 text-[10px] text-zinc-400">
                          {r.metrics.totalNodes} nodes • {r.metrics.totalEdges} edges •{" "}
                          {r.primaryLanguage}
                        </div>
                      </button>
                      {repos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRepo(r.id)}
                          className="rounded p-1 text-zinc-500 hover:bg-white/10 hover:text-rose-400"
                          title="Delete repository"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Graph Metrics & Hotspots */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0d12] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  <Activity className="h-3.5 w-3.5 text-amber-400" />
                  Graph Metrics
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {activeRepo.licenseName}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-white/10 bg-zinc-950 p-2">
                  <div className="font-mono text-sm font-bold text-white">
                    {activeRepo.metrics.totalNodes}
                  </div>
                  <div className="text-[10px] text-zinc-500">Nodes</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-zinc-950 p-2">
                  <div className="font-mono text-sm font-bold text-sky-400">
                    {activeRepo.metrics.totalEdges}
                  </div>
                  <div className="text-[10px] text-zinc-500">Edges</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-zinc-950 p-2">
                  <div
                    className={`font-mono text-sm font-bold ${
                      activeRepo.metrics.circularDependencies.length > 0
                        ? "text-rose-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {activeRepo.metrics.circularDependencies.length}
                  </div>
                  <div className="text-[10px] text-zinc-500">Cycles</div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-zinc-300">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  PageRank Coupling Hotspots
                </div>
                <div className="space-y-1.5">
                  {activeRepo.metrics.topHotspots.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setSelectedNodeId(h.id);
                        setInspectorTab("blast");
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                        selectedNode?.id === h.id
                          ? "border-amber-500/50 bg-amber-500/15 text-white"
                          : "border-white/10 bg-zinc-950/70 text-zinc-300 hover:bg-white/5"
                      }`}
                    >
                      <span className="truncate font-mono">{h.id}</span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-amber-300">
                        {h.score} ({h.inDegree} in)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Architecture Summary */}
            <div className="flex-1 rounded-2xl border border-white/10 bg-[#0d0d12] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                  Architecture Brief
                </span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  {activeRepo.architecture.aiGenerated ? "Gemini AI" : "Static Graph"}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-300">
                {activeRepo.architecture.overview}
              </p>
              <div className="rounded-lg border border-white/10 bg-zinc-950/70 p-2.5 text-[11px] text-zinc-400">
                <span className="font-semibold text-zinc-200">Data Flow: </span>
                {activeRepo.architecture.dataFlow}
              </div>
              {activeRepo.architecture.couplingRisks.slice(0, 2).map((risk) => (
                <div
                  key={risk.file}
                  className="rounded-lg border border-rose-500/20 bg-rose-950/20 p-2 text-[11px]"
                >
                  <div className="font-mono font-semibold text-rose-300">
                    {risk.file} ({risk.severity})
                  </div>
                  <div className="text-zinc-400">{risk.reason}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Center: Interactive Knowledge Graph Canvas */}
          <section className="lg:col-span-5 min-h-[540px]">
            <KnowledgeGraphCanvas
              repoSlug={activeRepo.repoSlug}
              nodes={activeRepo.nodes}
              edges={activeRepo.edges}
              selectedNodeId={selectedNode?.id ?? ""}
              blastReport={blastReport}
              onSelectNode={(id) => {
                setSelectedNodeId(id);
              }}
            />
          </section>

          {/* Right: Blast Radius, Graph-RAG Copilot, PR Impact Simulator */}
          <section className="lg:col-span-4 min-h-[540px]">
            <NodeBlastInspector
              repo={activeRepo}
              selectedNode={selectedNode}
              blastReport={blastReport}
              activeTab={inspectorTab}
              busy={aiBusy}
              onTabChange={setInspectorTab}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onAskCopilot={handleAskCopilot}
              onSimulateImpact={handleSimulateImpact}
            />
          </section>
        </main>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        dbStatus={dbStatus}
        serverKeyConfigured={serverKeyConfigured}
        modelName={modelName}
        sessionApiKey={sessionApiKey}
        onSaveSessionApiKey={setSessionApiKey}
      />
    </div>
  );
}
