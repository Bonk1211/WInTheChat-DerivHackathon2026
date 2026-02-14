"use client";

import { useState } from "react";
import PersonaSelector from "./PersonaSelector";
import PreviouslyGenerated, { GeneratedMediaItem } from "./PreviouslyGenerated";
import CyclingReasoning from "./CyclingReasoning";
import AvatarDropper from "./AvatarDropper";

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
    generationLogs?: string[];
    avatarImage: string | null;
    onAvatarChange: (base64: string | null) => void;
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
    generationLogs = [],
    avatarImage,
    onAvatarChange,
}: Props) {
    const [aspectRatio, setAspectRatio] = useState("21.0 x 23.0");
    const [videoMode, setVideoMode] = useState<"custom" | "presenter">("custom");

    const noDraft = !draft;
    const isGenerating = isGeneratingImage || isGeneratingVideo;

    return (
        <div className="rounded-xl bg-[var(--card)] border border-[var(--card-border)] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-[var(--card-border)] bg-[var(--card)] rounded-t-xl">
                <div className="p-1.5 rounded-xl bg-[var(--background)] border border-[var(--card-border)] grid grid-cols-3 gap-1">
                    {[
                        { id: "caption", label: "Caption" },
                        { id: "poster", label: "Image" },
                        { id: "video", label: "Video" },
                    ].map((mode) => (
                        <button
                            key={mode.id}
                            onClick={() => setRepromptMode(mode.id as any)}
                            className={`flex items-center justify-center py-2.5 rounded-lg text-xs font-bold transition-all duration-200 ${repromptMode === mode.id
                                ? "bg-[var(--background-tertiary)] text-[var(--primary)]"
                                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                                }`}
                        >
                            {mode.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="p-6 space-y-8 flex-1">
                {/* Gallery Section */}
                <PreviouslyGenerated
                    items={generatedMedia}
                    onSelect={onSelectFromGallery}
                    onDelete={onDeleteFromGallery}
                />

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
                                        className={`flex flex-col items-center justify-center p-2 rounded-lg transition-all gap-1 border ${aspectRatio === ratio.value
                                            ? "bg-[var(--background)] border-[var(--primary)] text-[var(--primary)]"
                                            : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--primary)] text-[var(--text-secondary)]"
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
                                        className={`px-4 py-3 rounded-lg text-left text-xs font-bold transition-all border ${selectedStyle === style.name
                                            ? "bg-[var(--background)] border-[var(--primary)] text-[var(--primary)]"
                                            : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--primary)] text-[var(--text-secondary)]"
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
                                    className="w-full p-4 pr-12 rounded-xl bg-[var(--background)] border border-[var(--card-border)] outline-none text-[var(--foreground)] font-medium text-sm min-h-[100px] resize-none focus:border-[var(--primary)] transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder="Describe your image..."
                                />
                                <button
                                    onClick={onReprompt}
                                    disabled={actionLoading || isGenerating || !repromptText.trim()}
                                    className="absolute bottom-3 right-3 p-2 rounded-lg bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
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
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-purple-500/10 text-purple-400 text-xs font-bold border border-purple-500/20">
                            <span>Video generation takes ~1-2 minutes using Gemini Veo 3</span>
                        </div>

                        {/* Video Mode Toggle */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                Mode
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                {[
                                    { id: "custom", label: "Custom Prompt" },
                                    { id: "presenter", label: "News Presenter" },
                                ].map((mode) => (
                                    <button
                                        key={mode.id}
                                        onClick={() => setVideoMode(mode.id as "custom" | "presenter")}
                                        className={`px-4 py-3 rounded-lg text-xs font-bold transition-all border ${
                                            videoMode === mode.id
                                                ? "bg-[var(--background)] border-[var(--primary)] text-[var(--primary)]"
                                                : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--primary)] text-[var(--text-secondary)]"
                                        }`}
                                    >
                                        {mode.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Avatar Dropper - shown in presenter mode */}
                        {videoMode === "presenter" && (
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                    Your Avatar
                                </label>
                                <AvatarDropper
                                    avatarImage={avatarImage}
                                    onAvatarChange={onAvatarChange}
                                />
                            </div>
                        )}

                        {/* Video Prompt */}
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                {videoMode === "presenter" ? "Additional Instructions (Optional)" : "Video Prompt"}
                            </label>
                            <div className="relative">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    className="w-full p-4 pr-12 rounded-xl bg-[var(--background)] border border-[var(--card-border)] outline-none text-[var(--foreground)] font-medium text-sm min-h-[100px] resize-none focus:border-[var(--primary)] transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder={videoMode === "presenter" ? "Add extra directions for the presenter video..." : "Describe your video..."}
                                />
                                <button
                                    onClick={onReprompt}
                                    disabled={actionLoading || isGenerating || (videoMode === "custom" && !repromptText.trim()) || (videoMode === "presenter" && !avatarImage)}
                                    className="absolute bottom-3 right-3 p-2 rounded-lg bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="22" y1="2" x2="11" y2="13"></line>
                                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                    </svg>
                                </button>
                            </div>
                            {videoMode === "presenter" && !avatarImage && (
                                <p className="text-xs text-[var(--text-muted)] ml-1">
                                    Upload an avatar image to enable News Presenter mode
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {repromptMode === "caption" && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {/* Persona Selector - caption mode only */}
                        <div className="space-y-4">
                            <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                Persona
                            </label>
                            <div className="grid grid-cols-3 gap-4">
                                {[
                                    { id: "calm_analyst", label: "Calm Analyst" },
                                    { id: "data_nerd", label: "Data Nerd" },
                                    { id: "trading_coach", label: "Trading Coach" },
                                ].map((p) => (
                                    <button
                                        key={p.id}
                                        onClick={() => onPersonaChange(p.id)}
                                        className={`relative p-4 rounded-xl flex flex-col items-center gap-2 transition-all duration-200 border ${persona === p.id
                                            ? "bg-[var(--background)] border-[var(--primary)] text-[var(--primary)] ring-2 ring-[var(--primary)]/20"
                                            : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--primary)] text-[var(--text-secondary)]"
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

                        {!noDraft && (
                            <div className="space-y-2 relative">
                                <label className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider ml-1">
                                    Content
                                </label>
                                <textarea
                                    value={draft.content}
                                    onChange={(e) => onContentChange(e.target.value)}
                                    className="w-full p-4 rounded-xl bg-[var(--background)] border border-[var(--card-border)] outline-none text-[var(--foreground)] font-medium text-sm min-h-[140px] resize-y focus:border-[var(--primary)] transition-all placeholder:text-[var(--text-muted)]"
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
                                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${repromptText === chip
                                            ? "bg-[var(--background)] border-[var(--primary)] text-[var(--primary)]"
                                            : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--primary)] text-[var(--text-secondary)]"
                                            }`}
                                    >
                                        {chip}
                                    </button>
                                ))}
                            </div>
                            {generationLogs.length > 0 && (
                                <CyclingReasoning logs={generationLogs} isLoading={actionLoading} />
                            )}
                            <div className="relative">
                                <textarea
                                    value={repromptText}
                                    onChange={(e) => setRepromptText(e.target.value)}
                                    className="w-full p-4 pr-12 rounded-xl bg-[var(--background)] border border-[var(--card-border)] outline-none text-[var(--foreground)] font-medium text-sm min-h-[80px] resize-none focus:border-[var(--primary)] transition-all placeholder:text-[var(--text-muted)]"
                                    placeholder={noDraft ? "What should this post be about?" : "Tell AI how to improve this post..."}
                                />
                                <button
                                    onClick={noDraft ? onGenerateCaption : onReprompt}
                                    disabled={actionLoading || isGenerating || !repromptText.trim()}
                                    className="absolute bottom-3 right-3 p-2 rounded-lg bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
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
                        <div className="flex flex-col items-center gap-6 p-8 rounded-xl bg-[var(--card)] border border-[var(--card-border)]">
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
