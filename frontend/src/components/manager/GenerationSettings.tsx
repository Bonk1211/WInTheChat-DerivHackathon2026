"use client";

import { useState } from "react";
import PersonaSelector from "./PersonaSelector";
import PreviouslyGenerated, { GeneratedMediaItem } from "./PreviouslyGenerated";
import CyclingReasoning from "./CyclingReasoning";
import AvatarDropper from "./AvatarDropper";
import { Sparkles } from "lucide-react";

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
    {
        name: "Modern Flat Vector",
        description: "Clean lines, high contrast",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 12L12 22L22 12L12 2Z" fill="currentColor" opacity="0.8" />
                <path d="M12 6L6 12L12 18L18 12L12 6Z" fill="currentColor" />
            </svg>
        ),
    },
    {
        name: "3D Isometric Glass",
        description: "Depth and transparency",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L3 7V17L12 22L21 17V7L12 2Z" stroke="currentColor" strokeWidth="1.5" fill="none" />
                <path d="M12 12L3 7" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 12L21 7" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 12V22" stroke="currentColor" strokeWidth="1.5" />
            </svg>
        ),
    },
    {
        name: "Editorial Collage",
        description: "Mixed media approach",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.6" />
                <rect x="13" y="3" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.8" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.8" />
                <rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.4" />
            </svg>
        ),
    },
    {
        name: "Abstract Data Flow",
        description: "Dynamic patterns, motion",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 4C4 4 8 10 12 10C16 10 20 4 20 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M4 12C4 12 8 18 12 18C16 18 20 12 20 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="4" cy="4" r="1.5" fill="currentColor" />
                <circle cx="20" cy="4" r="1.5" fill="currentColor" />
                <circle cx="4" cy="12" r="1.5" fill="currentColor" />
                <circle cx="20" cy="12" r="1.5" fill="currentColor" />
            </svg>
        ),
    },
];

