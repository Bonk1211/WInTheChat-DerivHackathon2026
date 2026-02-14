"use client";

import type { NewsEvent } from "@/lib/types";

interface Props {
  event: NewsEvent;
  onSelect?: (event: NewsEvent) => void;
}

/* ── Ticker → company name mapping ── */
const COMPANY_NAMES: Record<string, string> = {
  NVDA: "NVIDIA CORP", AAPL: "APPLE INC", TSLA: "TESLA INC",
  MSFT: "MICROSOFT CORP", AMZN: "AMAZON.COM INC", GOOGL: "ALPHABET INC",
  META: "META PLATFORMS", AMD: "AMD INC", NFLX: "NETFLIX INC",
  JPM: "JPMORGAN CHASE", V: "VISA INC", BA: "BOEING CO",
  DIS: "WALT DISNEY CO", INTC: "INTEL CORP", PYPL: "PAYPAL HOLDINGS",
  COIN: "COINBASE GLOBAL", UBER: "UBER TECHNOLOGIES", SQ: "BLOCK INC",
};

/* ── Derive a short event label ── */
function deriveEventLabel(event: NewsEvent): string {
  if (event.event_type) {
    const map: Record<string, string> = {
      price_drop: "Price Drop Alert", price_surge: "Price Surge",
      earnings_beat: "Earnings Beat", earnings_miss: "Earnings Miss",
      volatile: "Volatile", breakout: "Breakout",
      upgrade: "Upgrade", downgrade: "Downgrade",
      dividend: "Dividend", merger: "Merger / Acquisition",
      insider: "Insider Activity", fda: "FDA Update",
    };
    const key = event.event_type.toLowerCase().replace(/[\s-]+/g, "_");
    if (map[key]) return map[key];
    // Title-case fallback
    return event.event_type.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }
  // Heuristic fallback from change_pct
  const abs = Math.abs(event.change_pct);
  if (event.change_pct < -10) return "Price Drop Alert";
  if (event.change_pct < -3) return "Volatile";
  if (event.change_pct > 10) return "Price Surge";
  if (event.change_pct > 0) return "Earnings Beat";
  if (abs < 3) return "Sideways";
  return "Market Move";
}

/* ── Relative time string ── */
function timeAgo(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* ── Deterministic sparkline generator ── */
function generateSparkline(seed: string, changePct: number): { stroke: string; fill: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  const rand = (n: number) => {
    const x = Math.sin(hash * 0.001 + n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const N = 24;
  const isDown = changePct < 0;
  const absPct = Math.abs(changePct);
  const verticalRange = Math.min(absPct * 2.5, 38);
  const startY = isDown ? 10 + rand(999) * 6 : 48 - rand(999) * 6;
  const endY = isDown ? startY + verticalRange : startY - verticalRange;

  const pts: number[] = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const base = startY + (endY - startY) * t;
    const noise = (rand(i * 7 + 3) - 0.5) * (2 + absPct * 0.15);
    pts.push(Math.max(2, Math.min(56, base + noise)));
  }
  pts[0] = Math.max(2, Math.min(56, startY));
  pts[N - 1] = Math.max(2, Math.min(56, endY));

  const xStep = 200 / (N - 1);
  const parts = [`M0,${pts[0].toFixed(1)}`];
  for (let i = 1; i < N; i++) {
    const x = (i * xStep).toFixed(1);
    const y = pts[i].toFixed(1);
    const cpX = (((i - 1) * xStep + i * xStep) / 2).toFixed(1);
    const cpY = ((pts[i - 1] + pts[i]) / 2).toFixed(1);
    parts.push(`Q${((i - 1) * xStep).toFixed(1)},${pts[i - 1].toFixed(1)} ${cpX},${cpY}`);
    if (i === N - 1) parts.push(`L${x},${y}`);
  }
  const stroke = parts.join(" ");
  const fill = stroke + ` L200,60 L0,60 Z`;
  return { stroke, fill };
}

/* ── Ticker icon (deterministic per ticker) ── */
function TickerIcon({ ticker }: { ticker: string }) {
  let hash = 0;
  for (let i = 0; i < ticker.length; i++) hash = ((hash << 5) - hash + ticker.charCodeAt(i)) | 0;
  const variant = Math.abs(hash) % 3;

  const iconClass = "w-4 h-4 text-[var(--text-muted)]";
  if (variant === 0) {
    // Chart-bar icon
    return (
      <svg className={iconClass} viewBox="0 0 20 20" fill="currentColor">
        <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
      </svg>
    );
  }
  if (variant === 1) {
    // Cube / block icon
    return (
      <svg className={iconClass} viewBox="0 0 20 20" fill="currentColor">
        <path d="M10.894 2.553a1 1 0 00-.788 0l-7 3.5A1 1 0 003 7v6a1 1 0 00.553.894l7 3.5a1 1 0 00.894 0l7-3.5A1 1 0 0018 13V7a1 1 0 00-.553-.894l-7-3.5z" />
      </svg>
    );
  }
  // Briefcase icon
  return (
    <svg className={iconClass} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M6 6V5a3 3 0 013-3h2a3 3 0 013 3v1h2a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h2zm4-1a1 1 0 00-1 1v1h2V6a1 1 0 00-1-1z" clipRule="evenodd" />
    </svg>
  );
}

export default function NewsletterCard({ event, onSelect }: Props) {
  const isNegative = event.change_pct < 0;
  const gradientColor = isNegative ? "#ef4444" : "#22c55e";
  const companyName = COMPANY_NAMES[event.ticker] ?? event.ticker;
  const eventLabel = deriveEventLabel(event);
  const ago = timeAgo(event.timestamp);
  const { stroke, fill } = generateSparkline(event.ticker + event.id, event.change_pct);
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
      className="group relative cursor-pointer overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-5 transition-all hover:border-[var(--primary)]/30 hover:shadow-lg hover:shadow-[var(--primary)]/5 flex flex-col"
    >
      {/* ── Header: icon + ticker + badge ── */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--background-tertiary)]">
            <TickerIcon ticker={event.ticker} />
          </div>
          <div>
            <p className="text-base font-bold leading-tight text-[var(--foreground)]">
              {event.ticker}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] leading-tight mt-0.5">
              {companyName}
            </p>
          </div>
        </div>

        {/* Percentage badge */}
        <span
          className={`rounded-md px-2.5 py-1 text-xs font-bold ${
            isNegative
              ? "bg-red-500/15 text-red-500"
              : "bg-green-500/15 text-green-500"
          }`}
        >
          {isNegative ? "" : "+"}{event.change_pct.toFixed(1)}%
        </span>
      </div>

      {/* ── Sparkline ── */}
      <div className="relative flex-1 min-h-[56px] w-full my-1 opacity-60 transition-opacity group-hover:opacity-100">
        <svg
          viewBox="0 0 200 60"
          className="h-full w-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`grad-${event.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={gradientColor} stopOpacity="0.25" />
              <stop offset="100%" stopColor={gradientColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={fill} fill={`url(#grad-${event.id})`} />
          <path
            d={stroke}
            fill="none"
            stroke={gradientColor}
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      {/* ── Footer: event label + time ago ── */}
      <div className="flex items-center justify-between mt-2">
        <span className="text-xs text-[var(--text-secondary)] font-medium">
          {eventLabel}
        </span>
        <span className="text-[10px] text-[var(--text-muted)]">
          {ago}
        </span>
      </div>
    </div>
  );
}
