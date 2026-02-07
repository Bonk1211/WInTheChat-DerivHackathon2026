"use client";

import type { WSEvent } from "@/lib/types";

interface Props {
  events: WSEvent[];
  pastEvents?: Array<Record<string, any>>;
  onEventSelect?: (eventId: string) => void;
  selectedEventId?: string | null;
}

// Demo events for when no real events exist
const demoEvents = [
  {
    ticker: "NVDA",
    changePct: 5.2,
    headline: "Q3 Earnings Beat Expectations",
    description: "Revenue soars 206% year-over-year driven by data center demand...",
    time: "2m ago",
    isActive: true,
  },
  {
    ticker: "TSLA",
    changePct: -2.1,
    headline: "Production Halt Rumors",
    description: "Sources indicate temporary suspension at Berlin Gigafactory due to supply...",
    time: "15m ago",
    isActive: false,
  },
  {
    ticker: "BTC",
    changePct: 1.4,
    headline: "ETF Inflows Break Record",
    description: "BlackRock's IBIT sees massive daily inflow as institutional interest peaks...",
    time: "42m ago",
    isActive: false,
  },
];

function formatTimeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function statusBadge(status: string) {
  const colors: Record<string, string> = {
    detected: "bg-yellow-500/10 text-yellow-400",
    processing: "bg-blue-500/10 text-blue-400",
    completed: "bg-[var(--success)]/10 text-[var(--success)]",
    failed: "bg-[var(--danger)]/10 text-[var(--danger)]",
  };
  return colors[status] || "bg-gray-500/10 text-gray-400";
}

export default function EventFeed({ events, pastEvents = [], onEventSelect, selectedEventId }: Props) {
  const hasRealEvents = events.length > 0;
  const hasPastEvents = pastEvents.length > 0;

  return (
    <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col overflow-hidden shadow-[var(--shadow-m)] h-full">
      {/* Header */}
      <div className="p-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--background-secondary)]">
        <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
          <span className="text-[var(--primary)]">⚡</span>
          Event Feed
        </h2>
        <span className="text-xs text-[var(--text-muted)] bg-[var(--background-tertiary)] px-2 py-1 rounded">
          Real-time
        </span>
      </div>

      {/* Events List */}
      <div className="overflow-y-auto p-2 space-y-2 flex-1">
        {/* Real-time WebSocket events */}
        {hasRealEvents && (
          [...events].reverse().map((event, i) => {
            const data = event.data || {};
            const ticker = String(data.ticker || "");
            const changePct = Number(data.change_pct || 0);
            const isPositive = changePct >= 0;

            return (
              <div
                key={`ws-${i}`}
                className="group p-4 rounded-lg bg-[var(--background)] border border-[var(--primary)]/30 shadow-[var(--shadow-xs)] cursor-pointer hover:bg-[var(--background-secondary)] transition-all animate-fade-in relative overflow-hidden"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--primary)]" />
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    {ticker && (
                      <span className="font-bold text-lg text-[var(--foreground)]">{ticker}</span>
                    )}
                    {changePct !== 0 && (
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded font-medium ${isPositive
                            ? "bg-[var(--success)]/10 text-[var(--success)]"
                            : "bg-[var(--danger)]/10 text-[var(--danger)]"
                          }`}
                      >
                        {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--primary)]/10 text-[var(--primary)] font-medium">
                      LIVE
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">just now</span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] font-medium mb-1">
                  {event.node || event.event_type}
                </p>
                {"advice" in data && (
                  <p className="text-xs text-[var(--text-muted)] line-clamp-1">
                    {String(data.advice).slice(0, 80)}...
                  </p>
                )}
              </div>
            );
          })
        )}

        {/* Past events from Supabase */}
        {hasPastEvents && (
          pastEvents.map((event, i) => {
            const changePct = Number(event.change_pct || 0);
            const isPositive = changePct >= 0;
            const eventTypeLabel: Record<string, string> = {
              price_drop: "Price Drop",
              price_spike: "Price Spike",
              volume_surge: "Volume Surge",
            };

            return (
              <div
                key={event.id || `past-${i}`}
                onClick={() => onEventSelect?.(event.id)}
                className={`group p-4 rounded-lg bg-[var(--background)] border shadow-[var(--shadow-xs)] cursor-pointer hover:bg-[var(--background-secondary)] transition-all ${
                  selectedEventId === event.id
                    ? "border-[var(--primary)] bg-[var(--primary)]/5"
                    : event.status === "processing"
                    ? "border-blue-500/30"
                    : "border-[var(--card-border)] hover:border-[var(--text-muted)]"
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-[var(--foreground)]">{event.ticker}</span>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded font-medium ${isPositive
                          ? "bg-[var(--success)]/10 text-[var(--success)]"
                          : "bg-[var(--danger)]/10 text-[var(--danger)]"
                        }`}
                    >
                      {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${statusBadge(event.status)}`}>
                      {event.status?.toUpperCase()}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    {event.created_at ? formatTimeAgo(event.created_at) : ""}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] font-medium mb-1">
                  {eventTypeLabel[event.event_type] || event.event_type} — {event.timeframe}
                </p>
                {event.status === "completed" && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-[var(--text-muted)] bg-[var(--background-tertiary)] px-2 py-0.5 rounded">
                      📝 Click to view drafts
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Demo events when no real or past events */}
        {!hasRealEvents && !hasPastEvents && (
          demoEvents.map((event, i) => (
            <div
              key={i}
              className={`group p-4 rounded-lg bg-[var(--background)] border shadow-[var(--shadow-xs)] cursor-pointer hover:bg-[var(--background-secondary)] transition-all relative overflow-hidden ${event.isActive
                  ? "border-[var(--primary)]/50"
                  : "border-[var(--card-border)] hover:border-[var(--text-muted)]"
                }`}
            >
              {event.isActive && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--primary)]" />
              )}

              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg text-[var(--foreground)]">{event.ticker}</span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded font-medium ${event.changePct >= 0
                        ? "bg-[var(--success)]/10 text-[var(--success)]"
                        : "bg-[var(--danger)]/10 text-[var(--danger)]"
                      }`}
                  >
                    {event.changePct >= 0 ? "+" : ""}{event.changePct}%
                  </span>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{event.time}</span>
              </div>
              <p className="text-sm text-[var(--text-secondary)] font-medium mb-1">
                {event.headline}
              </p>
              <p className="text-xs text-[var(--text-muted)] line-clamp-1">{event.description}</p>

              {event.isActive && (
                <div className="mt-3 flex justify-end opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                  <button className="text-xs font-medium text-[var(--primary)] hover:text-white hover:bg-[var(--primary)] px-3 py-1 rounded-md transition-colors border border-[var(--primary)]/30">
                    View Insights
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
