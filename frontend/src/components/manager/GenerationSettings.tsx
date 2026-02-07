"use client";

import { useState } from "react";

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
    onGenerateImage: () => void;
    onApprove: () => void;
    onDecline: () => void;
    actionLoading: boolean;
}

const STYLES = [
    "Modern Flat Vector",
    "3D Isometric Glass",
    "Editorial Collage",
    "Abstract Data Flow"
];

const ASPECT_RATIOS = [
    "21.0 x 23.0",
    "1:1 Square",
    "16:9 Wide",
    "9:16 Story",
    "4:5 Portrait"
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
    onGenerateImage,
    onApprove,
    onDecline,
    actionLoading,
}: Props) {
    const [aspectRatio, setAspectRatio] = useState("21.0 x 23.0");

    if (!draft) {
        return (
            <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)]">
                    <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                        <span className="text-purple-500">⚙️</span>
                        Generation Settings
                    </h2>
                </div>
                <div className="flex-1 flex items-center justify-center p-6">
                    <p className="text-sm text-[var(--text-muted)]">Select an event to configure</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
            {/* Header */}
            <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)]">
                <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                    <span className="text-purple-500">⚙️</span>
                    Generation Settings
                </h2>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Mode Toggle Tabs */}
                <div>
                    <div className="flex border-b border-[var(--card-border)]">
                        <button
                            onClick={() => setRepromptMode("poster")}
                            className={`px-4 py-3 text-sm font-medium transition-all border-b-2 -mb-px ${repromptMode === "poster"
                                ? "text-[var(--primary)] border-[var(--primary)]"
                                : "text-[var(--text-muted)] border-transparent hover:text-[var(--foreground)]"
                                }`}
                        >
                            Image Generation
                        </button>
                        <button
                            onClick={() => setRepromptMode("caption")}
                            className={`px-4 py-3 text-sm font-medium transition-all border-b-2 -mb-px ${repromptMode === "caption"
                                ? "text-[var(--primary)] border-[var(--primary)]"
                                : "text-[var(--text-muted)] border-transparent hover:text-[var(--foreground)]"
                                }`}
                        >
                            Caption Text
                        </button>
                    </div>
                </div>

                {/* Image Generation Settings */}
                {repromptMode === "poster" && (
                    <div className="space-y-5 animate-in fade-in duration-200">
                        {/* Section Title */}
                        <h3 className="text-sm font-semibold text-[var(--foreground)]">
                            Image Generation
                        </h3>

                        {/* Aspect Ratio */}
                        <div>
                            <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2 block">
                                Aspect Ratio
                            </label>
                            <div className="relative">
                                <select
                                    value={aspectRatio}
                                    onChange={(e) => setAspectRatio(e.target.value)}
                                    className="w-full appearance-none bg-[var(--background)] border border-[var(--card-border)] text-[var(--foreground)] px-3 py-2.5 rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none cursor-pointer hover:border-[var(--text-muted)] transition-colors"
                                >
                                    {ASPECT_RATIOS.map((ratio) => (
                                        <option key={ratio} value={ratio}>
                                            {ratio}
                                        </option>
                                    ))}
                                </select>
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none text-xs">
                                    ▼
                                </span>
                            </div>
                        </div>

                        {/* Style Selector */}
                        <div>
                            <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2 block">
                                Style
                            </label>
                            <div className="flex flex-wrap gap-2">
                                {STYLES.map((style) => (
                                    <button
                                        key={style}
                                        onClick={() => setSelectedStyle(style)}
                                        className={`text-xs px-3 py-2 rounded-lg border transition-all ${selectedStyle === style
                                            ? "bg-[var(--foreground)] border-[var(--foreground)] text-[var(--background)] font-medium"
                                            : "bg-[var(--background)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--text-muted)]"
                                            }`}
                                    >
                                        {style.split(" ")[0]}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Upload/Generate Input */}
                        <div>
                            <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2 block">
                                What do you want your image to be about?
                            </label>
                            <input
                                type="text"
                                value={repromptText}
                                onChange={(e) => setRepromptText(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && onReprompt()}
                                className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-2.5 px-3 text-sm text-[var(--foreground)] focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none placeholder:text-[var(--text-muted)]"
                                placeholder="e.g. A profit graph showing an upward trend..."
                            />
                        </div>

                        {/* Generate Button */}
                        <button
                            onClick={onGenerateImage}
                            disabled={isGeneratingImage}
                            className="w-full py-3 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-medium shadow-[var(--shadow-primary)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {isGeneratingImage ? (
                                <>
                                    <span className="animate-spin">🍌</span> Generating...
                                </>
                            ) : (
                                "Primary"
                            )}
                        </button>
                    </div>
                )}

                {/* Caption Text Settings */}
                {repromptMode === "caption" && (
                    <div className="space-y-5 animate-in fade-in duration-200">
                        <h3 className="text-sm font-semibold text-[var(--foreground)]">
                            Caption Editor
                        </h3>

                        {/* Reprompt Input */}
                        <div>
                            <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2 block">
                                Edit Instructions
                            </label>
                            <textarea
                                value={repromptText}
                                onChange={(e) => setRepromptText(e.target.value)}
                                className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-lg py-2.5 px-3 text-sm text-[var(--foreground)] focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent outline-none placeholder:text-[var(--text-muted)] min-h-[100px] resize-none"
                                placeholder="E.g., 'Make it punchier', 'Add more hashtags', 'Make it more professional'"
                            />
                        </div>

                        {/* Apply Button */}
                        <button
                            onClick={onReprompt}
                            disabled={actionLoading || !repromptText.trim()}
                            className="w-full py-3 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-medium shadow-[var(--shadow-primary)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            🔄 Apply Changes
                        </button>
                    </div>
                )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-[var(--card-border)] bg-[var(--background-secondary)]">
                <div className="flex items-center justify-between gap-3">
                    <button
                        onClick={onDecline}
                        disabled={actionLoading}
                        className="flex-1 px-4 py-2.5 rounded-lg border border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger)]/10 text-sm font-medium transition-colors disabled:opacity-50"
                    >
                        Decline
                    </button>
                    <button
                        onClick={onApprove}
                        disabled={actionLoading}
                        className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-medium shadow-[var(--shadow-primary)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        ✓ Approve
                    </button>
                </div>
            </div>
        </div>
    );
}
