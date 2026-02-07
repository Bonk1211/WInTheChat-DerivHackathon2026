"use client";

import { useState } from "react";
import { updateContentDraft } from "@/lib/api";
import RepromptBox from "./RepromptBox";

interface Draft {
  id: string;
  ticker: string;
  platform: string;
  persona: string;
  content: string;
  status: string;
  event_summary?: string;
  correlation_score?: number;
}

interface Props {
  draft: Draft;
  onUpdated?: () => void;
}

const personaColors: Record<string, { bg: string; border: string; label: string }> = {
  buffett: { bg: "bg-emerald-500/15", border: "border-emerald-500/40", label: "Buffett" },
  trump: { bg: "bg-orange-500/15", border: "border-orange-500/40", label: "Trump" },
  burry: { bg: "bg-[var(--primary)]/15", border: "border-[var(--primary)]/40", label: "Burry" },
};

const platformIcons: Record<string, string> = {
  x: "\u{1D54F}",
  linkedin: "in",
};

export default function ContentCard({ draft, onUpdated }: Props) {
  const [showReprompt, setShowReprompt] = useState(false);
  const [loading, setLoading] = useState(false);

  const persona = personaColors[draft.persona] || personaColors.buffett;

  const handleAction = async (action: "approved" | "declined") => {
    setLoading(true);
    try {
      await updateContentDraft(draft.id, { status: action });
      onUpdated?.();
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  };

  const handleReprompt = async (instructions: string) => {
    setLoading(true);
    try {
      await updateContentDraft(draft.id, { reprompt: instructions });
      setShowReprompt(false);
      onUpdated?.();
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  };

  const isActioned = draft.status !== "pending";

  return (
    <div
      className={`rounded-xl border bg-[var(--card)] p-5 transition-all hover-lift ${
        isActioned
          ? draft.status === "approved"
            ? "border-[var(--success)]/40 opacity-75"
            : "border-[var(--danger)]/40 opacity-60"
          : "border-[var(--card-border)] hover:border-[var(--primary)]/30"
      }`}
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--background-tertiary)] text-xs font-bold text-[var(--text-secondary)]">
            {platformIcons[draft.platform] || draft.platform}
          </span>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${persona.bg} ${persona.border}`}>
            {persona.label}
          </span>
          <span className="rounded-md bg-[var(--background-tertiary)] px-2.5 py-1 text-xs font-bold text-[var(--foreground)]">
            {draft.ticker}
          </span>
        </div>
        {isActioned && (
          <span
            className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
              draft.status === "approved"
                ? "bg-[var(--success)]/15 text-[var(--success)]"
                : "bg-[var(--danger)]/15 text-[var(--danger)]"
            }`}
          >
            {draft.status}
          </span>
        )}
      </div>

      {/* Event summary */}
      {draft.event_summary && (
        <p className="mb-3 text-xs text-[var(--text-muted)] leading-relaxed">{draft.event_summary}</p>
      )}

      {/* Content */}
      <div className="mb-4 rounded-lg bg-[var(--background)] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[var(--text-secondary)]">
        {draft.content}
      </div>

      {/* Correlation badge */}
      {draft.correlation_score != null && (
        <div className="mb-4">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Correlation: <span className="text-[var(--primary)]">{(draft.correlation_score * 100).toFixed(0)}%</span>
          </span>
        </div>
      )}

      {/* Actions */}
      {!isActioned && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <button
              onClick={() => handleAction("approved")}
              disabled={loading}
              className="flex-1 rounded-lg border border-[var(--success)]/30 bg-[var(--success)]/10 py-2.5 text-sm font-bold text-[var(--success)] transition-all hover:bg-[var(--success)]/20 disabled:opacity-50"
            >
              Approve
            </button>
            <button
              onClick={() => handleAction("declined")}
              disabled={loading}
              className="flex-1 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger)]/10 py-2.5 text-sm font-bold text-[var(--danger)] transition-all hover:bg-[var(--danger)]/20 disabled:opacity-50"
            >
              Decline
            </button>
            <button
              onClick={() => setShowReprompt(!showReprompt)}
              disabled={loading}
              className="flex-1 rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/10 py-2.5 text-sm font-bold text-[var(--primary)] transition-all hover:bg-[var(--primary)]/20 disabled:opacity-50"
            >
              Edit
            </button>
          </div>

          {showReprompt && (
            <RepromptBox onSubmit={handleReprompt} loading={loading} />
          )}
        </div>
      )}
    </div>
  );
}
