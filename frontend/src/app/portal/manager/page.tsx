"use client";

import { useState, useEffect, useCallback } from "react";
import EventFeed from "@/components/manager/EventFeed";
import ContentCard from "@/components/manager/ContentCard";
import PersonaSelector from "@/components/manager/PersonaSelector";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";
import { getContentDrafts } from "@/lib/api";

export default function ManagerPortal() {
  const [ticker, setTicker] = useState("NVDA");
  const [persona, setPersona] = useState("buffett");
  const [drafts, setDrafts] = useState<Array<Record<string, any>>>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const { events, connected } = useWebSocket();
  const { runAnalysis, loading: analysisLoading, error: analysisError } = useAnalysis();

  const loadDrafts = useCallback(async () => {
    setLoadingDrafts(true);
    try {
      const { drafts: data } = await getContentDrafts();
      setDrafts(data);
    } catch {
      // Use empty state
    } finally {
      setLoadingDrafts(false);
    }
  }, []);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  // Refresh drafts when content is ready via WebSocket
  useEffect(() => {
    const contentEvents = events.filter((e) => e.event_type === "content_ready");
    if (contentEvents.length > 0) {
      // Small delay to let backend save to Supabase
      setTimeout(loadDrafts, 1000);
    }
  }, [events, loadDrafts]);

  const handleRunAnalysis = async () => {
    try {
      await runAnalysis(ticker, "demo-user", persona);
    } catch {
      // Error handled by hook
    }
  };

  return (
    <div className="space-y-4">
      {/* Top controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold">Content Manager</h1>
          <div
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-[var(--success)]" : "bg-[var(--danger)]"
            }`}
            title={connected ? "WebSocket connected" : "WebSocket disconnected"}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Ticker selector */}
          <select
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            className="rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-3 py-1.5 text-sm text-white"
          >
            {["NVDA", "AAPL", "TSLA", "MSFT", "GOOGL", "AMZN", "META"].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          {/* Persona selector */}
          <PersonaSelector value={persona} onChange={setPersona} />

          {/* Run button */}
          <button
            onClick={handleRunAnalysis}
            disabled={analysisLoading}
            className="rounded-lg bg-[var(--primary)] px-5 py-1.5 text-sm font-medium text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
          >
            {analysisLoading ? "Running..." : "Run Full Analysis"}
          </button>
        </div>
      </div>

      {analysisError && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-sm text-[var(--danger)]">
          {analysisError}
        </div>
      )}

      {/* Main content: EventFeed + Content Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Left: Event Feed */}
        <div className="lg:col-span-1">
          <EventFeed events={events} />
        </div>

        {/* Right: Content Cards */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Content Drafts</h2>
              <span className="text-sm text-[var(--muted)]">
                {drafts.filter((d) => d.status === "pending").length} pending
              </span>
            </div>

            {loadingDrafts ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-48 animate-pulse rounded-xl border border-[var(--card-border)] bg-[var(--background)]"
                  />
                ))}
              </div>
            ) : drafts.length > 0 ? (
              <div className="space-y-3 max-h-[calc(100vh-16rem)] overflow-y-auto">
                {drafts.map((draft: any) => (
                  <ContentCard key={draft.id} draft={draft} onUpdated={loadDrafts} />
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-[var(--muted)]">
                <p className="text-lg">No content drafts yet</p>
                <p className="mt-1 text-sm">
                  Click &ldquo;Run Full Analysis&rdquo; to generate content
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
