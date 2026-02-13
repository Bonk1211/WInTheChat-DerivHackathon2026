"use client";

import { Globe } from "lucide-react";

interface NewsArticle {
  headline: string;
  source: string;
  summary: string;
  datetime: number;
  url: string;
  ticker: string;
  type: string;
}

interface Props {
  newsData: NewsArticle[];
}

export default function SourcesGrid({ newsData }: Props) {
  if (!newsData || newsData.length === 0) return null;

  // Group by source and count + collect first URL per source
  const sourceMap = new Map<string, { count: number; url: string }>();
  for (const article of newsData) {
    const src = article.source || "Unknown";
    const existing = sourceMap.get(src);
    if (existing) {
      existing.count++;
    } else {
      sourceMap.set(src, { count: 1, url: article.url || "" });
    }
  }

  const sources = Array.from(sourceMap.entries())
    .sort((a, b) => b[1].count - a[1].count);

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
        <Globe size={12} />
        <span>Sources ({newsData.length} articles)</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {sources.map(([name, info]) => (
          <a
            key={name}
            href={info.url || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-2.5 py-1.5 text-xs transition hover:border-[var(--primary)]/40 hover:bg-[var(--primary)]/5"
          >
            <span className="font-medium text-[var(--foreground)]">{name}</span>
            <span className="rounded-full bg-[var(--primary)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
              {info.count}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
