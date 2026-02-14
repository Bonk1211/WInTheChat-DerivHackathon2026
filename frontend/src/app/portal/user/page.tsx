"use client";

import { useState, useEffect, useCallback } from "react";
import TerminalPanel from "@/components/trading/TerminalPanel";
import PriceChart from "@/components/trading/PriceChart";
import TradeHistory from "@/components/trading/TradeHistory";
import { getTradeHistory, getStockCandles } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";
import type { PricePoint } from "@/lib/types";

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
  const [prices, setPrices] = useState<PricePoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);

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

  const loadCandles = useCallback(async (symbol: string) => {
    setChartLoading(true);
    try {
      const data = await getStockCandles(symbol, "D", 30);
      const points: PricePoint[] = data.candles.map((c) => ({
        date: new Date(c.t * 1000).toISOString().split("T")[0],
        open: c.o,
        high: c.h,
        low: c.l,
        close: c.c,
        volume: c.v,
      }));
      setPrices(points);
    } catch (err) {
      console.error("Failed to load candles:", err);
      setPrices([]);
    } finally {
      setChartLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrades();
  }, []);

  useEffect(() => {
    loadCandles(ticker);
  }, [ticker, loadCandles]);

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
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${ticker === t
                  ? "bg-[var(--primary)] text-white shadow-[var(--shadow-primary)]"
                  : "border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--foreground)]"
                }`}
            >
              {t}
            </button>
          ))}
        </div>

        {chartLoading ? (
          <div className="flex h-[320px] items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow-m)]">
            <div className="flex items-center gap-3 text-[var(--text-muted)]">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
              <span className="text-sm">Loading {ticker} chart data...</span>
            </div>
          </div>
        ) : (
          <PriceChart data={prices} ticker={ticker} />
        )}
        <TradeHistory trades={trades} />
      </div>
    </div>
  );
}
