"use client";

import React from "react";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface PricePoint {
  date: string;
  price: number;
  pe_avg?: number;
  pe_plus_1sd?: number;
  pe_minus_1sd?: number;
  pe_plus_2sd?: number;
  pe_minus_2sd?: number;
}

interface Stats {
  avg_pe: number;
  std_pe: number;
  trailing_eps: number;
  current_pe: number | null;
}

interface Props {
  prices: PricePoint[];
  stats: Stats | Record<string, never>;
}

export default function ValuationBandsChart({ prices, stats }: Props) {
  if (!prices.length) {
    return (
      <div className="flex items-center justify-center h-64 text-[var(--text-tertiary)] text-sm">
        No valuation data available
      </div>
    );
  }

  const hasStats = "avg_pe" in stats && stats.avg_pe > 0;
  const hasBands = prices.some((p) => p.pe_avg !== undefined);

  // Determine the "zone" the current price is in
  const last = prices[prices.length - 1];
  let zone = "Fair Value";
  let zoneColor = "#F59E0B";
  if (hasBands && last.pe_minus_1sd !== undefined && last.pe_plus_1sd !== undefined) {
    if (last.price <= last.pe_minus_1sd) {
      zone = "Undervalued";
      zoneColor = "#10B981";
    } else if (last.price >= last.pe_plus_1sd) {
      zone = "Overvalued";
      zoneColor = "#EF4444";
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">P/E Valuation Bands</h3>
          <p className="text-[10px] text-[var(--text-muted)]">
            5-year price vs historical P/E mean ± 1σ / 2σ
          </p>
        </div>
        <div className="flex items-center gap-3">
          {hasStats && (
            <div className="flex items-center gap-2 text-[10px]">
              <span className="text-[var(--text-tertiary)]">
                Avg P/E: <span className="text-white font-bold">{(stats as Stats).avg_pe}x</span>
              </span>
              <span className="text-[var(--text-tertiary)]">
                Current: <span className="text-white font-bold">{(stats as Stats).current_pe}x</span>
              </span>
            </div>
          )}
          <span
            className="text-[10px] px-2 py-0.5 rounded font-bold"
            style={{
              backgroundColor: `${zoneColor}20`,
              color: zoneColor,
            }}
          >
            {zone}
          </span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={prices} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
          <defs>
            <linearGradient id="gradBand2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#EF4444" stopOpacity={0.08} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0.08} />
            </linearGradient>
            <linearGradient id="gradBand1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.12} />
              <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
          <XAxis
            dataKey="date"
            stroke="#666"
            fontSize={10}
            tickFormatter={(v) => v}
            interval="preserveStartEnd"
          />
          <YAxis stroke="#666" fontSize={10} tickFormatter={(v) => `$${v}`} width={65} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1A1A1A",
              border: "1px solid #2A2A2A",
              borderRadius: "8px",
              fontSize: "12px",
            }}
            labelStyle={{ color: "#C0C0C0" }}
            formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name]}
          />

          {hasBands && (
            <>
              {/* ±2σ bands */}
              <Area
                type="monotone"
                dataKey="pe_plus_2sd"
                stroke="none"
                fill="url(#gradBand2)"
                name="+2σ"
              />
              <Area
                type="monotone"
                dataKey="pe_minus_2sd"
                stroke="none"
                fill="transparent"
                name="-2σ"
              />
              {/* ±1σ lines */}
              <Line
                type="monotone"
                dataKey="pe_plus_1sd"
                stroke="#EF4444"
                strokeDasharray="5 5"
                strokeWidth={1}
                dot={false}
                name="+1σ (Expensive)"
              />
              <Line
                type="monotone"
                dataKey="pe_minus_1sd"
                stroke="#10B981"
                strokeDasharray="5 5"
                strokeWidth={1}
                dot={false}
                name="-1σ (Cheap)"
              />
              {/* Mean P/E line */}
              <Line
                type="monotone"
                dataKey="pe_avg"
                stroke="#F59E0B"
                strokeDasharray="8 4"
                strokeWidth={1.5}
                dot={false}
                name="Fair Value (Avg P/E)"
              />
            </>
          )}

          {/* Actual price */}
          <Line
            type="monotone"
            dataKey="price"
            stroke="#FFFFFF"
            strokeWidth={2}
            dot={false}
            name="Price"
          />
        </ComposedChart>
      </ResponsiveContainer>

      {/* Band legend */}
      {hasBands && (
        <div className="flex flex-wrap items-center gap-4 mt-2 px-1 text-[10px] text-[var(--text-muted)]">
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-white inline-block" /> Price
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-amber-400 inline-block border-b border-dashed border-amber-400" /> Fair Value
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-green-500 inline-block border-b border-dashed border-green-500" /> -1σ (Buy Zone)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-red-500 inline-block border-b border-dashed border-red-500" /> +1σ (Sell Zone)
          </span>
        </div>
      )}
    </div>
  );
}
