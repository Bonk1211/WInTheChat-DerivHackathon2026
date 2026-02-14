// API client for backend communication

import type { NewsEvent } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res.json();
}

// Analysis
export function triggerAnalysis(ticker: string, userId: string, persona: string = "calm_analyst") {
  return request<{ task_id: string; status: string }>(
    `/api/analyze/trigger?ticker=${ticker}&user_id=${userId}&persona=${persona}`,
    { method: "POST" }
  );
}

// Trades
export function executeTrade(data: {
  user_id: string;
  ticker: string;
  action: "buy" | "sell";
  amount: number;
  entry_price: number;
}) {
  return request<{ id: string; balance: number }>("/api/trades", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getTradeHistory(userId: string) {
  return request<{ trades: Array<Record<string, unknown>> }>(`/api/trades?user_id=${userId}`);
}

// Content
export function getContentDrafts(status?: string) {
  const query = status ? `?status=${status}` : "";
  return request<{ drafts: Array<Record<string, unknown>> }>(`/api/content/drafts${query}`);
}

export function updateContentDraft(id: string, data: { status?: string; reprompt?: string; persona?: string }) {
  return request<Record<string, unknown>>(`/api/content/drafts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

// Chat (LLM + MCP tools + Mem0 memory)
export function sendChatMessage(
  messages: { role: string; content: string }[],
  userId?: string
) {
  return request<{
    reply: string;
    tool_calls: { name: string; arguments: Record<string, unknown>; result: Record<string, unknown> }[];
  }>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ messages, user_id: userId || "demo-user" }),
  });
}

// Chat streaming (SSE)
export interface StreamCallbacks {
  onPhase?: (phase: string) => void;
  onToolCalls?: (toolCalls: { name: string; arguments: Record<string, unknown>; result: Record<string, unknown> }[]) => void;
  onContent?: (chunk: string) => void;
  onDone?: () => void;
  onError?: (error: Error) => void;
}

export async function sendChatMessageStream(
  messages: { role: string; content: string }[],
  userId: string | undefined,
  callbacks: StreamCallbacks,
) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ messages, user_id: userId || "demo-user" }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Parse SSE lines
    const lines = buffer.split("\n");
    buffer = lines.pop() || ""; // keep incomplete line in buffer

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const event = JSON.parse(line.slice(6));
        switch (event.type) {
          case "phase":
            callbacks.onPhase?.(event.data);
            break;
          case "tool_calls":
            callbacks.onToolCalls?.(event.data);
            break;
          case "content":
            callbacks.onContent?.(event.data);
            break;
          case "done":
            callbacks.onDone?.();
            break;
        }
      } catch {
        // Ignore malformed SSE lines
      }
    }
  }
}
// Caption Generation
export function generateCaption(data: { prompt: string; persona?: string; platform?: string; ticker?: string }) {
  return request<{ content: string; persona: string; platform: string }>("/api/content/generate", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function generateCaptionStream(
  data: { prompt: string; persona?: string; platform?: string; ticker?: string },
  onStep: (step: string) => void,
  onComplete: (result: { content: string; persona: string; platform: string }) => void,
  onError: (error: string) => void
) {
  try {
    const response = await fetch(`${BASE_URL}/api/content/generate/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`API error ${response.status}`);
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) throw new Error("No reader available");

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split("\n");

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const json = JSON.parse(line.slice(6));
            if (json.type === "step") {
              onStep(json.message);
            } else if (json.type === "result") {
              onComplete(json);
            } else if (json.type === "error") {
              onError(json.message);
            }
          } catch (e) {
            console.error("Error parsing SSE data", e);
          }
        }
      }
    }
  } catch (error) {
    onError(error instanceof Error ? error.message : "Unknown error");
  }
}

