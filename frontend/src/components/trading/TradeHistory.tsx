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
  revenge_trade: "bg-red-500/20 text-red-400",
  panic_sell: "bg-orange-500/20 text-orange-400",
  fomo_buy: "bg-yellow-500/20 text-yellow-400",
  disciplined: "bg-green-500/20 text-green-400",
};

export default function TradeHistory({ trades }: Props) {
  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5">
      <h2 className="mb-4 text-lg font-semibold">Trade History</h2>

      {trades.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No trades yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--card-border)] text-left text-[var(--muted)]">
                <th className="pb-2 pr-4">Ticker</th>
                <th className="pb-2 pr-4">Action</th>
                <th className="pb-2 pr-4">Amount</th>
                <th className="pb-2 pr-4">PnL</th>
                <th className="pb-2">Tag</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((trade) => (
                <tr key={trade.id} className="border-b border-[var(--card-border)]/50">
                  <td className="py-2 pr-4 font-medium">{trade.ticker}</td>
                  <td className="py-2 pr-4">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${
                        trade.action === "buy"
                          ? "bg-green-500/20 text-green-400"
                          : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {trade.action.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-2 pr-4">${trade.amount.toLocaleString()}</td>
                  <td className="py-2 pr-4">
                    {trade.pnl != null ? (
                      <span className={trade.pnl >= 0 ? "text-green-400" : "text-red-400"}>
                        {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-[var(--muted)]">--</span>
                    )}
                  </td>
                  <td className="py-2">
                    {trade.emotional_tag && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          tagColors[trade.emotional_tag] || "bg-gray-500/20 text-gray-400"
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
