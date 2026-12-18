import { connection, NextResponse } from "next/server";
import { listRepos } from "@/lib/db";

export async function GET() {
  await connection();
  const repos = await listRepos();
  return NextResponse.json({ repos });
}
