import { NextResponse } from "next/server";
import { z } from "zod";
import { appendRepoMessages, getRepoById } from "@/lib/db";
import { simulateImpactPlan } from "@/lib/gemini";
import type { GraphQaMessage } from "@/types/graph";

const impactSchema = z.object({
  repoId: z.string().min(1),
  targetNodeId: z.string().min(1),
  proposedChange: z.string().min(3).max(500),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = impactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid impact request" }, { status: 400 });
    }

    const repo = await getRepoById(parsed.data.repoId);
    if (!repo) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const apiKeyOverride = request.headers.get("x-gemini-api-key") ?? undefined;
    const result = await simulateImpactPlan({
      repo,
      targetNodeId: parsed.data.targetNodeId,
      proposedChange: parsed.data.proposedChange,
      apiKeyOverride,
    });

    const now = new Date().toISOString();
    const messages: GraphQaMessage[] = [
      {
        id: `imp_u_${Date.now()}`,
        repoId: repo.id,
        role: "user",
        content: `[Impact Sim on ${parsed.data.targetNodeId}] ${parsed.data.proposedChange}`,
        citedNodes: [parsed.data.targetNodeId],
        mode: "impact",
        createdAt: now,
      },
      {
        id: `imp_a_${Date.now() + 1}`,
        repoId: repo.id,
        role: "assistant",
        content: result.answer,
        citedNodes: result.citedNodes,
        tokenSavingsPct: result.tokenSavingsPct,
        mode: "impact",
        createdAt: new Date(Date.now() + 10).toISOString(),
      },
    ];

    await appendRepoMessages(messages);
    return NextResponse.json({ messages });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Impact simulation failed";
    const status = message.includes("GEMINI_API_KEY") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
