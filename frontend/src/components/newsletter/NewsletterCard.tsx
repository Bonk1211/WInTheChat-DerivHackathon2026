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
  Strong: "bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30",
  Moderate: "bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30",
  Weak: "bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30",
};

export default function NewsletterCard({ event }: Props) {
  const isNegative = event.change_pct < 0;

  return (
    <div className="hover-lift rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)] transition-all hover:border-[var(--primary)]/40">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-[var(--background-tertiary)] px-3 py-1.5 text-sm font-bold text-[var(--foreground)]">
            {event.ticker}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${
              isNegative
                ? "bg-[var(--danger)]/15 text-[var(--danger)]"
                : "bg-[var(--success)]/15 text-[var(--success)]"
            }`}
          >
            {isNegative ? "" : "+"}
            {event.change_pct.toFixed(2)}%
          </span>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${
            strengthColors[event.correlation_strength] || strengthColors.Weak
          }`}
        >
          {event.correlation_strength} ({(event.correlation_score * 100).toFixed(0)}%)
        </span>
      </div>

      {/* Content */}
      <h3 className="mb-2 font-bold leading-tight text-[var(--foreground)]">{event.headline}</h3>
      <p className="text-sm leading-relaxed text-[var(--text-muted)]">{event.summary}</p>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between text-xs" style={{ fontFamily: "var(--font-secondary)" }}>
        <span className="font-medium text-[var(--text-muted)]">
          Z-score: <span className="text-[var(--text-secondary)]">{event.zscore.toFixed(2)}</span>
        </span>
        <span className="text-[var(--text-muted)]">{new Date(event.timestamp).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
