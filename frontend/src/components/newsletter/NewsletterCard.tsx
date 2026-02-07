"use client";

import { useState, useRef, useEffect } from "react";
import type { NewsEvent } from "@/lib/types";

interface Props {
  event: NewsEvent;
  onSelect?: (event: NewsEvent) => void;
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

export default function NewsletterCard({ event, onSelect }: Props) {
  const isNegative = event.change_pct < 0;
  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  // Fact-checking data
  const isVerified = event.is_verified !== false;
  const retryCount = event.retry_count || 0;
  const needsReview = retryCount > 2;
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
    <div
      className="hover-lift cursor-pointer rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)] transition-all hover:border-[var(--primary)]/40"
      onClick={() => onSelect?.(event)}
    >
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="rounded-lg bg-[var(--background-tertiary)] px-3 py-1.5 text-sm font-bold text-[var(--foreground)]">
          {event.ticker}
        </span>

        {/* Fact-Checking Badge with Hover Tooltip */}
        <div
          ref={badgeRef}
          className="relative"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={(e) => e.stopPropagation()}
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

      {/* 3-Section Content */}
      <div className="space-y-3">
        {/* Section 1: Price Action */}
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Price Action
          </div>
          <p className="text-sm text-[var(--foreground)]">
            {event.ticker} moved{" "}
            <span className={isNegative ? "font-semibold text-[var(--danger)]" : "font-semibold text-[var(--success)]"}>
              {isNegative ? "" : "+"}{event.change_pct.toFixed(2)}%
            </span>
            {event.timeframe && (
              <span className="text-[var(--text-muted)]"> in {formatTimeframe(event.timeframe)}</span>
            )}
          </p>
        </div>

        {/* Section 2: News Correlation */}
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            News Correlation
          </div>
          <h3 className="mb-1 text-sm font-bold leading-tight text-[var(--foreground)]">{event.headline}</h3>
          <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text-muted)]">{event.summary}</p>
        </div>

        {/* Section 3: Coaching */}
        {event.coaching_snippet && (
          <div>
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Coaching
            </div>
            <p className="line-clamp-2 text-sm leading-relaxed text-[var(--text-muted)]">{event.coaching_snippet}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between text-xs" style={{ fontFamily: "var(--font-secondary)" }}>
        <span className="text-[var(--primary)] font-medium">Click to read more</span>
        <span className="text-[var(--text-muted)]">{new Date(event.timestamp).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
