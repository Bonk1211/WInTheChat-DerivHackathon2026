"use client";

import type { WSEvent } from "@/lib/types";

interface Props {
  events: WSEvent[];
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

export default function EventFeed({ events }: Props) {
  const hasRealEvents = events.length > 0;

  return (
    <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col overflow-hidden shadow-[var(--shadow-m)] h-full">
      {/* Header */}
      <div className="p-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--background-secondary)]">
        <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
          <span className="text-[var(--primary)]">📰</span>
          Event Feed
        </h2>
        <span className="text-xs text-[var(--text-muted)] bg-[var(--background-tertiary)] px-2 py-1 rounded">
          Real-time
        </span>
      </div>

      {/* Events List */}
      <div className="overflow-y-auto p-2 space-y-2 flex-1">
        {hasRealEvents ? (
          [...events].reverse().map((event, i) => {
            const data = event.data || {};
            const ticker = String(data.ticker || "");
            const changePct = Number(data.change_pct || 0);
            const isPositive = changePct >= 0;

            return (
              <div
                key={i}
                className="group p-4 rounded-lg bg-[var(--background)] border border-[var(--card-border)] hover:border-[var(--text-muted)] shadow-[var(--shadow-xs)] cursor-pointer hover:bg-[var(--background-secondary)] transition-all animate-fade-in"
              >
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
        ) : (
          // Demo events when no real events
          demoEvents.map((event, i) => (
            <div
              key={i}
              className={`group p-4 rounded-lg bg-[var(--background)] border shadow-[var(--shadow-xs)] cursor-pointer hover:bg-[var(--background-secondary)] transition-all relative overflow-hidden ${event.isActive
                  ? "border-[var(--primary)]/50"
                  : "border-[var(--card-border)] hover:border-[var(--text-muted)]"
                }`}
            >
              {/* Active indicator */}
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

              {/* View Insights button on hover */}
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
