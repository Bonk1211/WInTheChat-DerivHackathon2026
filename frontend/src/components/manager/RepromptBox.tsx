"use client";

import { useState } from "react";

interface Props {
  onSubmit: (instructions: string) => void;
  loading: boolean;
}

export default function RepromptBox({ onSubmit, loading }: Props) {
  const [text, setText] = useState("");

  return (
    <div className="rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-4">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter reprompt instructions (e.g., 'make it more aggressive', 'add specific numbers')..."
        className="mb-3 w-full resize-none rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline-none"
        rows={2}
      />
      <button
        onClick={() => text.trim() && onSubmit(text.trim())}
        disabled={loading || !text.trim()}
        className="rounded-lg bg-[var(--primary)] px-5 py-2 text-sm font-bold text-white transition-all hover:bg-[var(--primary-hover)] hover:shadow-[var(--shadow-primary)] disabled:opacity-50 disabled:shadow-none"
      >
        {loading ? "Regenerating..." : "Regenerate"}
      </button>
    </div>
  );
}
