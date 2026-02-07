"use client";

import { useState, useEffect } from "react";
import TerminalPanel from "@/components/trading/TerminalPanel";
import PriceChart from "@/components/trading/PriceChart";
import TradeHistory from "@/components/trading/TradeHistory";
import { getTradeHistory } from "@/lib/api";
import type { PricePoint } from "@/lib/types";

// Demo price data for chart display
const DEMO_PRICES: Record<string, PricePoint[]> = {
  NVDA: [
    { date: "2025-01-24", open: 149.00, high: 150.50, low: 148.20, close: 149.80, volume: 280000000 },
    { date: "2025-01-27", open: 147.50, high: 149.20, low: 142.10, close: 142.50, volume: 385000000 },
    { date: "2025-01-28", open: 140.00, high: 141.80, low: 118.50, close: 120.30, volume: 680000000 },
    { date: "2025-01-29", open: 121.20, high: 126.50, low: 119.80, close: 124.80, volume: 420000000 },
    { date: "2025-01-30", open: 125.10, high: 128.90, low: 123.40, close: 127.50, volume: 310000000 },
    { date: "2025-01-31", open: 127.00, high: 130.20, low: 125.50, close: 129.80, volume: 290000000 },
  ],
  AAPL: [
    { date: "2025-01-27", open: 222.50, high: 224.30, low: 221.10, close: 223.80, volume: 45000000 },
    { date: "2025-01-28", open: 223.00, high: 225.10, low: 222.50, close: 224.20, volume: 42000000 },
    { date: "2025-01-29", open: 224.50, high: 226.80, low: 223.90, close: 225.50, volume: 38000000 },
    { date: "2025-01-30", open: 225.00, high: 227.30, low: 224.10, close: 226.80, volume: 41000000 },
    { date: "2025-01-31", open: 226.50, high: 228.00, low: 225.80, close: 227.10, volume: 39000000 },
  ],
  TSLA: [
    { date: "2025-01-27", open: 398.00, high: 405.20, low: 394.50, close: 402.80, volume: 95000000 },
    { date: "2025-01-28", open: 401.50, high: 410.00, low: 398.30, close: 406.20, volume: 88000000 },
    { date: "2025-01-29", open: 407.00, high: 415.80, low: 403.10, close: 412.50, volume: 102000000 },
    { date: "2025-01-30", open: 411.00, high: 418.50, low: 408.20, close: 416.30, volume: 91000000 },
    { date: "2025-01-31", open: 415.80, high: 420.00, low: 410.50, close: 414.80, volume: 87000000 },
  ],
  MSFT: [
    { date: "2025-01-27", open: 440.20, high: 445.10, low: 438.50, close: 443.80, volume: 22000000 },
    { date: "2025-01-28", open: 443.00, high: 448.30, low: 441.20, close: 446.50, volume: 20000000 },
    { date: "2025-01-29", open: 446.80, high: 450.00, low: 444.10, close: 448.20, volume: 19000000 },
    { date: "2025-01-30", open: 447.50, high: 452.80, low: 445.90, close: 451.30, volume: 21000000 },
    { date: "2025-01-31", open: 451.00, high: 455.20, low: 449.10, close: 453.80, volume: 20500000 },
  ],
  GOOGL: [
    { date: "2025-01-27", open: 198.50, high: 201.30, low: 197.20, close: 200.10, volume: 28000000 },
    { date: "2025-01-28", open: 200.00, high: 203.50, low: 198.80, close: 202.40, volume: 26000000 },
    { date: "2025-01-29", open: 202.80, high: 205.10, low: 201.50, close: 204.30, volume: 25000000 },
    { date: "2025-01-30", open: 204.00, high: 207.20, low: 202.90, close: 206.50, volume: 27000000 },
    { date: "2025-01-31", open: 206.20, high: 208.80, low: 204.50, close: 207.80, volume: 24000000 },
  ],
  AMZN: [
    { date: "2025-01-27", open: 234.50, high: 237.80, low: 233.10, close: 236.20, volume: 52000000 },
    { date: "2025-01-28", open: 236.00, high: 239.50, low: 234.80, close: 238.10, volume: 49000000 },
    { date: "2025-01-29", open: 238.30, high: 241.00, low: 236.90, close: 240.20, volume: 47000000 },
    { date: "2025-01-30", open: 240.00, high: 243.50, low: 238.50, close: 242.80, volume: 50000000 },
    { date: "2025-01-31", open: 242.50, high: 245.00, low: 240.80, close: 244.10, volume: 48000000 },
  ],
  META: [
    { date: "2025-01-27", open: 632.00, high: 638.50, low: 629.20, close: 636.80, volume: 18000000 },
    { date: "2025-01-28", open: 636.50, high: 642.00, low: 633.80, close: 640.20, volume: 17000000 },
    { date: "2025-01-29", open: 640.00, high: 645.80, low: 637.50, close: 643.50, volume: 16500000 },
    { date: "2025-01-30", open: 643.00, high: 648.20, low: 640.10, close: 646.80, volume: 17500000 },
    { date: "2025-01-31", open: 646.50, high: 650.00, low: 643.80, close: 648.20, volume: 16000000 },
  ],
  BTC: [
    { date: "2025-01-27", open: 102500, high: 104200, low: 101800, close: 103800, volume: 32000000000 },
    { date: "2025-01-28", open: 103800, high: 106500, low: 103200, close: 105900, volume: 35000000000 },
    { date: "2025-01-29", open: 105900, high: 107800, low: 104500, close: 106200, volume: 30000000000 },
    { date: "2025-01-30", open: 106200, high: 108500, low: 105100, close: 107800, volume: 33000000000 },
    { date: "2025-01-31", open: 107800, high: 110000, low: 106800, close: 109500, volume: 36000000000 },
  ],
  GOLD: [
    { date: "2025-01-27", open: 2770.50, high: 2785.00, low: 2762.30, close: 2780.20, volume: 185000 },
    { date: "2025-01-28", open: 2780.20, high: 2798.50, low: 2775.10, close: 2793.80, volume: 192000 },
    { date: "2025-01-29", open: 2793.80, high: 2810.00, low: 2788.50, close: 2805.30, volume: 178000 },
    { date: "2025-01-30", open: 2805.30, high: 2820.50, low: 2798.00, close: 2815.80, volume: 195000 },
    { date: "2025-01-31", open: 2815.80, high: 2835.00, low: 2810.20, close: 2828.50, volume: 201000 },
  ],
  SILVER: [
    { date: "2025-01-27", open: 30.85, high: 31.20, low: 30.60, close: 31.05, volume: 82000 },
    { date: "2025-01-28", open: 31.05, high: 31.50, low: 30.90, close: 31.35, volume: 79000 },
    { date: "2025-01-29", open: 31.35, high: 31.80, low: 31.10, close: 31.65, volume: 85000 },
    { date: "2025-01-30", open: 31.65, high: 32.10, low: 31.40, close: 31.95, volume: 88000 },
    { date: "2025-01-31", open: 31.95, high: 32.40, low: 31.70, close: 32.20, volume: 91000 },
  ],
};

