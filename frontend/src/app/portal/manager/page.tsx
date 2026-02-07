"use client";

import { useState, useEffect, useCallback } from "react";
import EventFeed from "@/components/manager/EventFeed";
import GenerationSettings from "@/components/manager/GenerationSettings";
import LivePreview from "@/components/manager/LivePreview";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";
import { generateCaption, generateImage, getEvents, getEventDetail, updateContentDraft } from "@/lib/api";
import { Zap, Loader2, Wifi, WifiOff } from "lucide-react";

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
}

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
  const [persona, setPersona] = useState("buffett");

  // Draft state — starts empty, populated by real events
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  // Past events from API
  const [pastEvents, setPastEvents] = useState<Array<Record<string, any>>>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventsLoading, setEventsLoading] = useState(true);

  // Generation settings state
  const [repromptMode, setRepromptMode] = useState<"caption" | "poster">("poster");
  const [selectedStyle, setSelectedStyle] = useState("Modern Flat Vector");
  const [repromptText, setRepromptText] = useState("");
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Use connected state for the status indicator
  const { events, connected } = useWebSocket();
  const { runAnalysis, runEventTrigger, loading: analysisLoading, error: analysisError } = useAnalysis();

  // Fetch past events on mount
  const fetchEvents = useCallback(async () => {
    setEventsLoading(true);
    try {
      const { events: fetchedEvents } = await getEvents({ limit: 20 });
      setPastEvents(fetchedEvents);
    } catch {
      // Silently fail — empty feed is fine
    } finally {
      setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // When an event is selected, load its drafts
  const handleEventSelect = useCallback(async (eventId: string) => {
    setSelectedEventId(eventId);
    try {
      const detail = await getEventDetail(eventId);
      if (detail.content_drafts?.length > 0) {
        const loaded = detail.content_drafts.map((d: any, idx: number) => {
          return {
            id: d.id || `event-draft-${idx}`,
            ticker: d.ticker || (detail.event as any)?.ticker || '',
            platform: d.platform || 'x',
            persona: d.persona || 'buffett',
            content: parseContentText(d.content),
            status: d.status || 'pending',
            event_summary: d.event_summary || '',
            correlation_score: d.correlation_score || 0,
          };
        });
        setDrafts(loaded);
        setCompletedIds(new Set());
      }
    } catch {
      // Event detail fetch failed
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
        const response = await updateContentDraft(currentDraft.id, { reprompt: repromptText, persona });
        const rawContent = (response as any).draft?.content;
        const newContent = rawContent ? parseContentText(rawContent) : currentDraft.content;
        setDrafts(prev => prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, content: newContent }
            : d
        ));
        setRepromptText("");
      } else {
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
              ? { ...d, imageUrl: response.image_url }
              : d
          )
        );
        setRepromptText("");
        setIsGeneratingImage(false);
      }
    } catch {
      setIsGeneratingImage(false);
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
            ? { ...d, imageUrl: response.image_url }
            : d
        )
      );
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

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          {/* Action buttons removed as requested */}
        </div>
      </div>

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
            repromptMode={repromptMode}
            setRepromptMode={setRepromptMode}
            selectedStyle={selectedStyle}
            setSelectedStyle={setSelectedStyle}
            repromptText={repromptText}
            setRepromptText={setRepromptText}
            onReprompt={handleReprompt}
            onGenerateCaption={handleGenerateCaption}
            onGenerateImage={handleGenerateImage}
            onContentChange={handleContentChange}
            onApprove={handleApprove}
            onDecline={handleDecline}
            actionLoading={actionLoading}
            persona={persona}
            onPersonaChange={setPersona}
          />
        </div>

        {/* Right: Live Preview */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <LivePreview
            draft={currentDraft}
            hashtags={[]}
            loading={false}
          />
        </div>
      </div>
    </div>
  );
}
