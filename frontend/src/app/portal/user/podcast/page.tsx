"use client";

import { useState } from "react";
import PodcastPlayer from "@/components/newsletter/PodcastPlayer";
import PodcastHistory from "@/components/podcast/PodcastHistory";
import { getActiveUserId } from "@/lib/user";

export default function PodcastPage() {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const userId = getActiveUserId();

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          Daily Market Podcast
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          AI-generated audio briefing of today&apos;s market news and
          personalized coaching
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 min-w-0">
          <PodcastPlayer 
            userId={userId} 
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
          />
        </div>
        <div className="lg:col-span-1 min-w-0">
          <PodcastHistory 
            userId={userId} 
            onSelectDate={setSelectedDate}
            selectedDate={selectedDate}
          />
        </div>
      </div>
    </div>
  );
}
