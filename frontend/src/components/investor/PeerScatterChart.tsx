"use client";

import React from "react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
  Label,
} from "recharts";

interface PeerPoint {
  symbol: string;
  name: string;
  roe: number;
  pe: number;
  market_cap: number;
}

interface Props {
  data: PeerPoint[];
  targetSymbol: string;
}

const QUADRANT_COLORS = {
  buyZone: "#10B981",    // High ROE, Low P/E
  growth: "#3B82F6",     // High ROE, High P/E
  value: "#F59E0B",      // Low ROE, Low P/E
  avoid: "#EF4444",      // Low ROE, High P/E
};

export default function PeerScatterChart({ data, targetSymbol }: Props) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-64 text-[var(--text-tertiary)] text-sm">
        No peer comparison data available
      </div>
    );
  }

  // Compute median P/E and ROE for quadrant lines
  const peValues = data.map((d) => d.pe).sort((a, b) => a - b);
  const roeValues = data.map((d) => d.roe).sort((a, b) => a - b);
  const medianPE = peValues[Math.floor(peValues.length / 2)];
  const medianROE = roeValues[Math.floor(roeValues.length / 2)];

  // Determine quadrant color for each point
  const getColor = (p: PeerPoint) => {
    if (p.symbol === targetSymbol) return "#FF444F"; // Highlight target
    if (p.roe >= medianROE && p.pe <= medianPE) return QUADRANT_COLORS.buyZone;
    if (p.roe >= medianROE && p.pe > medianPE) return QUADRANT_COLORS.growth;
    if (p.roe < medianROE && p.pe <= medianPE) return QUADRANT_COLORS.value;
    return QUADRANT_COLORS.avoid;
  };

  const chartData = data.map((d) => ({
    ...d,
    color: getColor(d),
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload?.length) {
      const d = payload[0].payload as PeerPoint & { color: string };
      return (
        <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg p-3 text-xs">
          <div className="font-bold text-white mb-1">
            {d.symbol} {d.symbol === targetSymbol && "⭐"}
          </div>
          <div className="text-[var(--text-tertiary)]">{d.name}</div>
          <div className="mt-2 space-y-1">
            <div>
              P/E: <span className="text-white font-bold">{d.pe.toFixed(1)}x</span>
            </div>
            <div>
              ROE: <span className="text-white font-bold">{d.roe.toFixed(1)}%</span>
            </div>
            <div>
              Mkt Cap:{" "}
              <span className="text-white font-bold">
                ${(d.market_cap / 1e9).toFixed(0)}B
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  // Custom label renderer for scatter points
  const renderLabel = (props: any) => {
    const { x, y, value, index } = props;
    const point = chartData[index];
    return (
      <text
        x={x}
        y={y - 12}
        fill={point?.symbol === targetSymbol ? "#FF444F" : "#888"}
        fontSize={10}
        fontWeight={point?.symbol === targetSymbol ? 700 : 400}
        textAnchor="middle"
      >
        {point?.symbol}
      </text>
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Peer Benchmarking</h3>
          <p className="text-[10px] text-[var(--text-muted)]">
            ROE vs P/E — top-left quadrant = high quality, low price
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: QUADRANT_COLORS.buyZone }} />
            Buy Zone
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: QUADRANT_COLORS.growth }} />
            Growth
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: QUADRANT_COLORS.avoid }} />
            Avoid
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: "#FF444F" }} />
            {targetSymbol}
          </span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <ScatterChart margin={{ top: 15, right: 20, left: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
          <XAxis
            type="number"
            dataKey="pe"
            name="P/E Ratio"
            stroke="#666"
            fontSize={10}
            label={{ value: "P/E Ratio →", position: "bottom", fill: "#666", fontSize: 10 }}
          />
          <YAxis
            type="number"
            dataKey="roe"
            name="ROE %"
            stroke="#666"
            fontSize={10}
            label={{ value: "ROE % →", angle: -90, position: "insideLeft", fill: "#666", fontSize: 10 }}
            width={50}
          />
          <Tooltip content={<CustomTooltip />} />

          {/* Quadrant dividers */}
          <ReferenceLine x={medianPE} stroke="#444" strokeDasharray="5 5">
            <Label value="Median P/E" position="top" fill="#666" fontSize={9} />
          </ReferenceLine>
          <ReferenceLine y={medianROE} stroke="#444" strokeDasharray="5 5">
            <Label value="Median ROE" position="right" fill="#666" fontSize={9} />
          </ReferenceLine>

          <Scatter
            data={chartData}
            label={renderLabel}
          >
            {chartData.map((entry, i) => (
              <Cell
                key={i}
                fill={entry.color}
                fillOpacity={entry.symbol === targetSymbol ? 1 : 0.7}
                r={entry.symbol === targetSymbol ? 8 : 6}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>

      {/* Quadrant labels */}
      <div className="grid grid-cols-2 gap-2 mt-2 text-[10px]">
        <div className="text-right pr-4" style={{ color: QUADRANT_COLORS.buyZone }}>
          ↖ BUY ZONE: High ROE, Low P/E
        </div>
        <div className="pl-4" style={{ color: QUADRANT_COLORS.growth }}>
          ↗ GROWTH: High ROE, High P/E
        </div>
        <div className="text-right pr-4" style={{ color: QUADRANT_COLORS.value }}>
          ↙ VALUE TRAP: Low ROE, Low P/E
        </div>
        <div className="pl-4" style={{ color: QUADRANT_COLORS.avoid }}>
          ↘ AVOID: Low ROE, High P/E
        </div>
      </div>
    </div>
  );
}
