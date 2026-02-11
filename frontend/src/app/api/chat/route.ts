import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = "http://localhost:8000";

export async function POST(req: NextRequest) {
  const body = await req.json();

  try {
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: body.messages,
        user_id: body.user_id || "",
      }),
      signal: AbortSignal.timeout(300_000), // 5 min timeout (LLM + multi-tool iterations can be slow)
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      return NextResponse.json(
        { reply: "The request timed out. The AI is taking longer than expected — please try again.", tool_calls: [] },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { reply: "An error occurred while processing your request.", tool_calls: [] },
      { status: 502 }
    );
  }
}
