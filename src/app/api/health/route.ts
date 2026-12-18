import { NextResponse } from "next/server";
import { getDbStatus } from "@/lib/db";

export async function GET() {
  const db = await getDbStatus();
  const hasServerGeminiKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY.trim() !== "" &&
      process.env.GEMINI_API_KEY.trim() !== "your_gemini_api_key_here"
  );

  return NextResponse.json({
    ok: true,
    service: "RepoGraph AI",
    db,
    ai: {
      provider: "Google Gemini",
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
      serverKeyConfigured: hasServerGeminiKey,
    },
    timestamp: new Date().toISOString(),
  });
}
