"use client";

import { useState, useEffect } from "react";
import NewsletterCard from "@/components/newsletter/NewsletterCard";
import { getUserNewsletter } from "@/lib/api";
import { useWebSocket } from "@/hooks/useWebSocket";

export default function NewsletterPage() {
  const [events, setEvents] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const { events: wsEvents } = useWebSocket();

  useEffect(() => {
    async function load() {
      try {
        const { events: data } = await getUserNewsletter("demo-user");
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
      getUserNewsletter("demo-user")
        .then(({ events: data }) => setEvents(data))
        .catch(() => {});
    }
  }, [wsEvents]);

  if (loading) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Event-Driven Newsletter</h1>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-xl border border-[var(--card-border)] bg-[var(--card)]"
          />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Event-Driven Newsletter</h1>
          <p className="text-sm text-[var(--muted)]">
            Correlated market events with AI-verified news impact
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {events.map((event: any) => (
          <NewsletterCard key={event.id} event={event} />
        ))}
      </div>

      {events.length === 0 && (
        <div className="mt-8 text-center text-[var(--muted)]">
          <p>No market events detected yet.</p>
          <p className="text-sm">Run an analysis from the Manager Portal to generate events.</p>
        </div>
      )}
    </div>
  );
}
