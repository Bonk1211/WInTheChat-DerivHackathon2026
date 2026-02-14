"use client";

import React from "react";

/* ---------- types ---------- */

interface Ratios {
  pe_ratio: number;
  forward_pe: number;
  pb_ratio: number;
  roe: number;
  roa: number;
  debt_to_equity: number;
  current_ratio: number;
  gross_margin: number;
  operating_margin: number;
  profit_margin: number;
  revenue_growth: number;
  earnings_growth: number;
  market_cap: number;
  beta: number;
  fifty_two_week_high: number;
  fifty_two_week_low: number;
}

interface ValuationStats {
  mean_pe: number;
  std_pe: number;
  current_pe: number;
}

interface DividendData {
  dividend_yield: number;
  payout_ratio: number;
  fcf_payout_ratio: number;
}

interface Props {
  ticker: string;
  ratios: Ratios;
  valuationStats: ValuationStats | null;
  dividends: DividendData | null;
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
export default function InvestorScenarios({ ticker, ratios, valuationStats, dividends }: Props) {
  if (!ratios) return null;

  const price = ratios.fifty_two_week_high || 0; // approximate current
  const surgePrice = Math.round(price * 1.10 * 100) / 100;
  const dropPrice = Math.round(price * 0.90 * 100) / 100;

  // Fundamental metrics for scenarios
  const peDeviation = valuationStats && valuationStats.mean_pe > 0
    ? Math.round(((valuationStats.current_pe - valuationStats.mean_pe) / valuationStats.mean_pe) * 10000) / 100
    : 0;

  const dividendYield = dividends?.dividend_yield ?? 0;
  const payoutRatio = dividends?.payout_ratio ?? 0;
  const fcfPayoutRatio = dividends?.fcf_payout_ratio ?? 0;

  // FCF Yield ≈ earnings yield * (1 - reinvestment rate) — approximate
  const fcfYield = ratios.pe_ratio > 0
    ? Math.round((1 / ratios.pe_ratio) * (1 - Math.min(payoutRatio / 100, 0.5)) * 10000) / 100
    : 0;

  const roe = ratios.roe;
  const debtToEquity = ratios.debt_to_equity;
  const revenueGrowth = ratios.revenue_growth;
  const earningsGrowth = ratios.earnings_growth;
  const profitMargin = ratios.profit_margin;
  const beta = ratios.beta;

  // ---- Scenario A checks (+10% surge — is it overvalued?) ----
  const surgeChecks = {
    peNotOverextended: peDeviation < 20,         // P/E deviation <20% above 5yr mean
    dividendFloor: dividendYield >= 1.5,          // Dividend yield ≥1.5%
    epsGrowth: earningsGrowth > 5,                // EPS growth >5% (anti-noise)
    moatValid: roe > 15 && profitMargin > 10,     // ROE >15%, margin >10%
    stressCAGR: revenueGrowth > 3,                // Revenue growth >3% (sustainable)
  };
  const surgePass = Object.values(surgeChecks).filter(Boolean).length;
  const surgeTotal = Object.keys(surgeChecks).length;

  // ---- Scenario B checks (-10% drop — is it a buy opportunity?) ----
  const dropChecks = {
    payoutSafe: payoutRatio < 65,                 // Payout ratio <65%
    deModerate: debtToEquity < 100,               // D/E <1.0x
    fcfYieldBuy: fcfYield > 5,                    // FCF Yield >5% (buy zone)
    roeStrong: roe > 15,                          // ROE >15% dip-buy signal
    earningsPositive: earningsGrowth > 0,         // Earnings still growing
  };
  const dropPass = Object.values(dropChecks).filter(Boolean).length;
  const dropTotal = Object.keys(dropChecks).length;

  return (
    <div className="mt-6">
      <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
        <span className="text-blue-400">🧠</span>
        AI Scenario Recommendations
      </h3>
      <p className="text-[var(--text-muted)] text-xs mb-4">
        Fundamental-driven advice for ±10% price moves in {ticker}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* ---- SCENARIO A: +10% Surge (Hold/Sell analysis) ---- */}
        <div className="bg-[var(--card)] rounded-xl border border-[var(--card-border)] overflow-hidden">
          {/* Header */}
          <div className="bg-green-900/30 border-b border-green-800/40 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-green-400 font-bold text-sm">
                  📈 Scenario A: +10% Surge
                </h4>
                <p className="text-green-400/60 text-[10px] mt-0.5">
                  Should you hold, trim, or take profit at ${surgePrice.toFixed(2)}?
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
              Fundamental Checks
            </div>
            <MetricRow
              label="P/E vs 5yr Mean"
              value={peDeviation > 0 ? `+${peDeviation}` : `${peDeviation}`}
              threshold="<+20%"
              unit="%"
              pass={surgeChecks.peNotOverextended}
            />
            <MetricRow
              label="Dividend Yield"
              value={dividendYield}
              threshold="≥1.5%"
              unit="%"
              pass={surgeChecks.dividendFloor}
            />
            <MetricRow
              label="EPS Growth"
              value={earningsGrowth}
              threshold=">5%"
              unit="%"
              pass={surgeChecks.epsGrowth}
            />
            <MetricRow
              label="Moat (ROE + Margin)"
              value={`${roe}% / ${profitMargin}%`}
              threshold="ROE>15, PM>10"
              pass={surgeChecks.moatValid}
            />
            <MetricRow
              label="Revenue Growth"
              value={revenueGrowth}
              threshold=">3%"
              unit="%"
              pass={surgeChecks.stressCAGR}
            />
          </div>

          {/* Action Plan */}
          <div className="px-4 py-3 border-t border-[var(--card-border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-medium">
              Long-Term Action
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[var(--text-muted)]">If all pass</span>
                <span className="text-green-400 font-medium">HOLD — fundamentals justify premium</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[var(--text-muted)]">If 3-4 pass</span>
                <span className="text-yellow-400 font-medium">TRIM 20-30% — take partial profit</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[var(--text-muted)]">If &lt;3 pass</span>
                <span className="text-red-400 font-medium">SELL — overvalued vs fundamentals</span>
              </div>
            </div>
          </div>

          {/* Advice */}
          <div className="px-4 py-3 border-t border-[var(--card-border)] bg-[var(--background)]">
            <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
              {surgePass >= 4
                ? "✅ Strong fundamentals support the rally — hold full position. The P/E is within historical range, earnings are growing, and the moat is intact. Consider adding on any 5% pullback."
                : surgePass >= 3
                ? "⚠️ Mixed signals — the stock has risen but some fundamentals are stretched. Trim 20-30% to lock in gains. Redeploy if P/E reverts to mean. Watch next earnings for guidance confirmation."
                : "❌ Overvalued territory — P/E deviation is high and growth doesn't justify the premium. Take profit on 50%+ of position. The stock needs to prove earnings acceleration to sustain this level."
              }
            </p>
          </div>
        </div>

        {/* ---- SCENARIO B: -10% Drop (Buy/Avoid analysis) ---- */}
        <div className="bg-[var(--card)] rounded-xl border border-[var(--card-border)] overflow-hidden">
          {/* Header */}
          <div className="bg-red-900/30 border-b border-red-800/40 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-red-400 font-bold text-sm">
                  📉 Scenario B: –10% Drop
                </h4>
                <p className="text-red-400/60 text-[10px] mt-0.5">
                  Is this a buying opportunity at ${dropPrice.toFixed(2)}?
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
              Fundamental Checks
            </div>
            <MetricRow
              label="Payout Ratio"
              value={payoutRatio}
              threshold="<65%"
              unit="%"
              pass={dropChecks.payoutSafe}
            />
            <MetricRow
              label="Debt/Equity"
              value={(debtToEquity / 100).toFixed(2)}
              threshold="<1.0x"
              unit="x"
              pass={dropChecks.deModerate}
            />
            <MetricRow
              label="FCF Yield"
              value={fcfYield}
              threshold=">5%"
              unit="%"
              pass={dropChecks.fcfYieldBuy}
            />
            <MetricRow
              label="ROE"
              value={roe}
              threshold=">15%"
              unit="%"
              pass={dropChecks.roeStrong}
            />
            <MetricRow
              label="Earnings Growth"
              value={earningsGrowth}
              threshold=">0%"
              unit="%"
              pass={dropChecks.earningsPositive}
            />
          </div>

          {/* Action Plan */}
          <div className="px-4 py-3 border-t border-[var(--card-border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-medium">
              Long-Term Action
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[var(--text-muted)]">If all pass</span>
                <span className="text-green-400 font-medium">BUY — strong dip opportunity</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[var(--text-muted)]">If 3-4 pass</span>
                <span className="text-yellow-400 font-medium">NIBBLE — start small, DCA in</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[var(--text-muted)]">If &lt;3 pass</span>
                <span className="text-red-400 font-medium">AVOID — fundamental deterioration</span>
              </div>
            </div>
          </div>

          {/* Advice */}
          <div className="px-4 py-3 border-t border-[var(--card-border)] bg-[var(--background)]">
            <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
              {dropPass >= 4
                ? "✅ Classic dip-buy — payout is safe, balance sheet healthy, and earnings growing. Start building position at -10%. Add more if it drops to -15%. This is the kind of correction long-term holders love."
                : dropPass >= 3
                ? "⚠️ Cautious accumulation — most fundamentals are solid but watch the weak spots. Start with 25% of target position. Wait for next quarter's earnings before adding. Set a mental stop at -20%."
                : "❌ Falling knife — the drop may be justified by deteriorating fundamentals. Payout or debt concerns signal real risk. Wait for stabilization (2 consecutive earnings beats) before re-entering."
              }
            </p>
          </div>
        </div>
      </div>

      {/* Fundamental Snapshot */}
      <div className="mt-4 bg-[var(--card)] rounded-xl border border-[var(--card-border)] px-4 py-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="text-xs text-[var(--text-secondary)] flex items-center gap-3 flex-wrap">
            <span>
              <span className="text-[var(--text-muted)]">P/E:</span>{" "}
              <span className="text-white font-mono">{ratios.pe_ratio.toFixed(1)}x</span>
            </span>
            <span className="text-[var(--text-muted)]">|</span>
            <span>
              <span className="text-[var(--text-muted)]">ROE:</span>{" "}
              <span className="text-white font-mono">{roe}%</span>
            </span>
            <span className="text-[var(--text-muted)]">|</span>
            <span>
              <span className="text-[var(--text-muted)]">D/E:</span>{" "}
              <span className="text-white font-mono">{(debtToEquity / 100).toFixed(2)}x</span>
            </span>
            <span className="text-[var(--text-muted)]">|</span>
            <span>
              <span className="text-[var(--text-muted)]">Yield:</span>{" "}
              <span className="text-white font-mono">{dividendYield}%</span>
            </span>
            <span className="text-[var(--text-muted)]">|</span>
            <span>
              <span className="text-[var(--text-muted)]">Beta:</span>{" "}
              <span className="text-white font-mono">{beta.toFixed(2)}</span>
            </span>
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">
            Fundamentals-driven analysis
          </div>
        </div>
      </div>
    </div>
  );
}
