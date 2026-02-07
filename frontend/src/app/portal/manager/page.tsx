"use client";

import { useState, useEffect } from "react";
import EventFeed from "@/components/manager/EventFeed";
import ContentDraftsPanel from "@/components/manager/ContentDraftsPanel";
import PersonaSelector from "@/components/manager/PersonaSelector";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";
import { getEvents, getContentDrafts } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";

// Hardcoded draft matching the design screenshot
const HARDCODED_DRAFT = {
  id: "demo-draft-1",
  ticker: "NVDA",
  platform: "x",
  persona: "buffett",
  content: `🚀 #NVDA is crushing it again! The AI revolution is here to stay.
Revenue is up 206% YoY. The data center demand is absolutely parabolic. If you were waiting for a pullback, the market has other plans. 📈
Is this the top or just the beginning? Let us know below! 👇
#StockMarket #Trading #AI #Earnings`,
  status: "pending",
  event_summary: "Q3 Earnings Beat",
  correlation_score: 0.95,
};

const EVENT_TYPE_OPTIONS = [
  { value: "price_drop", label: "Price Drop" },
  { value: "price_spike", label: "Price Spike" },
  { value: "volume_surge", label: "Volume Surge" },
];

const TIMEFRAME_OPTIONS = ["2h", "4h", "1d", "1w"];

export default function ManagerPortal() {
  const [ticker, setTicker] = useState("NVDA");
  const [persona, setPersona] = useState("buffett");
  const [eventType, setEventType] = useState("price_drop");
  const [changePct, setChangePct] = useState("-12.5");
  const [timeframe, setTimeframe] = useState("2h");
  const [drafts, setDrafts] = useState<any[]>([]);
  const [pastEvents, setPastEvents] = useState<Array<Record<string, any>>>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loadingDrafts, setLoadingDrafts] = useState(false);

  const { connected, events: wsEvents } = useWebSocket();
  const { runEventTrigger, loading: analysisLoading, error: analysisError } = useAnalysis();

  // Load past events and drafts on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const { events } = await getEvents({ limit: 20 });
      setPastEvents(events);

      // Load all pending drafts
      const { drafts: allDrafts } = await getContentDrafts("pending");
      setDrafts(allDrafts);
    } catch (err) {
      console.error("Failed to load data:", err);
    }
  };

  // Refresh when analysis completes
  useEffect(() => {
    const completeEvents = wsEvents.filter((e) => e.event_type === "analysis_complete");
    if (completeEvents.length > 0) {
      loadData();
    }
  }, [wsEvents]);

  const handleRunAnalysis = async () => {
    try {
      await runEventTrigger(
        {
          ticker,
          event_type: eventType,
          change_pct: parseFloat(changePct) || -10,
          timeframe,
        },
        getActiveUserId(),
        persona
      );
    } catch {
      // Error handled by hook
    }
  };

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

          {/* Event Type selector */}
          <div className="relative">
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="appearance-none bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)] pl-3 pr-10 py-2 rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none cursor-pointer hover:border-[var(--text-muted)] transition-colors w-32"
            >
              {EVENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none text-sm">
              ▼
            </span>
          </div>

          {/* Change % input */}
          <input
            type="number"
            value={changePct}
            onChange={(e) => setChangePct(e.target.value)}
            placeholder="Change %"
            step="0.1"
            className="bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)] px-3 py-2 rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none w-24 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />

          {/* Timeframe selector */}
          <div className="relative">
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="appearance-none bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)] pl-3 pr-10 py-2 rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none cursor-pointer hover:border-[var(--text-muted)] transition-colors w-20"
            >
              {TIMEFRAME_OPTIONS.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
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
            <span>⚡</span>
            {analysisLoading ? "Triggering..." : "Trigger Event"}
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
          <EventFeed
            events={wsEvents}
            pastEvents={pastEvents}
            onEventSelect={(eventId) => {
              setSelectedEventId(eventId);
              // Load drafts for this event
              setLoadingDrafts(true);
              getContentDrafts("pending")
                .then(({ drafts: allDrafts }) => {
                  // Filter drafts by event_id - ONLY show drafts for this specific event
                  const eventDrafts = allDrafts.filter((d: any) => d.event_id === eventId);
                  console.log(`Event ${eventId}: Found ${eventDrafts.length} drafts`);
                  setDrafts(eventDrafts);
                })
                .catch(() => setDrafts([]))
                .finally(() => setLoadingDrafts(false));
            }}
            selectedEventId={selectedEventId}
          />
        </div>

        {/* Right: Content Drafts Panel */}
        <div className="lg:col-span-8 flex flex-col">
          <ContentDraftsPanel
            drafts={drafts}
            loading={loadingDrafts}
            onUpdated={loadData}
          />
        </div>
      </div>
    </div>
  );
}