const DEMO_TRADES = [
  { id: "1", ticker: "NVDA", action: "buy", amount: 2500, entry_price: 148.50, pnl: -480.00, emotional_tag: "fomo_buy" },
  { id: "2", ticker: "NVDA", action: "sell", amount: 2020, entry_price: 120.30, pnl: -180.00, emotional_tag: "panic_sell" },
  { id: "3", ticker: "TSLA", action: "buy", amount: 1800, entry_price: 245.00, pnl: -290.00, emotional_tag: "revenge_trade" },
  { id: "4", ticker: "AAPL", action: "buy", amount: 3000, entry_price: 223.80, pnl: 150.00, emotional_tag: "disciplined" },
  { id: "5", ticker: "NVDA", action: "buy", amount: 2200, entry_price: 142.50, pnl: -350.00, emotional_tag: "fomo_buy" },
  { id: "6", ticker: "MSFT", action: "sell", amount: 1500, entry_price: 415.00, pnl: 220.00, emotional_tag: "disciplined" },
];

export default function UserPortal() {
  const [ticker, setTicker] = useState("NVDA");
  const [trades, setTrades] = useState(DEMO_TRADES);

  const loadTrades = async () => {
    try {
      const { trades: liveTrades } = await getTradeHistory("demo-user");
      if (liveTrades.length > 0) {
        setTrades(liveTrades as typeof DEMO_TRADES);
      }
    } catch {
      // Use demo data
    }
  };

  useEffect(() => {
    loadTrades();
  }, []);

  const prices = DEMO_PRICES[ticker] || DEMO_PRICES.NVDA;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Left: Terminal */}
      <div className="lg:col-span-1">
        <TerminalPanel onTradeExecuted={loadTrades} />
      </div>

      {/* Right: Chart + History */}
      <div className="lg:col-span-2 space-y-6">
        {/* Ticker selector */}
        <div className="flex gap-2">
          {["NVDA", "AAPL", "TSLA", "MSFT", "GOOGL", "AMZN", "META", "BTC", "GOLD", "SILVER"].map((t) => (
            <button
              key={t}
              onClick={() => setTicker(t)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                ticker === t
                  ? "bg-[var(--primary)] text-white shadow-[var(--shadow-primary)]"
                  : "border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--foreground)]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <PriceChart data={prices} ticker={ticker} />
        <TradeHistory trades={trades} />
      </div>
    </div>
  );
}
