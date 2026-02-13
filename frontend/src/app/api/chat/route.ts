import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = "http://localhost:8000";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const stream = req.headers.get("accept") === "text/event-stream";

  try {
    const res = await fetch(`${BACKEND_URL}/api/chat${stream ? "/stream" : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: body.messages,
        user_id: body.user_id || "",
      }),
      signal: AbortSignal.timeout(300_000), // 5 min timeout (LLM + multi-tool iterations can be slow)
    });

    // If streaming, proxy the SSE stream directly
    if (stream && res.body) {
      return new Response(res.body, {
        status: res.status,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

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
