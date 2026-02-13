import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = "http://localhost:8000";

/** Standard POST — kept for backwards compatibility */
export async function POST(req: NextRequest) {
  const body = await req.json();

  // If client wants SSE stream, proxy the SSE endpoint
  if (req.headers.get("accept") === "text/event-stream") {
    try {
      const upstream = await fetch(`${BACKEND_URL}/api/podcast/generate/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(300_000),
      });

      if (!upstream.ok) {
        const error = await upstream.text();
        return NextResponse.json({ error }, { status: upstream.status });
      }

      // Pipe the SSE stream through
      return new Response(upstream.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  // Non-streaming fallback
  try {
    const res = await fetch(`${BACKEND_URL}/api/podcast/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300_000),
    });

    if (!res.ok) {
      const error = await res.text();
      return NextResponse.json({ error }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
