"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { NewsEvent } from "@/lib/types";

interface Props {
  event: NewsEvent;
  onClose: () => void;
}

function formatTimeframe(timeframe: string): string {
  if (!timeframe) return "";
  
  const match = timeframe.match(/^(\d+)([hd])$/);
  if (!match) return timeframe;
  
  const [, value, unit] = match;
  const num = parseInt(value);
  
  if (unit === "h") {
    return num === 1 ? "1 hour" : `${num} hours`;
  } else {
    return num === 1 ? "1 day" : `${num} days`;
  }
}

export default function NewsletterModal({ event, onClose }: Props) {
  const router = useRouter();
  const isNegative = event.change_pct < 0;
  const isVerified = event.is_verified !== false;
  const retryCount = event.retry_count || 0;
  const needsReview = retryCount > 2;
  const logs = event.validation_logs || [];
  const passedCount = logs.filter((l) => l.passed).length;
  const failedCount = logs.filter((l) => !l.passed).length;

  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  const validationBadgeColors = needsReview
    ? "bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30"
    : isVerified
    ? "bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30"
    : "bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30";

  const validationIcon = needsReview ? "⚠️" : isVerified ? "✓" : "⟳";
  const validationText = needsReview ? "Review" : isVerified ? "Verified" : `Retry ${retryCount}`;

  const handleMouseEnter = () => {
    if (tooltipTimeout.current) clearTimeout(tooltipTimeout.current);
    setShowTooltip(true);
  };

  const handleMouseLeave = () => {
    tooltipTimeout.current = setTimeout(() => setShowTooltip(false), 150);
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    // Prevent body scroll when modal is open
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      if (tooltipTimeout.current) clearTimeout(tooltipTimeout.current);
    };
  }, [onClose]);

  const handleChatWithAI = () => {
    const context = {
      ticker: event.ticker,
      headline: event.headline,
      summary: event.summary,
      coaching_snippet: event.coaching_snippet || "",
      change_pct: event.change_pct,
      timeframe: event.timeframe || "",
      sentiment: event.sentiment,
    };
    // Use encodeURIComponent to handle UTF-8 characters properly
    const encoded = btoa(encodeURIComponent(JSON.stringify(context)));
    router.push(`/portal/user/chat?context=${encoded}`);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--background-tertiary)] text-[var(--text-muted)] transition hover:bg-[var(--danger)]/20 hover:text-[var(--danger)]"
        >
          &#10005;
        </button>

        {/* Scrollable content */}
        <div className="max-h-[85vh] overflow-y-auto p-8">
          {/* Header */}
          <div className="mb-6 flex items-start justify-between gap-4 pr-8">
            <span className="rounded-lg bg-[var(--background-tertiary)] px-4 py-2 text-lg font-bold text-[var(--foreground)]">
              {event.ticker}
            </span>

            {/* Fact-Checking Badge with Hover Tooltip */}
            <div
              ref={badgeRef}
              className="relative"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            >
              <div
                className={`cursor-default rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${validationBadgeColors}`}
              >
                <span className="mr-1">{validationIcon}</span>
                {validationText}
              </div>

              {/* Hover Tooltip */}
              {showTooltip && (
                <div
                  className="absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-3 shadow-lg"
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="absolute -top-1.5 right-4 h-3 w-3 rotate-45 border-l border-t border-[var(--card-border)] bg-[var(--card)]" />
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                      Fact-Check
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      {passedCount > 0 && (
                        <span className="font-medium text-[var(--success)]">{passedCount} passed</span>
                      )}
                      {failedCount > 0 && (
                        <span className="font-medium text-[var(--danger)]">{failedCount} failed</span>
                      )}
                      {logs.length === 0 && (
                        <span className="text-[var(--text-muted)]">No claims to check</span>
                      )}
                    </div>
                  </div>
                  {logs.length > 0 && (
                    <div className="space-y-1.5">
                      {logs.map((log, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 rounded px-2 py-1.5 text-xs ${
                            log.passed ? "bg-[var(--success)]/5" : "bg-[var(--danger)]/5"
                          }`}
                        >
                          <span className="mt-px flex-shrink-0">
                            {log.passed ? (
                              <span className="text-[var(--success)]">&#10003;</span>
                            ) : (
                              <span className="text-[var(--danger)]">&#10007;</span>
                            )}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-[var(--foreground)]">
                              {(log.claim.claim_type || "claim").replace(/_/g, " ")}:{" "}
                              <span className="text-[var(--text-secondary)]">{log.claim.value}</span>
                            </div>
                            <div className="mt-0.5 text-[var(--text-muted)]">
                              via {log.source}
                              {log.actual_value !== undefined && <span className="ml-1">&middot; actual: {log.actual_value}</span>}
                              {log.discrepancy !== undefined && <span className="ml-1">&middot; diff: {log.discrepancy.toFixed(2)}%</span>}
                              {log.sources_found !== undefined && (
                                <span className="ml-1">&middot; {log.sources_found} source{log.sources_found !== 1 ? "s" : ""}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {retryCount > 0 && (
                    <div className="mt-2 border-t border-[var(--card-border)] pt-2 text-xs text-[var(--text-muted)]">
                      {needsReview || !isVerified ? (
                        <span className={needsReview ? "text-[var(--warning)]" : "text-[var(--danger)]"}>
                          This content failed verification after {retryCount} attempts and will not be shown to users. Displayed for demonstration purposes only.
                        </span>
                      ) : (
                        <span>Content was regenerated {retryCount}x to ensure accuracy.</span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mb-6 text-xs text-[var(--text-muted)]" style={{ fontFamily: "var(--font-secondary)" }}>
            {new Date(event.timestamp).toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>

          {/* Section 1: Price Action */}
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-2">
              <div className="h-5 w-1 rounded-full bg-[var(--primary)]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                Price Action
              </span>
            </div>
            <div className="rounded-lg bg-[var(--background)] p-4">
              <p className="text-sm leading-relaxed text-[var(--foreground)]">
                {event.ticker} moved{" "}
                <span className={isNegative ? "font-bold text-[var(--danger)]" : "font-bold text-[var(--success)]"}>
                  {isNegative ? "" : "+"}{event.change_pct.toFixed(2)}%
                </span>
                {event.timeframe && (
                  <span className="text-[var(--text-muted)]"> in {formatTimeframe(event.timeframe)}</span>
                )}
                .
              </p>
            </div>
          </div>

          {/* Section 2: News Correlation */}
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-2">
              <div className="h-5 w-1 rounded-full bg-[var(--accent)]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                News Correlation
              </span>
            </div>
            <div className="rounded-lg bg-[var(--background)] p-4">
              <h3 className="mb-3 text-base font-bold leading-snug text-[var(--foreground)]">
                {event.headline}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {event.summary}
              </p>
            </div>
          </div>

          {/* Section 3: Coaching */}
          {event.coaching_snippet && (
            <div className="mb-8">
              <div className="mb-2 flex items-center gap-2">
                <div className="h-5 w-1 rounded-full bg-[var(--warning)]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--warning)]">
                  Personalized Coaching
                </span>
              </div>
              <div className="rounded-lg border border-[var(--warning)]/20 bg-[var(--warning)]/5 p-4">
                <p className="text-sm leading-relaxed text-[var(--foreground)]">
                  {event.coaching_snippet}
                </p>
              </div>
            </div>
          )}

          {/* Chat with AI Button */}
          <div className="border-t border-[var(--card-border)] pt-6">
            <button
              onClick={handleChatWithAI}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)] active:scale-[0.98]"
            >
              <span>Chat with AI about this event</span>
              <span>&rarr;</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
