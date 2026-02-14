"use client";

import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface FinancialRow {
  year: number;
  revenue: number;
  net_income: number;
  fcf: number;
  operating_cashflow: number;
  capex: number;
}

interface Props {
  data: FinancialRow[];
}

const fmt = (v: number) => {
  if (Math.abs(v) >= 1e12) return `$${(v / 1e12).toFixed(1)}T`;
  if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
  return `$${v.toLocaleString()}`;
};

export default function FundamentalTrendChart({ data }: Props) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-64 text-[var(--text-tertiary)] text-sm">
        No fundamental data available
      </div>
    );
  }

  const chartData = data.map((d) => ({
    year: d.year.toString(),
    Revenue: d.revenue,
    "Net Income": d.net_income,
    "Free Cash Flow": d.fcf,
  }));

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Fundamental Trend</h3>
          <p className="text-[10px] text-[var(--text-muted)]">
            Revenue vs Net Income vs FCF — watch for widening gaps
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-sm bg-blue-500/30 border border-blue-500 inline-block" />
            Revenue
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-sm bg-emerald-500/30 border border-emerald-500 inline-block" />
            Net Income
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-sm bg-amber-400/30 border border-amber-400 inline-block" />
            FCF
          </span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
          <defs>
            <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gradFCF" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
          <XAxis dataKey="year" stroke="#666" fontSize={11} />
          <YAxis
            stroke="#666"
            fontSize={10}
            tickFormatter={(v) => fmt(v)}
            width={70}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1A1A1A",
              border: "1px solid #2A2A2A",
              borderRadius: "8px",
              fontSize: "12px",
            }}
            labelStyle={{ color: "#C0C0C0" }}
            formatter={(value: number) => fmt(value)}
          />
          <Area
            type="monotone"
            dataKey="Revenue"
            stroke="#3B82F6"
            fill="url(#gradRevenue)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="Net Income"
            stroke="#10B981"
            fill="url(#gradIncome)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="Free Cash Flow"
            stroke="#F59E0B"
            fill="url(#gradFCF)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
