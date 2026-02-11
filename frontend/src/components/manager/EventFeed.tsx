"use client";

import type { WSEvent } from "@/lib/types";

interface Props {
  events: WSEvent[];
  pastEvents?: Array<Record<string, any>>;
  onEventSelect?: (eventId: string) => void;
  selectedEventId?: string | null;
  loading?: boolean;
  orientation?: "vertical" | "horizontal";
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

export default function EventFeed({ events, pastEvents = [], onEventSelect, selectedEventId, loading, orientation = "vertical" }: Props) {
  const hasRealEvents = events.length > 0;
  const hasPastEvents = pastEvents.length > 0;
  const isHorizontal = orientation === "horizontal";

  return (
    <div className="rounded-3xl bg-[var(--card)] shadow-neu-flat h-full flex flex-col overflow-hidden">


      {/* Events List */}
      <div className={`p-6 flex-1 ${isHorizontal
        ? "overflow-x-auto flex flex-row space-x-6 space-y-0 items-stretch scrollbar-thin scrollbar-thumb-[var(--card-border)] scrollbar-track-transparent pb-4"
        : "overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-[var(--card-border)] scrollbar-track-transparent"
        }`}>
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
                className={`group p-5 rounded-2xl bg-[var(--background)] shadow-neu-flat cursor-pointer hover:shadow-neu-hover transition-all animate-fade-in relative overflow-hidden active:shadow-neu-pressed flex-shrink-0 ${isHorizontal ? "w-[320px]" : "w-full"
                  }`}
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--primary)]" />
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    {ticker && (
                      <span className="font-bold text-lg text-[var(--foreground)]">{ticker}</span>
                    )}
                    {changePct !== 0 && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold shadow-neu-pressed ${isPositive
                          ? "text-emerald-600 bg-emerald-50/50"
                          : "text-red-500 bg-red-50/50"
                          }`}
                      >
                        {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                      </span>
                    )}
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] font-bold uppercase tracking-wider">
                      LIVE
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)] font-mono">just now</span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] font-medium mb-1 line-clamp-2">
                  {event.node || event.event_type}
                </p>
                {"advice" in data && (
                  <p className="text-xs text-[var(--text-muted)] line-clamp-1 italic">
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
                className={`group p-5 rounded-2xl cursor-pointer transition-all border-l-4 flex-shrink-0 ${selectedEventId === event.id
                  ? "bg-[var(--background)] shadow-neu-pressed border-[var(--primary)]"
                  : event.status === "processing"
                    ? "bg-[var(--background)] shadow-neu-flat border-blue-400"
                    : "bg-[var(--background)] shadow-neu-flat hover:shadow-neu-hover border-transparent"
                  } ${isHorizontal ? "w-[320px]" : "w-full"}`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-[var(--foreground)]">{event.ticker}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-bold shadow-neu-pressed ${isPositive
                        ? "text-emerald-600 bg-emerald-50/50"
                        : "text-red-500 bg-red-50/50"
                        }`}
                    >
                      {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)] font-mono">
                    {event.created_at ? formatTimeAgo(event.created_at) : ""}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] font-medium">
                  {eventTypeLabel[event.event_type] || event.event_type} — <span className="text-[var(--text-muted)]">{event.timeframe}</span>
                </p>
              </div>
            );
          })
        )}

        {/* Loading state */}
        {loading && (
          <div className="flex items-center justify-center py-8 w-full">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
            <span className="ml-3 text-sm font-medium text-[var(--text-muted)]">Loading events...</span>
          </div>
        )}

        {/* Empty state */}
        {!hasRealEvents && !hasPastEvents && !loading && (
          <div className="flex flex-col items-center justify-center py-12 text-center w-full">
            <div className="w-16 h-16 rounded-full bg-[var(--background)] shadow-neu-pressed flex items-center justify-center mb-4 text-[var(--text-muted)]">
              <span className="text-2xl">⚡</span>
            </div>
            <p className="text-sm font-bold text-[var(--text-secondary)] mb-1">No events yet</p>
            <p className="text-xs text-[var(--text-muted)]">
              Click <span className="text-[var(--primary)] font-bold">Fetch Event</span> to trigger an analysis
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
