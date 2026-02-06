"use client";

interface NewsEvent {
  id: string;
  ticker: string;
  headline: string;
  summary: string;
  correlation_score: number;
  correlation_strength: string;
  change_pct: number;
  zscore: number;
  timestamp: string;
  sentiment: string;
}

interface Props {
  event: NewsEvent;
}

const strengthColors: Record<string, string> = {
  Strong: "bg-green-500/20 text-green-400 border-green-500/30",
  Moderate: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  Weak: "bg-red-500/20 text-red-400 border-red-500/30",
};

export default function NewsletterCard({ event }: Props) {
  const isNegative = event.change_pct < 0;

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 transition hover:border-[var(--primary)]/50">
      {/* Header */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[var(--background)] px-2.5 py-1 text-sm font-bold">
            {event.ticker}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              isNegative ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"
            }`}
          >
            {isNegative ? "" : "+"}
            {event.change_pct.toFixed(2)}%
          </span>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            strengthColors[event.correlation_strength] || strengthColors.Weak
          }`}
        >
          {event.correlation_strength} ({(event.correlation_score * 100).toFixed(0)}%)
        </span>
      </div>

      {/* Content */}
      <h3 className="mb-2 text-sm font-semibold leading-tight">{event.headline}</h3>
      <p className="text-sm leading-relaxed text-[var(--muted)]">{event.summary}</p>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between text-xs text-[var(--muted)]">
        <span>Z-score: {event.zscore.toFixed(2)}</span>
        <span>{new Date(event.timestamp).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
