"use client";

import { useEffect, useState } from "react";
import { getFearAndGreed, type FearGreedData } from "@/lib/api";
import { Activity } from "lucide-react";

export default function MarketMoodGauge() {
  const [data, setData] = useState<FearGreedData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fg = await getFearAndGreed();
        if (!cancelled) setData(fg);
      } catch (e) {
        console.error("Fear & Greed fetch failed:", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4">
        <div className="h-16 w-16 animate-pulse rounded-full bg-[var(--background-tertiary)]" />
        <div className="flex-1">
          <div className="h-3 w-20 rounded bg-[var(--background-tertiary)]" />
          <div className="mt-2 h-5 w-12 rounded bg-[var(--background-tertiary)]" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { score, rating, previous_close, one_week_ago, one_month_ago } = data;

  // Gauge arc math
  // Convention: describeArc uses 0° = left end, 180° = right end
  // Score 0 (Extreme Fear) → left end (0°), Score 100 (Extreme Greed) → right end (180°)
  const radius = 38;
  const cx = 50;
  const cy = 50;

  // Score position in describeArc degrees (0° left → 180° right)
  const scoreDeg = (score / 100) * 180;

  // Needle must use the same convention as describeArc:
  //   describeArc maps deg → (cx + r*cos(π - rad), cy - r*sin(π - rad))
  const scoreRad = (scoreDeg * Math.PI) / 180;
  const needleLen = radius - 6;
  const nx = cx + needleLen * Math.cos(Math.PI - scoreRad);
  const ny = cy - needleLen * Math.sin(Math.PI - scoreRad);

  // Color based on score
  function scoreColor(s: number): string {
    if (s < 25) return "#ef4444"; // Extreme Fear - red
    if (s < 45) return "#f97316"; // Fear - orange
    if (s < 55) return "#eab308"; // Neutral - yellow
    if (s < 75) return "#84cc16"; // Greed - lime
    return "#22c55e"; // Extreme Greed - green
  }

  const color = scoreColor(score);
  const delta = score - previous_close;
  const weekDelta = score - one_week_ago;
  const monthDelta = score - one_month_ago;

  // Helper to generate sentiment change description
  function describeDelta(d: number): { text: string; color: string; icon: string } {
    if (d > 5) return { text: "Less fearful", color: "text-emerald-400", icon: "↑" };
    if (d > 0) return { text: "Slightly up", color: "text-emerald-400", icon: "↑" };
    if (d === 0) return { text: "Unchanged", color: "text-[var(--text-muted)]", icon: "→" };
    if (d > -5) return { text: "Slightly down", color: "text-red-400", icon: "↓" };
    return { text: "More fearful", color: "text-red-400", icon: "↓" };
  }

  const dayChange = describeDelta(delta);
  const weekChange = describeDelta(weekDelta);
  const monthChange = describeDelta(monthDelta);

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4">
      <div className="flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
        <Activity size={12} />
        <span>Market Mood</span>
      </div>

      <div className="mt-2 flex items-center gap-4">
        {/* SVG Gauge */}
        <svg viewBox="0 0 100 58" className="w-24 flex-shrink-0">
          {/* Background arc */}
          <path
            d={describeArc(cx, cy, radius, 0, 180)}
            fill="none"
            stroke="var(--background-tertiary)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Colored arc from left end (Fear) up to score position */}
          <path
            d={describeArc(cx, cy, radius, 0, scoreDeg)}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Needle */}
          <line
            x1={cx}
            y1={cy}
            x2={nx}
            y2={ny}
            stroke="var(--foreground)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx={cx} cy={cy} r="3" fill="var(--foreground)" />
          {/* Score text */}
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            className="text-[9px] font-bold"
            fill="var(--foreground)"
          >
            {score}
          </text>
        </svg>

        {/* Labels */}
        <div className="flex-1">
          <div className="text-sm font-bold capitalize" style={{ color }}>
            {rating}
          </div>
          <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
            <span className={dayChange.color}>
              {dayChange.icon} {dayChange.text}
            </span>
            <span>•</span>
            <span className={weekChange.color}>
              1W: {weekChange.icon} {weekChange.text}
            </span>
            <span>•</span>
            <span className={monthChange.color}>
              1M: {monthChange.icon} {monthChange.text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Helper: describe an SVG arc path */
function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(Math.PI - startRad);
  const y1 = cy - r * Math.sin(Math.PI - startRad);
  const x2 = cx + r * Math.cos(Math.PI - endRad);
  const y2 = cy - r * Math.sin(Math.PI - endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}
