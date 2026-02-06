"use client";

import { useState } from "react";
import { executeTrade } from "@/lib/api";

interface Props {
  onTradeExecuted?: () => void;
}

export default function TerminalPanel({ onTradeExecuted }: Props) {
  const [ticker, setTicker] = useState("NVDA");
  const [action, setAction] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ id: string; balance: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;

    setLoading(true);
    setError(null);
    try {
      const res = await executeTrade({
        user_id: "demo-user",
        ticker: ticker.toUpperCase(),
        action,
        amount: parseFloat(amount),
        entry_price: 0, // Will be filled by backend with current price
      });
      setResult(res);
      setAmount("");
      onTradeExecuted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trade failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5">
      <h2 className="mb-4 text-lg font-semibold">Trade Terminal</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Ticker */}
        <div>
          <label className="mb-1 block text-sm text-[var(--muted)]">Ticker</label>
          <select
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-3 py-2 text-white"
          >
            {["NVDA", "AAPL", "TSLA", "MSFT", "GOOGL", "AMZN", "META"].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* Action toggle */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setAction("buy")}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              action === "buy"
                ? "bg-[var(--success)] text-black"
                : "border border-[var(--card-border)] text-[var(--muted)]"
            }`}
          >
            Buy
          </button>
          <button
            type="button"
            onClick={() => setAction("sell")}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              action === "sell"
                ? "bg-[var(--danger)] text-white"
                : "border border-[var(--card-border)] text-[var(--muted)]"
            }`}
          >
            Sell
          </button>
        </div>

        {/* Amount */}
        <div>
          <label className="mb-1 block text-sm text-[var(--muted)]">Amount ($)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            min="0"
            step="0.01"
            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-3 py-2 text-white placeholder:text-[var(--muted)]"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !amount}
          className={`w-full rounded-lg py-2.5 font-medium transition ${
            action === "buy"
              ? "bg-[var(--success)] text-black hover:opacity-90"
              : "bg-[var(--danger)] text-white hover:opacity-90"
          } disabled:opacity-50`}
        >
          {loading ? "Executing..." : `${action === "buy" ? "Buy" : "Sell"} ${ticker}`}
        </button>
      </form>

      {/* Result */}
      {result && (
        <div className="mt-4 rounded-lg bg-[var(--background)] p-3 text-sm">
          <p className="text-[var(--success)]">Trade executed</p>
          <p className="text-[var(--muted)]">Balance: ${result.balance.toLocaleString()}</p>
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}
    </div>
  );
}
