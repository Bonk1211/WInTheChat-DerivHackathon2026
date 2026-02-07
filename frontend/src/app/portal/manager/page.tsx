"use client";

import { useState, useEffect } from "react";
import EventFeed from "@/components/manager/EventFeed";
import ContentDraftsPanel from "@/components/manager/ContentDraftsPanel";
import PersonaSelector from "@/components/manager/PersonaSelector";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";

// Hardcoded draft matching the design screenshot
const HARDCODED_DRAFT = {
  id: "demo-draft-1",
  ticker: "NVDA",
  platform: "x",
  persona: "buffett", // Using buffett generic style or we can add a specific one
  content: `🚀 #NVDA is crushing it again! The AI revolution is here to stay.
Revenue is up 206% YoY. The data center demand is absolutely parabolic. If you were waiting for a pullback, the market has other plans. 📈
Is this the top or just the beginning? Let us know below! 👇
#StockMarket #Trading #AI #Earnings`,
  status: "pending",
  event_summary: "Q3 Earnings Beat",
  correlation_score: 0.95,
};

export default function ManagerPortal() {
  const [ticker, setTicker] = useState("NVDA");
  const [persona, setPersona] = useState("buffett");
  // Initialize with hardcoded draft
  const [drafts, setDrafts] = useState<Array<Record<string, any>>>([HARDCODED_DRAFT]);

  // Use connected state for the status indicator
  const { connected } = useWebSocket();
  const { runAnalysis, loading: analysisLoading, error: analysisError } = useAnalysis();

  const handleRunAnalysis = async () => {
    try {
      await runAnalysis(ticker, "demo-user", persona);
    } catch {
      // Error handled by hook
    }
  };

  // Force empty events array to trigger EventFeed's demo mode which matches the screenshot
  const displayEvents: any[] = [];

  return (
    <div className="space-y-6 h-[calc(100vh-8rem)]">
      {/* Top controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 shadow-[var(--shadow-s)]">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-medium text-[var(--foreground)]">Content Manager</h1>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--success)]/10 border border-[var(--success)]/20">
            <span
              className={`w-2 h-2 rounded-full ${connected ? "bg-[var(--success)] animate-pulse-glow" : "bg-[var(--danger)]"
                }`}
            />
            <span className={`text-xs font-medium ${connected ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
              {connected ? "Live" : "Disconnected"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Ticker selector */}
          <div className="relative">
            <select
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="appearance-none bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)] pl-3 pr-10 py-2 rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none cursor-pointer hover:border-[var(--text-muted)] transition-colors w-28"
            >
              {["NVDA", "AAPL", "TSLA", "MSFT", "GOOGL", "AMZN", "META", "BTC"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none text-sm">
              ▼
            </span>
          </div>

          {/* Persona selector */}
          <PersonaSelector value={persona} onChange={setPersona} />

          {/* Divider */}
          <div className="w-px h-6 bg-[var(--card-border)] mx-1" />

          {/* Run button */}
          <button
            onClick={handleRunAnalysis}
            disabled={analysisLoading}
            className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-5 py-2 rounded-lg text-sm font-medium shadow-[var(--shadow-primary)] transition-all flex items-center gap-2 disabled:opacity-50 disabled:shadow-none"
          >
            <span>✨</span>
            {analysisLoading ? "Running..." : "Run Full Analysis"}
          </button>
        </div>
      </div>

      {analysisError && (
        <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger)]/10 p-4 text-sm text-[var(--danger)]">
          {analysisError}
        </div>
      )}

      {/* Main content: EventFeed + Content Drafts Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100%-6rem)]">
        {/* Left: Event Feed */}
        <div className="lg:col-span-4 flex flex-col">
          <EventFeed events={displayEvents} />
        </div>

        {/* Right: Content Drafts Panel */}
        <div className="lg:col-span-8 flex flex-col">
          <ContentDraftsPanel
            drafts={drafts}
            loading={false}
            onUpdated={() => {
              // Optional: reload logic if we wanted to reset the demo
            }}
          />
        </div>
      </div>
    </div>
  );
}
