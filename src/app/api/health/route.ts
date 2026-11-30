import { NextResponse } from "next/server";
import { checkDbHealth } from "@/db";
import { isClerkConfigured, isTestAuthBypassEnabled } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const dbStatus = await checkDbHealth();
    const authMode = isClerkConfigured()
      ? "clerk"
      : isTestAuthBypassEnabled()
        ? "bypass"
        : "unconfigured";

    return NextResponse.json(
      {
        status: "ok",
        db: dbStatus.driver,
        authMode,
        llmProvider: process.env.LLM_PROVIDER ?? "mock",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : "Database check failed",
      },
      { status: 500 }
    );
  }
}
