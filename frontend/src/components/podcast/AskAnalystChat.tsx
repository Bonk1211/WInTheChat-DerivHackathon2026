"use client";

import { useState, useRef, useEffect } from "react";
import { sendChatMessage } from "@/lib/api";
import { MessageCircle, Send, Loader2 } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Props {
  userId: string;
  scriptContext: string;
}

export default function AskAnalystChat({ userId, scriptContext }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setLoading(true);

    try {
      // Build context-aware messages
      const contextPrefix =
        "The user is asking about today's daily market briefing podcast. " +
        "Here is a summary of today's transcript for reference:\n\n" +
        scriptContext.slice(0, 1500) +
        "\n\n---\nNow answer the user's question:";

      const chatMessages = [
        { role: "system", content: contextPrefix },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: text },
      ];

      const result = await sendChatMessage(chatMessages, userId);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.reply },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I couldn't process that question. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
      {/* Toggle header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 px-4 py-3 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--foreground)]"
      >
        <MessageCircle size={14} className="text-[var(--primary)]" />
        <span>Ask the Analyst</span>
        <span className="ml-auto text-[10px] text-[var(--text-muted)]">
          {expanded ? "collapse" : "expand"}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[var(--card-border)]">
          {/* Messages */}
          {messages.length > 0 && (
            <div
              ref={scrollRef}
              className="max-h-48 overflow-y-auto px-4 py-3 space-y-3"
            >
              {messages.slice(-6).map((m, i) => (
                <div
                  key={i}
                  className={`text-xs leading-relaxed ${
                    m.role === "user"
                      ? "text-[var(--foreground)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <span
                    className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      m.role === "user"
                        ? "bg-[var(--primary)]/15 text-[var(--primary)]"
                        : "bg-[var(--background-tertiary)] text-[var(--text-muted)]"
                    }`}
                  >
                    {m.role === "user" ? "You" : "Analyst"}
                  </span>
                  {m.content}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                  <Loader2 size={10} className="animate-spin" />
                  Thinking...
                </div>
              )}
            </div>
          )}

          {/* Input */}
          <div className="flex items-center gap-2 border-t border-[var(--card-border)] px-4 py-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask a follow-up about today's briefing..."
              className="flex-1 bg-transparent text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--text-muted)]"
              disabled={loading}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || loading}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary)] text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
