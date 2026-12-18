import { NextResponse } from "next/server";
import { z } from "zod";
import { appendRepoMessages, getRepoById } from "@/lib/db";
import { askGraphCopilot } from "@/lib/gemini";
import type { GraphQaMessage } from "@/types/graph";

const askSchema = z.object({
  repoId: z.string().min(1),
  question: z.string().min(2).max(600),
  focusNodeId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = askSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid question payload" }, { status: 400 });
    }

    const repo = await getRepoById(parsed.data.repoId);
    if (!repo) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const apiKeyOverride = request.headers.get("x-gemini-api-key") ?? undefined;
    const result = await askGraphCopilot({
      repo,
      question: parsed.data.question,
      focusNodeId: parsed.data.focusNodeId,
      apiKeyOverride,
    });

    const now = new Date().toISOString();
    const messages: GraphQaMessage[] = [
      {
        id: `qa_u_${Date.now()}`,
        repoId: repo.id,
        role: "user",
        content: parsed.data.question,
        citedNodes: parsed.data.focusNodeId ? [parsed.data.focusNodeId] : [],
        mode: "qa",
        createdAt: now,
      },
      {
        id: `qa_a_${Date.now() + 1}`,
        repoId: repo.id,
        role: "assistant",
        content: result.answer,
        citedNodes: result.citedNodes,
        tokenSavingsPct: result.tokenSavingsPct,
        mode: "qa",
        createdAt: new Date(Date.now() + 10).toISOString(),
      },
    ];

    await appendRepoMessages(messages);
    return NextResponse.json({ messages });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Graph Copilot failed";
    const status = message.includes("GEMINI_API_KEY") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
