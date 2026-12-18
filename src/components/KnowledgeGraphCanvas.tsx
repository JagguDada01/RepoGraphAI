"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
} from "lucide-react";
import type { BlastRadiusReport, GraphEdge, GraphNode, NodeKind } from "@/types/graph";

interface KnowledgeGraphCanvasProps {
  repoSlug: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string;
  blastReport: BlastRadiusReport | null;
  onSelectNode: (id: string) => void;
}

const KIND_COLORS: Record<NodeKind, { fill: string; stroke: string; label: string }> = {
  api: { fill: "#10b981", stroke: "#34d399", label: "API / Route" },
  lib: { fill: "#f59e0b", stroke: "#fbbf24", label: "Core / Lib" },
  component: { fill: "#38bdf8", stroke: "#7dd3fc", label: "Component" },
  page: { fill: "#a78bfa", stroke: "#c4b5fd", label: "Page / View" },
  module: { fill: "#6366f1", stroke: "#818cf8", label: "Module" },
  config: { fill: "#71717a", stroke: "#a1a1aa", label: "Config" },
  test: { fill: "#f43f5e", stroke: "#fb7185", label: "Test" },
};

export function KnowledgeGraphCanvas({
  repoSlug,
  nodes,
  edges,
  selectedNodeId,
  blastReport,
  onSelectNode,
}: KnowledgeGraphCanvasProps) {
  const [search, setSearch] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const highlightSets = useMemo(() => {
    const directDep = new Set(blastReport?.directDependents ?? []);
    const transDep = new Set(blastReport?.transitiveDependents ?? []);
    const forwardDep = new Set(blastReport?.directDependencies ?? []);
    return { directDep, transDep, forwardDep };
  }, [blastReport]);

  const matchingIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return new Set(
      nodes
        .filter(
          (n) =>
            n.id.toLowerCase().includes(q) ||
            n.exports.some((e) => e.toLowerCase().includes(q))
        )
        .map((n) => n.id)
    );
  }, [nodes, search]);

  const handleExportGraphJson = () => {
    const blob = new Blob(
      [JSON.stringify({ repoSlug, nodes, edges }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${repoSlug.replace("/", "-")}-graph.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#0d0d12] overflow-hidden">
      {/* Canvas Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter files or exported symbols..."
            className="w-full rounded-lg border border-white/10 bg-zinc-950 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(1))))}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 hover:bg-white/10"
            title="Zoom in"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(1))))}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 hover:bg-white/10"
            title="Zoom out"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 hover:bg-white/10"
            title="Reset viewport"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportGraphJson}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            graph.json
          </button>
        </div>
      </div>

      {/* Interactive SVG Graph */}
      <div
        className="relative flex-1 min-h-[430px] bg-[radial-gradient(#1f1f2b_1px,transparent_1px)] [background-size:20px_20px] bg-[#07070b] cursor-grab active:cursor-grabbing select-none"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).tagName === "svg") {
            setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y });
          }
        }}
        onMouseMove={(e) => {
          if (dragging) {
            setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
          }
        }}
        onMouseUp={() => setDragging(null)}
        onMouseLeave={() => setDragging(null)}
      >
        <svg viewBox="0 0 1000 700" className="h-full w-full">
          <defs>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="20"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#52525b" />
            </marker>
            <marker
              id="arrow-danger"
              viewBox="0 0 10 10"
              refX="20"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
            </marker>
            <marker
              id="arrow-dep"
              viewBox="0 0 10 10"
              refX="20"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
          </defs>

          <g
            transform={`translate(${500 + pan.x}, ${350 + pan.y}) scale(${zoom}) translate(-500, -350)`}
          >
            {/* Edges */}
            {edges.map((edge) => {
              const src = nodeMap.get(edge.source);
              const tgt = nodeMap.get(edge.target);
              if (!src || !tgt) return null;

              const isDependentEdge =
                edge.target === selectedNodeId ||
                (highlightSets.directDep.has(edge.target) &&
                  (highlightSets.directDep.has(edge.source) ||
                    highlightSets.transDep.has(edge.source)));
              const isForwardDepEdge = edge.source === selectedNodeId;
              const dimmed =
                selectedNodeId && !isDependentEdge && !isForwardDepEdge;

              return (
                <line
                  key={edge.id}
                  x1={src.x}
                  y1={src.y}
                  x2={tgt.x}
                  y2={tgt.y}
                  stroke={
                    isDependentEdge
                      ? "#f43f5e"
                      : isForwardDepEdge
                      ? "#38bdf8"
                      : "#3f3f46"
                  }
                  strokeWidth={isDependentEdge || isForwardDepEdge ? 2.2 : 1.1}
                  strokeOpacity={dimmed ? 0.18 : 0.8}
                  markerEnd={
                    isDependentEdge
                      ? "url(#arrow-danger)"
                      : isForwardDepEdge
                      ? "url(#arrow-dep)"
                      : "url(#arrow-muted)"
                  }
                />
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const style = KIND_COLORS[node.kind] ?? KIND_COLORS.module;
              const isSelected = node.id === selectedNodeId;
              const isDirectDep = highlightSets.directDep.has(node.id);
              const isTransDep = highlightSets.transDep.has(node.id);
              const isForwardDep = highlightSets.forwardDep.has(node.id);
              const isHovered = hoveredId === node.id;

              const radius = 9 + (node.centralityScore / 100) * 11;
              const filteredOut = matchingIds ? !matchingIds.has(node.id) : false;

              let ringColor: string | null = null;
              if (isSelected) ringColor = "#ffffff";
              else if (isDirectDep) ringColor = "#f43f5e";
              else if (isTransDep) ringColor = "#f59e0b";
              else if (isForwardDep) ringColor = "#38bdf8";

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(node.id);
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="cursor-pointer"
                  opacity={filteredOut ? 0.18 : 1}
                >
                  {ringColor && (
                    <circle
                      r={radius + 5}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      strokeDasharray={isTransDep ? "4 2" : undefined}
                    />
                  )}
                  <circle
                    r={isHovered || isSelected ? radius + 2 : radius}
                    fill={style.fill}
                    fillOpacity={0.85}
                    stroke={style.stroke}
                    strokeWidth={1.5}
                  />
                  <text
                    y={radius + 13}
                    textAnchor="middle"
                    className="fill-zinc-200 text-[10px] font-mono pointer-events-none"
                    style={{
                      fontWeight: isSelected || isDirectDep ? 700 : 400,
                      fill: isSelected
                        ? "#ffffff"
                        : isDirectDep
                        ? "#fda4af"
                        : "#d4d4d8",
                    }}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Hover HUD */}
        {hoveredId && nodeMap.get(hoveredId) && (
          <div className="pointer-events-none absolute top-3 left-3 rounded-xl border border-white/15 bg-zinc-950/90 px-3 py-2 text-[11px] backdrop-blur-md">
            <div className="font-mono font-semibold text-white">{hoveredId}</div>
            <div className="text-zinc-400">
              In: {nodeMap.get(hoveredId)!.inDegree} • Out:{" "}
              {nodeMap.get(hoveredId)!.outDegree} • Hotness:{" "}
              {nodeMap.get(hoveredId)!.centralityScore}/100
            </div>
          </div>
        )}

        {/* Blast Radius Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-950/85 px-3 py-2 text-[10px] backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3">
            {Object.entries(KIND_COLORS).slice(0, 5).map(([k, v]) => (
              <span key={k} className="inline-flex items-center gap-1 text-zinc-300">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: v.fill }}
                />
                {v.label}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono">
            <span className="text-rose-400">● 1-Hop Caller</span>
            <span className="text-amber-400">◌ Transitive Blast</span>
            <span className="text-sky-400">● Dependency</span>
          </div>
        </div>
      </div>
    </div>
  );
}
