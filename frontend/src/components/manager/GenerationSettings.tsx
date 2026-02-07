"use client";

import { useState } from "react";
import PersonaSelector from "./PersonaSelector";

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

interface Props {
    draft: Draft | null;
    isGeneratingImage: boolean;
    repromptMode: "caption" | "poster";
    setRepromptMode: (mode: "caption" | "poster") => void;
    selectedStyle: string;
    setSelectedStyle: (style: string) => void;
    repromptText: string;
    setRepromptText: (text: string) => void;
    onReprompt: () => void;
    onGenerateCaption: () => void;
    onGenerateImage: () => void;
    onContentChange: (content: string) => void;
    onApprove: () => void;
    onDecline: () => void;
    actionLoading: boolean;
    persona: string;
    onPersonaChange: (persona: string) => void;
}

const CAPTION_CHIPS = [
    "Make it shorter",
    "Add more hashtags",
    "Make it professional",
    "Make it punchier",
];

const STYLES = [
    { name: "Modern Flat Vector", icon: "🎨" },
    { name: "3D Isometric Glass", icon: "🧊" },
    { name: "Editorial Collage", icon: "📰" },
    { name: "Abstract Data Flow", icon: "🌊" }
];

const ASPECT_RATIOS = [
    { label: "1:1", value: "1:1 Square", icon: "⬜" },
    { label: "16:9", value: "16:9 Wide", icon: "▭" },
    { label: "9:16", value: "9:16 Story", icon: "▯" },
    { label: "4:5", value: "4:5 Portrait", icon: "📐" },
    { label: "Free", value: "21.0 x 23.0", icon: "💠" }
];

export default function GenerationSettings({
    draft,
    isGeneratingImage,
    repromptMode,
    setRepromptMode,
    selectedStyle,
    setSelectedStyle,
    repromptText,
    setRepromptText,
    onReprompt,
    onGenerateCaption,
    onGenerateImage,
    onContentChange,
    onApprove,
    onDecline,
    actionLoading,
    persona,
    onPersonaChange,
}: Props) {
    const [aspectRatio, setAspectRatio] = useState("21.0 x 23.0");

    const noDraft = !draft;

    return (
        <div className="flex flex-col h-full bg-[var(--card)] rounded-xl border border-[var(--card-border)] shadow-[var(--shadow-m)] overflow-hidden">
            {/* Minimal Tab Switcher - Floating look */}
            <div className="px-4 pt-4 pb-2">
                <div className="bg-[var(--background)] p-1 rounded-lg border border-[var(--card-border)] flex">
                    <button
                        onClick={() => setRepromptMode("poster")}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-all ${repromptMode === "poster"
                                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm border border-[var(--card-border)]"
                                : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        <span>🖼️</span> Image
                    </button>
                    <button
                        onClick={() => setRepromptMode("caption")}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-all ${repromptMode === "caption"
                                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm border border-[var(--card-border)]"
                                : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                            }`}
                    >
                        <span>✍️</span> Text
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
                                        <span className="text-lg leading-none filter drop-shadow-sm">{ratio.icon}</span>
                                        <span className="text-[9px] font-medium">{ratio.label}</span>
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
                                        <span className="text-lg">{style.icon}</span>
                                        <span className="text-xs font-medium">{style.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Persona Voice */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Persona Voice
                            </label>
                            <PersonaSelector value={persona} onChange={onPersonaChange} />
                        </div>

                        {/* Image Prompt - Integrated with Chips */}
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] ml-1">
                                Prompt
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && onReprompt()}
                                    className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-3 pl-3 pr-10 text-sm text-[var(--foreground)] focus:ring-1 focus:ring-[var(--primary)] focus:border-[var(--primary)] outline-none placeholder:text-[var(--text-muted)] shadow-sm"
                                    placeholder="Describe your image..."
                                />
                                <div className="absolute right-2 top-1/2 -translate-y-1/2 p-1 bg-[var(--card)] rounded-md border border-[var(--card-border)]">
                                    <span className="text-xs text-[var(--text-muted)]">⌘</span>
                                </div>
                            </div>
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
                                    <span className={`text-[10px] font-mono ${draft.content.length > 280 ? "text-[var(--danger)]" : "text-[var(--text-muted)]"
                                        }`}>
                                        {draft.content.length}/280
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
                    onClick={repromptMode === "poster" ? onGenerateImage : (noDraft ? onGenerateCaption : onReprompt)}
                    disabled={actionLoading || (!repromptText.trim() && noDraft)}
                    className={`w-full py-3 rounded-lg text-sm font-semibold shadow-lg transition-all flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed ${repromptMode === "poster"
                            ? "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-500/20"
                            : "bg-[var(--foreground)] text-[var(--background)] hover:bg-[var(--foreground)]/90 shadow-[var(--shadow-primary)]"
                        }`}
                >
                    {actionLoading ? (
                        <>
                            <span className="animate-spin">⟳</span> Processing...
                        </>
                    ) : (
                        <>
                            {repromptMode === "poster" ? "Generate Image" : (noDraft ? "Generate Draft" : "✨ Update with AI")}
                        </>
                    )}
                </button>

                {/* Secondary Actions (Approve/Decline) */}
                {!noDraft && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                        <button
                            onClick={onDecline}
                            disabled={actionLoading}
                            className="px-4 py-2.5 rounded-lg border border-[var(--card-border)] text-[var(--text-secondary)] hover:text-[#FF4444] hover:bg-[#FF4444]/5 hover:border-[#FF4444]/20 text-xs font-medium transition-all"
                        >
                            Discard
                        </button>
                        <button
                            onClick={onApprove}
                            disabled={actionLoading}
                            className="px-4 py-2.5 rounded-lg border border-[var(--card-border)] text-[var(--text-secondary)] hover:text-[#00C853] hover:bg-[#00C853]/5 hover:border-[#00C853]/20 text-xs font-medium transition-all"
                        >
                            Approve
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
