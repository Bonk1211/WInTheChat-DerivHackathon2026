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
      <div className="flex h-64 items-center justify-center">
        <div className="text-[var(--text-muted)]">Loading profile...</div>
      </div>
    );
  }

  const user = profile?.user || {};
  const holdings = profile?.holdings || [];
  const favorites = user.favorite_assets || [];
  const metadata = user.asset_metadata || {};

  return (
    <div className="space-y-6">
      {/* User Info Card */}
      <div className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-6">
        <h2 className="text-2xl font-bold text-[var(--foreground)]">{user.name}</h2>
        <p className="text-sm text-[var(--text-muted)]">{user.email}</p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-[var(--text-muted)]">Balance</p>
            <p className="text-2xl font-bold text-[var(--primary)]">
              ${user.balance?.toFixed(2) || "0.00"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[var(--text-muted)]">Member Since</p>
            <p className="text-lg font-medium">
              {user.created_at ? new Date(user.created_at).toLocaleDateString() : "N/A"}
            </p>
          </div>
        </div>
      </div>

      {/* Suitability Tier */}
      {(() => {
        const tier = user.suitability_tier;
        const tierConfig: Record<string, { color: string; bg: string; border: string; icon: string; description: string }> = {
          Conservative: {
            color: "text-blue-400",
            bg: "bg-blue-500/10",
            border: "border-blue-500/30",
            icon: "🛡️",
            description: "You prefer stability over high returns. Your insights focus on lower-risk instruments with steady growth potential."
          },
          Balanced: {
            color: "text-amber-400",
            bg: "bg-amber-500/10",
            border: "border-amber-500/30",
            icon: "⚖️",
            description: "You seek a mix of growth and security. Your insights balance risk and reward across diversified asset classes."
          },
          Aggressive: {
            color: "text-red-400",
            bg: "bg-red-500/10",
            border: "border-red-500/30",
            icon: "🚀",
            description: "You're comfortable with high risk for potentially higher returns. Your insights include growth-oriented and speculative opportunities."
          },
        };

        if (tier && tierConfig[tier]) {
          const cfg = tierConfig[tier];
          return (
            <div className={`rounded-lg border ${cfg.border} ${cfg.bg} p-6`}>
              <div className="flex items-center gap-4">
                <div className="text-4xl">{cfg.icon}</div>
                <div className="flex-1">
                  <p className="text-sm text-[var(--text-muted)]">Trading Suitability</p>
                  <p className={`text-xl font-bold ${cfg.color}`}>{tier}</p>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">{cfg.description}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <a
                  href="/onboarding?edit=true"
                  className="rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--card-hover)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Edit Trading Profile
                </a>
              </div>
            </div>
          );
        }

        return (
          <div className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--text-muted)]">Trading Suitability</p>
                <p className="text-lg font-medium text-[var(--text-secondary)]">Not assessed yet</p>
              </div>
              <a href="/onboarding" className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
                Complete Onboarding
              </a>
            </div>
          </div>
        );
      })()}

      {/* Add New Asset */}
      <div className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-6">
        <h3 className="mb-4 text-lg font-semibold">Add Favorite Asset</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={newTicker}
            onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
            placeholder="Enter ticker (e.g., NVDA)"
            className="flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-2 text-[var(--foreground)] placeholder:text-[var(--text-muted)]"
            onKeyDown={(e) => e.key === "Enter" && handleAddAsset()}
            disabled={adding}
          />
          <button
            onClick={handleAddAsset}
            disabled={adding || !newTicker.trim()}
            className="rounded-lg bg-[var(--primary)] px-6 py-2 font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {adding ? "Adding..." : "Add"}
          </button>
        </div>
      </div>

      {/* Favorite Assets */}
      <div className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-6">
        <h3 className="mb-4 text-lg font-semibold">
          Favorite Assets ({favorites.length})
        </h3>
        {favorites.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            No favorite assets yet. Add some above!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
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
                  className="flex items-center justify-between rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-4"
                >
                  <div>
                    <p className="font-bold text-[var(--foreground)]">{ticker}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Added via {sourceLabel}
                    </p>
                    {meta.mentions > 0 && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {meta.mentions} mention{meta.mentions > 1 ? "s" : ""}
                      </p>
                    )}
                    {meta.trades > 0 && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {meta.trades} trade{meta.trades > 1 ? "s" : ""}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => handleRemoveAsset(ticker)}
                    className="text-sm text-red-500 hover:text-red-700"
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Current Holdings */}
      <div className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-6">
        <h3 className="mb-4 text-lg font-semibold">Current Holdings</h3>
        {holdings.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No active positions</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--card-border)]">
                  <th className="pb-2 text-left text-sm font-medium text-[var(--text-muted)]">
                    Ticker
                  </th>
                  <th className="pb-2 text-right text-sm font-medium text-[var(--text-muted)]">
                    Quantity
                  </th>
                  <th className="pb-2 text-right text-sm font-medium text-[var(--text-muted)]">
                    Avg Entry
                  </th>
                  <th className="pb-2 text-right text-sm font-medium text-[var(--text-muted)]">
                    Total Cost
                  </th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((holding: any) => (
                  <tr
                    key={holding.ticker}
                    className="border-b border-[var(--card-border)]"
                  >
                    <td className="py-3 font-medium text-[var(--foreground)]">
                      {holding.ticker}
                    </td>
                    <td className="py-3 text-right text-[var(--foreground)]">
                      {holding.quantity}
                    </td>
                    <td className="py-3 text-right text-[var(--foreground)]">
                      ${holding.avg_entry_price.toFixed(2)}
                    </td>
                    <td className="py-3 text-right text-[var(--foreground)]">
                      ${holding.total_cost.toFixed(2)}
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
