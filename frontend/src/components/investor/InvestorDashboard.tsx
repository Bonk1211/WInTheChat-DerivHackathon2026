"use client";

import React, { useState, useCallback } from "react";
import FundamentalTrendChart from "./FundamentalTrendChart";
import ValuationBandsChart from "./ValuationBandsChart";
import DividendSafetyChart from "./DividendSafetyChart";
import CapitalAllocationChart from "./CapitalAllocationChart";
import PeerScatterChart from "./PeerScatterChart";
import InvestorScenarios from "./InvestorScenarios";

/* ---------- types ---------- */
interface Ratios {
  pe_ratio: number;
  forward_pe: number;
  ps_ratio: number;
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
  enterprise_value: number;
  beta: number;
  fifty_two_week_high: number;
  fifty_two_week_low: number;
  sector: string;
  industry: string;
  name: string;
}

interface InvestorData {
  ticker: string;
  ratios: Ratios;
  financials: any[];
  valuation: { prices: any[]; stats: any };
  dividends: any;
  capital_allocation: any[];
  peers: any[];
  timestamp: number;
}

interface Props {
  ticker: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const fmtCap = (v: number) => {
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
  return `$${v.toLocaleString()}`;
};

/* ========================================================================= */
export default function InvestorDashboard({ ticker }: Props) {
  const [data, setData] = useState<InvestorData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/investor/analysis?ticker=${ticker.toUpperCase()}`
      );
      if (!res.ok) throw new Error(`API ${res.status}: ${res.statusText}`);
      const json: InvestorData = await res.json();
      setData(json);
    } catch (e: any) {
      setError(e.message ?? "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [ticker]);

  /* ---------- render ---------- */
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl">📊</span>
          <div>
            <h2 className="text-lg font-bold text-white">
              Long-Term Investor Analysis
              {data && (
                <span className="text-[var(--text-tertiary)] text-sm font-normal ml-2">
                  — {data.ratios.name} ({data.ticker})
                </span>
              )}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Fundamentals, valuation bands, dividends, capital allocation & peer comparison
            </p>
          </div>
        </div>
        <button
          onClick={fetchAnalysis}
          disabled={loading || !ticker}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? "Loading..." : data ? "Refresh" : "Analyze Fundamentals"}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-900/30 border border-red-500/50 text-red-300 rounded-lg p-4 text-sm">
          ❌ {error}
        </div>
      )}

      {/* Loading */}
      {loading && !data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-80 bg-[var(--card)] rounded-lg animate-pulse border border-[var(--card-border)] flex items-center justify-center"
            >
              <span className="text-[var(--text-tertiary)] text-sm">Loading fundamentals…</span>
            </div>
          ))}
        </div>
      )}

      {/* Data */}
      {data && (
        <>
          {/* Key Ratios Summary */}
          <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
            <h3 className="text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider mb-3">
              Key Ratios — {data.ratios.sector} / {data.ratios.industry}
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {[
                { label: "P/E", value: data.ratios.pe_ratio > 0 ? `${data.ratios.pe_ratio.toFixed(1)}x` : "N/A" },
                { label: "Fwd P/E", value: data.ratios.forward_pe > 0 ? `${data.ratios.forward_pe.toFixed(1)}x` : "N/A" },
                { label: "P/B", value: data.ratios.pb_ratio > 0 ? `${data.ratios.pb_ratio.toFixed(1)}x` : "N/A" },
                { label: "ROE", value: `${data.ratios.roe.toFixed(1)}%`, color: data.ratios.roe > 15 ? "#10B981" : undefined },
                { label: "D/E", value: data.ratios.debt_to_equity > 0 ? `${data.ratios.debt_to_equity.toFixed(0)}%` : "N/A", color: data.ratios.debt_to_equity > 200 ? "#EF4444" : undefined },
                { label: "Margin", value: `${data.ratios.profit_margin.toFixed(1)}%`, color: data.ratios.profit_margin > 20 ? "#10B981" : undefined },
                { label: "Rev Growth", value: `${data.ratios.revenue_growth.toFixed(1)}%`, color: data.ratios.revenue_growth > 10 ? "#10B981" : data.ratios.revenue_growth < 0 ? "#EF4444" : undefined },
                { label: "Mkt Cap", value: fmtCap(data.ratios.market_cap) },
              ].map((item) => (
                <div
                  key={item.label}
                  className="bg-[var(--background)] rounded-lg p-2 text-center border border-[var(--card-border)]"
                >
                  <div className="text-[9px] text-[var(--text-muted)] uppercase">{item.label}</div>
                  <div
                    className="text-sm font-bold mt-0.5"
                    style={{ color: (item as any).color || "#C0C0C0" }}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Fundamental Trend */}
            <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
              <FundamentalTrendChart data={data.financials} />
            </div>

            {/* 2. Valuation Bands */}
            <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
              <ValuationBandsChart
                prices={data.valuation.prices}
                stats={data.valuation.stats}
              />
            </div>

            {/* 3. Capital Allocation */}
            <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
              <CapitalAllocationChart data={data.capital_allocation} />
            </div>

            {/* 4. Dividend Safety */}
            <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
              <DividendSafetyChart data={data.dividends} />
            </div>
          </div>

          {/* 5. Peer Scatter (full width) */}
          <div className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
            <PeerScatterChart
              data={data.peers}
              targetSymbol={data.ticker}
            />
          </div>

          {/* AI Scenario Recommendations (Investor) */}
          <InvestorScenarios
            ticker={data.ticker}
            ratios={data.ratios}
            valuationStats={data.valuation?.stats ?? null}
            dividends={data.dividends}
          />

          {/* Last updated */}
          <div className="text-right text-[10px] text-[var(--text-muted)]">
            Last updated: {new Date(data.timestamp * 1000).toLocaleString()}
          </div>
        </>
      )}
    </div>
  );
}
