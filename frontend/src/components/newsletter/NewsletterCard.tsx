"use client";

import { useState, useRef, useEffect } from "react";
import type { NewsEvent } from "@/lib/types";

interface Props {
  event: NewsEvent;
}

export default function NewsletterCard({ event }: Props) {
  const isNegative = event.change_pct < 0;
  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  // Fact-checking data
  const isVerified = event.is_verified !== false;
  const retryCount = event.retry_count || 0;
  const needsReview = retryCount > 2; // After 3 total attempts (initial + 2 retries)
  const logs = event.validation_logs || [];
  const passedCount = logs.filter((l) => l.passed).length;
  const failedCount = logs.filter((l) => !l.passed).length;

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

  useEffect(() => {
    return () => {
      if (tooltipTimeout.current) clearTimeout(tooltipTimeout.current);
    };
  }, []);

  return (
    <div className="hover-lift rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)] transition-all hover:border-[var(--primary)]/40">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-[var(--background-tertiary)] px-3 py-1.5 text-sm font-bold text-[var(--foreground)]">
            {event.ticker}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${
              isNegative
                ? "bg-[var(--danger)]/15 text-[var(--danger)]"
                : "bg-[var(--success)]/15 text-[var(--success)]"
            }`}
          >
            {isNegative ? "" : "+"}
            {event.change_pct.toFixed(2)}%
          </span>
        </div>

        {/* Fact-Checking Badge with Hover Tooltip (moved to right side) */}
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
              {/* Arrow */}
              <div className="absolute -top-1.5 right-4 h-3 w-3 rotate-45 border-l border-t border-[var(--card-border)] bg-[var(--card)]" />

              {/* Header summary */}
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Fact-Check
                </span>
                <div className="flex items-center gap-2 text-xs">
                  {passedCount > 0 && (
                    <span className="font-medium text-[var(--success)]">
                      {passedCount} passed
                    </span>
                  )}
                  {failedCount > 0 && (
                    <span className="font-medium text-[var(--danger)]">
                      {failedCount} failed
                    </span>
                  )}
                  {logs.length === 0 && (
                    <span className="text-[var(--text-muted)]">No claims to check</span>
                  )}
                </div>
              </div>

              {/* Claim list */}
              {logs.length > 0 && (
                <div className="space-y-1.5">
                  {logs.map((log, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-2 rounded px-2 py-1.5 text-xs ${
                        log.passed
                          ? "bg-[var(--success)]/5"
                          : "bg-[var(--danger)]/5"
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
                          {log.actual_value !== undefined && (
                            <span className="ml-1">
                              &middot; actual: {log.actual_value}
                            </span>
                          )}
                          {log.discrepancy !== undefined && (
                            <span className="ml-1">
                              &middot; diff: {log.discrepancy.toFixed(2)}%
                            </span>
                          )}
                          {log.sources_found !== undefined && (
                            <span className="ml-1">
                              &middot; {log.sources_found} source{log.sources_found !== 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

                {/* Retry info or disclaimer */}
                {retryCount > 0 && (
                  <div className="mt-2 border-t border-[var(--card-border)] pt-2 text-xs text-[var(--text-muted)]">
                    {needsReview ? (
                      <span className="text-[var(--warning)]">
                        This content failed verification after {retryCount} attempts and will not be shown to users. 
                        Displayed for demonstration purposes only.
                      </span>
                    ) : !isVerified ? (
                      <span className="text-[var(--danger)]">
                        This content failed verification after {retryCount} attempts and will not be shown to users. 
                        Displayed for demonstration purposes only.
                      </span>
                    ) : (
                      <span>
                        Content was regenerated {retryCount}x to ensure accuracy.
                      </span>
                    )}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <h3 className="mb-2 font-bold leading-tight text-[var(--foreground)]">{event.headline}</h3>
      <p className="text-sm leading-relaxed text-[var(--text-muted)]">{event.summary}</p>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between text-xs" style={{ fontFamily: "var(--font-secondary)" }}>
        <span className="font-medium text-[var(--text-muted)]">
          Z-score: <span className="text-[var(--text-secondary)]">{event.zscore.toFixed(2)}</span>
        </span>
        <span className="text-[var(--text-muted)]">{new Date(event.timestamp).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
