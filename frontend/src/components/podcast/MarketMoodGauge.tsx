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
  const radius = 38;
  const cx = 50;
  const cy = 50;
  const scoreDeg = (score / 100) * 180;
  const scoreRad = (scoreDeg * Math.PI) / 180;
  const needleLen = radius - 6;
  const nx = cx + needleLen * Math.cos(Math.PI - scoreRad);
  const ny = cy - needleLen * Math.sin(Math.PI - scoreRad);

  function scoreColor(s: number): string {
    if (s < 25) return "#ef4444";
    if (s < 45) return "#f97316";
    if (s < 55) return "#eab308";
    if (s < 75) return "#84cc16";
    return "#22c55e";
  }

  const color = scoreColor(score);
  const delta = score - previous_close;
  const weekDelta = score - one_week_ago;
  const monthDelta = score - one_month_ago;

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
    <div className="flex h-full flex-col justify-between rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
        <Activity size={14} />
        <span>Market Mood</span>
      </div>

      <div className="relative mt-6 flex flex-col items-center">
        {/* Semi-circle Gauge */}
        <svg viewBox="0 0 100 60" className="w-48 overflow-visible">
          <defs>
            <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" /> {/* Red/Fear */}
              <stop offset="50%" stopColor="#eab308" /> {/* Yellow/Neutral */}
              <stop offset="100%" stopColor="#22c55e" /> {/* Green/Greed */}
            </linearGradient>
          </defs>
          {/* Background Track */}
          <path
            d="M 10 50 A 40 40 0 0 1 90 50"
            fill="none"
            stroke="var(--background-tertiary)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Colored Arc (Dynamic based on score?) - Actually reference shows full gradient track usually, with needle indicating position. 
              Let's make the track the gradient and the needle the indicator. */}
          <path
            d="M 10 50 A 40 40 0 0 1 90 50"
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Needle */}
          <line
            x1="50"
            y1="50"
            x2={50 + 35 * Math.cos(Math.PI * (1 - score / 100))}
            y2={50 - 35 * Math.sin(Math.PI * (1 - score / 100))}
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
          <circle cx="50" cy="50" r="4" fill="white" />
        </svg>

        <div className="mt-[-20px] text-center">
          <h2 className="text-3xl font-bold text-white tracking-tight">{rating}</h2>
          <p className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)] mt-1">
            Score: {score}/100
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 border-t border-[var(--card-border)] pt-4">
        <div>
          <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Trend</p>
          <div className={`mt-1 flex items-center gap-1.5 text-xs font-bold ${dayChange.color}`}>
            <span>{dayChange.icon}</span>
            {dayChange.text}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Previous</p>
          <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">
            {/* Approximate previous rating logic or just use static text if real data is missing */}
            {previous_close < 25 ? "Is Fearful" : previous_close < 45 ? "Fearful" : previous_close < 55 ? "Neutral" : "Greedy"}
          </p>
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
