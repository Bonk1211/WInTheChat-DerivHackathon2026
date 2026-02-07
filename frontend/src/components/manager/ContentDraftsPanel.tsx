"use client";

import { useState } from "react";
import CollectedInsights from "./CollectedInsights";
import TwitterDraftPreview from "./TwitterDraftPreview";

// Mock API function for demo
const mockUpdateDraft = async (id: string, updates: any) => {
    await new Promise(resolve => setTimeout(resolve, 600)); // Simulate network delay
    return true;
};

// Mock Nano Banana image generation
const mockGenerateNanoBananaImage = async (prompt: string) => {
    await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate generation time
    // Return a placeholder image URL (in production, this would be the actual generated image)
    return "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&h=400&fit=crop";
};

interface Draft {
    id: string;
    ticker: string;
    platform: string;
    persona: string;
    content: string;
    status: string;
    event_summary?: string;
    correlation_score?: number;
    imageUrl?: string; // AI-generated image URL
}

interface Props {
    drafts: Draft[];
    loading: boolean;
    onUpdated?: () => void;
}

// Mock insights for demo - matches screenshot
const mockInsights = [
    {
        source: "Google News",
        sourceType: "logo" as const,
        sentiment: "Bullish" as const,
        quote: "Nvidia's guidance suggests the AI boom is nowhere near its peak, with demand outstripping supply until at least 2025.",
    },
    {
        source: "Bloomberg",
        sourceType: "badge" as const,
        sentiment: "Positive" as const,
        quote: "Institutional investors are increasing exposure to semiconductor sector following the report.",
    },
];

