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
  burry: { bg: "bg-red-500/15", border: "border-red-500/40", label: "Burry" },
};

const platformIcons: Record<string, string> = {
  x: "𝕏",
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
      className={`rounded-xl border bg-[var(--card)] p-4 transition ${
        isActioned
          ? draft.status === "approved"
            ? "border-green-500/40 opacity-75"
            : "border-red-500/40 opacity-60"
          : "border-[var(--card-border)]"
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--background)] text-xs font-bold">
            {platformIcons[draft.platform] || draft.platform}
          </span>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${persona.bg} ${persona.border}`}>
            {persona.label}
          </span>
          <span className="rounded bg-[var(--background)] px-2 py-0.5 text-xs font-bold">
            {draft.ticker}
          </span>
        </div>
        {isActioned && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              draft.status === "approved"
                ? "bg-green-500/20 text-green-400"
                : "bg-red-500/20 text-red-400"
            }`}
          >
            {draft.status}
          </span>
        )}
      </div>

      {/* Event summary */}
      {draft.event_summary && (
        <p className="mb-2 text-xs text-[var(--muted)]">{draft.event_summary}</p>
      )}

      {/* Content */}
      <div className="mb-3 rounded-lg bg-[var(--background)] p-3 text-sm leading-relaxed whitespace-pre-wrap">
        {draft.content}
      </div>

      {/* Correlation badge */}
      {draft.correlation_score != null && (
        <div className="mb-3">
          <span className="text-xs text-[var(--muted)]">
            Correlation: {(draft.correlation_score * 100).toFixed(0)}%
          </span>
        </div>
      )}

      {/* Actions */}
      {!isActioned && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <button
              onClick={() => handleAction("approved")}
              disabled={loading}
              className="flex-1 rounded-lg bg-[var(--success)]/15 py-2 text-sm font-medium text-[var(--success)] transition hover:bg-[var(--success)]/25 disabled:opacity-50"
            >
              Approve
            </button>
            <button
              onClick={() => handleAction("declined")}
              disabled={loading}
              className="flex-1 rounded-lg bg-[var(--danger)]/15 py-2 text-sm font-medium text-[var(--danger)] transition hover:bg-[var(--danger)]/25 disabled:opacity-50"
            >
              Decline
            </button>
            <button
              onClick={() => setShowReprompt(!showReprompt)}
              disabled={loading}
              className="flex-1 rounded-lg bg-[var(--primary)]/15 py-2 text-sm font-medium text-[var(--primary)] transition hover:bg-[var(--primary)]/25 disabled:opacity-50"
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
