"use client";

import { useState, useEffect, useCallback } from "react";
import EventFeed from "@/components/manager/EventFeed";
import GenerationSettings from "@/components/manager/GenerationSettings";
import LivePreview from "@/components/manager/LivePreview";
import StatusCard from "@/components/manager/StatusCard";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";
import { generateCaption, generateCaptionStream, generateImage, generateVideo, getEvents, getEventDetail, updateContentDraft } from "@/lib/api";
import { useLinkedIn } from "@/hooks/useLinkedIn";
import {
  GeneratedMediaItem,
  loadGeneratedMedia,
  addGeneratedMedia,
  removeGeneratedMedia,
} from "@/components/manager/PreviouslyGenerated";
import { Zap, Loader2, Wifi, WifiOff } from "lucide-react";
import { getActiveUserName } from "@/lib/user";
import { AVATAR_STORAGE_KEY } from "@/components/manager/AvatarDropper";
import { saveDraftMedia, loadDraftMedia } from "@/lib/mediaStore";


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
  const [persona, setPersona] = useState("calm_analyst");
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
  const [generationLogs, setGenerationLogs] = useState<string[]>([]);
  const [avatarImage, setAvatarImage] = useState<string | null>(null);

  // Load gallery + avatar from localStorage on mount
  useEffect(() => {
    setGeneratedMedia(loadGeneratedMedia());
    const storedAvatar = localStorage.getItem(AVATAR_STORAGE_KEY);
    if (storedAvatar) setAvatarImage(storedAvatar);
  }, []);

  // Use connected state for the status indicator
  const { events, connected } = useWebSocket();
  const linkedIn = useLinkedIn();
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
  const handleEventSelect = useCallback(async (eventId: string) => {
    setSelectedEventId(eventId);
    const demoDraft = DEMO_DRAFTS_BY_EVENT[eventId];
    if (demoDraft) {
      // Restore any previously generated media from IndexedDB
      const saved = await loadDraftMedia(demoDraft.id);
      const restored = saved
        ? { ...demoDraft, imageUrl: saved.imageUrl, videoUrl: saved.videoUrl }
        : demoDraft;
      setDrafts([restored]);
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

        setGenerationLogs([]);
        await generateCaptionStream(
          {
            prompt: rewritePrompt,
            persona,
            platform: currentDraft.platform,
            ticker: currentDraft.ticker,
          },
          (step) => setGenerationLogs((prev) => [...prev, step]),
          (result) => {
            const newContent = result.content || currentDraft.content;
            setDrafts(prev => prev.map(d =>
              d.id === currentDraft.id
                ? { ...d, content: newContent }
                : d
            ));
            setRepromptText("");
          },
          (error) => console.error("Reprompt failed", error)
        );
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
        saveDraftMedia(currentDraft.id, { imageUrl: response.image_url });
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
          manual_prompt: repromptText,
          avatar_image: avatarImage || undefined,
        });
        setDrafts(prev =>
          prev.map(d =>
            d.id === currentDraft.id
              ? { ...d, videoUrl: response.video_url, imageUrl: undefined }
              : d
          )
        );
        saveDraftMedia(currentDraft.id, { videoUrl: response.video_url });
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
      saveDraftMedia(currentDraft.id, { imageUrl: response.image_url });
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
    setGenerationLogs([]);
    try {
      await generateCaptionStream(
        {
          prompt: repromptText,
          persona,
          platform: "x",
          ticker,
        },
        (step) => setGenerationLogs((prev) => [...prev, step]),
        (result) => {
          const newDraft: Draft = {
            id: `generated-${Date.now()}`,
            ticker,
            platform: "x",
            persona,
            content: result.content,
            status: "pending",
          };
          setDrafts(prev => [newDraft, ...prev]);
          setCompletedIds(new Set());
          setRepromptText("");
          setActionLoading(false);
        },
        (error) => {
          console.error("Caption generation failed", error);
          setActionLoading(false);
        }
      );
    } catch (error) {
      console.error("Caption generation failed", error);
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
        avatar_image: avatarImage || undefined,
      });
      setDrafts(prev =>
        prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, videoUrl: response.video_url, imageUrl: undefined }
            : d
        )
      );
      saveDraftMedia(currentDraft.id, { videoUrl: response.video_url });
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
      saveDraftMedia(currentDraft.id, { imageUrl: item.url });
    } else {
      setDrafts(prev =>
        prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, videoUrl: item.url, imageUrl: undefined }
            : d
        )
      );
      saveDraftMedia(currentDraft.id, { videoUrl: item.url });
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
      const res = await linkedIn.postToLinkedIn(currentDraft.content, currentDraft.imageUrl);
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
    <div className="space-y-6 flex flex-col">
      {/* Top controls */}
      <div className="flex items-center justify-between rounded-xl bg-[var(--card)] border border-[var(--card-border)] px-8 py-5 shadow-sm">
        {/* ... (unchanged) */}
        {/* Left: Title & Status */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-[var(--foreground)] leading-none">Content Manager</h1>
              <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">AI-powered asset generation suite</p>
            </div>
          </div>

          <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors border border-[var(--card-border)] ${connected
            ? "text-emerald-500"
            : "text-red-500"
            }`}>
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{connected ? "System Online" : "Offline"}</span>
          </div>


        </div>

        {/* Right: Post Actions - REMOVED (moved to LivePreview) */}
        <div className="hidden"></div>
      </div>

      {linkedinResult && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-sm font-medium border border-[var(--card-border)] ${linkedinResult.type === "success"
            ? "text-emerald-500 bg-emerald-500/10"
            : "text-red-500 bg-red-500/10"
            }`}
        >
          <span>{linkedinResult.message}</span>
          <button
            onClick={() => setLinkedinResult(null)}
            className="ml-4 text-xs opacity-70 hover:opacity-100 transition-opacity uppercase font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {analysisError && (
        <div className="rounded-xl p-4 text-sm text-[var(--danger)] bg-red-500/10 border border-[var(--card-border)] font-medium">
          {analysisError}
        </div>
      )}

      {/* Main content: Vertical layout */}
      <div className="flex flex-col gap-6 flex-1">
        {/* Top: Status Cards (replaces Event Feed) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatusCard
            ticker="NVDA"
            name="NVIDIA CORP"
            changePct={-18.4}
            timeframe="3h"
            status="Price Drop Alert"
            isPositive={false}
            selected={selectedEventId === "evt-001"}
            onSelect={() => handleEventSelect("evt-001")}
          />
          <StatusCard
            ticker="AAPL"
            name="APPLE INC"
            changePct={1.5}
            timeframe="1d"
            status="Earnings Beat"
            isPositive={true}
            selected={selectedEventId === "evt-002"}
            onSelect={() => handleEventSelect("evt-002")}
          />
          <StatusCard
            ticker="TSLA"
            name="TESLA INC"
            changePct={-7.3}
            timeframe="2h"
            status="Volatile"
            isPositive={false}
            selected={selectedEventId === "evt-003"}
            onSelect={() => handleEventSelect("evt-003")}
          />
        </div>

        {/* Bottom: Generation Settings & Live Preview (50/50 split) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
          {/* Left: Generation Settings */}
          <div className="flex flex-col min-h-0">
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
              generationLogs={generationLogs}
              avatarImage={avatarImage}
              onAvatarChange={setAvatarImage}
            />
          </div>

          {/* Right: Live Preview */}
          <div className="flex flex-col min-h-0">
            <LivePreview
              draft={currentDraft}
              hashtags={[]}
              loading={false}
              userName={userName}
              userHandle={`@${userName.toLowerCase().replace(/\s+/g, "")}`}
              onPostTwitter={() => {
                // Mock Twitter post for now
                setLinkedinResult({ type: "success", message: "Posted to X successfully!" });
                setTimeout(() => setLinkedinResult(null), 3000);
              }}
              onPostLinkedIn={handlePostLinkedIn}
              isPosting={linkedinPosting}
              isGeneratingImage={isGeneratingImage}
              isGeneratingVideo={isGeneratingVideo}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