export default function ContentDraftsPanel({ drafts, loading, onUpdated }: Props) {
    const [viewMode, setViewMode] = useState<"preview" | "source">("preview");
    const [platformFilter, setPlatformFilter] = useState<"x" | "linkedin">("x");
    const [repromptText, setRepromptText] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);
    const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
    const [localDrafts, setLocalDrafts] = useState<Draft[]>(drafts);

    // Sync local drafts when props change
    if (drafts.length > 0 && localDrafts.length === 0) {
        setLocalDrafts(drafts);
    }

    // Filter out completed drafts locally for smooth UI flow
    const pendingDrafts = localDrafts.filter((d) => d.status === "pending" && !completedIds.has(d.id));
    const currentDraft = pendingDrafts[0];

    const handleAction = async (action: "approved" | "declined") => {
        if (!currentDraft) return;
        setActionLoading(true);
        try {
            // Mock API call
            await mockUpdateDraft(currentDraft.id, { status: action });

            // Update local state to hide this draft
            setCompletedIds(prev => new Set(prev).add(currentDraft.id));

            onUpdated?.();
        } catch {
            // silently fail
        } finally {
            setActionLoading(false);
        }
    };

    const handleReprompt = async () => {
        if (!currentDraft || !repromptText.trim()) return;
        setActionLoading(true);
        try {
            await mockUpdateDraft(currentDraft.id, { reprompt: repromptText });
            setRepromptText("");
            onUpdated?.();
        } catch {
            // silently fail
        } finally {
            setActionLoading(false);
        }
    };

    const handleGenerateImage = async () => {
        if (!currentDraft) return;
        setIsGeneratingImage(true);
        try {
            // Create a prompt based on the draft content
            const imagePrompt = `Editorial illustration for finance news about ${currentDraft.ticker}: ${currentDraft.content}`;

            // Call the Nano Banana model
            const newImageUrl = await mockGenerateNanoBananaImage(imagePrompt);

            // Update local draft with the new image URL
            setLocalDrafts(prev =>
                prev.map(d =>
                    d.id === currentDraft.id
                        ? { ...d, imageUrl: newImageUrl }
                        : d
                )
            );
        } catch (error) {
            console.error("Nano Banana generation failed", error);
        } finally {
            setIsGeneratingImage(false);
        }
    };

    return (
        <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
            {/* Header */}
            <div className="p-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--background-secondary)]">
                <div className="flex items-center gap-4">
                    <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                        <span className="text-purple-500">🤖</span>
                        Content Drafts
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--warning)]/10 text-[var(--warning)] text-xs border border-[var(--warning)]/20">
                        {pendingDrafts.length} pending
                    </span>
                </div>
                <div className="flex bg-[var(--background)] rounded p-0.5">
                    <button
                        onClick={() => setViewMode("preview")}
                        className={`px-3 py-1 rounded text-xs font-medium transition-colors ${viewMode === "preview"
                                ? "bg-[var(--card)] shadow-[var(--shadow-xs)] text-[var(--foreground)]"
                                : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        Preview
                    </button>
                    <button
                        onClick={() => setViewMode("source")}
                        className={`px-3 py-1 rounded text-xs font-medium transition-colors ${viewMode === "source"
                                ? "bg-[var(--card)] shadow-[var(--shadow-xs)] text-[var(--foreground)]"
                                : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        Source Data
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
                {loading ? (
                    <div className="space-y-4">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="skeleton h-32 rounded-xl" />
                        ))}
                    </div>
                ) : currentDraft ? (
                    <>
                        {/* Collected Insights */}
                        <CollectedInsights insights={mockInsights} />

                        {/* Generated Drafts */}
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2">
                                    <span>📝</span>
                                    Generated Drafts
                                </h3>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setPlatformFilter("x")}
                                        className={`text-xs font-medium px-3 py-1 rounded-full transition-colors ${platformFilter === "x"
                                                ? "bg-[var(--info)]/10 text-[var(--info)] border border-[var(--info)]/20"
                                                : "text-[var(--text-muted)] hover:bg-[var(--background-tertiary)]"
                                            }`}
                                    >
                                        Twitter / X
                                    </button>
                                    <button
                                        onClick={() => setPlatformFilter("linkedin")}
                                        className={`text-xs font-medium px-3 py-1 rounded-full transition-colors ${platformFilter === "linkedin"
                                                ? "bg-[var(--info)]/10 text-[var(--info)] border border-[var(--info)]/20"
                                                : "text-[var(--text-muted)] hover:bg-[var(--background-tertiary)]"
                                            }`}
                                    >
                                        LinkedIn
                                    </button>
                                </div>
                            </div>

                            {/* Action Bar for Image Generation */}
                            <div className="flex justify-end mb-2">
                                <button
                                    onClick={handleGenerateImage}
                                    disabled={isGeneratingImage || !!currentDraft.imageUrl}
                                    className="text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--background-tertiary)] hover:bg-[var(--card-border)] transition-colors text-[var(--foreground)] disabled:opacity-50"
                                >
                                    {isGeneratingImage ? (
                                        <>
                                            <span className="animate-spin">🍌</span> Generating...
                                        </>
                                    ) : currentDraft.imageUrl ? (
                                        <>
                                            <span>🖼️</span> Image Generated
                                        </>
                                    ) : (
                                        <>
                                            <span>✨</span> Generate Nano Banana Image
                                        </>
                                    )}
                                </button>
                            </div>

                            {/* Twitter Preview with Image Prop */}
                            <TwitterDraftPreview
                                ticker={currentDraft.ticker}
                                changePct={5.2}
                                content={currentDraft.content}
                                hashtags={["StockMarket", "Trading", "AI", "Earnings"]}
                                imageUrl={currentDraft.imageUrl}
                            />
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center gap-3 py-16 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--background-tertiary)]">
                            <span className="text-2xl text-[var(--text-muted)]">+</span>
                        </div>
                        <p className="text-lg font-medium text-[var(--text-secondary)]">No content drafts yet</p>
                        <p className="text-sm text-[var(--text-muted)]">
                            Click &ldquo;Run Full Analysis&rdquo; to generate content
                        </p>
                    </div>
                )}
            </div>

            {/* Footer Actions */}
            {currentDraft && (
                <div className="p-4 border-t border-[var(--card-border)] bg-[var(--background-secondary)]">
                    <div className="max-w-4xl mx-auto space-y-4">
                        {/* Reprompt Input */}
                        <div className="relative">
                            <input
                                type="text"
                                value={repromptText}
                                onChange={(e) => setRepromptText(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleReprompt()}
                                className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-3 pl-4 pr-12 text-sm text-[var(--foreground)] focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none shadow-[var(--shadow-xs)]"
                                placeholder="Add customization prompt (e.g., 'Make it more professional', 'Add emojis')"
                            />
                            <button
                                onClick={handleReprompt}
                                disabled={actionLoading || !repromptText.trim()}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors disabled:opacity-50"
                            >
                                ➤
                            </button>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-end gap-3">
                            <button
                                onClick={handleReprompt}
                                disabled={actionLoading}
                                className="px-4 py-2 rounded-lg border border-[var(--card-border)] text-[var(--foreground)] bg-[var(--background)] hover:bg-[var(--background-tertiary)] text-sm font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
                            >
                                🔄 Reprompt
                            </button>
                            <button
                                onClick={() => handleAction("declined")}
                                disabled={actionLoading}
                                className="px-4 py-2 rounded-lg border border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger)]/10 text-sm font-medium transition-colors disabled:opacity-50"
                            >
                                Decline
                            </button>
                            <button
                                onClick={() => handleAction("approved")}
                                disabled={actionLoading}
                                className="px-6 py-2 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-medium shadow-[var(--shadow-primary)] transition-all flex items-center gap-2 disabled:opacity-50"
                            >
                                ✓ Approve & Schedule
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
