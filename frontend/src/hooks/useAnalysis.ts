"use client";

import { useState, useCallback } from "react";
import { triggerAnalysis } from "@/lib/api";

export function useAnalysis() {
  const [loading, setLoading] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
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

  return { runAnalysis, loading, taskId, error };
}
