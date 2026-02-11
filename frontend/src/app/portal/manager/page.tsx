"use client";

import { useState, useEffect, useCallback } from "react";
import EventFeed from "@/components/manager/EventFeed";
import GenerationSettings from "@/components/manager/GenerationSettings";
import LivePreview from "@/components/manager/LivePreview";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";
import { generateCaption, generateImage, generateVideo, getEvents, getEventDetail, updateContentDraft, postToLinkedIn } from "@/lib/api";
import {
  GeneratedMediaItem,
  loadGeneratedMedia,
  addGeneratedMedia,
  removeGeneratedMedia,
} from "@/components/manager/PreviouslyGenerated";
import { Zap, Loader2, Wifi, WifiOff } from "lucide-react";
import { getActiveUserName } from "@/lib/user";

interface Draft {
  id: string;
  ticker: string;
  platform: string;
  persona: string;
  content: string;
  status: string;
  event_summary?: string;
  correlation_score?: number;
  imageUrl?: string;
  videoUrl?: string;
}

// ── DEMO HACK: Hardcoded newsletter events for hackathon demo ──────────────
// Same data as DEMO_NEWSLETTER in backend/app/routers/users.py
// TODO: remove this and restore real DB connections after demo
const DEMO_NEWSLETTER_EVENTS = [
  {
    id: "evt-001",
    ticker: "NVDA",
    headline: "DeepSeek Disruption Triggers NVIDIA Flash Crash",
    summary:
      "NVIDIA dropped 18.4% as Chinese AI startup DeepSeek demonstrated competitive AI training at a fraction of the cost, challenging the GPU demand narrative that has driven NVIDIA's valuation to record highs. The sell-off was broad-based across semiconductor stocks, but NVIDIA bore the brunt as the market reassessed the premium placed on GPU monopoly for AI training workloads. Analysts from Goldman Sachs and Morgan Stanley noted this represents the first credible challenge to NVIDIA's AI dominance, with DeepSeek's R1 model achieving GPT-4 level performance using significantly fewer H100 chips.",
    correlation_score: 0.87,
    change_pct: -18.42,
    timeframe: "3h",
    event_type: "price_drop",
    timestamp: "2026-02-08T01:00:00Z",
    sentiment: "negative",
  },
  {
    id: "evt-002",
    ticker: "AAPL",
    headline: "Apple Beats Q1 Expectations on iPhone 16 Strength",
    summary:
      "Apple reported record $124B quarterly revenue, exceeding analyst estimates by 5%, driven primarily by iPhone 16 sales that reached 82 million units—up 8% year-over-year despite a saturated smartphone market. The Services segment hit an all-time high of $23.1B, growing 15% and now representing nearly 20% of total revenue, validating Apple's strategic pivot toward recurring revenue streams.",
    correlation_score: 0.72,
    change_pct: 1.47,
    timeframe: "1d",
    event_type: "earnings_beat",
    timestamp: "2026-02-08T01:00:00Z",
    sentiment: "positive",
  },
  {
    id: "evt-003",
    ticker: "TSLA",
    headline: "Tesla Deliveries Miss Estimates Amid Competition Concerns",
    summary:
      "Tesla delivered 495K vehicles in Q4, falling short of the 510K analyst consensus and marking the first time Chinese EV maker BYD has overtaken Tesla in quarterly global EV sales with 526K deliveries. Analysts from J.P. Morgan downgraded Tesla to 'neutral', citing margin pressure from the ongoing price war.",
    correlation_score: 0.65,
    change_pct: -7.3,
    timeframe: "2h",
    event_type: "price_drop",
    timestamp: "2026-02-08T01:00:00Z",
    sentiment: "negative",
  },
];

/** Format a newsletter event into social-media-style draft content (price action + market cause only). */
function formatDraftContent(evt: (typeof DEMO_NEWSLETTER_EVENTS)[number]): string {
  const arrow = evt.change_pct >= 0 ? "📈" : "📉";
  const sign = evt.change_pct >= 0 ? "+" : "";
  const sentimentEmoji = evt.change_pct >= 0 ? "🟢" : "🔴";
  const tagMap: Record<string, string[]> = {
    NVDA: ["NVDA", "AI", "Semiconductors"],
    AAPL: ["AAPL", "Earnings", "iPhone"],
    TSLA: ["TSLA", "EV", "Tesla"],
  };
  const tags = (tagMap[evt.ticker] || [evt.ticker]).map((t) => `#${t}`).join(" ");

  return [
    `${arrow} $${evt.ticker} ${sign}${evt.change_pct}% in ${evt.timeframe} ${sentimentEmoji}`,
    "",
    `🗞️ ${evt.headline}`,
    "",
    `💡 ${evt.summary}`,
    "",
    `🔗 ${tags}`,
  ].join("\n");
}

