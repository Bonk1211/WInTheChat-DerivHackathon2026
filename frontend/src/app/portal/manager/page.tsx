"use client";

import { useState } from "react";
import EventFeed from "@/components/manager/EventFeed";
import GenerationSettings from "@/components/manager/GenerationSettings";
import LivePreview from "@/components/manager/LivePreview";
import PersonaSelector from "@/components/manager/PersonaSelector";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAnalysis } from "@/hooks/useAnalysis";
import { generateImage } from "@/lib/api";

// Draft interface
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

// Hardcoded draft matching the design screenshot
const HARDCODED_DRAFT: Draft = {
  id: "demo-draft-1",
  ticker: "NVDA",
  platform: "x",
  persona: "buffett",
  content: `🚀 #NVDA is crushing it again! The AI revolution is here to stay.
Revenue is up 206% YoY. The data center demand is absolutely parabolic. If you were waiting for a pullback, the market has other plans. 📈
Is this the top or just the beginning? Let us know below! 👇
#StockMarket #Trading #AI #Earnings`,
  status: "pending",
  event_summary: "Q3 Earnings Beat",
  correlation_score: 0.95,
};

// Mock API function for demo
const mockUpdateDraft = async (id: string, updates: any) => {
  await new Promise(resolve => setTimeout(resolve, 600));
  return true;
};

export default function ManagerPortal() {
  const [ticker, setTicker] = useState("NVDA");
  const [persona, setPersona] = useState("buffett");

  // Draft state
  const [drafts, setDrafts] = useState<Draft[]>([HARDCODED_DRAFT]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  // Generation settings state
  const [repromptMode, setRepromptMode] = useState<"caption" | "poster">("poster");
  const [selectedStyle, setSelectedStyle] = useState("Modern Flat Vector");
  const [repromptText, setRepromptText] = useState("");
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Use connected state for the status indicator
  const { events, connected } = useWebSocket();
  const { runAnalysis, runEventTrigger, loading: analysisLoading, error: analysisError } = useAnalysis();

  // Get pending drafts and current draft
  const pendingDrafts = drafts.filter((d) => d.status === "pending" && !completedIds.has(d.id));
  const currentDraft = pendingDrafts[0] || null;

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
        await mockUpdateDraft(currentDraft.id, { reprompt: repromptText });
        setDrafts(prev => prev.map(d =>
          d.id === currentDraft.id
            ? { ...d, content: "Updated content based on: " + repromptText }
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

  const handleApprove = async () => {
    if (!currentDraft) return;
    setActionLoading(true);
    try {
      await mockUpdateDraft(currentDraft.id, { status: "approved" });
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
      await mockUpdateDraft(currentDraft.id, { status: "declined" });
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 shadow-[var(--shadow-s)]">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-medium text-[var(--foreground)]">Content Manager</h1>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--success)]/10 border border-[var(--success)]/20">
            <span
              className={`w-2 h-2 rounded-full ${connected ? "bg-[var(--success)] animate-pulse-glow" : "bg-[var(--danger)]"
                }`}
            />
            <span className={`text-xs font-medium ${connected ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
              {connected ? "Live" : "Disconnected"}
            </span>
          </div>

          <button
            onClick={handleRunAnalysis}
            disabled={analysisLoading}
            className="ml-2 px-3 py-1.5 text-xs font-medium bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {analysisLoading ? (
              <>
                <span className="animate-spin">⟳</span> Fetching...
              </>
            ) : (
              <>
                <span>⚡</span> Fetch Event
              </>
            )}
          </button>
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
          <EventFeed events={events} />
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
            onGenerateImage={handleGenerateImage}
            onApprove={handleApprove}
            onDecline={handleDecline}
            actionLoading={actionLoading}
          />
        </div>

        {/* Right: Live Preview */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <LivePreview
            draft={currentDraft}
            loading={false}
          />
        </div>
      </div>
    </div>
  );
}
