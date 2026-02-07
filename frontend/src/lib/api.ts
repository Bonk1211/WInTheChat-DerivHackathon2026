// API client for backend communication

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
export function triggerAnalysis(ticker: string, userId: string, persona: string = "buffett") {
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

// Chat
export function sendChatMessage(userId: string, message: string) {
  return request<{ reply: string }>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, message }),
  });
}

// Test Chat (LLM + MCP tools)
export function sendTestChat(messages: { role: string; content: string }[]) {
  return request<{
    reply: string;
    tool_calls: { name: string; arguments: Record<string, unknown>; result: Record<string, unknown> }[];
  }>("/api/test-chat", {
    method: "POST",
    body: JSON.stringify({ messages }),
  });
}

// Auth
export function login(email: string) {
  return request<{ user: { id: string; name: string; email: string; balance: number } }>(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify({ email }) }
  );
}

export function register(name: string, email: string) {
  return request<{ user: { id: string; name: string; email: string; balance: number } }>(
    "/api/auth/register",
    { method: "POST", body: JSON.stringify({ name, email }) }
  );
}

// Users
export function getUserNewsletter(userId: string) {
  return request<{ events: Array<Record<string, unknown>> }>(`/api/users/${userId}/newsletter`);
}
