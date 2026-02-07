"use client";

import { useState, useRef, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { sendTestChat } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";

const PRESET_QUESTIONS = [
  {
    label: "📈 BTC Price Trend",
    question: "What is the current price trend for BTC-USD? Give me insights on recent movements.",
  },
  {
    label: "📊 NVDA Stock Analysis",
    question: "Analyze the current NVDA stock price and recent news sentiment.",
  },
  {
    label: "💡 Trading Advice",
    question: "What trading strategies would you recommend for a beginner looking to invest in crypto?",
  },
];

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
  } catch { }
  return [DEFAULT_MESSAGE];
}

function saveMessages(messages: Message[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch { }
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

function ChatPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const contextProcessed = useRef(false);

  // Persist messages to sessionStorage on change
  useEffect(() => {
    saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle context from newsletter modal
  useEffect(() => {
    if (contextProcessed.current) return;
    const contextParam = searchParams.get("context");
    if (!contextParam) return;

    contextProcessed.current = true;

    try {
      const context = JSON.parse(decodeURIComponent(atob(contextParam)));
      const { ticker, headline, summary, coaching_snippet, change_pct, timeframe, sentiment } = context;

      // Format timeframe for display
      const formatTimeframe = (tf: string) => {
        if (!tf) return "";
        const match = tf.match(/^(\d+)([hd])$/);
        if (!match) return tf;
        const [, value, unit] = match;
        const num = parseInt(value);
        return unit === "h" ? (num === 1 ? "1 hour" : `${num} hours`) : (num === 1 ? "1 day" : `${num} days`);
      };

      const timeframeText = timeframe ? `, moved in ${formatTimeframe(timeframe)}` : "";

      // Build a context message from the assistant
      const contextMessage: Message = {
        role: "assistant",
        content: `I see you're looking at **${ticker}** (${change_pct > 0 ? "+" : ""}${change_pct?.toFixed?.(2) ?? change_pct}%${timeframeText}). Here's what I know about this event:\n\n**${headline}**\n\n${summary}${coaching_snippet ? `\n\n**My initial coaching note:** ${coaching_snippet}` : ""}`,
      };

      // Auto-send a user question
      const userQuestion: Message = {
        role: "user",
        content: `Based on this ${ticker} event (${sentiment} sentiment, ${change_pct > 0 ? "+" : ""}${change_pct?.toFixed?.(2) ?? change_pct}% move${timeframeText}), what should I do given my trading patterns?`,
      };

      // Clear previous session and inject context
      const newMessages = [DEFAULT_MESSAGE, contextMessage, userQuestion];
      setMessages(newMessages);
      setLoading(true);

      // Clear the context param from URL
      router.replace("/portal/user/chat", { scroll: false });

      // Send the auto-question to get AI response
      const apiMessages = newMessages.map(({ role, content }) => ({ role, content }));
      sendTestChat(apiMessages)
        .then(({ reply, tool_calls }) => {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: reply,
              toolCalls: tool_calls.length > 0 ? tool_calls : undefined,
            },
          ]);
        })
        .catch((err) => {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: `Error: ${err instanceof Error ? err.message : "Unknown error"}. Make sure the backend and MCP server are running.`,
            },
          ]);
        })
        .finally(() => setLoading(false));
    } catch {
      // Invalid context param, ignore
    }
  }, [searchParams, router]);

  const clearChat = () => {
    setMessages([DEFAULT_MESSAGE]);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  const handleSend = useCallback(async () => {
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

      const { reply, tool_calls } = await sendTestChat(apiMessages, getActiveUserId());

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
  }, [input, loading, messages]);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i}>
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === "user"
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)]"
                  }`}
              >
                {msg.role === "assistant" && (
                  <div className="mb-1 text-xs font-medium text-[var(--accent)]">
                    AI Coach
                  </div>
                )}
                {msg.role === "assistant" ? (
                  <div className="prose-chat">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({ node, ...props }) => (
                          <div className="overflow-x-auto my-4 rounded-lg border border-[var(--card-border)] bg-[var(--card)]">
                            <table {...props} className="w-full border-collapse" />
                          </div>
                        ),
                        th: ({ node, ...props }) => (
                          <th {...props} className="bg-[var(--background-secondary)] px-4 py-3 text-left font-semibold text-[var(--text-primary)] border-b border-[var(--card-border)] whitespace-nowrap" />
                        ),
                        td: ({ node, ...props }) => (
                          <td {...props} className="px-4 py-3 border-b border-[var(--card-border)] last:border-0 text-[var(--text-secondary)]" />
                        ),
                        a: ({ node, ...props }) => (
                          <a {...props} target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] hover:underline" />
                        )
                      }}
                    >
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                )}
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

      {/* Preset Questions - shown when only the default message exists */}
      {messages.length === 1 && !loading && (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PRESET_QUESTIONS.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => {
                setInput(preset.question);
                setTimeout(() => {
                  const userMsg: Message = { role: "user", content: preset.question };
                  setMessages((prev) => [...prev, userMsg]);
                  setInput("");
                  setLoading(true);
                  sendTestChat([...messages, userMsg].map(({ role, content }) => ({ role, content })), getActiveUserId())
                    .then(({ reply, tool_calls }) => {
                      setMessages((prev) => [
                        ...prev,
                        { role: "assistant", content: reply, toolCalls: tool_calls.length > 0 ? tool_calls : undefined },
                      ]);
                    })
                    .catch((err) => {
                      setMessages((prev) => [
                        ...prev,
                        { role: "assistant", content: `Error: ${err instanceof Error ? err.message : "Unknown error"}` },
                      ]);
                    })
                    .finally(() => setLoading(false));
                }, 0);
              }}
              className="flex flex-col items-start gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 text-left transition hover:border-[var(--primary)] hover:bg-[var(--card-hover)] group cursor-pointer"
            >
              <span className="text-lg">{preset.label}</span>
              <span className="text-xs text-[var(--muted)] group-hover:text-[var(--foreground)] line-clamp-2">
                {preset.question}
              </span>
            </button>
          ))}
        </div>
      )}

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

export default function ChatPage() {
  return (
    <Suspense fallback={
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
        <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)]" />
      </div>
    }>
      <ChatPageInner />
    </Suspense>
  );
}
