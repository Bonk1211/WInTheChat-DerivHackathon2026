"use client";

import { useState } from "react";

export interface GeneratedMediaItem {
    id: string;
    type: "image" | "video";
    url: string;
    style: string;
    prompt?: string;
    ticker?: string;
    createdAt: string;
}

const STORAGE_KEY = "winthechat_generated_media";

export function loadGeneratedMedia(): GeneratedMediaItem[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

export function saveGeneratedMedia(items: GeneratedMediaItem[]) {
    if (typeof window === "undefined") return;
    // Filter out items with large data URLs (base64 videos) to avoid exceeding localStorage quota (~5MB)
    const persistable = items.filter(item => item.url.length < 500_000);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    } catch {
        // Quota exceeded — clear old items and try again with fewer
        try {
            const trimmed = persistable.slice(0, 5);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
        } catch {
            // Still too large — give up silently
        }
    }
}

export function addGeneratedMedia(item: GeneratedMediaItem) {
    const items = loadGeneratedMedia();
    items.unshift(item);
    // Keep max 50 items to avoid bloating localStorage
    if (items.length > 50) items.length = 50;
    saveGeneratedMedia(items);
    return items;
}

export function removeGeneratedMedia(id: string) {
    const items = loadGeneratedMedia().filter((i) => i.id !== id);
    saveGeneratedMedia(items);
    return items;
}

interface Props {
    onSelect: (item: GeneratedMediaItem) => void;
    items: GeneratedMediaItem[];
    onDelete: (id: string) => void;
}

export default function PreviouslyGenerated({ onSelect, items, onDelete }: Props) {
    const [isExpanded, setIsExpanded] = useState(false);

    if (items.length === 0) return null;

    return (
        <div className="mb-4">
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2 hover:text-[var(--foreground)] transition-colors"
            >
                <span className="flex items-center gap-2">
                    <span>📁</span>
                    Previously Generated ({items.length})
                </span>
                <span
                    className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                >
                    ▼
                </span>
            </button>

            {isExpanded && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="grid grid-cols-3 gap-2 max-h-[280px] overflow-y-auto pr-1">
                        {items.map((item) => (
                            <div
                                key={item.id}
                                className="group relative rounded-lg border border-[var(--card-border)] overflow-hidden cursor-pointer hover:border-[var(--primary)] transition-all hover:shadow-lg"
                                onClick={() => onSelect(item)}
                            >
                                {/* Thumbnail */}
                                {item.type === "image" ? (
                                    <img
                                        src={item.url}
                                        alt={item.prompt || "Generated image"}
                                        className="w-full h-[80px] object-cover"
                                    />
                                ) : (
                                    <div className="relative w-full h-[80px] bg-[var(--background-tertiary)] flex items-center justify-center">
                                        <video
                                            src={item.url}
                                            className="w-full h-full object-cover"
                                            muted
                                            playsInline
                                        />
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                            <span className="text-white text-lg">▶</span>
                                        </div>
                                    </div>
                                )}

                                {/* Info overlay */}
                                <div className="p-1.5 bg-[var(--background)]">
                                    <div className="flex items-center justify-between gap-1">
                                        <span
                                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${item.type === "video"
                                                ? "bg-purple-500/10 text-purple-400"
                                                : "bg-blue-500/10 text-blue-400"
                                                }`}
                                        >
                                            {item.type === "video" ? "🎬 Vid" : "🖼️ Img"}
                                        </span>
                                        <span className="text-[9px] text-[var(--text-muted)] truncate max-w-[60px]">
                                            {item.style.split(" ")[0]}
                                        </span>
                                    </div>
                                </div>

                                {/* Delete button */}
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDelete(item.id);
                                    }}
                                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                                >
                                    ✕
                                </button>

                                {/* Hover overlay - "Use this" */}
                                <div className="absolute inset-0 flex items-center justify-center bg-[var(--primary)]/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                    <span className="text-[10px] font-bold text-[var(--primary)] bg-[var(--card)] px-2 py-1 rounded-full shadow-sm">
                                        Use this
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
