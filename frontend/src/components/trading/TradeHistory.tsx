"use client";

interface Trade {
  id: string;
  ticker: string;
  action: string;
  amount: number;
  entry_price: number;
  pnl?: number;
  emotional_tag?: string;
  created_at?: string;
}

interface Props {
  trades: Trade[];
}

const tagColors: Record<string, string> = {
  revenge_trade: "bg-[var(--danger)]/20 text-[var(--danger-light)] border border-[var(--danger)]/20",
  panic_sell: "bg-[var(--warning)]/20 text-[var(--warning-light)] border border-[var(--warning)]/20",
  fomo_buy: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/20",
  disciplined: "bg-[var(--success)]/20 text-[var(--success-light)] border border-[var(--success)]/20",
};

export default function TradeHistory({ trades }: Props) {
  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-m)]">
      <h2 className="mb-5 text-lg font-bold tracking-tight">Trade History</h2>

      {trades.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No trades yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ fontFamily: "var(--font-secondary)" }}>
            <thead>
              <tr className="border-b border-[var(--card-border)] text-left text-[var(--text-muted)]">
                <th className="pb-3 pr-4 text-xs font-bold uppercase tracking-wider">Ticker</th>
                <th className="pb-3 pr-4 text-xs font-bold uppercase tracking-wider">Action</th>
                <th className="pb-3 pr-4 text-xs font-bold uppercase tracking-wider">Amount</th>
                <th className="pb-3 pr-4 text-xs font-bold uppercase tracking-wider">PnL</th>
                <th className="pb-3 text-xs font-bold uppercase tracking-wider">Tag</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((trade) => (
                <tr key={trade.id} className="border-b border-[var(--card-border)]/50 transition-colors hover:bg-[var(--background-tertiary)]/50">
                  <td className="py-3 pr-4 font-bold">{trade.ticker}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                        trade.action === "buy"
                          ? "bg-[var(--success)]/15 text-[var(--success)]"
                          : "bg-[var(--danger)]/15 text-[var(--danger)]"
                      }`}
                    >
                      {trade.action.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-[var(--text-secondary)]">${trade.amount.toLocaleString()}</td>
                  <td className="py-3 pr-4">
                    {trade.pnl != null ? (
                      <span className={`font-bold ${trade.pnl >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                        {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">--</span>
                    )}
                  </td>
                  <td className="py-3">
                    {trade.emotional_tag && (
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          tagColors[trade.emotional_tag] || "bg-[var(--background-tertiary)] text-[var(--text-muted)]"
                        }`}
                      >
                        {trade.emotional_tag.replace("_", " ")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