// Image Generation
export function generateImage(data: { ticker: string; content: string; platform?: string; style?: string; manual_prompt?: string }) {
  return request<{ image_url: string }>("/api/generate-image", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

// Video Generation (async start + poll pattern)
export function startVideoGeneration(data: { ticker: string; content: string; platform?: string; style?: string; manual_prompt?: string; avatar_image?: string }) {
  return request<{ job_id: string }>("/api/start-video", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getVideoStatus(jobId: string) {
  return request<{ status: string; video_url: string | null; error: string | null }>(`/api/video-status/${jobId}`, {
    method: "GET",
  });
}

/** High-level helper: starts generation then polls until done. */
export async function generateVideo(data: { ticker: string; content: string; platform?: string; style?: string; manual_prompt?: string; avatar_image?: string }): Promise<{ video_url: string }> {
  const { job_id } = await startVideoGeneration(data);

  // Poll every 5 seconds for up to 10 minutes
  const maxPolls = 120;
  for (let i = 0; i < maxPolls; i++) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    const status = await getVideoStatus(job_id);
    if (status.status === "done" && status.video_url) {
      return { video_url: status.video_url };
    }
    if (status.status === "error") {
      throw new Error(status.error || "Video generation failed");
    }
  }
  throw new Error("Video generation timed out");
}

// Events
export function triggerEvent(data: {
  ticker: string;
  event_type: string;
  change_pct: number;
  timeframe?: string;
  threshold?: number;
  price_at_trigger?: number;
}, userId: string, persona: string = "calm_analyst") {
  return request<{ event_id: string; task_id: string; status: string }>(
    `/api/events/trigger?user_id=${userId}&persona=${persona}`,
    { method: "POST", body: JSON.stringify(data) }
  );
}

export function getEvents(params?: { status?: string; ticker?: string; limit?: number }) {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.ticker) query.set("ticker", params.ticker);
  if (params?.limit) query.set("limit", String(params.limit));
  const qs = query.toString();
  return request<{ events: Array<Record<string, unknown>> }>(`/api/events${qs ? `?${qs}` : ""}`);
}

export function getEventDetail(eventId: string) {
  return request<{
    event: Record<string, unknown>;
    content_drafts: Array<Record<string, unknown>>;
    newsletters: Array<Record<string, unknown>>;
  }>(`/api/events/${eventId}`);
}

// Auth
export function login(email: string, password: string) {
  return request<{ user: { id: string; name: string; email: string; balance: number } }>(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify({ email, password }) }
  );
}

export function register(name: string, email: string, password: string) {
  return request<{ user: { id: string; name: string; email: string; balance: number } }>(
    "/api/auth/register",
    { method: "POST", body: JSON.stringify({ name, email, password }) }
  );
}

export function listUsers() {
  return request<{ users: { id: string; name: string; email: string; balance: number }[] }>(
    "/api/auth/users"
  );
}

// Users
export function getUserNewsletter(userId: string) {
  return request<{ events: NewsEvent[] }>(`/api/users/${userId}/newsletter`);
}

export function getUserProfile(userId: string) {
  return request<{
    user: {
      id: string;
      name: string;
      email: string;
      balance: number;
      created_at: string;
      favorite_assets: string[];
      asset_metadata: Record<string, { source: string; added_at: string; mentions: number; trades: number }>;
    };
    holdings: Array<{ ticker: string; quantity: number; total_cost: number; avg_entry_price: number }>;
    behavioral_metrics: Record<string, unknown>;
  }>(`/api/users/${userId}/profile`);
}

// Speech
export async function transcribeAudio(audioBlob: Blob): Promise<{ text: string }> {
  const formData = new FormData();
  formData.append("audio", audioBlob, "recording.webm");
  const res = await fetch(`/api/speech/transcribe`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res.json();
}

export async function textToSpeech(text: string, voice?: string): Promise<Blob> {
  const res = await fetch(`/api/speech/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: voice || "Kore" }),
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res.blob();
}

export async function textToSpeechStream(
  text: string,
  voice?: string,
  signal?: AbortSignal,
): Promise<Response> {
  const res = await fetch(`/api/speech/tts/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: voice || "Kore" }),
    signal,
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res;
}

// LinkedIn
export function getLinkedInStatus() {
  return request<{ connected: boolean }>("/api/linkedin/status");
}

export function getLinkedInAuthUrl() {
  return request<{ url: string }>("/api/linkedin/auth-url");
}

export function postToLinkedIn(content: string, imageUrl?: string) {
  return request<{ success: boolean; message: string }>("/api/linkedin/post", {
    method: "POST",
    body: JSON.stringify({ content, image_url: imageUrl }),
  });
}
// Finnhub quotes + candles
export interface StockQuote {
  ticker: string;
  current_price: number;
  change: number;
  change_pct: number;
  high: number;
  low: number;
  open: number;
  previous_close: number;
  timestamp: number;
}

export async function getStockQuotes(tickers: string[]): Promise<{ quotes: StockQuote[] }> {
  const res = await fetch(`/api/finnhub/quotes?tickers=${tickers.join(",")}`);
  if (!res.ok) throw new Error(`Quotes fetch failed: ${res.status}`);
  return res.json();
}

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export async function getStockCandles(
  ticker: string,
  resolution: string = "5",
  count: number = 78,
): Promise<{ ticker: string; resolution: string; candles: Candle[] }> {
  const params = new URLSearchParams({ ticker, resolution, count: String(count) });
  const res = await fetch(`/api/finnhub/candles?${params}`);
  if (!res.ok) throw new Error(`Candles fetch failed: ${res.status}`);
  return res.json();
}

// Market Fear & Greed
export interface FearGreedData {
  score: number;
  rating: string;
  previous_close: number;
  one_week_ago: number;
  one_month_ago: number;
  timestamp: number;
}

export async function getFearAndGreed(): Promise<FearGreedData> {
  const res = await fetch("/api/market/fear-greed");
  if (!res.ok) throw new Error(`Fear & Greed fetch failed: ${res.status}`);
  return res.json();
}

// Podcast — uses explicit Next.js API routes for long timeout support

export interface PodcastResult {
  id: string;
  script: string;
  date: string;
  event_count: number;
  duration_estimate: string;
  tickers: string[];
  news_data: { headline: string; source: string; summary: string; datetime: number; url: string; ticker: string; type: string }[];
  key_takeaways: string[];
  chapters: { label: string; estimated_pct: number }[];
  cached: boolean;
}

export interface PodcastProgress {
  step: string;
  pct: number;
  result?: PodcastResult;
  error?: string;
}

/**
 * Generate a daily podcast with real-time progress via SSE.
 * Calls `onProgress` for each step, then returns the final result.
 */
export async function generateDailyPodcast(
  userId: string,
  tickers?: string[],
  voice?: string,
  onProgress?: (progress: PodcastProgress) => void,
): Promise<PodcastResult> {
  const res = await fetch("/api/podcast/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: onProgress ? "text/event-stream" : "application/json",
    },
    body: JSON.stringify({ user_id: userId, tickers, voice }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }

  // SSE streaming path
  if (onProgress && res.headers.get("content-type")?.includes("text/event-stream")) {
    const reader = res.body?.getReader();
    if (!reader) throw new Error("No response body");

    const decoder = new TextDecoder();
    let finalResult: PodcastResult | null = null;
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || ""; // keep incomplete line in buffer

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const payload = JSON.parse(line.slice(6)) as PodcastProgress;
            onProgress(payload);
            if (payload.result) finalResult = payload.result;
            if (payload.error) throw new Error(payload.error);
          } catch (e) {
            if (e instanceof Error && e.message !== "Unexpected end of JSON input") {
              throw e;
            }
          }
        }
      }
    }

    if (!finalResult) throw new Error("Stream ended without result");
    return finalResult;
  }

  // Non-streaming fallback
  return res.json() as Promise<PodcastResult>;
}

