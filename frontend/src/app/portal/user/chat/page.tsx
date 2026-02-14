"use client";

import { useState, useRef, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Mic, Square, Volume2, VolumeX, Loader2 } from "lucide-react";
import { sendChatMessageStream, transcribeAudio, textToSpeech, textToSpeechStream } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { stripSummaryFlow } from "@/components/chat/ChatFlowSummary";

/* ── Phased loading indicator ──────────────────────────────────────── */

const LOADING_PHASES = [
  "Thinking...",
  "Fetching latest data...",
  "Analyzing results...",
  "Preparing response...",
];

function LoadingIndicator({ streamPhase }: { streamPhase?: string | null }) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPhase((p) => (p < LOADING_PHASES.length - 1 ? p + 1 : p));
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  const displayText = streamPhase || LOADING_PHASES[phase];

  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)]" />
      <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:0.1s]" />
      <div className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:0.2s]" />
      <span
        key={displayText}
        className="ml-2 text-xs text-[var(--muted)] animate-[fadeIn_0.4s_ease-in-out]"
      >
        {displayText}
      </span>
    </div>
  );
}

interface ToolCallInfo {
  name: string;
  arguments: Record<string, unknown>;
  result: Record<string, unknown>;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCallInfo[];
  isStreaming?: boolean;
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

/** Convert raw PCM bytes (16-bit LE) to a WAV Blob for caching. */
function pcmToWav(pcm: Uint8Array, sampleRate: number): Blob {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const write = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  write(0, "RIFF");
  v.setUint32(4, 36 + pcm.byteLength, true);
  write(8, "WAVE");
  write(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);          // PCM
  v.setUint16(22, 1, true);          // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true);          // block align
  v.setUint16(34, 16, true);         // bits per sample
  write(36, "data");
  v.setUint32(40, pcm.byteLength, true);
  return new Blob([header, new Uint8Array(pcm) as BlobPart], { type: "audio/wav" });
}

function ChatPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [streamPhase, setStreamPhase] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [ttsLoadingIndex, setTtsLoadingIndex] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarMessageIndex, setSidebarMessageIndex] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const contextProcessed = useRef(false);
  const voiceInitiatedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const ttsCacheRef = useRef<Map<number, string>>(new Map());
  const { isRecording, startRecording, stopRecording } = useVoiceRecorder();

  // Load Google Sans Flex font
  useEffect(() => {
    if (!document.querySelector('link[href*="Google+Sans+Flex"]')) {
      const link = document.createElement('link');
      link.href = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,1..1000&display=swap';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    saveMessages(messages);
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (contextProcessed.current) return;
    const contextParam = searchParams.get("context");
    if (!contextParam) return;

    contextProcessed.current = true;

    try {
      const context = JSON.parse(decodeURIComponent(atob(contextParam)));

      let contextMessage: Message;
      let userQuestion: Message;

      if (context.type === "podcast_briefing") {
        const { date, tickers, key_takeaways, script, source_count } = context;
        const tickerList = (tickers || []).join(", ");
        const takeaways = (key_takeaways || [])
          .map((t: string, i: number) => `${i + 1}. ${t}`)
          .join("\n");

        contextMessage = {
          role: "assistant",
          content:
            `I've loaded today's **Daily Market Briefing** (${date}).\n\n` +
            `**Tickers covered:** ${tickerList}\n` +
            `**Sources analyzed:** ${source_count}\n\n` +
            (takeaways
              ? `**Key Takeaways:**\n${takeaways}\n\n`
              : "") +
            `**Briefing excerpt:**\n> ${(script || "").slice(0, 800)}${(script || "").length > 800 ? "..." : ""}\n\n` +
            `Ask me anything about today's market briefing — I have the full context.`,
        };

        userQuestion = {
          role: "user",
          content: `Based on today's market briefing covering ${tickerList}, what are the most important things I should pay attention to for my trading today? Are there any risks or opportunities I should act on?`,
        };
      } else {
        const { ticker, headline, summary, coaching_snippet, change_pct, timeframe, sentiment } = context;

        const formatTimeframe = (tf: string) => {
          if (!tf) return "";
          const match = tf.match(/^(\d+)([hd])$/);
          if (!match) return tf;
          const [, value, unit] = match;
          const num = parseInt(value);
          return unit === "h" ? (num === 1 ? "1 hour" : `${num} hours`) : (num === 1 ? "1 day" : `${num} days`);
        };

        const timeframeText = timeframe ? `, moved in ${formatTimeframe(timeframe)}` : "";

        contextMessage = {
          role: "assistant",
          content: `I see you're looking at **${ticker}** (${change_pct > 0 ? "+" : ""}${change_pct?.toFixed?.(2) ?? change_pct}%${timeframeText}). Here's what I know about this event:\n\n**${headline}**\n\n${summary}${coaching_snippet ? `\n\n**My initial coaching note:** ${coaching_snippet}` : ""}`,
        };

        userQuestion = {
          role: "user",
          content: `Based on this ${ticker} event (${sentiment} sentiment, ${change_pct > 0 ? "+" : ""}${change_pct?.toFixed?.(2) ?? change_pct}% move${timeframeText}), what should I do given my trading patterns?`,
        };
      }

      const newMessages = [DEFAULT_MESSAGE, contextMessage, userQuestion];
      setMessages(newMessages);
      setLoading(true);

      // Clear the context param from URL
      router.replace("/portal/user/chat", { scroll: false });
      const apiMessages = newMessages.map(({ role, content }) => ({ role, content }));

      setStreamPhase(null);
      let pendingToolCalls: ToolCallInfo[] | undefined;
      let streamingMsgAdded = false;

      sendChatMessageStream(apiMessages, getActiveUserId(), {
        onPhase: setStreamPhase,
        onToolCalls: (tc) => {
          pendingToolCalls = tc;
          setStreamPhase("Generating response...");
        },
        onContent: (chunk) => {
          if (!streamingMsgAdded) {
            streamingMsgAdded = true;
            setLoading(false);
            setStreamPhase(null);
            setMessages((prev) => [
              ...prev,
              { role: "assistant" as const, content: chunk, isStreaming: true, toolCalls: pendingToolCalls },
            ]);
          } else {
            setMessages((prev) => {
              const updated = [...prev];
              let idx = updated.length - 1;
              while (idx >= 0 && !updated[idx].isStreaming) idx--;
              if (idx >= 0) {
                updated[idx] = { ...updated[idx], content: updated[idx].content + chunk };
              }
              return updated;
            });
          }
        },
        onDone: () => {
          setMessages((prev) => {
            const updated = [...prev];
            let idx = updated.length - 1;
            while (idx >= 0 && !updated[idx].isStreaming) idx--;
            if (idx >= 0) {
              const msg = updated[idx];
              updated[idx] = {
                ...msg,
                isStreaming: false,
                toolCalls: pendingToolCalls && pendingToolCalls.length > 0 ? pendingToolCalls : undefined,
              };
              if (voiceInitiatedRef.current) {
                voiceInitiatedRef.current = false;
                playTTS(msg.content, idx);
              } else {
                preGenerateTTS(msg.content, idx);
              }
            }
            return updated;
          });
          setLoading(false);
          setStreamPhase(null);
        },
      }).catch((err) => {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: `Error: ${err instanceof Error ? err.message : "Unknown error"}. Make sure the backend and MCP server are running.`,
          },
        ]);
        setLoading(false);
        setStreamPhase(null);
      });
    } catch {
      // Invalid context param, ignore
    }
  }, [searchParams, router]);

  const clearChat = () => {
    setMessages([DEFAULT_MESSAGE]);
    sessionStorage.removeItem(STORAGE_KEY);
    ttsCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    ttsCacheRef.current.clear();
  };

  const stopTTS = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    for (const s of scheduledSourcesRef.current) {
      try { s.stop(); s.disconnect(); } catch { /* already ended */ }
    }
    scheduledSourcesRef.current = [];
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => { });
      audioContextRef.current = null;
    }
    setPlayingIndex(null);
  }, []);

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
      stopTTS();
      if (index !== undefined && ttsCacheRef.current.has(index)) {
        setPlayingIndex(index);
        const audio = new Audio(ttsCacheRef.current.get(index)!);
        audioRef.current = audio;
        audio.onended = () => { setPlayingIndex(null); audioRef.current = null; };
        await audio.play();
        return;
      }
      if (index !== undefined) setTtsLoadingIndex(index);
      setVoiceStatus("Generating speech...");

      const abort = new AbortController();
      streamAbortRef.current = abort;

      const response = await textToSpeechStream(text, undefined, abort.signal);
      const reader = response.body!.getReader();
      setTtsLoadingIndex(null);
      setVoiceStatus(null);
      if (index !== undefined) setPlayingIndex(index);

      const ctx = new AudioContext({ sampleRate: 24000 });
      audioContextRef.current = ctx;
      if (ctx.state === "suspended") await ctx.resume();

      const allChunks: Uint8Array[] = [];
      let scheduledTime = ctx.currentTime + 0.05;
      let lastSource: AudioBufferSourceNode | null = null;
      for (; ;) {
        const { done, value } = await reader.read();
        if (done) break;

        allChunks.push(new Uint8Array(value));
        const usable = value.byteLength - (value.byteLength % 2);
        if (usable === 0) continue;

        const int16 = new Int16Array(value.buffer, value.byteOffset, usable / 2);
        const float32 = new Float32Array(int16.length);
        for (let j = 0; j < int16.length; j++) float32[j] = int16[j] / 32768;

        const buf = ctx.createBuffer(1, float32.length, 24000);
        buf.getChannelData(0).set(float32);

        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);

        const t = Math.max(ctx.currentTime, scheduledTime);
        src.start(t);
        scheduledTime = t + buf.duration;
        scheduledSourcesRef.current.push(src);
        lastSource = src;
      }
      if (index !== undefined && allChunks.length > 0) {
        const total = allChunks.reduce((n, c) => n + c.length, 0);
        const pcm = new Uint8Array(total);
        let off = 0;
        for (const c of allChunks) { pcm.set(c, off); off += c.length; }
        ttsCacheRef.current.set(index, URL.createObjectURL(pcmToWav(pcm, 24000)));
      }
      if (lastSource) {
        lastSource.onended = () => {
          if (audioContextRef.current === ctx) {
            setPlayingIndex(null);
            audioContextRef.current = null;
            scheduledSourcesRef.current = [];
            ctx.close().catch(() => { });
          }
        };
      } else {
        // No audio was produced
        setPlayingIndex(null);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setTtsLoadingIndex(null);
      setPlayingIndex(null);
      setVoiceStatus(null);
    }
  }, [stopTTS]);

  const handleSend = useCallback(async (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText || loading) return;

    const userMsg: Message = { role: "user", content: messageText };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setStreamPhase(null);

    // We'll track tool calls and content separately during streaming
    let pendingToolCalls: ToolCallInfo[] | undefined;
    let streamingMsgAdded = false;

    try {
      const apiMessages = [...messages, userMsg].map(({ role, content }) => ({
        role,
        content,
      }));

      await sendChatMessageStream(apiMessages, getActiveUserId(), {
        onPhase: (phase) => {
          setStreamPhase(phase);
        },
        onToolCalls: (toolCalls) => {
          pendingToolCalls = toolCalls;
          setStreamPhase("Generating response...");
        },
        onContent: (chunk) => {
          if (!streamingMsgAdded) {
            streamingMsgAdded = true;
            setLoading(false);
            setStreamPhase(null);
            setMessages((prev) => [
              ...prev,
              { role: "assistant" as const, content: chunk, isStreaming: true, toolCalls: pendingToolCalls },
            ]);
          } else {
            setMessages((prev) => {
              const updated = [...prev];
              let idx = updated.length - 1;
              while (idx >= 0 && !updated[idx].isStreaming) idx--;
              if (idx >= 0) {
                updated[idx] = { ...updated[idx], content: updated[idx].content + chunk };
              }
              return updated;
            });
          }
        },
        onDone: () => {
          setMessages((prev) => {
            const updated = [...prev];
            let idx = updated.length - 1;
            while (idx >= 0 && !updated[idx].isStreaming) idx--;
            if (idx >= 0) {
              const msg = updated[idx];
              updated[idx] = {
                ...msg,
                isStreaming: false,
                toolCalls: pendingToolCalls && pendingToolCalls.length > 0 ? pendingToolCalls : undefined,
              };
              if (voiceInitiatedRef.current) {
                voiceInitiatedRef.current = false;
                playTTS(msg.content, idx);
              } else {
                preGenerateTTS(msg.content, idx);
              }
            }
            return updated;
          });
          setLoading(false);
          setStreamPhase(null);
        },
      });
    } catch (err) {
      console.error("chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Error: ${err instanceof Error ? err.message : "Unknown error"}. Make sure the backend and MCP server are running.`,
        },
      ]);
      voiceInitiatedRef.current = false;
      setLoading(false);
      setStreamPhase(null);
    }
  }, [input, loading, messages, playTTS, preGenerateTTS]);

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

  const openSidebar = (messageIndex: number) => {
    setSidebarMessageIndex(messageIndex);
    setSidebarOpen(true);
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  const selectedMessage = sidebarMessageIndex !== null ? messages[sidebarMessageIndex] : null;

  return (
    <div className="flex h-[calc(100vh-8rem)]" style={{ fontFamily: '"Google Sans Flex", sans-serif', fontOpticalSizing: 'auto', fontStyle: 'normal' }}>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto w-full">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-6">
              {messages.map((msg, i) => (
              <div key={i} className="group">
                <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${msg.role === "user"
                      ? "bg-[var(--primary)] text-white"
                      : "bg-transparent text-[var(--foreground)]"
                      }`}
                  >
                    {msg.role === "assistant" && (
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-lg font-semibold text-[var(--accent)]" style={{ fontWeight: 600 }}>DerivAI</span>
                        {i > 0 && (
                          <button
                            onClick={() => playingIndex === i ? stopTTS() : playTTS(msg.content, i)}
                            disabled={ttsLoadingIndex !== null}
                            className={`${ttsLoadingIndex === i || playingIndex === i ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity rounded-full p-1 hover:bg-[var(--background-secondary)] disabled:opacity-50`}
                            title={ttsLoadingIndex === i ? "Generating speech..." : playingIndex === i ? "Stop" : "Play as speech"}
                          >
                            {ttsLoadingIndex === i ? (
                              <Loader2 size={14} className="text-[var(--primary)] animate-spin" />
                            ) : playingIndex === i ? (
                              <VolumeX size={14} className="text-[var(--primary)]" />
                            ) : (
                              <Volume2 size={14} className="text-[var(--text-muted)]" />
                            )}
                          </button>
                        )}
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
                          {stripSummaryFlow(msg.content)}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    )}
                    
                    {msg.role === "assistant" && i > 0 && msg.toolCalls?.length && (
                      <button
                        onClick={() => openSidebar(i)}
                        className="mt-2 text-xs text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        View {msg.toolCalls.length} tool{msg.toolCalls.length > 1 ? 's' : ''} →
                      </button>
                    )}
                  </div>
                </div>

              </div>
            ))}

            {loading && <LoadingIndicator streamPhase={streamPhase} />}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="w-full p-4">
          <div className="mx-auto w-full max-w-3xl space-y-4">
            <div className="rounded-[28px] bg-[var(--card)] border border-[var(--card-border)] p-2 shadow-sm transition-all focus-within:ring-1 focus-within:ring-[var(--primary)]">
              {voiceStatus && (
                <div className="mb-2 text-xs text-[var(--primary)] animate-pulse text-center">
                  {voiceStatus}
                </div>
              )}
              <div className="flex items-center gap-2 pl-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder={`Try: "What's the price of AAPL?" or "Get news sentiment for NVDA"`}
                  className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder:text-[var(--muted)]"
                  style={{ border: 'none', outline: 'none', boxShadow: 'none' }}
                />
                
                <div className="flex items-center gap-1 pr-1">
                  <button
                    onClick={handleMicClick}
                    disabled={loading}
                    className={`rounded-full p-2.5 transition-all flex items-center justify-center ${
                      isRecording
                        ? "bg-[var(--primary)] text-white animate-pulse"
                        : "text-[var(--text-muted)] hover:bg-[var(--background-secondary)] hover:text-white"
                    } disabled:opacity-50`}
                    title={isRecording ? "Stop recording" : "Start recording"}
                  >
                    {isRecording ? <Square size={18} /> : <Mic size={18} />}
                  </button>
                  
                  <button
                    onClick={() => handleSend()}
                    disabled={loading || !input.trim()}
                    className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
                  >
                    Send
                  </button>
                  
                  <button
                    onClick={clearChat}
                    disabled={messages.length <= 1}
                    className="rounded-full px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-400 transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    title="Clear chat"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
            
            <div className="text-center text-[11px] text-[var(--muted)]" style={{ fontWeight: 300, letterSpacing: '0.02em' }}>
              DYOR · Not financial advice
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar */}
      <div
        className={`transition-all duration-300 ease-in-out border-l border-[var(--card-border)] bg-[var(--background)] ${
          sidebarOpen ? 'w-96' : 'w-0'
        } overflow-hidden flex flex-col`}
      >
        {sidebarOpen && selectedMessage && (
          <>
            <div className="flex items-center justify-between p-4 border-b border-[var(--card-border)]">
              <h3 className="text-sm font-semibold text-[var(--foreground)]">Message Details</h3>
              <button
                onClick={closeSidebar}
                className="text-[var(--muted)] hover:text-[var(--foreground)] transition"
                title="Close sidebar"
              >
                ✕
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {selectedMessage.toolCalls && selectedMessage.toolCalls.length > 0 ? (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--muted)] mb-3">
                    Tools Used ({selectedMessage.toolCalls.length})
                  </div>
                  <div className="space-y-2">
                    {selectedMessage.toolCalls.map((tc, j) => (
                      <ToolCallCard key={j} tc={tc} index={j} />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[var(--muted)] italic">
                  No tools were used for this message.
                </div>
              )}
            </div>
          </>
        )}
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
