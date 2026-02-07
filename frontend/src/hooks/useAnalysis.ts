"use client";

import { useState, useCallback } from "react";
import { triggerAnalysis, triggerEvent } from "@/lib/api";

export function useAnalysis() {
  const [loading, setLoading] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = useCallback(
    async (ticker: string, userId: string, persona: string = "buffett") => {
      setLoading(true);
      setError(null);
      try {
        const result = await triggerAnalysis(ticker, userId, persona);
        setTaskId(result.task_id);
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Analysis failed";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const runEventTrigger = useCallback(
    async (
      data: {
        ticker: string;
        event_type: string;
        change_pct: number;
        timeframe?: string;
        threshold?: number;
        price_at_trigger?: number;
      },
      userId: string = "demo-user",
      persona: string = "buffett"
    ) => {
      setLoading(true);
      setError(null);
      try {
        const result = await triggerEvent(data, userId, persona);
        setTaskId(result.task_id);
        setEventId(result.event_id);
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Event trigger failed";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { runAnalysis, runEventTrigger, loading, taskId, eventId, error };
}