export function getDailyPodcast(userId: string, date?: string) {
  const params = new URLSearchParams({ user_id: userId });
  if (date) params.set("date", date);
  return request<{
    id: string;
    script: string;
    date: string;
    event_count: number;
    duration_estimate: string;
    tickers: string[];
  }>(`/api/podcast/daily?${params}`);
}

export async function getDailyPodcastAudio(userId: string, date?: string): Promise<Blob> {
  const params = new URLSearchParams({ user_id: userId });
  if (date) params.set("date", date);
  const res = await fetch(`/api/podcast/daily/audio?${params}`);
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res.blob();
}

export interface PodcastHistoryItem {
  id: string;
  date: string;
  tickers: string[];
  event_count: number;
  duration_estimate: string;
  created_at: string;
}

export function getPodcastHistory(userId: string, limit = 30) {
  const params = new URLSearchParams({ user_id: userId, limit: limit.toString() });
  return request<{ podcasts: PodcastHistoryItem[]; count: number }>(
    `/api/podcast/history?${params}`
  );
}

export function getDailyPodcastByDate(userId: string, date: string) {
  const params = new URLSearchParams({ user_id: userId, date });
  return request<PodcastResult>(`/api/podcast/daily?${params}`);
}

export function updateFavorites(
  userId: string,
  action: "add" | "remove" | "set",
  ticker: string | string[],
  source: "manual" | "chat_mention" | "trade" = "manual"
) {
  return request<{
    user_id: string;
    action: string;
    favorite_assets: string[];
    asset_metadata: Record<string, unknown>;
    success: boolean;
  }>(`/api/users/${userId}/favorites`, {
    method: "PUT",
    body: JSON.stringify({ action, ticker, source }),
  });
}

// Onboarding Profile
export function getOnboardingProfile(userId: string) {
  return request<{ profile: Record<string, unknown> | null }>(`/api/users/${userId}/onboarding`);
}

export function saveOnboardingProfile(userId: string, data: Record<string, unknown>) {
  return request<{
    success: boolean;
    message: string;
    suitability_tier: string;
    confidence: Record<string, number>;
  }>(`/api/users/${userId}/onboarding`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
