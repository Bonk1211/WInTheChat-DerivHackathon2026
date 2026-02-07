"use client";

import type { WSEvent } from "@/lib/types";

interface Props {
  events: WSEvent[];
  pastEvents?: Array<Record<string, any>>;
  onEventSelect?: (eventId: string) => void;
  selectedEventId?: string | null;
  loading?: boolean;
}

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

export default function EventFeed({ events, pastEvents = [], onEventSelect, selectedEventId, loading }: Props) {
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
        {hasRealEvents && (() => {
          const relevantEvents = events.filter(e =>
            e.event_type === 'analysis_started' ||
            e.event_type === 'analysis_complete'
          );

          const uniqueEvents: typeof relevantEvents = [];
          const seenKeys = new Set<string>();

          relevantEvents.forEach(e => {
            const key = `${e.task_id}-${e.event_type}`;
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              uniqueEvents.push(e);
            }
          });

          return [...uniqueEvents].reverse().map((event, i) => {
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
          });
        })()}

        {/* Past events from API */}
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
                className={`group p-4 rounded-lg bg-[var(--background)] border shadow-[var(--shadow-xs)] cursor-pointer hover:bg-[var(--background-secondary)] transition-all ${selectedEventId === event.id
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
                      Click to view drafts
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Loading state */}
        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
            <span className="ml-2 text-sm text-[var(--text-muted)]">Loading events...</span>
          </div>
        )}

        {/* Empty state */}
        {!hasRealEvents && !hasPastEvents && !loading && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <span className="text-3xl mb-3">⚡</span>
            <p className="text-sm font-medium text-[var(--text-secondary)] mb-1">No events yet</p>
            <p className="text-xs text-[var(--text-muted)]">
              Click <span className="text-[var(--primary)] font-medium">Fetch Event</span> to trigger an analysis
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
