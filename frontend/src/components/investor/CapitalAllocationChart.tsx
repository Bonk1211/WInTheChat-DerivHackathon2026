"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface CapitalRow {
  year: number;
  capex: number;
  dividends: number;
  buybacks: number;
  debt_repayment: number;
  r_and_d: number;
}

interface Props {
  data: CapitalRow[];
}

const fmt = (v: number) => {
  if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
  return `$${v.toLocaleString()}`;
};

const COLORS = {
  capex: "#3B82F6",
  rnd: "#06B6D4",
  dividends: "#8B5CF6",
  buybacks: "#F59E0B",
  debt: "#EF4444",
};

export default function CapitalAllocationChart({ data }: Props) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-64 text-[var(--text-tertiary)] text-sm">
        No capital allocation data available
      </div>
    );
  }

  const chartData = data.map((d) => ({
    year: d.year.toString(),
    "Capital Expenditure": d.capex,
    "R&D": d.r_and_d,
    Dividends: d.dividends,
    Buybacks: d.buybacks,
    "Debt Repayment": d.debt_repayment,
  }));

  // Insight: calculate buyback vs R&D ratio for latest year
  const latest = data[data.length - 1];
  let insight = "";
  let insightColor = "#C0C0C0";
  if (latest) {
    if (latest.r_and_d > latest.buybacks && latest.r_and_d > 0) {
      insight = "R&D-focused — growth-oriented management";
      insightColor = "#10B981";
    } else if (latest.buybacks > latest.r_and_d * 1.5) {
      insight = "Buyback-heavy — check if funded by debt";
      insightColor = "#F59E0B";
    } else {
      insight = "Balanced allocation";
      insightColor = "#C0C0C0";
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Capital Allocation</h3>
          <p className="text-[10px] text-[var(--text-muted)]">
            How management deploys cash — Capex, R&D, Dividends, Buybacks
          </p>
        </div>
        {insight && (
          <span
            className="text-[10px] px-2 py-0.5 rounded"
            style={{ backgroundColor: `${insightColor}15`, color: insightColor }}
          >
            {insight}
          </span>
        )}
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
          <XAxis dataKey="year" stroke="#666" fontSize={11} />
          <YAxis stroke="#666" fontSize={10} tickFormatter={fmt} width={65} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1A1A1A",
              border: "1px solid #2A2A2A",
              borderRadius: "8px",
              fontSize: "12px",
            }}
            formatter={(value: number) => fmt(value)}
          />
          <Legend
            wrapperStyle={{ fontSize: "10px", color: "#888" }}
            iconSize={8}
          />
          <Bar dataKey="Capital Expenditure" stackId="a" fill={COLORS.capex} radius={[0, 0, 0, 0]} />
          <Bar dataKey="R&D" stackId="a" fill={COLORS.rnd} radius={[0, 0, 0, 0]} />
          <Bar dataKey="Dividends" stackId="a" fill={COLORS.dividends} radius={[0, 0, 0, 0]} />
          <Bar dataKey="Buybacks" stackId="a" fill={COLORS.buybacks} radius={[0, 0, 0, 0]} />
          <Bar dataKey="Debt Repayment" stackId="a" fill={COLORS.debt} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
