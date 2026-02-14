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

  // Generate realistic sparkline using seeded random walk that visually reflects change_pct
  const generateSparklinePoints = (seed: string, changePct: number): number[] => {
    // Deterministic hash from seed
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    }
    const rand = (n: number) => {
      const x = Math.sin(hash * 0.001 + n * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    };

    const N = 40; // number of data points
    const absPct = Math.abs(changePct);
    const isDown = changePct < 0;

    // Map change_pct to vertical displacement within the 0–55 viewBox range.
    // Small change (1-2%) → small shift; large change (18%) → uses nearly full range.
    const verticalRange = Math.min(absPct * 2.2, 42); // max 42 out of 55 height
    const startY = isDown ? 8 + rand(999) * 4 : 50 - rand(999) * 4;
    const endY = isDown ? startY + verticalRange : startY - verticalRange;

    // Volatility unique to each ticker (some are choppy, some smooth)
    const baseVolatility = 1.5 + rand(500) * 3.5; // 1.5 to 5
    const volatilityScale = 0.6 + absPct * 0.08;  // bigger moves → more noise
    const volatility = baseVolatility * volatilityScale;

    // Pick a "character" for this chart: crash style, gradual, step-down, v-shape etc
    const character = rand(777);

    const points: number[] = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1); // 0 to 1

      // Base trajectory from start to end
      let y: number;
      if (character < 0.25) {
        // Sudden move in the middle
        const midT = 0.3 + rand(888) * 0.35;
        if (t < midT) {
          y = startY + (endY - startY) * 0.15 * (t / midT);
        } else {
          const postT = (t - midT) / (1 - midT);
          y = startY + (endY - startY) * (0.15 + 0.85 * postT);
        }
      } else if (character < 0.5) {
        // Exponential acceleration
        y = startY + (endY - startY) * Math.pow(t, 1.8 + rand(333));
      } else if (character < 0.75) {
        // Gradual with a pullback
        const pullbackAt = 0.5 + rand(444) * 0.2;
        const pullbackSize = (endY - startY) * (0.15 + rand(555) * 0.15);
        const base = startY + (endY - startY) * t;
        const pullback = Math.sin((t / pullbackAt) * Math.PI) * (t < pullbackAt ? pullbackSize : 0);
        y = base + (isDown ? -pullback : pullback);
      } else {
        // Stepped / staircase
        const steps = 3 + Math.floor(rand(666) * 3);
        const step = Math.floor(t * steps) / steps;
        const inStep = (t * steps) - Math.floor(t * steps);
        y = startY + (endY - startY) * (step + inStep * 0.3 / steps);
      }

      // Add noise: multiple frequencies for organic look
      const noise1 = (rand(i * 3 + 1) - 0.5) * volatility;
      const noise2 = Math.sin(t * (6 + rand(222) * 8) * Math.PI) * volatility * 0.5;
      const noise3 = (rand(i * 7 + 2) - 0.5) * volatility * 0.3;

      y += noise1 + noise2 + noise3;

      // Clamp
      y = Math.max(2, Math.min(56, y));
      points.push(y);
    }

    // Ensure first and last points are close to intended start/end
    points[0] = Math.max(2, Math.min(56, startY + (rand(111) - 0.5) * 2));
    points[N - 1] = Math.max(2, Math.min(56, endY + (rand(112) - 0.5) * 2));

    return points;
  };

  const sparkPoints = generateSparklinePoints(event.ticker + event.id, event.change_pct);
  const xStep = 100 / (sparkPoints.length - 1);

  // Build smooth SVG path using cardinal spline approximation
  const svgPathParts: string[] = [`M0,${sparkPoints[0].toFixed(1)}`];
  for (let i = 1; i < sparkPoints.length; i++) {
    const x = (i * xStep).toFixed(1);
    const y = sparkPoints[i].toFixed(1);
    if (i === 1) {
      svgPathParts.push(`L${x},${y}`);
    } else {
      // Use quadratic curves for smoother look
      const prevX = ((i - 1) * xStep).toFixed(1);
      const cpX = (((i - 1) * xStep + i * xStep) / 2).toFixed(1);
      svgPathParts.push(`Q${prevX},${sparkPoints[i - 1].toFixed(1)} ${cpX},${((sparkPoints[i - 1] + sparkPoints[i]) / 2).toFixed(1)}`);
    }
  }
  // Final line to last point
  svgPathParts.push(`L${((sparkPoints.length - 1) * xStep).toFixed(1)},${sparkPoints[sparkPoints.length - 1].toFixed(1)}`);

  const sparklineStroke = svgPathParts.join(" ");
  // Area fill path
  const sparklinePath = sparklineStroke + ` L100,58 L0,58 Z`;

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
