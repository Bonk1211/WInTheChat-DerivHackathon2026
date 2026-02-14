"use client";

import React from "react";

/* ---------- types ---------- */

interface Pattern {
  type: string;
  desc: string;
}

interface Signal {
  action: "LONG" | "SHORT" | "WAIT";
  confidence: string;
  entry: number | null;
  target: number | null;
  stop_loss: number | null;
  risk_reward: number | null;
  time_horizon_minutes: number | null;
  reasons: string[];
  bull_score?: number;
  bear_score?: number;
}

interface Props {
  signal: Signal | null;
  patterns: Pattern[];
  currentPrice: number | null;
  loading: boolean;
}

/* ---------- helpers ---------- */

const PATTERN_ICONS: Record<string, string> = {
  bullish_pin_bar: "📍",
  bearish_pin_bar: "📍",
  bullish_ribbon: "🎀",
  bearish_ribbon: "🎀",
  ema_tangled: "🔀",
  bollinger_squeeze: "🔋",
  bb_upper_break: "🚀",
  bb_lower_break: "💥",
  above_vwap: "⬆",
  below_vwap: "⬇",
  volume_spike: "📊",
  bull_flag: "🏁",
  bear_flag: "🏁",
};

const PATTERN_COLORS: Record<string, string> = {
  bullish_pin_bar: "text-green-400",
  bearish_pin_bar: "text-red-400",
  bullish_ribbon: "text-green-400",
  bearish_ribbon: "text-red-400",
  ema_tangled: "text-yellow-400",
  bollinger_squeeze: "text-yellow-400",
  bb_upper_break: "text-green-400",
  bb_lower_break: "text-red-400",
  above_vwap: "text-green-400",
  below_vwap: "text-red-400",
  volume_spike: "text-blue-400",
  bull_flag: "text-green-400",
  bear_flag: "text-red-400",
};

/* ========================================================================= */
export default function ScalperMetricsPanel({
  signal,
  patterns,
  currentPrice,
  loading,
}: Props) {
  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-40 bg-[var(--card)] rounded-lg" />
        <div className="h-60 bg-[var(--card)] rounded-lg" />
      </div>
    );
  }

  if (!signal) return null;

  const actionColor =
    signal.action === "LONG"
      ? "bg-green-600/20 border-green-500 text-green-400"
      : signal.action === "SHORT"
      ? "bg-red-600/20 border-red-500 text-red-400"
      : "bg-yellow-600/20 border-yellow-500 text-yellow-400";

  const actionLabel =
    signal.action === "LONG"
      ? "🟢 BUY (LONG)"
      : signal.action === "SHORT"
      ? "🔴 SELL (SHORT)"
      : "⚪ WAIT";

  return (
    <div className="space-y-4">
      {/* --- Signal card --- */}
      <div className={`rounded-lg border-2 p-5 ${actionColor}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-2xl font-bold font-[var(--font-primary)]">
            {actionLabel}
          </h3>
          {signal.confidence !== "N/A" && (
            <span className="text-sm px-3 py-1 rounded-full bg-white/10 font-medium">
              {signal.confidence} CONFIDENCE
            </span>
          )}
        </div>

        {signal.entry && (
          <div className="grid grid-cols-2 gap-3 text-sm mb-4">
            <div className="bg-black/20 rounded-lg p-3">
              <div className="text-[var(--text-tertiary)] mb-1">Entry</div>
              <div className="text-lg font-bold text-white">
                ${signal.entry.toFixed(2)}
              </div>
            </div>
            <div className="bg-black/20 rounded-lg p-3">
              <div className="text-[var(--text-tertiary)] mb-1">Target</div>
              <div className="text-lg font-bold text-green-400">
                ${signal.target?.toFixed(2)}
              </div>
            </div>
            <div className="bg-black/20 rounded-lg p-3">
              <div className="text-[var(--text-tertiary)] mb-1">Stop Loss</div>
              <div className="text-lg font-bold text-red-400">
                ${signal.stop_loss?.toFixed(2)}
              </div>
            </div>
            <div className="bg-black/20 rounded-lg p-3">
              <div className="text-[var(--text-tertiary)] mb-1">R/R Ratio</div>
              <div className="text-lg font-bold text-blue-400">
                1 : {signal.risk_reward?.toFixed(1)}
              </div>
            </div>
          </div>
        )}

        {signal.time_horizon_minutes && (
          <div className="text-xs text-[var(--text-tertiary)]">
            ⏱ Time horizon: ~{signal.time_horizon_minutes} minutes
          </div>
        )}

        {/* Score bars */}
        {(signal.bull_score !== undefined || signal.bear_score !== undefined) && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-12 text-green-400">Bull</span>
              <div className="flex-1 h-2 bg-black/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-green-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, ((signal.bull_score ?? 0) / 6) * 100)}%` }}
                />
              </div>
              <span className="w-8 text-right text-green-400 font-mono">{signal.bull_score?.toFixed(1)}</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-12 text-red-400">Bear</span>
              <div className="flex-1 h-2 bg-black/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, ((signal.bear_score ?? 0) / 6) * 100)}%` }}
                />
              </div>
              <span className="w-8 text-right text-red-400 font-mono">{signal.bear_score?.toFixed(1)}</span>
            </div>
          </div>
        )}
      </div>

      {/* --- Reasons --- */}
      {signal.reasons.length > 0 && (
        <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
          <h4 className="text-sm font-bold text-[var(--text-secondary)] mb-3 uppercase tracking-wider">
            Signal Reasoning
          </h4>
          <ul className="space-y-2">
            {signal.reasons.map((r, i) => (
              <li
                key={i}
                className="text-sm text-[var(--text-secondary)] flex items-start gap-2"
              >
                <span className="text-[var(--primary)] mt-0.5">▸</span>
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* --- Detected patterns --- */}
      <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
        <h4 className="text-sm font-bold text-[var(--text-secondary)] mb-3 uppercase tracking-wider">
          Detected Patterns
        </h4>
        {patterns.length === 0 ? (
          <p className="text-sm text-[var(--text-tertiary)]">No patterns detected</p>
        ) : (
          <div className="space-y-2">
            {patterns.map((p, i) => (
              <div
                key={i}
                className="flex items-start gap-2 text-sm"
              >
                <span className="text-lg leading-none">
                  {PATTERN_ICONS[p.type] ?? "•"}
                </span>
                <div>
                  <span
                    className={`font-medium ${
                      PATTERN_COLORS[p.type] ?? "text-[var(--text-secondary)]"
                    }`}
                  >
                    {p.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                  </span>
                  <p className="text-[var(--text-tertiary)] text-xs mt-0.5">
                    {p.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- Current price --- */}
      {currentPrice !== null && (
        <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4 text-center">
          <div className="text-xs text-[var(--text-tertiary)] mb-1">
            Current Price
          </div>
          <div className="text-3xl font-bold text-white">
            ${currentPrice.toFixed(2)}
          </div>
        </div>
      )}

      {/* --- Disclaimer --- */}
      <div className="text-[10px] text-[var(--text-muted)] leading-relaxed p-3 bg-[var(--background-secondary)] rounded-lg">
        ⚠ Not financial advice. Scalping involves high risk. Always use stop losses.
        Win rate ≠ profitability — maintain minimum 1.5:1 risk/reward ratio.
      </div>
    </div>
  );
}
