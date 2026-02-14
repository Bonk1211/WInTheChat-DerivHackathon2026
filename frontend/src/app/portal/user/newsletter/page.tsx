"use client";

import { useState, useEffect } from "react";
import NewsletterCard from "@/components/newsletter/NewsletterCard";
import NewsletterModal from "@/components/newsletter/NewsletterModal";
import { getUserNewsletter } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";
import { useWebSocket } from "@/hooks/useWebSocket";
import SidebarLeft from "@/components/newsletter/Layout/SidebarLeft";
import SidebarRight from "@/components/newsletter/Layout/SidebarRight";
import type { NewsEvent } from "@/lib/types";

export default function NewsletterPage() {
  const [events, setEvents] = useState<NewsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<NewsEvent | null>(null);
  const { events: wsEvents } = useWebSocket();

  useEffect(() => {
    async function load() {
      try {
        const { events: data } = await getUserNewsletter(getActiveUserId());
        setEvents(data);
      } catch {
        // Will use empty state
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Refresh when new analysis completes via WebSocket
  useEffect(() => {
    const completeEvents = wsEvents.filter((e) => e.event_type === "analysis_complete");
    if (completeEvents.length > 0) {
      getUserNewsletter(getActiveUserId())
        .then(({ events: data }) => setEvents(data))
        .catch(() => { });
    }
  }, [wsEvents]);

  if (loading) {
    return (
      <div className="flex gap-8">
        {/* Left Sidebar Skeleton */}
        <div className="hidden xl:block w-60 space-y-8">
          <div className="h-8 w-32 rounded bg-[var(--card)]/50 animate-pulse" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-10 w-full rounded bg-[var(--card)]/30 animate-pulse" />)}
          </div>
        </div>

        {/* Main Feed Skeleton */}
        <div className="flex-1 space-y-6">
          <div>
            <div className="h-8 w-64 rounded bg-[var(--card)]/50 animate-pulse mb-2" />
            <div className="h-4 w-96 rounded bg-[var(--card)]/30 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-64 rounded-xl bg-[var(--card)]/40 animate-pulse border border-[var(--card-border)]" />
            ))}
          </div>
        </div>

        {/* Right Sidebar Skeleton */}
        <div className="hidden xl:block w-80 space-y-8">
          <div className="h-8 w-32 rounded bg-[var(--card)]/50 animate-pulse" />
          <div className="space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-16 w-full rounded bg-[var(--card)]/30 animate-pulse" />)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-8 relative items-start">
      {/* Left Sidebar */}
      <SidebarLeft />

      {/* Main Feed */}
      <div className="flex-1 min-w-0">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Event-Driven Newsletter</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Correlated market events with AI-verified news impact analysis.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <NewsletterCard
              key={event.id}
              event={event}
              onSelect={setSelectedEvent}
            />
          ))}
        </div>

        {events.length === 0 && (
          <div className="mt-16 flex flex-col items-center gap-3 text-center p-8 rounded-2xl border border-[var(--card-border)] bg-[var(--card)]/30 border-dashed">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--background-tertiary)]">
              <span className="text-2xl text-[var(--text-muted)]">?</span>
            </div>
            <p className="text-lg font-medium text-[var(--text-secondary)]">No market events detected yet</p>
            <p className="text-sm text-[var(--text-muted)]">
              Run an analysis from the Manager Portal to generate events.
            </p>
          </div>
        )}
      </div>

      {/* Right Sidebar */}
      <SidebarRight />

      {/* Modal */}
      {selectedEvent && (
        <NewsletterModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
