"use client";

import { useEffect, useState } from "react";
import { getPodcastHistory, type PodcastHistoryItem } from "@/lib/api";
import { Calendar, Clock, Newspaper } from "lucide-react";

interface Props {
  userId: string;
  onSelectDate: (date: string) => void;
  selectedDate?: string | null;
}

export default function PodcastHistory({ userId, onSelectDate, selectedDate }: Props) {
  const [history, setHistory] = useState<PodcastHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        const result = await getPodcastHistory(userId, 30);
        setHistory(result.podcasts);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load history");
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [userId]);

  if (loading) {
    return (
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6">
        <h3 className="mb-4 text-sm font-semibold text-[var(--foreground)]">
          Podcast History
        </h3>
        <div className="flex items-center justify-center py-8">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
        </div>
      </div>
    );
  }

  if (error || history.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6">
        <h3 className="mb-4 text-sm font-semibold text-[var(--foreground)]">
          Podcast History
        </h3>
        <p className="text-center text-sm text-[var(--text-muted)] py-8">
          {error || "No podcast history yet"}
        </p>
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const isToday = date.toDateString() === today.toDateString();
    const isYesterday = date.toDateString() === yesterday.toDateString();

    if (isToday) return "Today";
    if (isYesterday) return "Yesterday";

    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const formatFullDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 w-full overflow-hidden">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--foreground)]">
          Podcast History
        </h3>
        <span className="text-xs text-[var(--text-muted)] flex-shrink-0">
          {history.length} podcast{history.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-300px)]">
        {history.map((podcast) => {
          const isSelected = selectedDate === podcast.date;
          return (
            <button
              key={podcast.id}
              onClick={() => onSelectDate(podcast.date)}
              className={`w-full rounded-lg border p-3 text-left transition hover:border-[var(--primary)]/40 ${
                isSelected
                  ? "border-[var(--primary)] bg-[var(--primary)]/5"
                  : "border-[var(--card-border)] bg-[var(--background)]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar size={12} className="text-[var(--primary)] flex-shrink-0" />
                    <span
                      className={`text-xs font-semibold ${
                        isSelected ? "text-[var(--primary)]" : "text-[var(--foreground)]"
                      }`}
                    >
                      {formatDate(podcast.date)}
                    </span>
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)] mb-2">
                    {formatFullDate(podcast.date)}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <Newspaper size={10} />
                      {podcast.event_count} sources
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={10} />
                      {podcast.duration_estimate}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 max-w-[120px]">
                  {podcast.tickers.slice(0, 3).map((ticker) => (
                    <span
                      key={ticker}
                      className="rounded-md bg-[var(--background-tertiary)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--foreground)]"
                    >
                      {ticker}
                    </span>
                  ))}
                  {podcast.tickers.length > 3 && (
                    <span className="rounded-md bg-[var(--background-tertiary)] px-1.5 py-0.5 text-[9px] text-[var(--text-muted)]">
                      +{podcast.tickers.length - 3}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
