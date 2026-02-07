"use client";

import { useState } from "react";
import { executeTrade } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";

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
        user_id: getActiveUserId(),
        ticker: ticker.toUpperCase(),
        action,
        amount: parseFloat(amount),
        entry_price: 0,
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
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-m)]">
      <h2 className="mb-5 text-lg font-bold tracking-tight">Trade Terminal</h2>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Ticker */}
        <div>
          <label className="mb-2 block text-sm font-medium text-[var(--text-secondary)]">Ticker</label>
          <select
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-3 text-[var(--foreground)] transition-colors focus:border-[var(--primary)] focus:outline-none"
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
            className={`flex-1 rounded-lg py-3 text-sm font-bold transition-all ${
              action === "buy"
                ? "bg-[var(--success)] text-black shadow-[var(--shadow-success)]"
                : "border border-[var(--card-border)] text-[var(--text-muted)] hover:border-[var(--success)] hover:text-[var(--success)]"
            }`}
          >
            Buy
          </button>
          <button
            type="button"
            onClick={() => setAction("sell")}
            className={`flex-1 rounded-lg py-3 text-sm font-bold transition-all ${
              action === "sell"
                ? "bg-[var(--danger)] text-white"
                : "border border-[var(--card-border)] text-[var(--text-muted)] hover:border-[var(--danger)] hover:text-[var(--danger)]"
            }`}
          >
            Sell
          </button>
        </div>

        {/* Amount */}
        <div>
          <label className="mb-2 block text-sm font-medium text-[var(--text-secondary)]">Amount ($)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            min="0"
            step="0.01"
            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-3 text-[var(--foreground)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline-none"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !amount}
          className={`w-full rounded-lg py-3 font-bold transition-all ${
            action === "buy"
              ? "bg-[var(--success)] text-black shadow-[var(--shadow-success)] hover:opacity-90"
              : "bg-[var(--danger)] text-white hover:opacity-90"
          } disabled:opacity-50 disabled:shadow-none`}
        >
          {loading ? "Executing..." : `${action === "buy" ? "Buy" : "Sell"} ${ticker}`}
        </button>
      </form>

      {/* Result */}
      {result && (
        <div className="mt-5 rounded-lg border border-[var(--success)]/30 bg-[var(--success)]/10 p-4 text-sm">
          <p className="font-medium text-[var(--success)]">Trade executed</p>
          <p className="mt-1 text-[var(--text-secondary)]">Balance: ${result.balance.toLocaleString()}</p>
        </div>
      )}
      {error && (
        <div className="mt-5 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger)]/10 p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}
    </div>
  );
}