/** Map newsletter events to the shape EventFeed expects for pastEvents. */
const DEMO_PAST_EVENTS = DEMO_NEWSLETTER_EVENTS.map((evt) => ({
  id: evt.id,
  ticker: evt.ticker,
  event_type: evt.event_type,
  change_pct: evt.change_pct,
  timeframe: evt.timeframe,
  status: "completed",
  created_at: evt.timestamp,
}));

/** Pre-built drafts keyed by event id. */
const DEMO_DRAFTS_BY_EVENT: Record<string, Draft> = Object.fromEntries(
  DEMO_NEWSLETTER_EVENTS.map((evt) => [
    evt.id,
    {
      id: `demo-draft-${evt.id}`,
      ticker: evt.ticker,
      platform: "x",
      persona: "buffett",
      content: formatDraftContent(evt),
      status: "pending",
      event_summary: evt.headline,
      correlation_score: evt.correlation_score,
    },
  ])
);
// ── END DEMO HACK ──────────────────────────────────────────────────────────

/** Extract clean post text from raw content that may be JSON or markdown-wrapped. */
function parseContentText(raw: unknown): string {
  let text = '';
  if (typeof raw === 'string') {
    text = raw;
  } else if (typeof raw === 'object' && raw !== null) {
    const obj = raw as Record<string, unknown>;
    text = String(obj.x_post || obj.linkedin_post || obj.content || JSON.stringify(obj));
  } else {
    return '';
  }
  // Strip markdown code fences
  text = text.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
  // Try JSON parse
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === 'object' && parsed !== null) {
      return String(parsed.x_post || parsed.linkedin_post || parsed.content || text).trim();
    }
  } catch {
    // Not JSON, use as-is
  }
  return text;
}

