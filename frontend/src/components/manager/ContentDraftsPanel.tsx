"use client";

import { useState, useEffect } from "react";
import CollectedInsights from "./CollectedInsights";
import TwitterDraftPreview from "./TwitterDraftPreview";
import PreviouslyGenerated, {
    GeneratedMediaItem,
    loadGeneratedMedia,
    addGeneratedMedia,
    removeGeneratedMedia,
} from "./PreviouslyGenerated";
import { generateImage, generateVideo } from "@/lib/api";
import { Bot, FileText, Loader2, RefreshCw, Sparkles, Film, Image, Send, Plus } from "lucide-react";

// Mock API function for demo
const mockUpdateDraft = async (id: string, updates: any) => {
    await new Promise(resolve => setTimeout(resolve, 600)); // Simulate network delay
    return true;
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
    videoUrl?: string; // AI-generated video URL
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
    const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
    const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
    const [localDrafts, setLocalDrafts] = useState<Draft[]>(drafts);
    const [selectedStyle, setSelectedStyle] = useState("Modern Flat Vector");
    const [repromptMode, setRepromptMode] = useState<"caption" | "poster" | "video">("caption");
    const [generatedMedia, setGeneratedMedia] = useState<GeneratedMediaItem[]>([]);

    const STYLES = [
        "Modern Flat Vector",
        "3D Isometric Glass",
        "Editorial Collage",
        "Abstract Data Flow"
    ];

    // Load previously generated media from localStorage on mount
    useEffect(() => {
        setGeneratedMedia(loadGeneratedMedia());
    }, []);

    // Sync local drafts whenever the drafts prop changes
    useEffect(() => {
        setLocalDrafts(drafts);
        setCompletedIds(new Set());
    }, [drafts]);

    // Filter out completed drafts locally for smooth UI flow
    const pendingDrafts = localDrafts.filter((d) => d.status === "pending" && !completedIds.has(d.id));
    const currentDraft = pendingDrafts[0];

    // Helper: save media to gallery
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
            if (repromptMode === "caption") {
                await mockUpdateDraft(currentDraft.id, { reprompt: repromptText });
                setRepromptText("");
                // Mock update local content for demo feel
                setLocalDrafts(prev => prev.map(d => d.id === currentDraft.id ? { ...d, content: "Updated content based on: " + repromptText } : d));
                onUpdated?.();
            } else if (repromptMode === "poster") {
                // Poster Mode - Generate Image with Custom Prompt
                setIsGeneratingImage(true);
                const response = await generateImage({
                    ticker: currentDraft.ticker,
                    content: currentDraft.content,
                    platform: currentDraft.platform,
                    style: selectedStyle,
                    manual_prompt: repromptText
                });

                setLocalDrafts(prev =>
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
                // Video Mode - Generate Video with Custom Prompt
                setIsGeneratingVideo(true);
                const response = await generateVideo({
                    ticker: currentDraft.ticker,
                    content: currentDraft.content,
                    platform: currentDraft.platform,
                    style: selectedStyle,
                    manual_prompt: repromptText
                });

                setLocalDrafts(prev =>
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
            // silently fail or show error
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

            setLocalDrafts(prev =>
                prev.map(d =>
                    d.id === currentDraft.id
                        ? { ...d, imageUrl: response.image_url, videoUrl: undefined }
                        : d
                )
            );
            saveToGallery("image", response.image_url);
        } catch (error) {
            console.error("Image generation failed", error);
            alert("Failed to generate image. Please try again.");
        } finally {
            setIsGeneratingImage(false);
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

            setLocalDrafts(prev =>
                prev.map(d =>
                    d.id === currentDraft.id
                        ? { ...d, videoUrl: response.video_url, imageUrl: undefined }
                        : d
                )
            );
            saveToGallery("video", response.video_url);
        } catch (error) {
            console.error("Video generation failed", error);
            alert("Failed to generate video. Please try again.");
        } finally {
            setIsGeneratingVideo(false);
        }
    };

    const handleSelectFromGallery = (item: GeneratedMediaItem) => {
        if (!currentDraft) return;
        if (item.type === "image") {
            setLocalDrafts(prev =>
                prev.map(d =>
                    d.id === currentDraft.id
                        ? { ...d, imageUrl: item.url, videoUrl: undefined }
                        : d
                )
            );
        } else {
            setLocalDrafts(prev =>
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

    const isGenerating = isGeneratingImage || isGeneratingVideo;

    return (
        <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
            {/* Header */}
            <div className="p-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--background-secondary)]">
                <div className="flex items-center gap-4">
                    <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                        <Bot className="w-5 h-5 text-purple-500" />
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
                                    <FileText className="w-4 h-4" />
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

                            {/* Style Selector - Visible in Poster and Video Mode */}
                            {(repromptMode === "poster" || repromptMode === "video") && (
                                <div className="mb-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                    <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 block">
                                        Visual Style
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {STYLES.map((style) => (
                                            <button
                                                key={style}
                                                onClick={() => setSelectedStyle(style)}
                                                className={`text-xs px-3 py-2 rounded-lg border transition-all text-left ${selectedStyle === style
                                                    ? "bg-[var(--primary)]/10 border-[var(--primary)] text-[var(--primary)] font-medium"
                                                    : "bg-[var(--background)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--text-muted)]"
                                                    }`}
                                            >
                                                {style}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Action Bar for Image Generation */}
                            {repromptMode === "poster" && (
                                <div className="flex justify-end mb-2">
                                    <button
                                        onClick={handleGenerateImage}
                                        disabled={isGenerating}
                                        className="text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--background-tertiary)] hover:bg-[var(--card-border)] transition-colors text-[var(--foreground)] disabled:opacity-50"
                                    >
                                        {isGeneratingImage ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" /> Generating Image...
                                            </>
                                        ) : currentDraft.imageUrl ? (
                                            <>
                                                <RefreshCw className="w-4 h-4" /> Regenerate Image
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-4 h-4" /> Generate Image
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            {/* Action Bar for Video Generation */}
                            {repromptMode === "video" && (
                                <div className="flex justify-end mb-2">
                                    <button
                                        onClick={handleGenerateVideo}
                                        disabled={isGenerating}
                                        className="text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 transition-colors text-purple-400 disabled:opacity-50"
                                    >
                                        {isGeneratingVideo ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                <span>Generating Video...</span>
                                                <span className="text-[10px] text-[var(--text-muted)] ml-1">(~1-2 min)</span>
                                            </>
                                        ) : currentDraft.videoUrl ? (
                                            <>
                                                <RefreshCw className="w-4 h-4" /> Regenerate Video
                                            </>
                                        ) : (
                                            <>
                                                <Film className="w-4 h-4" /> Generate Video
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            {/* Previously Generated Gallery */}
                            <PreviouslyGenerated
                                items={generatedMedia}
                                onSelect={handleSelectFromGallery}
                                onDelete={handleDeleteFromGallery}
                            />

                            {/* Twitter Preview with Image & Video Props */}
                            <TwitterDraftPreview
                                ticker={currentDraft.ticker}
                                changePct={5.2}
                                content={currentDraft.content}
                                hashtags={["StockMarket", "Trading", "AI", "Earnings"]}
                                imageUrl={currentDraft.imageUrl}
                                videoUrl={currentDraft.videoUrl}
                            />
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center gap-3 py-16 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--background-tertiary)]">
                            <Plus className="w-8 h-8 text-[var(--text-muted)]" />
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

                        {/* Reprompt Mode Toggle */}
                        <div className="flex justify-center mb-2">
                            <div className="bg-[var(--background)] p-1 rounded-lg border border-[var(--card-border)] flex gap-1">
                                <button
                                    onClick={() => setRepromptMode("caption")}
                                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${repromptMode === "caption"
                                        ? "bg-[var(--card)] shadow-sm text-[var(--foreground)]"
                                        : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                                        }`}
                                >
                                    <FileText className="w-3.5 h-3.5" /> Caption
                                </button>
                                <button
                                    onClick={() => setRepromptMode("poster")}
                                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${repromptMode === "poster"
                                        ? "bg-[var(--card)] shadow-sm text-[var(--foreground)]"
                                        : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                                        }`}
                                >
                                    <Image className="w-3.5 h-3.5" /> Poster
                                </button>
                                <button
                                    onClick={() => setRepromptMode("video")}
                                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${repromptMode === "video"
                                        ? "bg-purple-500/10 shadow-sm text-purple-400 border border-purple-500/20"
                                        : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                                        }`}
                                >
                                    <Film className="w-3.5 h-3.5" /> Video
                                </button>
                            </div>
                        </div>

                        {/* Reprompt Input */}
                        <div className="relative">
                            <input
                                type="text"
                                value={repromptText}
                                onChange={(e) => setRepromptText(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleReprompt()}
                                className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-3 pl-4 pr-12 text-sm text-[var(--foreground)] focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none shadow-[var(--shadow-xs)]"
                                placeholder={
                                    repromptMode === "caption"
                                        ? "Edit caption (e.g., 'Make it punchier', 'Add hashtags')"
                                        : repromptMode === "poster"
                                            ? "Describe image to generate (e.g., 'Cyberpunk city with bull statue')"
                                            : "Describe video to generate (e.g., 'Stock chart rising with dramatic lighting')"
                                }
                            />
                            <button
                                onClick={handleReprompt}
                                disabled={actionLoading || isGenerating || !repromptText.trim()}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors disabled:opacity-50"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Video Generation Progress Indicator */}
                        {isGeneratingVideo && (
                            <div className="flex items-center gap-2 text-xs text-purple-400 bg-purple-500/5 border border-purple-500/10 rounded-lg px-3 py-2 animate-pulse">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Generating video with Veo 3... this may take 1-2 minutes</span>
                                <div className="ml-auto flex gap-1">
                                    {[0, 1, 2].map(i => (
                                        <div
                                            key={i}
                                            className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                                            style={{ animationDelay: `${i * 0.2}s` }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex items-center justify-end gap-3">
                            <button
                                onClick={handleReprompt}
                                disabled={actionLoading || isGenerating}
                                className="px-4 py-2 rounded-lg border border-[var(--card-border)] text-[var(--foreground)] bg-[var(--background)] hover:bg-[var(--background-tertiary)] text-sm font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
                            >
                                <RefreshCw className="w-4 h-4" /> {repromptMode === "caption" ? "Reprompt" : "Generate"}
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
