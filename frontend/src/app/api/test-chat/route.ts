import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = "http://localhost:8000";

export async function POST(req: NextRequest) {
  const body = await req.json();

  // Forward messages + user_id to backend
  const res = await fetch(`${BACKEND_URL}/api/test-chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: body.messages,
      user_id: body.user_id || "",
    }),
    signal: AbortSignal.timeout(120_000), // 2 min timeout (LLM + tool calls can be slow)
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
