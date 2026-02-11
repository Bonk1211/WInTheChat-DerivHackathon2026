"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { sendChatMessage, transcribeAudio, textToSpeech } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import CoachMessage from "./CoachMessage";
import type { ChatMessage } from "@/lib/types";

export default function ChatWindow() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Welcome! I'm your AI trading coach. I can see your trading history and behavioral patterns. Ask me anything about your trading habits, emotional patterns, or market events.",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const voiceInitiatedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<number, string>>(new Map());
  const { isRecording, startRecording, stopRecording } = useVoiceRecorder();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Pre-generate TTS in background so audio is ready when user clicks play
  const preGenerateTTS = useCallback(async (text: string, index: number) => {
    try {
      const blob = await textToSpeech(text);
      ttsCacheRef.current.set(index, URL.createObjectURL(blob));
    } catch {
      // Silent fail — user can still generate on-demand
    }
  }, []);

  const playTTS = useCallback(async (text: string, index?: number) => {
    try {
      if (index !== undefined) setPlayingIndex(index);
      let url: string;
      let cached = false;
      if (index !== undefined && ttsCacheRef.current.has(index)) {
        url = ttsCacheRef.current.get(index)!;
        cached = true;
      } else {
        const blob = await textToSpeech(text);
        url = URL.createObjectURL(blob);
        if (index !== undefined) {
          ttsCacheRef.current.set(index, url);
          cached = true;
        }
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        if (!cached) URL.revokeObjectURL(url);
        setPlayingIndex(null);
        audioRef.current = null;
      };
      await audio.play();
    } catch {
      setPlayingIndex(null);
    }
  }, []);

  const handleSend = useCallback(
    async (text?: string) => {
      const messageText = text || input.trim();
      if (!messageText || loading) return;

      const userMessage: ChatMessage = {
        role: "user",
        content: messageText,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setLoading(true);

      try {
        const { reply } = await sendChatMessage(getActiveUserId(), messageText);
        setMessages((prev) => {
          const newMessages = [
            ...prev,
            { role: "assistant" as const, content: reply, timestamp: new Date().toISOString() },
          ];
          // Auto-play TTS if voice-initiated, otherwise pre-generate for instant playback
          if (voiceInitiatedRef.current) {
            voiceInitiatedRef.current = false;
            playTTS(reply, newMessages.length - 1);
          } else {
            preGenerateTTS(reply, newMessages.length - 1);
          }
          return newMessages;
        });
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "Sorry, I'm having trouble connecting. Please try again.",
            timestamp: new Date().toISOString(),
          },
        ]);
        voiceInitiatedRef.current = false;
      } finally {
        setLoading(false);
      }
    },
    [input, loading, playTTS, preGenerateTTS]
  );

  const handleMicClick = async () => {
    if (isRecording) {
      setVoiceStatus("Transcribing...");
      try {
        const audioBlob = await stopRecording();
        if (audioBlob.size === 0) {
          setVoiceStatus(null);
          return;
        }
        const { text } = await transcribeAudio(audioBlob);
        setVoiceStatus(null);
        if (text) {
          voiceInitiatedRef.current = true;
          handleSend(text);
        }
      } catch {
        setVoiceStatus(null);
      }
    } else {
      try {
        await startRecording();
        setVoiceStatus("Recording...");
      } catch {
        setVoiceStatus(null);
      }
    }
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow-m)]">
      {/* Header */}
      <div className="border-b border-[var(--card-border)] px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)]/15">
            <span className="text-sm font-bold text-[var(--primary)]">AI</span>
          </div>
          <div>
            <h2 className="font-bold">AI Trading Coach</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Personalized behavioral coaching based on your trading history
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className="group relative">
            <CoachMessage message={msg} />
            {msg.role === "assistant" && i > 0 && (
              <button
                onClick={() => playTTS(msg.content, i)}
                disabled={playingIndex !== null}
                className={`absolute bottom-2 ${
                  msg.role === "assistant" ? "left-2" : "right-2"
                } opacity-0 group-hover:opacity-100 transition-opacity rounded-full p-1.5 hover:bg-[var(--background-tertiary)] disabled:opacity-30`}
                title="Play as speech"
              >
                <Volume2
                  size={14}
                  className={playingIndex === i ? "text-[var(--primary)] animate-pulse" : "text-[var(--text-muted)]"}
                />
              </button>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex gap-1.5 px-4 py-3">
            <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)]" />
            <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:0.15s]" />
            <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:0.3s]" />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-[var(--card-border)] p-4">
        {voiceStatus && (
          <div className="mb-2 text-xs text-[var(--primary)] animate-pulse text-center">
            {voiceStatus}
          </div>
        )}
        <div className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask about your trading patterns..."
            className="flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline-none"
          />
          <button
            onClick={handleMicClick}
            disabled={loading}
            className={`rounded-lg px-3 py-3 transition-all ${
              isRecording
                ? "bg-[var(--primary)] text-white animate-pulse shadow-[var(--shadow-primary)]"
                : "border border-[var(--card-border)] bg-[var(--background)] text-[var(--text-muted)] hover:text-[var(--foreground)] hover:border-[var(--primary)]"
            } disabled:opacity-50`}
            title={isRecording ? "Stop recording" : "Start recording"}
          >
            {isRecording ? <Square size={18} /> : <Mic size={18} />}
          </button>
          <button
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            className="rounded-lg bg-[var(--primary)] px-6 py-3 text-sm font-medium text-white transition-all hover:bg-[var(--primary-hover)] hover:shadow-[var(--shadow-primary)] disabled:opacity-50 disabled:shadow-none"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
