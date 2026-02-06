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
      <div className="flex h-64 items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)]">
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
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">{ticker}</h2>
          <p className="text-2xl font-bold">${lastClose.toFixed(2)}</p>
        </div>
        <span
          className="rounded-full px-3 py-1 text-sm font-medium"
          style={{
            backgroundColor: isPositive ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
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
          <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
          <XAxis
            dataKey="date"
            tick={{ fill: "#737373", fontSize: 12 }}
            tickFormatter={(val) => val.slice(5)}
          />
          <YAxis
            tick={{ fill: "#737373", fontSize: 12 }}
            domain={["auto", "auto"]}
            tickFormatter={(val) => `$${val}`}
          />
          <Tooltip
            contentStyle={{
              background: "#141414",
              border: "1px solid #262626",
              borderRadius: "8px",
              color: "#ededed",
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
