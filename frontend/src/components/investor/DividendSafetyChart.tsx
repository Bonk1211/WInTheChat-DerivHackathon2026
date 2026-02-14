"use client";

import React from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface DividendRow {
  year: number;
  dps: number;
}

interface DividendData {
  dividend_yield: number;
  payout_ratio: number;
  dividend_rate: number;
  trailing_eps: number;
  fcf_payout_ratio: number;
  annual_dividends: DividendRow[];
}

interface Props {
  data: DividendData;
}

export default function DividendSafetyChart({ data }: Props) {
  const { annual_dividends, dividend_yield, payout_ratio, fcf_payout_ratio } = data;

  if (!annual_dividends.length && dividend_yield === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-[var(--text-tertiary)] text-sm">
        No dividend data — this stock may not pay dividends
      </div>
    );
  }

  // Determine safety level
  let safety = "Safe";
  let safetyColor = "#10B981";
  if (payout_ratio > 80) {
    safety = "At Risk";
    safetyColor = "#EF4444";
  } else if (payout_ratio > 65) {
    safety = "Caution";
    safetyColor = "#F59E0B";
  }

  // Calculate DPS growth rate
  let dpsGrowth = 0;
  if (annual_dividends.length >= 2) {
    const first = annual_dividends[0].dps;
    const last = annual_dividends[annual_dividends.length - 1].dps;
    if (first > 0) {
      const years = annual_dividends.length - 1;
      dpsGrowth = ((last / first) ** (1 / years) - 1) * 100;
    }
  }

  const chartData = annual_dividends.map((d) => ({
    year: d.year.toString(),
    DPS: d.dps,
  }));

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Dividend Safety</h3>
          <p className="text-[10px] text-[var(--text-muted)]">
            Dividend per share history & payout sustainability
          </p>
        </div>
        <span
          className="text-[10px] px-2 py-0.5 rounded font-bold"
          style={{
            backgroundColor: `${safetyColor}20`,
            color: safetyColor,
          }}
        >
          {safety}
        </span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        {[
          { label: "Yield", value: `${dividend_yield.toFixed(2)}%`, color: dividend_yield > 3 ? "#10B981" : "#C0C0C0" },
          { label: "Payout", value: `${payout_ratio.toFixed(0)}%`, color: payout_ratio > 65 ? "#F59E0B" : "#C0C0C0" },
          { label: "FCF Payout", value: fcf_payout_ratio > 0 ? `${fcf_payout_ratio.toFixed(0)}%` : "N/A", color: fcf_payout_ratio > 80 ? "#EF4444" : "#C0C0C0" },
          { label: "CAGR", value: `${dpsGrowth.toFixed(1)}%`, color: dpsGrowth > 5 ? "#10B981" : "#C0C0C0" },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-[var(--background)] rounded-lg p-2 text-center border border-[var(--card-border)]"
          >
            <div className="text-[10px] text-[var(--text-muted)] uppercase">{s.label}</div>
            <div className="text-sm font-bold" style={{ color: s.color }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {annual_dividends.length > 0 && (
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
            <XAxis dataKey="year" stroke="#666" fontSize={10} />
            <YAxis stroke="#666" fontSize={10} tickFormatter={(v) => `$${v.toFixed(2)}`} width={55} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1A1A1A",
                border: "1px solid #2A2A2A",
                borderRadius: "8px",
                fontSize: "12px",
              }}
              formatter={(value: number) => [`$${value.toFixed(4)}`, "DPS"]}
            />
            <Bar
              dataKey="DPS"
              fill="#8B5CF6"
              fillOpacity={0.6}
              radius={[4, 4, 0, 0]}
            />
            <Line
              type="monotone"
              dataKey="DPS"
              stroke="#8B5CF6"
              strokeWidth={2}
              dot={{ fill: "#8B5CF6", r: 3 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
