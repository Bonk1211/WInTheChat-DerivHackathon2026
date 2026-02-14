"use client";

import React from "react";

/* ---------- types ---------- */

interface Candle {
  t: number; o: number; h: number; l: number; c: number; v: number;
}
interface Overlay {
  t: number; ema_9: number | null; ema_13: number | null;
  ema_21: number | null; ema_50: number | null;
  bb_upper: number | null; bb_mid: number | null; bb_lower: number | null;
  vwap: number | null;
}
interface Signal {
  action: "LONG" | "SHORT" | "WAIT";
  confidence: string;
  entry: number | null; target: number | null; stop_loss: number | null;
  risk_reward: number | null; time_horizon_minutes: number | null;
  reasons: string[]; bull_score?: number; bear_score?: number;
}
interface Pattern { type: string; desc: string; }
interface ScenarioMetrics {
  emaPowerGap: number;
  emaSlope: string;
  vwapDist: number;
  rsi: number;
  rvol: number;
  bbWidth: number;
}

interface Props {
  candles: Candle[];
  overlays: Overlay[];
  signal: Signal;
  patterns: Pattern[];
  ticker: string;
}

/* ---------- RSI helper ---------- */
function calcRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff; else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Math.round(100 - 100 / (1 + rs));
}

/* ---------- compute live metrics ---------- */
function computeMetrics(candles: Candle[], overlays: Overlay[]): ScenarioMetrics {
  const closes = candles.map(c => c.c);
  const volumes = candles.map(c => c.v);
  const last = overlays[overlays.length - 1];
  const price = closes[closes.length - 1] || 0;

  // EMA Power Gap: distance from EMA 9 to EMA 50 as % of price
  const e9 = last?.ema_9 ?? price;
  const e50 = last?.ema_50 ?? price;
  const emaPowerGap = price > 0 ? Math.round(((e9 - e50) / price) * 10000) / 100 : 0;

  // EMA 9 slope: compare last 3 EMA 9 values
  let emaSlope = "Flat";
  if (overlays.length >= 3) {
    const recent = overlays.slice(-3).map(o => o.ema_9).filter(Boolean) as number[];
    if (recent.length >= 3) {
      const delta = recent[2] - recent[0];
      const pct = price > 0 ? (delta / price) * 100 : 0;
      if (pct > 0.15) emaSlope = "Steep Up ↑";
      else if (pct > 0.05) emaSlope = "Rising ↗";
      else if (pct < -0.15) emaSlope = "Steep Down ↓";
      else if (pct < -0.05) emaSlope = "Falling ↘";
    }
  }

  // VWAP distance
  const vwap = last?.vwap ?? price;
  const vwapDist = price > 0 ? Math.round(((price - vwap) / price) * 10000) / 100 : 0;

  // RSI
  const rsi = calcRSI(closes);

  // Relative Volume (current vs 20-period average)
  const avgVol = volumes.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, volumes.length);
  const currentVol = volumes[volumes.length - 1] || 0;
  const rvol = avgVol > 0 ? Math.round((currentVol / avgVol) * 100) / 100 : 1;

  // BB bandwidth
  const bbUp = last?.bb_upper ?? 0;
  const bbLo = last?.bb_lower ?? 0;
  const bbMid = last?.bb_mid ?? price;
  const bbWidth = bbMid > 0 ? Math.round(((bbUp - bbLo) / bbMid) * 10000) / 100 : 0;

  return { emaPowerGap, emaSlope, vwapDist, rsi, rvol, bbWidth };
}

/* ---------- metric row helper ---------- */
function MetricRow({ label, value, threshold, unit = "", pass }: {
  label: string; value: string | number; threshold: string; unit?: string; pass: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-[var(--card-border)] last:border-0">
      <span className="text-[var(--text-secondary)] text-xs">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-white text-xs font-mono">{value}{unit}</span>
        <span className="text-[var(--text-muted)] text-[10px]">({threshold})</span>
        <span className={`w-2 h-2 rounded-full ${pass ? "bg-[var(--success)]" : "bg-[var(--danger)]"}`} />
      </div>
    </div>
  );
}