export default function ManagerPortal() {
  const [ticker, setTicker] = useState("NVDA");
  const [persona, setPersona] = useState("neutral");
  const userName = getActiveUserName() || "WInTheChat";

  // Draft state — starts empty, populated by real events
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  // Past events from API
  const [pastEvents, setPastEvents] = useState<Array<Record<string, any>>>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventsLoading, setEventsLoading] = useState(true);

  // Generation settings state
  const [repromptMode, setRepromptMode] = useState<"caption" | "poster" | "video">("poster");
  const [selectedStyle, setSelectedStyle] = useState("Modern Flat Vector");
  const [repromptText, setRepromptText] = useState("");
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [generatedMedia, setGeneratedMedia] = useState<GeneratedMediaItem[]>([]);
  const [linkedinPosting, setLinkedinPosting] = useState(false);
  const [linkedinResult, setLinkedinResult] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Load gallery from localStorage on mount
  useEffect(() => {
    setGeneratedMedia(loadGeneratedMedia());
  }, []);

  // Use connected state for the status indicator
  const { events, connected } = useWebSocket();
  const { runAnalysis, runEventTrigger, loading: analysisLoading, error: analysisError } = useAnalysis();

  // Fetch past events on mount
  // ── DEMO HACK: use hardcoded newsletter events instead of DB ──
  // TODO: restore after demo
  // const fetchEvents = useCallback(async () => {
  //   setEventsLoading(true);
  //   try {
  //     const { events: fetchedEvents } = await getEvents({ limit: 20 });
  //     setPastEvents(fetchedEvents);
  //   } catch {
  //     // Silently fail — empty feed is fine
  //   } finally {
  //     setEventsLoading(false);
  //   }
  // }, []);
  const fetchEvents = useCallback(() => {
    setPastEvents(DEMO_PAST_EVENTS);
    setEventsLoading(false);
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // When an event is selected, load its drafts
  // ── DEMO HACK: use hardcoded drafts instead of API ──
  // TODO: restore after demo
  // const handleEventSelect = useCallback(async (eventId: string) => {
  //   setSelectedEventId(eventId);
  //   try {
  //     const detail = await getEventDetail(eventId);
  //     if (detail.content_drafts?.length > 0) {
  //       const loaded = detail.content_drafts.map((d: any, idx: number) => {
  //         return {
  //           id: d.id || `event-draft-${idx}`,
  //           ticker: d.ticker || (detail.event as any)?.ticker || '',
  //           platform: d.platform || 'x',
  //           persona: d.persona || 'buffett',
  //           content: parseContentText(d.content),
  //           status: d.status || 'pending',
  //           event_summary: d.event_summary || '',
  //           correlation_score: d.correlation_score || 0,
  //         };
  //       });
  //       setDrafts(loaded);
  //       setCompletedIds(new Set());
  //     }
  //   } catch {
  //     // Event detail fetch failed
  //   }
  // }, []);
  const handleEventSelect = useCallback((eventId: string) => {
    setSelectedEventId(eventId);
    const demoDraft = DEMO_DRAFTS_BY_EVENT[eventId];
    if (demoDraft) {
      setDrafts([demoDraft]);
      setCompletedIds(new Set());
    }
  }, []);

  // Get pending drafts and current draft
  const pendingDrafts = drafts.filter((d) => d.status === "pending" && !completedIds.has(d.id));
  const currentDraft = pendingDrafts[0] || null;

  // Auto-update drafts when analysis completes with new content via WebSocket
  useEffect(() => {
    const latestEvent = events[events.length - 1];
    if (latestEvent?.event_type === 'analysis_complete' && latestEvent.data?.content_drafts) {
      const newDrafts = (latestEvent.data.content_drafts as any[]).map((draft, idx) => {
        return {
          id: draft.id || `ws-draft-${Date.now()}-${idx}`,
          ticker: draft.ticker || latestEvent.data.ticker,
          platform: draft.platform || 'x',
          persona: draft.persona || 'buffett',
          content: parseContentText(draft.content),
          status: draft.status || 'pending',
          event_summary: draft.event_summary || `${latestEvent.data.ticker} ${Number(latestEvent.data.change_pct) > 0 ? '+' : ''}${Number(latestEvent.data.change_pct)?.toFixed(1)}%`,
          correlation_score: draft.correlation_score || (latestEvent.data.correlation as any)?.correlation_score || 0,
          hashtags: draft.hashtags || ["StockMarket", "Trading", "AI", "Earnings"],
        };
      });
      if (newDrafts.length > 0) {
        setDrafts(prev => [...newDrafts, ...prev]);
        setCompletedIds(new Set());
      }
      // Refresh past events to include the newly completed event
      fetchEvents();
    }
  }, [events, fetchEvents]);

  const handleRunAnalysis = async () => {
    try {
      await runEventTrigger({
        ticker: "AAPL",
        event_type: "price_spike",
        change_pct: 12.3,
        timeframe: "2h"
      }, "demo-user", "buffett");
    } catch {
      // Error handled by hook
    }
  };

  const handleReprompt = async () => {
    if (!currentDraft || !repromptText.trim()) return;
    setActionLoading(true);
    try {
      if (repromptMode === "caption") {
        // ── DEMO HACK: use generateCaption instead of updateContentDraft ──
        // updateContentDraft requires a real Supabase draft ID which demo mocks don't have
        // TODO: restore after demo
        // const response = await updateContentDraft(currentDraft.id, { reprompt: repromptText, persona });
        // const rawContent = (response as any).draft?.content;
        // const newContent = rawContent ? parseContentText(rawContent) : currentDraft.content;
        const rewritePrompt = `Rewrite the following social media post about ${currentDraft.ticker}.\n\nOriginal post:\n${currentDraft.content}\n\nInstructions: ${repromptText}\n\nOutput ONLY the final post text.`;
        const response = await generateCaption({
          prompt: rewritePrompt,
          persona,
          platform: currentDraft.platform,
          ticker: currentDraft.ticker,
        });
        const newContent = response.content || currentDraft.content;
        // ── END DEMO HACK ──
        setDrafts(prev => prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, content: newContent }
            : d
        ));
        setRepromptText("");
      } else if (repromptMode === "poster") {
        setIsGeneratingImage(true);
        const response = await generateImage({
          ticker: currentDraft.ticker,
          content: currentDraft.content,
          platform: currentDraft.platform,
          style: selectedStyle,
          manual_prompt: repromptText
        });
        setDrafts(prev =>
          prev.map(d =>
            d.id === currentDraft.id
              ? { ...d, imageUrl: response.image_url, videoUrl: undefined }
              : d
          )
        );
        saveToGallery("image", response.image_url, repromptText);
        setRepromptText("");
        setIsGeneratingImage(false);
      } else {
        // Video mode
        setIsGeneratingVideo(true);
        const response = await generateVideo({
          ticker: currentDraft.ticker,
          content: currentDraft.content,
          platform: currentDraft.platform,
          style: selectedStyle,
          manual_prompt: repromptText
        });
        setDrafts(prev =>
          prev.map(d =>
            d.id === currentDraft.id
              ? { ...d, videoUrl: response.video_url, imageUrl: undefined }
              : d
          )
        );
        saveToGallery("video", response.video_url, repromptText);
        setRepromptText("");
        setIsGeneratingVideo(false);
      }
    } catch {
      setIsGeneratingImage(false);
      setIsGeneratingVideo(false);
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!currentDraft) return;
    setIsGeneratingImage(true);
    try {
      const response = await generateImage({
        ticker: currentDraft.ticker,
        content: currentDraft.content,
        platform: currentDraft.platform,
        style: selectedStyle,
      });
      setDrafts(prev =>
        prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, imageUrl: response.image_url, videoUrl: undefined }
            : d
        )
      );
      saveToGallery("image", response.image_url);
    } catch (error) {
      console.error("Image generation failed", error);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleGenerateCaption = async () => {
    if (!repromptText.trim()) return;
    setActionLoading(true);
    try {
      const response = await generateCaption({
        prompt: repromptText,
        persona,
        platform: "x",
        ticker,
      });
      const newDraft: Draft = {
        id: `generated-${Date.now()}`,
        ticker,
        platform: "x",
        persona,
        content: response.content,
        status: "pending",
      };
      setDrafts(prev => [newDraft, ...prev]);
      setCompletedIds(new Set());
      setRepromptText("");
    } catch (error) {
      console.error("Caption generation failed", error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!currentDraft) return;
    setIsGeneratingVideo(true);
    try {
      const response = await generateVideo({
        ticker: currentDraft.ticker,
        content: currentDraft.content,
        platform: currentDraft.platform,
        style: selectedStyle,
      });
      setDrafts(prev =>
        prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, videoUrl: response.video_url, imageUrl: undefined }
            : d
        )
      );
      saveToGallery("video", response.video_url);
    } catch (error) {
      console.error("Video generation failed", error);
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  // Gallery helpers
  const saveToGallery = (type: "image" | "video", url: string, prompt?: string) => {
    const item: GeneratedMediaItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      url,
      style: selectedStyle,
      prompt,
      ticker: currentDraft?.ticker,
      createdAt: new Date().toISOString(),
    };
    const updated = addGeneratedMedia(item);
    setGeneratedMedia(updated);
  };

  const handleSelectFromGallery = (item: GeneratedMediaItem) => {
    if (!currentDraft) return;
    if (item.type === "image") {
      setDrafts(prev =>
        prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, imageUrl: item.url, videoUrl: undefined }
            : d
        )
      );
    } else {
      setDrafts(prev =>
        prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, videoUrl: item.url, imageUrl: undefined }
            : d
        )
      );
    }
  };

  const handleDeleteFromGallery = (id: string) => {
    const updated = removeGeneratedMedia(id);
    setGeneratedMedia(updated);
  };

  const handleContentChange = (content: string) => {
    if (!currentDraft) return;
    setDrafts(prev =>
      prev.map(d => d.id === currentDraft.id ? { ...d, content } : d)
    );
  };

  const handleApprove = async () => {
    if (!currentDraft) return;
    setActionLoading(true);
    try {
      await updateContentDraft(currentDraft.id, { status: "approved" });
      setCompletedIds(prev => new Set(prev).add(currentDraft.id));
    } catch {
      // silently fail
    } finally {
      setActionLoading(false);
    }
  };

  const handleDecline = async () => {
    if (!currentDraft) return;
    setActionLoading(true);
    try {
      await updateContentDraft(currentDraft.id, { status: "declined" });
      setCompletedIds(prev => new Set(prev).add(currentDraft.id));
    } catch {
      // silently fail
    } finally {
      setActionLoading(false);
    }
  };

  const handlePostLinkedIn = async () => {
    if (!currentDraft) return;
    setLinkedinPosting(true);
    setLinkedinResult(null);
    try {
      const res = await postToLinkedIn(currentDraft.content, currentDraft.imageUrl);
      if (res.success) {
        setLinkedinResult({ type: "success", message: "Posted to LinkedIn successfully!" });
      } else {
        setLinkedinResult({ type: "error", message: res.message || "Failed to post to LinkedIn" });
      }
    } catch (e) {
      setLinkedinResult({ type: "error", message: e instanceof Error ? e.message : "Failed to post to LinkedIn" });
    } finally {
      setLinkedinPosting(false);
    }
  };

  return (
    <div className="space-y-4 h-[calc(100vh-8rem)]">
      {/* Top controls */}
      <div className="flex items-center justify-between rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-6 py-4 shadow-[var(--shadow-s)]">

        {/* Left: Title & Status */}
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Content Manager</h1>

          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${connected
            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
            : "bg-red-500/10 text-red-600 border-red-500/20"
            }`}>
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{connected ? "Live" : "Offline"}</span>
          </div>
        </div>

        {/* Right: Post Actions */}
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--card-border)] bg-[var(--background)] hover:bg-[var(--background-secondary)] text-sm font-medium text-[var(--foreground)] transition-colors">
            Post
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </button>
          <button
            onClick={handlePostLinkedIn}
            disabled={!currentDraft || linkedinPosting}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--card-border)] bg-[var(--background)] hover:bg-[var(--background-secondary)] text-sm font-medium text-[var(--foreground)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {linkedinPosting ? (
              <>
                Posting
                <Loader2 className="w-4 h-4 animate-spin" />
              </>
            ) : (
              <>
                Post
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>

      {linkedinResult && (
        <div
          className={`flex items-center justify-between rounded-lg border p-4 text-sm ${
            linkedinResult.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              : "border-[var(--danger)]/30 bg-[var(--danger)]/10 text-[var(--danger)]"
          }`}
        >
          <span>{linkedinResult.message}</span>
          <button
            onClick={() => setLinkedinResult(null)}
            className="ml-4 text-xs opacity-70 hover:opacity-100 transition-opacity"
          >
            Dismiss
          </button>
        </div>
      )}

      {analysisError && (
        <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger)]/10 p-4 text-sm text-[var(--danger)]">
          {analysisError}
        </div>
      )}

      {/* Main content: 3-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100%-5rem)]">
        {/* Left: Event Feed */}
        <div className="lg:col-span-3 flex flex-col min-h-0">
          <EventFeed
            events={events}
            pastEvents={pastEvents}
            onEventSelect={handleEventSelect}
            selectedEventId={selectedEventId}
            loading={eventsLoading}
          />
        </div>

        {/* Middle: Generation Settings */}
        <div className="lg:col-span-4 flex flex-col min-h-0">
          <GenerationSettings
            draft={currentDraft}
            isGeneratingImage={isGeneratingImage}
            isGeneratingVideo={isGeneratingVideo}
            repromptMode={repromptMode}
            setRepromptMode={setRepromptMode}
            selectedStyle={selectedStyle}
            setSelectedStyle={setSelectedStyle}
            repromptText={repromptText}
            setRepromptText={setRepromptText}
            onReprompt={handleReprompt}
            onGenerateCaption={handleGenerateCaption}
            onGenerateImage={handleGenerateImage}
            onGenerateVideo={handleGenerateVideo}
            onContentChange={handleContentChange}
            onApprove={handleApprove}
            onDecline={handleDecline}
            actionLoading={actionLoading}
            persona={persona}
            onPersonaChange={setPersona}
            generatedMedia={generatedMedia}
            onSelectFromGallery={handleSelectFromGallery}
            onDeleteFromGallery={handleDeleteFromGallery}
          />
        </div>

        {/* Right: Live Preview */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <LivePreview
            draft={currentDraft}
            hashtags={[]}
            loading={false}
            userName={userName}
            userHandle={`@${userName.toLowerCase().replace(/\s+/g, "")}`}
          />
        </div>
      </div>
    </div>
  );
}
