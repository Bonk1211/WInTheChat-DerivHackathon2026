"use client";

import { useState, useRef, useEffect } from "react";
import { sendTestChat } from "@/lib/api";

interface ToolCallInfo {
  name: string;
  arguments: Record<string, unknown>;
  result: Record<string, unknown>;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCallInfo[];
}

const STORAGE_KEY = "winthechat-chat-session";
const DEFAULT_MESSAGE: Message = {
  role: "assistant",
  content:
    "Hi! I'm your AI trading coach with access to live market tools. Ask me about stock prices, news sentiment, crypto data, or get personalized trading advice!",
};

function loadMessages(): Message[] {
  if (typeof window === "undefined") return [DEFAULT_MESSAGE];
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return [DEFAULT_MESSAGE];
}

function saveMessages(messages: Message[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch {}
}

function ToolCallCard({ tc, index }: { tc: ToolCallInfo; index: number }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-lg border border-[var(--card-border)] bg-[var(--background)] text-xs">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
      >
        <span className="rounded bg-[var(--primary)] px-2 py-0.5 text-[10px] font-semibold text-white">
          Tool {index + 1}
        </span>
        <span className="font-mono font-medium text-[var(--foreground)]">{tc.name}</span>
        <span className="ml-auto text-[var(--muted)]">{open ? "\u25B2" : "\u25BC"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-[var(--card-border)] px-3 py-2">
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase text-[var(--muted)]">
              Arguments
            </div>
            <pre className="overflow-x-auto rounded bg-black/30 p-2 text-[11px] text-[var(--foreground)]">
              {JSON.stringify(tc.arguments, null, 2)}
            </pre>
          </div>
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase text-[var(--muted)]">
              Result
            </div>
            <pre className="max-h-48 overflow-auto rounded bg-black/30 p-2 text-[11px] text-[var(--foreground)]">
              {JSON.stringify(tc.result, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Persist messages to sessionStorage on change
  useEffect(() => {
    saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const clearChat = () => {
    setMessages([DEFAULT_MESSAGE]);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const apiMessages = [...messages, userMsg].map(({ role, content }) => ({
        role,
        content,
      }));

      const { reply, tool_calls } = await sendTestChat(apiMessages);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: reply,
          toolCalls: tool_calls.length > 0 ? tool_calls : undefined,
        },
      ]);
    } catch (err) {
      console.error("chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Error: ${err instanceof Error ? err.message : "Unknown error"}. Make sure the backend and MCP server are running.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i}>
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[var(--primary)] text-white"
                    : "bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)]"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="mb-1 text-xs font-medium text-[var(--accent)]">
                    AI Coach
                  </div>
                )}
                <div className="whitespace-pre-wrap">{msg.content}</div>
              </div>
            </div>

            {msg.toolCalls && msg.toolCalls.length > 0 && (
              <div className="mt-2 ml-0 space-y-2">
                <div className="text-[10px] font-semibold uppercase text-[var(--muted)]">
                  Tools used ({msg.toolCalls.length})
                </div>
                {msg.toolCalls.map((tc, j) => (
                  <ToolCallCard key={j} tc={tc} index={j} />
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 px-4 py-3">
            <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)]" />
            <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:0.1s]" />
            <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:0.2s]" />
            <span className="ml-2 text-xs text-[var(--muted)]">Thinking & calling tools...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="mt-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={`Try: "What's the price of AAPL?" or "Get news sentiment for NVDA"`}
            className="flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-2.5 text-sm text-white placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
          >
            Send
          </button>
          <button
            onClick={clearChat}
            disabled={messages.length <= 1}
            className="rounded-lg border border-[var(--card-border)] px-3 py-2.5 text-sm text-[var(--text-muted)] hover:text-[var(--danger)] hover:border-[var(--danger)]/30 transition disabled:opacity-30 disabled:pointer-events-none"
            title="Clear chat"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
