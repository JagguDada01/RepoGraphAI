"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Bot,
  Code2,
  GitBranch,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import type {
  BlastRadiusReport,
  GraphNode,
  GraphQaMessage,
  RepoAnalysis,
} from "@/types/graph";

interface NodeBlastInspectorProps {
  repo: RepoAnalysis;
  selectedNode: GraphNode | null;
  blastReport: BlastRadiusReport | null;
  activeTab: "blast" | "copilot" | "impact";
  busy: boolean;
  onTabChange: (tab: "blast" | "copilot" | "impact") => void;
  onSelectNode: (id: string) => void;
  onAskCopilot: (question: string) => Promise<void>;
  onSimulateImpact: (proposedChange: string) => Promise<void>;
}

const STARTER_QUESTIONS = [
  "Explain the end-to-end architecture & entry points",
  "Which files are the highest-risk coupling bottlenecks?",
  "Trace how data flows from API/router to persistence",
];

export function NodeBlastInspector({
  repo,
  selectedNode,
  blastReport,
  activeTab,
  busy,
  onTabChange,
  onSelectNode,
  onAskCopilot,
  onSimulateImpact,
}: NodeBlastInspectorProps) {
  const [question, setQuestion] = useState("");
  const [proposal, setProposal] = useState(
    "Refactor the primary exported function signature to support async validation & error codes"
  );

  const qaMessages: GraphQaMessage[] = repo.qaHistory.filter((m) =>
    activeTab === "impact" ? m.mode === "impact" : m.mode === "qa"
  );

  const riskBadgeClass =
    blastReport?.riskLevel === "CRITICAL"
      ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
      : blastReport?.riskLevel === "HIGH"
      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
      : blastReport?.riskLevel === "MEDIUM"
      ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
      : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#0d0d12]">
      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-white/10 p-2">
        <button
          type="button"
          onClick={() => onTabChange("blast")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            activeTab === "blast"
              ? "bg-amber-500 text-zinc-950 font-semibold"
              : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Blast Radius
        </button>
        <button
          type="button"
          onClick={() => onTabChange("copilot")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            activeTab === "copilot"
              ? "bg-amber-500 text-zinc-950 font-semibold"
              : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          Graph RAG
        </button>
        <button
          type="button"
          onClick={() => onTabChange("impact")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            activeTab === "impact"
              ? "bg-amber-500 text-zinc-950 font-semibold"
              : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          PR Impact
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "blast" && selectedNode && blastReport && (
          <div className="space-y-4">
            {/* Selected Node Header */}
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-bold text-white">
                    {selectedNode.id}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-mono text-zinc-400">
                    <span>{selectedNode.language}</span>
                    <span>•</span>
                    <span>{selectedNode.lineCount} lines</span>
                    <span>•</span>
                    <span>Cluster: {selectedNode.cluster}</span>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                  {selectedNode.centralityScore}/100
                </span>
              </div>

              {selectedNode.exports.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {selectedNode.exports.map((sym) => (
                    <span
                      key={sym}
                      className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-sky-300"
                    >
                      {sym}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* BFS Blast Radius Card */}
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">
                  BFS Blast Radius Analysis
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${riskBadgeClass}`}
                >
                  {blastReport.riskLevel} ({blastReport.affectedPct}%)
                </span>
              </div>

              <div>
                <div className="mb-1 text-[11px] font-medium text-rose-300">
                  1-Hop Direct Dependents ({blastReport.directDependents.length})
                </div>
                {blastReport.directDependents.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">Leaf node — no files import this directly.</p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {blastReport.directDependents.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectNode(id)}
                        className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] text-rose-200 hover:bg-rose-500/20"
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1 text-[11px] font-medium text-amber-300">
                  Transitive Dependents ({blastReport.transitiveDependents.length})
                </div>
                {blastReport.transitiveDependents.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">No 2+ hop transitive impact.</p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {blastReport.transitiveDependents.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectNode(id)}
                        className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20"
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1 text-[11px] font-medium text-sky-300">
                  Direct Dependencies ({blastReport.directDependencies.length})
                </div>
                {blastReport.directDependencies.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">No internal repo imports.</p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {blastReport.directDependencies.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectNode(id)}
                        className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20"
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Source Snippet */}
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Code2 className="h-3.5 w-3.5 text-amber-400" />
                Source Context Preview
              </div>
              <pre className="max-h-56 overflow-auto rounded-lg bg-black/70 p-2.5 font-mono text-[10px] leading-relaxed text-zinc-300">
                {selectedNode.snippet}
              </pre>
            </div>
          </div>
        )}

        {activeTab === "copilot" && (
          <div className="flex h-full flex-col gap-3">
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">
                  Graph-RAG Architecture Q&A
                </span>
                {selectedNode && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    Focus: {selectedNode.label}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400">
                Retrieves only the 1-hop BFS neighborhood around relevant graph nodes instead of dumping the whole repo — cutting LLM token usage.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={busy}
                  onClick={() => onAskCopilot(q)}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-left text-xs text-zinc-300 hover:border-amber-500/40 hover:bg-amber-500/10 disabled:opacity-50"
                >
                  <Sparkles className="mr-1.5 inline h-3 w-3 text-amber-400" />
                  {q}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto rounded-xl border border-white/10 bg-zinc-950/60 p-3 min-h-[200px]">
              {qaMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "ml-6 border border-amber-500/30 bg-amber-500/15 text-amber-100"
                      : "mr-3 border border-white/10 bg-white/5 text-zinc-200"
                  }`}
                >
                  {typeof m.tokenSavingsPct === "number" && m.role === "assistant" && (
                    <div className="mb-1 inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                      <GitBranch className="h-2.5 w-2.5" />
                      Graph-RAG saved ~{m.tokenSavingsPct}% prompt tokens
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  {m.citedNodes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.citedNodes.map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => onSelectNode(cid)}
                          className="rounded border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-sky-300 hover:border-sky-400"
                        >
                          {cid}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!question.trim() || busy) return;
                const q = question.trim();
                setQuestion("");
                await onAskCopilot(q);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about architecture, modules, or bugs..."
                className="flex-1 rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !question.trim()}
                className="inline-flex items-center justify-center rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </div>
        )}

        {activeTab === "impact" && (
          <div className="flex h-full flex-col gap-3">
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                PR Refactor & Impact Simulator
              </div>
              <p className="text-[11px] text-zinc-400">
                Target Node:{" "}
                <span className="font-mono text-amber-300">
                  {selectedNode?.id ?? "Select a node"}
                </span>{" "}
                ({blastReport?.directDependents.length ?? 0} direct callers,{" "}
                {blastReport?.transitiveDependents.length ?? 0} transitive).
              </p>
              <textarea
                rows={3}
                value={proposal}
                onChange={(e) => setProposal(e.target.value)}
                className="mt-2 w-full rounded-lg border border-white/10 bg-zinc-900 p-2 text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
              />
              <button
                type="button"
                disabled={busy || !selectedNode || !proposal.trim()}
                onClick={() => onSimulateImpact(proposal.trim())}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Simulating Blast Radius with Gemini...
                  </>
                ) : (
                  <>
                    <Zap className="h-3.5 w-3.5" />
                    Run PR Impact Simulation
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto rounded-xl border border-white/10 bg-zinc-950/60 p-3 min-h-[180px]">
              {qaMessages.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Run a simulation to generate a file-by-file breaking change checklist grounded in the BFS dependent graph.
                </p>
              ) : (
                qaMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "ml-4 border border-amber-500/30 bg-amber-500/15 text-amber-100"
                        : "border border-white/10 bg-white/5 text-zinc-200"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