/* ========================================================================= */
export default function ScalperScenarios({ candles, overlays, signal, patterns, ticker }: Props) {
  if (!candles?.length || !overlays?.length) return null;

  const m = computeMetrics(candles, overlays);
  const price = candles[candles.length - 1].c;

  // Scenario A: +10% surge levels
  const surgePrice = Math.round(price * 1.10 * 100) / 100;
  const surgeEntry = Math.round(price * 100) / 100;
  const surgeSL = Math.round(price * 0.995 * 100) / 100;
  const surgeTP = Math.round(price * 1.015 * 100) / 100;

  // Scenario B: -10% drop levels
  const dropPrice = Math.round(price * 0.90 * 100) / 100;
  const shortEntry = overlays[overlays.length - 1]?.vwap || price;
  const shortSL = Math.round(shortEntry * 1.003 * 100) / 100;
  const shortTP = Math.round(shortEntry * 0.98 * 100) / 100;

  // Check thresholds
  const surgeChecks = {
    emaSlope: m.emaSlope.includes("Up") || m.emaSlope.includes("Rising"),
    emaPowerGap: m.emaPowerGap > 3,
    rvol: m.rvol >= 2.5,
    rsi: m.rsi < 80,
    bbExpansion: m.bbWidth > 2,
  };
  const surgePass = Object.values(surgeChecks).filter(Boolean).length;
  const surgeTotal = Object.keys(surgeChecks).length;

  const dropChecks = {
    emaSlope: m.emaSlope.includes("Down") || m.emaSlope.includes("Falling"),
    vwapBelow: m.vwapDist < -1.5,
    rvol: m.rvol >= 3.0,
    rsi: m.rsi < 20,
    bbExpansion: m.bbWidth > 2.5,
  };
  const dropPass = Object.values(dropChecks).filter(Boolean).length;
  const dropTotal = Object.keys(dropChecks).length;

  return (
    <div className="mt-6">
      <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
        <span className="text-[var(--primary)]">🎯</span>
        AI Scenario Recommendations
      </h3>
      <p className="text-[var(--text-muted)] text-xs mb-4">
        What to do if {ticker} moves ±10% — based on current technical conditions
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* ---- SCENARIO A: +10% Surge ---- */}
        <div className="bg-[var(--card)] rounded-xl border border-[var(--card-border)] overflow-hidden">
          {/* Header */}
          <div className="bg-green-900/30 border-b border-green-800/40 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-green-400 font-bold text-sm flex items-center gap-1.5">
                  📈 Scenario A: +10% Surge
                </h4>
                <p className="text-green-400/60 text-[10px] mt-0.5">
                  {ticker} → ${surgePrice.toFixed(2)}
                </p>
              </div>
              <div className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                surgePass >= 4 ? "bg-green-600/30 text-green-400"
                  : surgePass >= 3 ? "bg-yellow-600/30 text-yellow-400"
                  : "bg-red-600/30 text-red-400"
              }`}>
                {surgePass}/{surgeTotal} MET
              </div>
            </div>
          </div>

          {/* Metrics */}
          <div className="px-4 py-3">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-medium">
              Threshold Checks
            </div>
            <MetricRow label="EMA 9 Slope" value={m.emaSlope} threshold=">45° Up" pass={surgeChecks.emaSlope} />
            <MetricRow label="EMA Power Gap" value={m.emaPowerGap} threshold=">3%" unit="%" pass={surgeChecks.emaPowerGap} />
            <MetricRow label="RVOL" value={`${m.rvol}x`} threshold="≥2.5x" pass={surgeChecks.rvol} />
            <MetricRow label="RSI" value={m.rsi} threshold="<80" pass={surgeChecks.rsi} />
            <MetricRow label="BB Width" value={m.bbWidth} threshold=">2%" unit="%" pass={surgeChecks.bbExpansion} />
          </div>

          {/* Action Plan */}
          <div className="px-4 py-3 border-t border-[var(--card-border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-medium">
              Action Plan
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">Entry</span>
                <span className="text-white font-mono">EMA 9 bounce — ${surgeEntry.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">Stop Loss</span>
                <span className="text-red-400 font-mono">0.5% below — ${surgeSL.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">Target</span>
                <span className="text-green-400 font-mono">1.5% above — ${surgeTP.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">R:R</span>
                <span className="text-white font-mono">1 : 3</span>
              </div>
            </div>
          </div>

          {/* Advice */}
          <div className="px-4 py-3 border-t border-[var(--card-border)] bg-[var(--background)]">
            <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
              {surgePass >= 4
                ? "✅ Strong setup — enter LONG at EMA 9 with tight stop. Scale in if RVOL confirms. Trail stop to breakeven after 0.5% move."
                : surgePass >= 3
                ? "⚠️ Moderate setup — wait for EMA Power Gap to widen before entry. Use half position size. Look for volume confirmation."
                : "❌ Conditions not met — avoid chasing the surge. Too many missing confirmations. Wait for pullback to VWAP before reconsidering."
              }
            </p>
          </div>
        </div>

        {/* ---- SCENARIO B: -10% Drop ---- */}
        <div className="bg-[var(--card)] rounded-xl border border-[var(--card-border)] overflow-hidden">
          {/* Header */}
          <div className="bg-red-900/30 border-b border-red-800/40 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-red-400 font-bold text-sm flex items-center gap-1.5">
                  📉 Scenario B: –10% Drop
                </h4>
                <p className="text-red-400/60 text-[10px] mt-0.5">
                  {ticker} → ${dropPrice.toFixed(2)}
                </p>
              </div>
              <div className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                dropPass >= 4 ? "bg-green-600/30 text-green-400"
                  : dropPass >= 3 ? "bg-yellow-600/30 text-yellow-400"
                  : "bg-red-600/30 text-red-400"
              }`}>
                {dropPass}/{dropTotal} MET
              </div>
            </div>
          </div>

          {/* Metrics */}
          <div className="px-4 py-3">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-medium">
              Threshold Checks
            </div>
            <MetricRow label="EMA 9 Slope" value={m.emaSlope} threshold=">45° Down" pass={dropChecks.emaSlope} />
            <MetricRow label="VWAP Distance" value={m.vwapDist} threshold="<-1.5%" unit="%" pass={dropChecks.vwapBelow} />
            <MetricRow label="RVOL" value={`${m.rvol}x`} threshold="≥3.0x" pass={dropChecks.rvol} />
            <MetricRow label="RSI" value={m.rsi} threshold="<20" pass={dropChecks.rsi} />
            <MetricRow label="BB Width" value={m.bbWidth} threshold=">2.5%" unit="%" pass={dropChecks.bbExpansion} />
          </div>

          {/* Action Plan */}
          <div className="px-4 py-3 border-t border-[var(--card-border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-medium">
              Action Plan
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">Entry</span>
                <span className="text-white font-mono">Short at VWAP — ${shortEntry.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">Stop Loss</span>
                <span className="text-red-400 font-mono">0.3% above VWAP — ${shortSL.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">Target</span>
                <span className="text-green-400 font-mono">2.0% below — ${shortTP.toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-16 text-[var(--text-muted)]">R:R</span>
                <span className="text-white font-mono">1 : 6.7</span>
              </div>
            </div>
          </div>

          {/* Advice */}
          <div className="px-4 py-3 border-t border-[var(--card-border)] bg-[var(--background)]">
            <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
              {dropPass >= 4
                ? "✅ Strong breakdown — enter SHORT at VWAP rejection. Use tight stop 0.3% above. Scale out at 1% and 2% targets. Watch for dead-cat bounce traps."
                : dropPass >= 3
                ? "⚠️ Developing breakdown — wait for RSI to dip below 20 for full confirmation. Reduce size, set wider stop. Monitor volume surge for panic selling."
                : "❌ Not a clean short — drop may be a fakeout. Too many conditions unmet. Avoid short until RVOL spikes above 3x and EMA confirms downtrend."
              }
            </p>
          </div>
        </div>
      </div>

      {/* Current Signal Context */}
      <div className="mt-4 bg-[var(--card)] rounded-xl border border-[var(--card-border)] px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="text-xs text-[var(--text-secondary)]">
            <span className="text-[var(--text-muted)]">Current Signal:</span>{" "}
            <span className={`font-bold ${
              signal.action === "LONG" ? "text-green-400"
                : signal.action === "SHORT" ? "text-red-400"
                : "text-yellow-400"
            }`}>{signal.action}</span>
            <span className="text-[var(--text-muted)] ml-2">|</span>
            <span className="ml-2">RSI: <span className="text-white font-mono">{m.rsi}</span></span>
            <span className="text-[var(--text-muted)] ml-2">|</span>
            <span className="ml-2">RVOL: <span className="text-white font-mono">{m.rvol}x</span></span>
            <span className="text-[var(--text-muted)] ml-2">|</span>
            <span className="ml-2">VWAP Dist: <span className="text-white font-mono">{m.vwapDist > 0 ? "+" : ""}{m.vwapDist}%</span></span>
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">
            Updated from live data
          </div>
        </div>
      </div>
    </div>
  );
}
