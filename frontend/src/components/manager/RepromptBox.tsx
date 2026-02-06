"use client";

import { useState } from "react";

interface Props {
  onSubmit: (instructions: string) => void;
  loading: boolean;
}

export default function RepromptBox({ onSubmit, loading }: Props) {
  const [text, setText] = useState("");

  return (
    <div className="rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter reprompt instructions (e.g., 'make it more aggressive', 'add specific numbers')..."
        className="mb-2 w-full resize-none rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-3 py-2 text-sm text-white placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:outline-none"
        rows={2}
      />
      <button
        onClick={() => text.trim() && onSubmit(text.trim())}
        disabled={loading || !text.trim()}
        className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
      >
        {loading ? "Regenerating..." : "Regenerate"}
      </button>
    </div>
  );
}
