"use client";

import type { NewsEvent } from "@/lib/types";

interface Props {
  event: NewsEvent;
  onSelect?: (event: NewsEvent) => void;
}

function formatTimeframe(timeframe: string): string {
  if (!timeframe) return "";
  const match = timeframe.match(/^(\d+)([hd])$/);
  if (!match) return timeframe;
  const [, value, unit] = match;
  return unit === "h" ? `${value} hour${value !== "1" ? "s" : ""}` : `${value} day${value !== "1" ? "s" : ""}`;
}

export default function NewsletterCard({ event, onSelect }: Props) {
  const isNegative = event.change_pct < 0;
  const isVerified = event.is_verified !== false;
  // const retryCount = event.retry_count || 0; // Not used in this design

  // Mock data derivation for UI display
  const impactLabel = Math.abs(event.change_pct) > 10 ? "High Disruption Risk" : Math.abs(event.change_pct) > 5 ? "Moderate Growth" : "Market Share Erosion";
  const sentimentLabel = isNegative ? "Bearish Momentum" : "Bullish Breakout";

  // Dynamic color selection
  const accentColor = isNegative ? "text-red-500" : "text-green-500";
  const accentBg = isNegative ? "bg-red-500" : "bg-green-500";
  const gradientStart = isNegative ? "#ef4444" : "#22c55e"; // red-500 : green-500

  // Simple SVG paths for sparklines
  const sparklinePath = isNegative
    ? "M0,20 C40,20 60,30 100,50 L100,60 L0,60 Z" // Downward area
    : "M0,50 C40,50 60,40 100,10 L100,60 L0,60 Z"; // Upward area

  const sparklineStroke = isNegative
    ? "M0,20 C40,20 60,30 100,50"
    : "M0,50 C40,50 60,40 100,10";

  return (
    <div
      onClick={() => onSelect?.(event)}
      className="group relative cursor-pointer overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 transition-all hover:border-[var(--primary)]/30 hover:shadow-lg hover:shadow-[var(--primary)]/5"
    >
      {/* Top Section */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {/* Ticker Badge */}
          <span className="rounded bg-[var(--background-tertiary)] px-2 py-1 text-xs font-bold text-[var(--foreground)] tracking-wide">
            {event.ticker}
          </span>
          {/* Verified Badge */}
          {isVerified && (
            <span className="flex items-center gap-1 rounded bg-green-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-green-500 border border-green-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse"></span>
              Verified
            </span>
          )}
          {/* Review Badge */}
          {event.retry_count && event.retry_count > 2 ? (
            <span className="flex items-center gap-1 rounded bg-yellow-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-yellow-500 border border-yellow-500/20">
              ▲ Review
            </span>
          ) : null}
        </div>

        {/* Price Change */}
        <div className="text-right">
          <p className={`text-lg font-bold leading-none ${accentColor}`}>
            {isNegative ? "" : "+"}{event.change_pct.toFixed(2)}%
          </p>
          <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] mt-1">
            in {event.timeframe ? formatTimeframe(event.timeframe) : "24h"}
          </p>
        </div>
      </div>

      {/* Sparkline Visualization */}
      <div className="relative mb-6 h-16 w-full opacity-60 transition-opacity group-hover:opacity-100">
        <svg viewBox="0 0 100 60" className="h-full w-full overflow-visible" preserveAspectRatio="none">
          {/* Gradient Definition */}
          <defs>
            <linearGradient id={`grad-${event.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={gradientStart} stopOpacity="0.2" />
              <stop offset="100%" stopColor={gradientStart} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={sparklinePath} fill={`url(#grad-${event.id})`} />
          <path d={sparklineStroke} fill="none" stroke={gradientStart} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      {/* Content */}
      <div className="mb-6 space-y-2">
        <h3 className="line-clamp-2 text-lg font-bold leading-tight text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
          {event.headline}
        </h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          {event.summary}
        </p>
      </div>

      {/* Footer Metrics */}
      <div className="grid grid-cols-2 gap-4 border-t border-[var(--card-border)] pt-4">
        <div>
          <p className="mb-1.5 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
            AI Impact Analysis
          </p>
          <div className="mb-1 h-1 w-full overflow-hidden rounded-full bg-[var(--background-tertiary)]">
            <div className={`h-full ${accentBg} w-3/4 rounded-full opacity-80`}></div>
          </div>
          <p className="text-[10px] font-medium text-[var(--foreground)]">{impactLabel}</p>
        </div>
        <div>
          <p className="mb-1.5 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Trading Sentiment
          </p>
          <div className="mb-1 h-1 w-full overflow-hidden rounded-full bg-[var(--background-tertiary)]">
            <div className={`h-full ${accentBg} w-2/3 rounded-full opacity-80`}></div>
          </div>
          <p className="text-[10px] font-medium text-[var(--foreground)]">{sentimentLabel}</p>
        </div>
      </div>

      {/* Date Footer */}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-[10px] text-[var(--text-muted)]">
          {new Date(event.timestamp).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}
        </span>
        <button className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-1">
          Read Full Report <span>→</span>
        </button>
      </div>
    </div>
  );
}
