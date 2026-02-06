"use client";

import type { WSEvent } from "@/lib/types";

interface Props {
  events: WSEvent[];
}

const eventTypeStyles: Record<string, { bg: string; label: string }> = {
  analysis_started: { bg: "bg-blue-500/20 text-blue-400", label: "STARTED" },
  node_complete: { bg: "bg-purple-500/20 text-purple-400", label: "NODE" },
  coaching_warning: { bg: "bg-yellow-500/20 text-yellow-400", label: "WARNING" },
  content_ready: { bg: "bg-green-500/20 text-green-400", label: "CONTENT" },
  analysis_complete: { bg: "bg-green-500/20 text-green-400", label: "COMPLETE" },
  error: { bg: "bg-red-500/20 text-red-400", label: "ERROR" },
};

export default function EventFeed({ events }: Props) {
  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 h-full">
      <h2 className="mb-4 text-lg font-semibold">Event Feed</h2>

      <div className="space-y-3 overflow-y-auto max-h-[calc(100vh-16rem)]">
        {events.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No events yet. Run an analysis to see real-time pipeline events.
          </p>
        ) : (
          [...events].reverse().map((event, i) => {
            const style = eventTypeStyles[event.event_type] || eventTypeStyles.error;
            const data = event.data || {};
            return (
              <div
                key={i}
                className="rounded-lg border border-[var(--card-border)]/50 bg-[var(--background)] p-3 animate-in fade-in slide-in-from-top-2 duration-300"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${style.bg}`}>
                    {style.label}
                  </span>
                  {event.node && (
                    <span className="text-[10px] text-[var(--muted)]">{event.node}</span>
                  )}
                </div>
                <div className="text-xs space-y-0.5">
                  {"ticker" in data && (
                    <p>
                      <span className="font-medium">{String(data.ticker)}</span>
                      {"change_pct" in data && (
                        <span
                          className={`ml-2 ${
                            Number(data.change_pct) < 0 ? "text-red-400" : "text-green-400"
                          }`}
                        >
                          {Number(data.change_pct) > 0 ? "+" : ""}
                          {Number(data.change_pct).toFixed(2)}%
                        </span>
                      )}
                    </p>
                  )}
                  {"is_anomaly" in data && (
                    <p className={data.is_anomaly ? "text-red-400" : "text-green-400"}>
                      {data.is_anomaly ? "Anomaly detected" : "No anomaly"}{" "}
                      {"zscore" in data && `(Z: ${Number(data.zscore).toFixed(2)})`}
                    </p>
                  )}
                  {"correlation_score" in data && (
                    <p>
                      Correlation: {String(data.strength)} ({(Number(data.correlation_score) * 100).toFixed(0)}%)
                    </p>
                  )}
                  {"advice" in data && (
                    <p className="text-yellow-400 line-clamp-2">{String(data.advice).slice(0, 120)}...</p>
                  )}
                  {"draft_count" in data && (
                    <p className="text-green-400">{String(data.draft_count)} drafts generated</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
