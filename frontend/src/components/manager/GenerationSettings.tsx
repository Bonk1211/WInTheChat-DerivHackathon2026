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
        <div className="rounded-3xl bg-[var(--card)] shadow-neu-flat flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-transparent bg-[var(--card)] rounded-t-3xl">
                <h2 className="text-xl font-black text-[var(--foreground)] flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[var(--background)] shadow-neu-pressed flex items-center justify-center text-[var(--primary)]">
                        {/* icon */}
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                    </div>
                    Generation Settings
                </h2>
            </div>

            <div className="p-6 space-y-8 flex-1">
                {/* Gallery Section */}
                <PreviouslyGenerated
                    items={generatedMedia}
                    onSelect={onSelectFromGallery}
                    onDelete={onDeleteFromGallery}
                />

                {/* Persona Selector */}
                <div className="space-y-4">
                    <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                        Persona
                    </label>
                    <div className="grid grid-cols-3 gap-4">
                        {[
                            { id: "buffett", label: "Warren Buffett" },
                            { id: "wsb", label: "WallStreetBets" },
                            { id: "jim_cramer", label: "Jim Cramer" },
                        ].map((p) => (
                            <button
                                key={p.id}
                                onClick={() => onPersonaChange(p.id)}
                                className={`relative p-4 rounded-2xl flex flex-col items-center gap-2 transition-all duration-200 ${persona === p.id
                                    ? "bg-[var(--background)] shadow-neu-pressed text-[var(--primary)] ring-2 ring-[var(--primary)]/20"
                                    : "bg-[var(--background)] shadow-neu-flat hover:shadow-neu-hover text-[var(--text-secondary)]"
                                    }`}
                            >
                                <span className="text-sm font-bold text-center">{p.label}</span>
                                {persona === p.id && (
                                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]" />
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Action Tabs */}
                <div className="p-2 rounded-2xl bg-[var(--background)] shadow-neu-pressed grid grid-cols-3 gap-2">
                    {[
                        { id: "poster", label: "Image" },
                        { id: "caption", label: "Caption" },
                        { id: "video", label: "Video" },
                    ].map((mode) => (
                        <button
                            key={mode.id}
                            onClick={() => setRepromptMode(mode.id as any)}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all duration-200 ${repromptMode === mode.id
                                ? "bg-[var(--card)] shadow-neu-flat text-[var(--primary)]"
                                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                                }`}
                        >
                            {mode.label}
                        </button>
                    ))}
                </div>

                {/* Content Area based on Mode */}
                {repromptMode === "poster" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {/* Aspect Ratio Config */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                Aspect Ratio
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                                {ASPECT_RATIOS.map((ratio) => (
                                    <button
                                        key={ratio.value}
                                        onClick={() => setAspectRatio(ratio.value)}
                                        className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all gap-1 ${aspectRatio === ratio.value
                                            ? "bg-[var(--background)] shadow-neu-pressed text-[var(--primary)]"
                                            : "bg-[var(--background)] shadow-neu-flat hover:shadow-neu-hover text-[var(--text-secondary)]"
                                            }`}
                                    >
                                        <span className="text-[10px] font-bold">{ratio.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Style Selector */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                Visual Style
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                                {STYLES.map((style) => (
                                    <button
                                        key={style.name}
                                        onClick={() => setSelectedStyle(style.name)}
                                        className={`px-4 py-3 rounded-xl text-left text-xs font-bold transition-all ${selectedStyle === style.name
                                            ? "bg-[var(--background)] shadow-neu-pressed text-[var(--primary)]"
                                            : "bg-[var(--background)] shadow-neu-flat hover:shadow-neu-hover text-[var(--text-secondary)]"
                                            }`}
                                    >
                                        {style.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Image Prompt */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                Prompt
                            </label>
                            <div className="relative">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    className="w-full p-4 pr-12 rounded-2xl bg-[var(--background)] shadow-neu-pressed border-none outline-none text-[var(--foreground)] font-medium text-sm min-h-[100px] resize-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder="Describe your image..."
                                />
                                <button
                                    onClick={onReprompt}
                                    disabled={actionLoading || isGenerating || !repromptText.trim()}
                                    className="absolute bottom-3 right-3 p-2 rounded-xl bg-[var(--primary)] text-white shadow-neu-flat hover:shadow-neu-hover active:shadow-neu-pressed disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="22" y1="2" x2="11" y2="13"></line>
                                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {repromptMode === "video" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <div className="flex items-center gap-3 p-4 rounded-2xl bg-purple-50 text-purple-700 text-xs font-bold shadow-neu-pressed">
                            <span>Video generation takes ~1-2 minutes using Gemini Veo 3</span>
                        </div>
                        {/* Video Prompt */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                Video Prompt
                            </label>
                            <div className="relative">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    className="w-full p-4 pr-12 rounded-2xl bg-[var(--background)] shadow-neu-pressed border-none outline-none text-[var(--foreground)] font-medium text-sm min-h-[100px] resize-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder="Describe your video..."
                                />
                                <button
                                    onClick={onReprompt}
                                    disabled={actionLoading || isGenerating || !repromptText.trim()}
                                    className="absolute bottom-3 right-3 p-2 rounded-xl bg-[var(--primary)] text-white shadow-neu-flat hover:shadow-neu-hover active:shadow-neu-pressed disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="22" y1="2" x2="11" y2="13"></line>
                                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {repromptMode === "caption" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {!noDraft && (
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                    Content
                                </label>
                                <textarea
                                    value={draft.content}
                                    onChange={(e) => onContentChange(e.target.value)}
                                    className="w-full p-4 rounded-2xl bg-[var(--background)] shadow-neu-pressed border-none outline-none text-[var(--foreground)] font-medium text-sm min-h-[140px] resize-y focus:ring-2 focus:ring-[var(--primary)]/20 transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder="Start writing..."
                                />
                            </div>
                        )}

                        <div className="space-y-3">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                AI Instructions
                            </label>
                            <div className="flex flex-wrap gap-2">
                                {CAPTION_CHIPS.map((chip) => (
                                    <button
                                        key={chip}
                                        onClick={() => setRepromptText(chip)}
                                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${repromptText === chip
                                            ? "bg-[var(--background)] shadow-neu-pressed text-[var(--primary)]"
                                            : "bg-[var(--background)] shadow-neu-flat hover:shadow-neu-hover text-[var(--text-secondary)]"
                                            }`}
                                    >
                                        {chip}
                                    </button>
                                ))}
                            </div>
                            <div className="relative">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    className="w-full p-4 pr-12 rounded-2xl bg-[var(--background)] shadow-neu-pressed border-none outline-none text-[var(--foreground)] font-medium text-sm min-h-[80px] resize-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder={noDraft ? "What should this post be about?" : "Tell AI how to improve this post..."}
                                />
                                <button
                                    onClick={noDraft ? onGenerateCaption : onReprompt}
                                    disabled={actionLoading || isGenerating || !repromptText.trim()}
                                    className="absolute bottom-3 right-3 p-2 rounded-xl bg-[var(--primary)] text-white shadow-neu-flat hover:shadow-neu-hover active:shadow-neu-pressed disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="22" y1="2" x2="11" y2="13"></line>
                                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                )}


            </div>

            {/* Loading Overlay */}
            {
                (isGeneratingImage || isGeneratingVideo) && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--background)]/80 backdrop-blur-sm">
                        <div className="flex flex-col items-center gap-6 p-8 rounded-3xl bg-[var(--card)] shadow-neu-flat">
                            <div className="relative h-16 w-16">
                                <div className="absolute inset-0 rounded-full border-4 border-[var(--primary)]/20" />
                                <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[var(--primary)] animate-spin" />
                            </div>
                            <p className="text-lg font-bold text-[var(--foreground)]">
                                {isGeneratingVideo ? "Generating Video..." : "Generating Image..."}
                            </p>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
