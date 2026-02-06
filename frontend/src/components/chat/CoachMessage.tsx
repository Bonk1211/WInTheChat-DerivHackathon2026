"use client";

import type { ChatMessage } from "@/lib/types";

interface Props {
  message: ChatMessage;
}

export default function CoachMessage({ message }: Props) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-[var(--primary)] text-white"
            : "bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)]"
        }`}
      >
        {!isUser && (
          <div className="mb-1 text-xs font-medium text-[var(--accent)]">AI Coach</div>
        )}
        <div className="whitespace-pre-wrap">{message.content}</div>
        <div
          className={`mt-1 text-right text-[10px] ${
            isUser ? "text-white/60" : "text-[var(--muted)]"
          }`}
        >
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>
    </div>
  );
}
