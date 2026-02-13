"use client";

import { Lightbulb } from "lucide-react";

interface Props {
  takeaways: string[];
}

export default function KeyTakeaways({ takeaways }: Props) {
  if (!takeaways || takeaways.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-amber-400">
        <Lightbulb size={14} />
        <span>Key Takeaways</span>
      </div>
      <ul className="space-y-2">
        {takeaways.map((t, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-[var(--foreground)]">
            <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-[10px] font-bold text-amber-400">
              {i + 1}
            </span>
            <span className="leading-snug">{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
