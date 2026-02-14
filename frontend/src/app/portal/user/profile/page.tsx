"use client";

import { useState, useEffect } from "react";
import { getUserProfile, updateFavorites } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [newTicker, setNewTicker] = useState("");
  const [adding, setAdding] = useState(false);

  const loadProfile = async () => {
    try {
      const data = await getUserProfile(getActiveUserId());
      setProfile(data);
    } catch (error) {
      console.error("Failed to load profile:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleAddAsset = async () => {
    if (!newTicker.trim() || adding) return;

    setAdding(true);
    try {
      await updateFavorites(getActiveUserId(), "add", newTicker.toUpperCase(), "manual");
      setNewTicker("");
      await loadProfile(); // Refresh
    } catch (error) {
      console.error("Failed to add asset:", error);
      alert("Failed to add asset. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveAsset = async (ticker: string) => {
    if (!confirm(`Remove ${ticker} from favorites?`)) return;

    try {
      await updateFavorites(getActiveUserId(), "remove", ticker);
      await loadProfile(); // Refresh
    } catch (error) {
      console.error("Failed to remove asset:", error);
      alert("Failed to remove asset. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="flex h-[40vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="relative h-8 w-8">
            <div className="absolute inset-0 rounded-full border-2 border-white/10" />
            <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-red-500" />
          </div>
          <p className="text-xs font-medium tracking-wider uppercase text-white/30">Loading profile…</p>
        </div>
      </div>
    );
  }

  const user = profile?.user || {};
  const holdings = profile?.holdings || [];
  const favorites = user.favorite_assets || [];
  const metadata = user.asset_metadata || {};

  const initials = (user.name || "U")
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-4">

      {/* ── Hero / User Card ── */}
      <div className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-red-500/8 blur-[80px]" />

        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-rose-600 text-base font-bold tracking-wider text-white shadow-md shadow-red-500/20">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold tracking-tight text-white">{user.name}</h2>
            <p className="text-[13px] text-white/40">{user.email}</p>
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Balance</p>
            <p className="mt-0.5 text-lg font-bold tracking-tight text-emerald-400">
              ${user.balance?.toFixed(2) || "0.00"}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Holdings</p>
            <p className="mt-0.5 text-lg font-bold tracking-tight text-white">
              {holdings.length}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Member Since</p>
            <p className="mt-0.5 text-base font-semibold text-white/70">
              {user.created_at ? new Date(user.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "N/A"}
            </p>
          </div>
        </div>
      </div>

      {/* ── Favorites Row ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Add New Asset */}
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
          <h3 className="text-sm font-semibold text-white">Add Favorite Asset</h3>
          <p className="mt-0.5 mb-3 text-[12px] text-white/30">Track your favorite tickers</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={newTicker}
              onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
              placeholder="e.g. NVDA"
              className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm font-medium text-white placeholder:text-white/20 outline-none transition-colors duration-200 focus:border-red-500/40 focus:bg-white/[0.05]"
              onKeyDown={(e) => e.key === "Enter" && handleAddAsset()}
              disabled={adding}
            />
            <button
              onClick={handleAddAsset}
              disabled={adding || !newTicker.trim()}
              className="rounded-lg bg-gradient-to-r from-red-500 to-rose-600 px-5 py-2 text-[12px] font-semibold text-white shadow-md shadow-red-500/20 transition-all duration-200 hover:shadow-red-500/30 hover:brightness-110 disabled:opacity-30 disabled:shadow-none"
            >
              {adding ? "Adding…" : "Add"}
            </button>
          </div>
        </div>

        {/* Watchlist */}
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Watchlist</h3>
            <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white/40">
              {favorites.length} asset{favorites.length !== 1 ? "s" : ""}
            </span>
          </div>
          {favorites.length === 0 ? (
            <div className="flex h-14 items-center justify-center rounded-lg border border-dashed border-white/[0.08]">
              <p className="text-[12px] text-white/25">No favorite assets yet</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {favorites.map((ticker: string) => {
                const meta = metadata[ticker] || {};
                const sourceLabel =
                  meta.source === "chat_mention"
                    ? "Chat"
                    : meta.source === "trade"
                      ? "Trade"
                      : "Manual";

                return (
                  <div
                    key={ticker}
                    className="group flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 transition-colors duration-200 hover:bg-white/[0.05]"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white/[0.06] text-[10px] font-bold text-white/70">
                        {ticker.slice(0, 2)}
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold text-white">{ticker}</p>
                        <p className="text-[10px] text-white/30">
                          via {sourceLabel}
                          {meta.mentions > 0 && ` · ${meta.mentions} mention${meta.mentions > 1 ? "s" : ""}`}
                          {meta.trades > 0 && ` · ${meta.trades} trade${meta.trades > 1 ? "s" : ""}`}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveAsset(ticker)}
                      className="rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/20 transition-all duration-200 hover:bg-red-500/10 hover:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Suitability Tier ── */}
      {(() => {
        const tier = user.suitability_tier;
        const tierConfig: Record<string, { color: string; accent: string; border: string; icon: string; description: string }> = {
          Conservative: {
            color: "text-sky-400",
            accent: "bg-sky-500/8",
            border: "border-sky-500/15",
            icon: "🛡️",
            description: "You prefer stability over high returns. Your insights focus on lower-risk instruments with steady growth potential."
          },
          Balanced: {
            color: "text-amber-400",
            accent: "bg-amber-500/8",
            border: "border-amber-500/15",
            icon: "⚖️",
            description: "You seek a mix of growth and security. Your insights balance risk and reward across diversified asset classes."
          },
          Aggressive: {
            color: "text-red-400",
            accent: "bg-red-500/8",
            border: "border-red-500/15",
            icon: "🚀",
            description: "You're comfortable with high risk for potentially higher returns. Your insights include growth-oriented and speculative opportunities."
          },
        };

        if (tier && tierConfig[tier]) {
          const cfg = tierConfig[tier];
          return (
            <div className={`rounded-xl border ${cfg.border} ${cfg.accent} p-5`}>
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/[0.06] bg-white/[0.04] text-lg">
                    {cfg.icon}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Trading Suitability</p>
                    <p className={`text-base font-bold ${cfg.color}`}>{tier}</p>
                  </div>
                </div>
                <a
                  href="/onboarding?edit=true"
                  className="group inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-white/50 transition-all duration-200 hover:border-white/[0.15] hover:bg-white/[0.08] hover:text-white"
                >
                  Edit
                  <span className="text-white/25 transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                </a>
              </div>
              <p className="text-[12px] leading-relaxed text-white/40">{cfg.description}</p>
            </div>
          );
        }

        return (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Trading Suitability</p>
                <p className="mt-0.5 text-sm font-semibold text-white/40">Not assessed yet</p>
              </div>
              <a
                href="/onboarding"
                className="rounded-md bg-gradient-to-r from-red-500 to-rose-600 px-4 py-1.5 text-[11px] font-semibold text-white shadow-md shadow-red-500/20 transition-all duration-200 hover:shadow-red-500/30 hover:brightness-110"
              >
                Complete Onboarding
              </a>
            </div>
          </div>
        );
      })()}

      {/* ── Current Holdings ── */}
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Current Holdings</h3>
          {holdings.length > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white/40">
              {holdings.length} position{holdings.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        {holdings.length === 0 ? (
          <div className="flex h-14 items-center justify-center rounded-lg border border-dashed border-white/[0.08]">
            <p className="text-[12px] text-white/25">No active positions</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                  <th className="px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-widest text-white/30">Ticker</th>
                  <th className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-widest text-white/30">Qty</th>
                  <th className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-widest text-white/30">Avg Entry</th>
                  <th className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-widest text-white/30">Total Cost</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((holding: any, idx: number) => (
                  <tr
                    key={holding.ticker}
                    className={`transition-colors duration-150 hover:bg-white/[0.03] ${idx !== holdings.length - 1 ? "border-b border-white/[0.04]" : ""}`}
                  >
                    <td className="px-3 py-2.5">
                      <span className="text-[13px] font-semibold text-white">{holding.ticker}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="text-[13px] font-medium tabular-nums text-white/70">{holding.quantity}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="text-[13px] font-medium tabular-nums text-white/70">${holding.avg_entry_price.toFixed(2)}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="text-[13px] font-semibold tabular-nums text-white">${holding.total_cost.toFixed(2)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