const ASPECT_RATIOS = [
    { label: "1:1", value: "1:1 Square", desc: "Square", w: 14, h: 14 },
    { label: "16:9", value: "16:9 Wide", desc: "Wide", w: 16, h: 10 },
    { label: "9:16", value: "9:16 Story", desc: "Story", w: 10, h: 16 },
    { label: "4:5", value: "4:5 Portrait", desc: "Portrait", w: 12, h: 14 },
    { label: "Free", value: "21.0 x 23.0", desc: "Free", w: 14, h: 16 },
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
        <div className="rounded-xl bg-[var(--card)] border border-[var(--card-border)] flex flex-col overflow-hidden h-full">
            {/* Header */}
            <div className="p-6 border-b border-[var(--card-border)] bg-[var(--card)] flex justify-between items-center">
                <h2 className="text-lg font-bold text-[var(--foreground)]">Creation Suite</h2>
                <button className="text-[var(--text-muted)] hover:text-[var(--foreground)] transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
                </button>
            </div>

            <div className="p-6 space-y-8 flex-1 overflow-y-auto">
                {/* Segmented Control */}
                <div className="p-1 rounded-lg bg-[var(--background)] border border-[var(--card-border)] grid grid-cols-3 gap-1">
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
                        <div className="space-y-3">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                                Aspect Ratio
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                                {ASPECT_RATIOS.map((ratio) => (
                                    <button
                                        key={ratio.value}
                                        onClick={() => setAspectRatio(ratio.value)}
                                        className={`group flex flex-col items-center gap-1.5 py-3 px-1 rounded-xl text-center transition-all border ${aspectRatio === ratio.value
                                            ? "bg-red-500/5 border-red-500/60"
                                            : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--text-muted)] hover:bg-[var(--background-tertiary)]"
                                            }`}
                                    >
                                        <div
                                            className={`rounded-sm transition-colors ${
                                                aspectRatio === ratio.value
                                                    ? "bg-red-500/40 border border-red-500/60"
                                                    : "bg-[var(--background-tertiary)] border border-[var(--card-border)] group-hover:bg-[var(--text-muted)]/20"
                                            }`}
                                            style={{ width: ratio.w, height: ratio.h }}
                                        />
                                        <span className={`text-[10px] font-bold leading-none ${aspectRatio === ratio.value ? "text-red-400" : "text-[var(--text-muted)]"}`}>
                                            {ratio.label}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Style Selector */}
                        <div className="space-y-3">
                            <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                                Visual Style
                            </label>
                            <div className="grid grid-cols-1 gap-3">
                                {STYLES.map((style) => (
                                    <button
                                        key={style.name}
                                        onClick={() => setSelectedStyle(style.name)}
                                        className={`group relative p-4 rounded-xl text-left transition-all border flex items-center justify-between ${selectedStyle === style.name
                                            ? "bg-transparent border-red-500"
                                            : "bg-[var(--background)] border-[var(--card-border)] hover:border-[var(--text-muted)] hover:bg-[var(--background-tertiary)]"
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${selectedStyle === style.name ? "bg-red-500/10 text-red-500" : "bg-[var(--background-tertiary)] text-[var(--text-muted)] group-hover:bg-[var(--text-secondary)] group-hover:text-[var(--background)] transition-colors"}`}>
                                                {style.icon}
                                            </div>
                                            <div>
                                                <div className={`text-sm font-bold ${selectedStyle === style.name ? "text-[var(--foreground)]" : "text-[var(--text-muted)]"}`}>
                                                    {style.name}
                                                </div>
                                                <div className="text-[10px] text-[var(--text-muted)] font-medium">{style.description}</div>
                                            </div>
                                        </div>

                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${selectedStyle === style.name
                                            ? "border-red-500"
                                            : "border-[var(--text-muted)]"
                                            }`}>
                                            {selectedStyle === style.name && <div className="w-2.5 h-2.5 rounded-full bg-red-500" />}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>


                        {/* Generate Button */}
                        <button
                            onClick={() => repromptText.trim() ? onReprompt() : onGenerateImage()}
                            disabled={actionLoading || isGenerating}
                            className="w-full py-4 rounded-xl bg-[#ff3b30] hover:bg-[#ff453a] text-white font-bold text-lg shadow-[0_4px_14px_0_rgba(255,69,58,0.39)] hover:shadow-[0_6px_20px_rgba(255,69,58,0.23)] hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-8 active:scale-95"
                        >
                            <Sparkles className="w-5 h-5 fill-white" />
                            Generate Assets
                        </button>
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
                            <div className="flex gap-2">
                                {[
                                    { id: "custom", label: "Custom Prompt" },
                                    { id: "presenter", label: "News Presenter" },
                                ].map((mode) => (
                                    <button
                                        key={mode.id}
                                        onClick={() => setVideoMode(mode.id as "custom" | "presenter")}
                                        className={`flex-1 px-4 py-3 rounded-xl text-xs font-bold transition-all border ${videoMode === mode.id
                                            ? "bg-[var(--background-secondary)] border-[var(--primary)] text-[var(--foreground)] shadow-[inset_0_0_0_1px_var(--primary)]"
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
                            </div>
                            {videoMode === "presenter" && !avatarImage && (
                                <p className="text-xs text-[var(--text-muted)] ml-1">
                                    Upload an avatar image to enable News Presenter mode
                                </p>
                            )}
                        </div>

                        {/* Generate Button - Video */}
                        <button
                            onClick={() => repromptText.trim() ? onReprompt() : onGenerateVideo()}
                            disabled={actionLoading || isGenerating || (videoMode === "presenter" && !avatarImage)}
                            className="w-full py-4 rounded-xl bg-[var(--primary)] text-white font-bold text-sm hover:bg-[var(--primary)]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M15 10l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                <path d="M4 4v16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            Generate Video
                        </button>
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
                        </div>

                        {/* Generate Button - Caption */}
                        <button
                            onClick={noDraft ? onGenerateCaption : onReprompt}
                            disabled={actionLoading || isGenerating || !repromptText.trim()}
                            className="w-full py-4 rounded-xl bg-[var(--primary)] text-white font-bold text-sm hover:bg-[var(--primary)]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M12 4V20M4 12H20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            Generate Caption
                        </button>
                    </div>
                )}
            </div>

        </div >
    );
}
