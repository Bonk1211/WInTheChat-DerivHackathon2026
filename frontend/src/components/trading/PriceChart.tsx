"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { PricePoint } from "@/lib/types";

interface Props {
  data: PricePoint[];
  ticker: string;
}

export default function PriceChart({ data, ticker }: Props) {
  if (!data.length) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)]">
        No price data available
      </div>
    );
  }

  const firstClose = data[0].close;
  const lastClose = data[data.length - 1].close;
  const isPositive = lastClose >= firstClose;
  const color = isPositive ? "var(--success)" : "var(--danger)";
  const changePct = (((lastClose - firstClose) / firstClose) * 100).toFixed(2);

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-m)]">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight">{ticker}</h2>
          <p className="text-3xl font-bold">${lastClose.toFixed(2)}</p>
        </div>
        <span
          className="rounded-full px-4 py-1.5 text-sm font-bold"
          style={{
            backgroundColor: isPositive ? "rgba(75, 181, 67, 0.15)" : "rgba(239, 68, 68, 0.15)",
            color,
          }}
        >
          {isPositive ? "+" : ""}
          {changePct}%
        </span>
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorClose" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
          <XAxis
            dataKey="date"
            tick={{ fill: "var(--text-muted)", fontSize: 12, fontFamily: "Inter, sans-serif" }}
            tickFormatter={(val) => val.slice(5)}
            stroke="var(--card-border)"
          />
          <YAxis
            tick={{ fill: "var(--text-muted)", fontSize: 12, fontFamily: "Inter, sans-serif" }}
            domain={["auto", "auto"]}
            tickFormatter={(val) => `$${val}`}
            stroke="var(--card-border)"
          />
          <Tooltip
            contentStyle={{
              background: "var(--background-secondary)",
              border: "1px solid var(--card-border)",
              borderRadius: "var(--radius-m)",
              color: "var(--foreground)",
              fontFamily: "Inter, sans-serif",
              fontSize: "13px",
            }}
            formatter={(value: number) => [`$${value.toFixed(2)}`, "Close"]}
            labelFormatter={(label) => `Date: ${label}`}
          />
          <Area
            type="monotone"
            dataKey="close"
            stroke={color}
            fillOpacity={1}
            fill="url(#colorClose)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
