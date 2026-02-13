"use client";

import PodcastPlayer from "@/components/newsletter/PodcastPlayer";
import { getActiveUserId } from "@/lib/user";

export default function PodcastPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          Daily Market Podcast
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          AI-generated audio briefing of today&apos;s market news and
          personalized coaching
        </p>
      </div>

      <PodcastPlayer userId={getActiveUserId()} />
    </div>
  );
}
