import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

export async function GET(req: NextRequest) {
  const tickers = req.nextUrl.searchParams.get("tickers") || "";
  try {
    const res = await fetch(
      `${BACKEND_URL}/api/finnhub/quotes?tickers=${encodeURIComponent(tickers)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch quotes" },
      { status: 502 }
    );
  }
}
