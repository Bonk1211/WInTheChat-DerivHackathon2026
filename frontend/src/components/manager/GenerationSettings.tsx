"use client";

import { useState } from "react";
import PersonaSelector from "./PersonaSelector";
import PreviouslyGenerated, { GeneratedMediaItem } from "./PreviouslyGenerated";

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

interface Props {
    draft: Draft | null;
    isGeneratingImage: boolean;
    isGeneratingVideo: boolean;
    repromptMode: "caption" | "poster" | "video";
    setRepromptMode: (mode: "caption" | "poster" | "video") => void;
    selectedStyle: string;
    setSelectedStyle: (style: string) => void;
    repromptText: string;
    setRepromptText: (text: string) => void;
    onReprompt: () => void;
    onGenerateCaption: () => void;
    onGenerateImage: () => void;
    onGenerateVideo: () => void;
    onContentChange: (content: string) => void;
    onApprove: () => void;
    onDecline: () => void;
    actionLoading: boolean;
    persona: string;
    onPersonaChange: (persona: string) => void;
    generatedMedia: GeneratedMediaItem[];
    onSelectFromGallery: (item: GeneratedMediaItem) => void;
    onDeleteFromGallery: (id: string) => void;
}

const CAPTION_CHIPS = [
    "Make it shorter",
    "Add more hashtags",
    "Make it professional",
    "Make it punchier",
];

const STYLES = [
    { name: "Modern Flat Vector" },
    { name: "3D Isometric Glass" },
    { name: "Editorial Collage" },
    { name: "Abstract Data Flow" }
];

const ASPECT_RATIOS = [
    { label: "1:1", value: "1:1 Square" },
    { label: "16:9", value: "16:9 Wide" },
    { label: "9:16", value: "9:16 Story" },
    { label: "4:5", value: "4:5 Portrait" },
    { label: "Free", value: "21.0 x 23.0" }
];

