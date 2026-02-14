"use client";

import { useState, useEffect, useRef } from "react";
import { getPodcastHistory, type PodcastHistoryItem } from "@/lib/api";
import { Calendar, Clock, Newspaper, ListFilter } from "lucide-react";

interface Props {
  userId?: string;
  onSelectPodcast: (podcastId: string, date: string) => void;
  onGenerateNew: () => void;
  selectedPodcastId?: string | null;
  selectedDate?: string | null;
}

export default function PodcastHistory({ userId, onSelectPodcast, onGenerateNew, selectedPodcastId, selectedDate }: Props) {
  const [history, setHistory] = useState<PodcastHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasAutoSelectedRef = useRef(false);

  // Effect 1: Fetch History (ONLY when userId changes)
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        // If userId is undefined, it fetches all history (global)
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

  // Effect 2: Auto-select first podcast (Run when history updates or selection changes)
  // But we only want to do this ONCE per history load if nothing is selected.
  // We use a ref to track if we've auto-selected for the current history.
  useEffect(() => {
    if (history.length > 0 && !selectedPodcastId && !hasAutoSelectedRef.current) {
      const first = history[0];
      // Use a timeout to avoid strict mode double-invocation issues or render-cycle clashes
      setTimeout(() => {
        onSelectPodcast(first.id, first.date);
      }, 0);
      hasAutoSelectedRef.current = true;
    }
  }, [history, selectedPodcastId, onSelectPodcast]);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  if (loading) {
    return (
      <div className="flex h-full flex-col justify-center items-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-sm min-h-[300px]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
      </div>
    );
  }

  if (error || history.length === 0) {
    return (
      <div className="flex h-full flex-col justify-center items-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-sm min-h-[300px]">
        <p className="text-sm text-[var(--text-muted)]">{error || "No podcast history yet"}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--card-border)] px-6 py-4">
        <h3 className="text-sm font-bold text-[var(--foreground)]">
          Podcast History
        </h3>
        <button
          onClick={onGenerateNew}
          className="flex items-center gap-1.5 px-2 py-1 rounded bg-[var(--primary)] text-white text-xs font-semibold hover:bg-[var(--primary)]/90 transition-colors"
        >
          <span>+</span>
          <span>New</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[400px]">
        {history.map((podcast) => {
          return (
            <button
              key={podcast.id}
              onClick={() => onSelectPodcast(podcast.id, podcast.date)}
              className={`group w-full rounded-lg p-3 text-left transition-all hover:bg-[var(--background-tertiary)] ${selectedPodcastId === podcast.id || selectedDate === podcast.date
                ? "bg-[var(--background-tertiary)] border-l-2 border-[var(--primary)]"
                : "border-l-2 border-transparent"
                }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--background)] border border-[var(--card-border)] text-[var(--text-muted)] group-hover:text-[var(--primary)] group-hover:border-[var(--primary)]/30 transition-colors">
                  <div className="h-0 w-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-current ml-0.5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold text-[var(--foreground)] truncate pr-2">
                      Market Briefing
                    </span>
                    <span className="text-[10px] font-medium text-[var(--text-muted)] whitespace-nowrap">
                      {formatDate(podcast.date)}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] line-clamp-1 mb-2">
                    {podcast.event_count} sources analyzed &middot; {podcast.duration_estimate}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {podcast.tickers.slice(0, 3).map((ticker) => (
                      <span
                        key={ticker}
                        className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-[var(--background)] border border-[var(--card-border)] text-[var(--text-muted)]"
                      >
                        {ticker}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="border-t border-[var(--card-border)] p-4 bg-[var(--card)]">
        <button className="flex w-full items-center justify-center gap-2 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--foreground)]">
          View Full Archive <span className="text-[10px]">→</span>
        </button>
      </div>
    </div>
  );
}
