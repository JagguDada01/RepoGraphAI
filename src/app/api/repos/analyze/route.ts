import { NextResponse } from "next/server";
import { z } from "zod";
import { saveRepoAnalysis } from "@/lib/db";
import { generateArchitectureInsight } from "@/lib/gemini";
import { fetchGithubRepoSnapshot } from "@/lib/github";
import { buildKnowledgeGraph, parseGithubRepoUrl } from "@/lib/graphBuilder";
import type { RepoAnalysis } from "@/types/graph";

const analyzeRepoSchema = z.object({
  repoInput: z.string().min(3).max(300),
  maxFiles: z.number().min(10).max(55).default(40),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = analyzeRepoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid GitHub repository URL or owner/repo." },
        { status: 400 }
      );
    }

    const target = parseGithubRepoUrl(parsed.data.repoInput);
    if (!target) {
      return NextResponse.json(
        { error: "Invalid GitHub URL. Example: https://github.com/honojs/hono" },
        { status: 400 }
      );
    }

    const snapshot = await fetchGithubRepoSnapshot(
      target.owner,
      target.repo,
      parsed.data.maxFiles
    );

    const { nodes, edges, metrics } = buildKnowledgeGraph(
      snapshot.files,
      snapshot.totalFilesInTree
    );

    const apiKeyOverride = request.headers.get("x-gemini-api-key") ?? undefined;
    const architecture = await generateArchitectureInsight({
      repoSlug: snapshot.slug,
      description: snapshot.description,
      primaryLanguage: snapshot.primaryLanguage,
      readmeSnippet: snapshot.readmeSnippet,
      nodes,
      edges,
      metrics,
      apiKeyOverride,
    });

    const now = new Date().toISOString();
    const repoId = `repo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const analysis: RepoAnalysis = {
      id: repoId,
      repoSlug: snapshot.slug,
      repoUrl: snapshot.url,
      description: snapshot.description,
      stars: snapshot.stars,
      primaryLanguage: snapshot.primaryLanguage,
      defaultBranch: snapshot.defaultBranch,
      licenseName: snapshot.licenseName,
      nodes,
      edges,
      metrics,
      architecture,
      qaHistory: [
        {
          id: `qa_init_${Date.now()}`,
          repoId,
          role: "assistant",
          content: `Built knowledge graph for ${snapshot.slug}: ${metrics.totalNodes} source nodes, ${metrics.totalEdges} dependency edges, and ${metrics.circularDependencies.length} circular cycles detected. Click any node to compute its BFS blast radius or ask architecture questions below.`,
          citedNodes: metrics.topHotspots.slice(0, 3).map((h) => h.id),
          mode: "qa",
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const saved = await saveRepoAnalysis(analysis);
    return NextResponse.json({ repo: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to analyze GitHub repository",
      },
      { status: 500 }
    );
  }
}
