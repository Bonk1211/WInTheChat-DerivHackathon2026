"use client";

import { useState, useEffect } from "react";
import TerminalPanel from "@/components/trading/TerminalPanel";
import PriceChart from "@/components/trading/PriceChart";
import TradeHistory from "@/components/trading/TradeHistory";
import { getTradeHistory } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";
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
      const { trades: liveTrades } = await getTradeHistory(getActiveUserId());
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
          {["NVDA", "AAPL", "TSLA", "MSFT"].map((t) => (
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