export default function GenerationSettings({
    draft,
    isGeneratingImage,
    isGeneratingVideo,
    repromptMode,
    setRepromptMode,
    selectedStyle,
    setSelectedStyle,
    repromptText,
    setRepromptText,
    onReprompt,
    onGenerateCaption,
    onGenerateImage,
    onGenerateVideo,
    onContentChange,
    onApprove,
    onDecline,
    actionLoading,
    persona,
    onPersonaChange,
    generatedMedia,
    onSelectFromGallery,
    onDeleteFromGallery,
}: Props) {
    const [aspectRatio, setAspectRatio] = useState("21.0 x 23.0");

    const noDraft = !draft;
    const isGenerating = isGeneratingImage || isGeneratingVideo;

    return (
        <div className="relative flex flex-col h-full bg-[var(--card)] rounded-xl border border-[var(--card-border)] shadow-[var(--shadow-m)] overflow-hidden">
            {/* Tab Switcher - Image / Text / Video */}
            <div className="px-4 pt-4 pb-2">
                <div className="bg-[var(--background)] p-1 rounded-lg border border-[var(--card-border)] flex">
                    <button
                        onClick={() => setRepromptMode("poster")}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-all ${repromptMode === "poster"
                            ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm border border-[var(--card-border)]"
                            : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        Image
                    </button>
                    <button
                        onClick={() => setRepromptMode("caption")}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-all ${repromptMode === "caption"
                            ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm border border-[var(--card-border)]"
                            : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        Text
                    </button>
                    <button
                        onClick={() => setRepromptMode("video")}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-all ${repromptMode === "video"
                            ? "bg-purple-500/10 text-purple-400 shadow-sm border border-purple-500/20"
                            : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        🎬 Video
                    </button>
                </div>
            </div>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-6 scrollbar-thin scrollbar-thumb-[var(--card-border)] scrollbar-track-transparent">

                {/* --- Image Generation Mode --- */}
                {repromptMode === "poster" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {/* Aspect Ratio Config */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Aspect Ratio
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                                {ASPECT_RATIOS.map((ratio) => (
                                    <button
                                        key={ratio.value}
                                        onClick={() => setAspectRatio(ratio.value)}
                                        className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all gap-1 ${aspectRatio === ratio.value
                                            ? "bg-[var(--primary)]/10 border-[var(--primary)] text-[var(--primary)]"
                                            : "bg-[var(--background)] border-[var(--card-border)] text-[var(--text-muted)] hover:border-[var(--text-secondary)] hover:text-[var(--foreground)]"
                                            }`}
                                    >
                                        <span className="text-xs font-medium">{ratio.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Style Selector */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Visual Style
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {STYLES.map((style) => (
                                    <button
                                        key={style.name}
                                        onClick={() => setSelectedStyle(style.name)}
                                        className={`flex items-center gap-2 px-3 py-3 rounded-lg border text-left transition-all ${selectedStyle === style.name
                                            ? "bg-[var(--foreground)] border-[var(--foreground)] text-[var(--background)] shadow-md transform scale-[1.01]"
                                            : "bg-[var(--background)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:bg-[var(--background-secondary)]"
                                            }`}
                                    >
                                        <span className="text-xs font-medium">{style.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Previously Generated Gallery */}
                        <PreviouslyGenerated
                            items={(generatedMedia || []).filter(m => m.type === "image")}
                            onSelect={onSelectFromGallery}
                            onDelete={onDeleteFromGallery}
                        />

                        {/* Image Prompt */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Prompt
                            </label>
                            <div className="relative group">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            onReprompt();
                                        }
                                    }}
                                    className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-3 px-3 text-sm text-[var(--foreground)] focus:ring-1 focus:ring-[var(--primary)] focus:border-[var(--primary)] outline-none placeholder:text-[var(--text-muted)] min-h-[100px] resize-y shadow-sm transition-all group-hover:border-[var(--text-muted)]"
                                    placeholder="Describe your image..."
                                />
                                <div className="absolute right-2 bottom-2">
                                    <span className="text-[10px] text-[var(--text-muted)] bg-[var(--card)] px-1.5 py-0.5 rounded border border-[var(--card-border)]">
                                        ↵ Enter
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* --- Video Generation Mode --- */}
                {repromptMode === "video" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {/* Style Selector */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Visual Style
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {STYLES.map((style) => (
                                    <button
                                        key={style.name}
                                        onClick={() => setSelectedStyle(style.name)}
                                        className={`flex items-center gap-2 px-3 py-3 rounded-lg border text-left transition-all ${selectedStyle === style.name
                                            ? "bg-purple-600 border-purple-500 text-white shadow-md transform scale-[1.01]"
                                            : "bg-[var(--background)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-purple-500/50 hover:bg-purple-500/5"
                                            }`}
                                    >
                                        <span className="text-xs font-medium">{style.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Previously Generated Gallery */}
                        <PreviouslyGenerated
                            items={(generatedMedia || []).filter(m => m.type === "video")}
                            onSelect={onSelectFromGallery}
                            onDelete={onDeleteFromGallery}
                        />

                        {/* Video Prompt */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Video Prompt
                            </label>
                            <div className="relative group">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            onReprompt();
                                        }
                                    }}
                                    className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-3 px-3 text-sm text-[var(--foreground)] focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none placeholder:text-[var(--text-muted)] min-h-[100px] resize-y shadow-sm transition-all group-hover:border-purple-500/50"
                                    placeholder="Describe your video (e.g., 'Stock chart rising with dramatic lighting and cinematic camera movement')..."
                                />
                                <div className="absolute right-2 bottom-2">
                                    <span className="text-[10px] text-[var(--text-muted)] bg-[var(--card)] px-1.5 py-0.5 rounded border border-[var(--card-border)]">
                                        ↵ Enter
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Video generation time warning */}
                        <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)] bg-purple-500/5 border border-purple-500/10 rounded-lg px-3 py-2">
                            <span>⏱️</span>
                            <span>Video generation takes ~1-2 minutes using Gemini Veo 3</span>
                        </div>
                    </div>
                )}

                {/* --- Caption Text Mode --- */}
                {repromptMode === "caption" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {/* Editor Area */}
                        {!noDraft && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between px-1">
                                    <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                                        Content
                                    </label>
                                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                                        {draft.content.length}
                                    </span>
                                </div>
                                <textarea
                                    value={draft.content}
                                    onChange={(e) => onContentChange(e.target.value)}
                                    className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg p-3 text-sm text-[var(--foreground)] focus:ring-1 focus:ring-[var(--primary)] focus:border-[var(--primary)] outline-none placeholder:text-[var(--text-muted)] min-h-[140px] resize-y leading-relaxed shadow-sm scrollbar-thin"
                                    placeholder="Start writing..."
                                    style={{ fontFamily: 'Inter, sans-serif' }}
                                />
                            </div>
                        )}

                        {/* Persona Voice */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Persona Voice
                            </label>
                            <PersonaSelector value={persona} onChange={onPersonaChange} />
                        </div>

                        {/* Unified Magic Input & Chips */}
                        <div className="space-y-3">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                AI Instructions
                            </label>

                            {/* Chips Row */}
                            <div className="flex flex-wrap gap-1.5">
                                {CAPTION_CHIPS.map((chip) => (
                                    <button
                                        key={chip}
                                        onClick={() => setRepromptText(chip)}
                                        className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-all ${repromptText === chip
                                            ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                            : "bg-[var(--background)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--foreground)]"
                                            }`}
                                    >
                                        {chip}
                                    </button>
                                ))}
                            </div>

                            {/* Magic Input */}
                            <div className="relative group">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-3 px-3 text-sm text-[var(--foreground)] focus:ring-1 focus:ring-[var(--primary)] focus:border-[var(--primary)] outline-none placeholder:text-[var(--text-muted)] min-h-[80px] resize-none shadow-sm transition-all group-hover:border-[var(--text-muted)]"
                                    placeholder={noDraft ? "What should this post be about?" : "Tell AI how to improve this post..."}
                                />
                                <div className="absolute right-2 bottom-2">
                                    <span className="text-[10px] text-[var(--text-muted)] bg-[var(--card)] px-1.5 py-0.5 rounded border border-[var(--card-border)]">
                                        ↵ Enter
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Action Bar - Fixed at Bottom */}
            <div className="p-4 bg-[var(--card)] border-t border-[var(--card-border)] space-y-3">
                {/* Primary Action */}
                <button
                    onClick={
                        repromptMode === "poster"
                            ? onGenerateImage
                            : repromptMode === "video"
                                ? onGenerateVideo
                                : (noDraft ? onGenerateCaption : onReprompt)
                    }
                    disabled={actionLoading || isGenerating || (!repromptText.trim() && noDraft)}
                    className={`w-full py-3 rounded-lg text-sm font-semibold shadow-lg transition-all flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed ${repromptMode === "video"
                        ? "bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white shadow-purple-500/20"
                        : repromptMode === "poster"
                            ? "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-500/20"
                            : "bg-[var(--foreground)] text-[var(--background)] hover:bg-[var(--foreground)]/90 shadow-[var(--shadow-primary)]"
                        }`}
                >
                    {isGenerating ? (
                        <>
                            <span className="animate-spin">⟳</span>
                            {isGeneratingVideo ? "Generating Video..." : "Generating Image..."}
                        </>
                    ) : (
                        <>
                            {repromptMode === "video"
                                ? "🎬 Generate Video"
                                : repromptMode === "poster"
                                    ? "Generate Image"
                                    : (noDraft ? "Generate Draft" : "✨ Update with AI")
                            }
                        </>
                    )}
                </button>

            </div>

            {/* Image Generation Loading Modal */}
            {isGeneratingImage && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-xl">
                    <div className="flex flex-col items-center gap-4 p-6 rounded-xl bg-[var(--card)] border border-[var(--card-border)] shadow-2xl">
                        <div className="relative h-12 w-12">
                            <div className="absolute inset-0 rounded-full border-2 border-purple-500/30" />
                            <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-purple-500 animate-spin" />
                        </div>
                        <p className="text-sm font-medium text-[var(--foreground)]">Generating image...</p>
                        <p className="text-xs text-[var(--text-muted)]">This may take a moment</p>
                    </div>
                </div>
            )}

            {/* Video Generation Loading Modal */}
            {isGeneratingVideo && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-xl">
                    <div className="flex flex-col items-center gap-4 p-6 rounded-xl bg-[var(--card)] border border-purple-500/20 shadow-2xl">
                        <div className="relative h-12 w-12">
                            <div className="absolute inset-0 rounded-full border-2 border-purple-500/30" />
                            <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-purple-400 animate-spin" />
                        </div>
                        <p className="text-sm font-medium text-purple-400">🎬 Generating video with Veo 3...</p>
                        <p className="text-xs text-[var(--text-muted)]">This may take 1-2 minutes</p>
                        <div className="flex gap-1 mt-1">
                            {[0, 1, 2].map(i => (
                                <div
                                    key={i}
                                    className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                                    style={{ animationDelay: `${i * 0.2}s` }}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
