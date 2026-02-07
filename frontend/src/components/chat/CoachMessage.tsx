"use client";

import type { ChatMessage } from "@/lib/types";

interface Props {
  message: ChatMessage;
}

export default function CoachMessage({ message }: Props) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} animate-fade-in`}>
      <div
        className={`max-w-[80%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${
          isUser
            ? "bg-[var(--primary)] text-white shadow-[var(--shadow-primary)]"
            : "border border-[var(--card-border)] bg-[var(--background-secondary)] text-[var(--foreground)]"
        }`}
      >
        {!isUser && (
          <div className="mb-1.5 text-xs font-bold text-[var(--primary)]">AI Coach</div>
        )}
        <div className="whitespace-pre-wrap">{message.content}</div>
        <div
          className={`mt-2 text-right text-[10px] ${
            isUser ? "text-white/50" : "text-[var(--text-muted)]"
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
