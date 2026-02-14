"use client";

import { useState } from "react";
import TwitterDraftPreview from "./TwitterDraftPreview";
import LinkedInDraftPreview from "./LinkedInDraftPreview";
import { Smartphone } from "lucide-react";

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
    hashtags?: string[];
    loading: boolean;
    userName?: string;
    userHandle?: string;
    onPostTwitter: () => void;
    onPostLinkedIn: () => void;
    isPosting: boolean;
    isGeneratingImage?: boolean;
    isGeneratingVideo?: boolean;
}

export default function LivePreview({
    draft,
    hashtags = [],
    loading,
    userName = "WInTheChat",
    userHandle = "@winthechat",
    onPostTwitter,
    onPostLinkedIn,
    isPosting,
    isGeneratingImage = false,
    isGeneratingVideo = false
}: Props) {
    const [previewPlatform, setPreviewPlatform] = useState<"twitter" | "linkedin">("twitter");

    const handlePost = () => {
        if (previewPlatform === "twitter") {
            onPostTwitter();
        } else {
            onPostLinkedIn();
        }
    };

    if (loading) {
        return (
            <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)]">
                    {/* Header skeleton */}
                    <div className="h-8 w-32 bg-[var(--background-tertiary)] rounded-lg animate-pulse" />
                </div>
                <div className="flex-1 flex items-center justify-center p-6">
                    <div className="skeleton h-64 w-full rounded-xl" />
                </div>
            </div>
        );
    }

    if (!draft) {
        return (
            <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)] flex justify-end">
                    {/* Empty header or disabled post button could go here */}
                </div>
                <div className="flex-1 flex items-center justify-center p-6">
                    <div className="text-center flex flex-col items-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--background-tertiary)] mb-4">
                            <Smartphone className="w-8 h-8 text-[var(--text-muted)]" />
                        </div>
                        <p className="text-sm font-bold text-[var(--text-muted)]">
                            No content to preview
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    // Safety check for draft
    if (!draft) {
        return (
            <div className="rounded-xl bg-[var(--card)] border border-[var(--card-border)] h-full flex items-center justify-center min-h-[600px] text-[var(--text-muted)]">
                Select an event to generate a preview
            </div>
        );
    }

    // Using isPosting as loading state for now if loading prop is not appropriate
    // const loading = isPosting; // Removed to avoid duplicate identifier

    return (
        <div className="rounded-xl bg-[var(--card)] border border-[var(--card-border)] h-full flex flex-col overflow-hidden min-h-[600px]">
            {/* Header */}
            <div className="p-6 border-b border-[var(--card-border)] bg-[var(--card)] flex items-center justify-between">
                <h2 className="text-lg font-bold text-[var(--foreground)]">Live Preview</h2>

                {/* Platform Toggle */}
                <div className="flex bg-[#27272a] rounded-lg p-1 border border-transparent">
                    <button
                        onClick={() => setPreviewPlatform("twitter")}
                        className={`w-8 h-8 flex items-center justify-center rounded-md transition-all ${previewPlatform === "twitter"
                            ? "bg-[#3f3f46] text-white shadow-sm"
                            : "text-gray-500 hover:text-gray-300"
                            }`}
                    >
                        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                        </svg>
                    </button>
                    <button
                        onClick={() => setPreviewPlatform("linkedin")}
                        className={`w-8 h-8 flex items-center justify-center rounded-md transition-all ${previewPlatform === "linkedin"
                            ? "bg-[#3f3f46] text-white shadow-sm"
                            : "text-gray-500 hover:text-gray-300"
                            }`}
                    >
                        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Preview Content - Centered Phone Frame */}
            <div className="flex-1 overflow-hidden relative bg-[var(--background-secondary)] flex items-center justify-center p-8">
                {/* Grid Pattern Background */}
                <div className="absolute inset-0 opacity-[0.03]"
                    style={{
                        backgroundImage: `radial-gradient(circle at 1px 1px, var(--foreground) 1px, transparent 0)`,
                        backgroundSize: '24px 24px'
                    }}
                />

                {/* Phone Frame */}
                <div className="relative w-[320px] h-[600px] bg-black rounded-[40px] border-[8px] border-black shadow-2xl overflow-hidden ring-1 ring-white/10 z-10">
                    {/* Notch/Top Bar */}
                    <div className="absolute top-0 inset-x-0 h-7 bg-black z-20 flex justify-center items-end pb-1">
                        <div className="w-24 h-4 bg-black rounded-b-xl relative after:absolute after:inset-x-0 after:bottom-0 after:h-4 after:bg-black after:-z-10"></div>
                    </div>

                    {/* Time Status */}
                    <div className="absolute top-2 left-6 text-[10px] font-bold text-white z-30">9:41</div>
                    <div className="absolute top-2 right-6 flex gap-1 z-30">
                        <div className="w-3 h-2 bg-white rounded-[1px]" />
                        <div className="w-3 h-2 bg-white rounded-[1px]" />
                    </div>

                    {/* Notification/Loading Overlay */}
                    {loading && (
                        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#09090b] text-white">
                            <div className="w-16 h-16 rounded-full bg-[#27272a] flex items-center justify-center mb-6">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="opacity-50">
                                    <path d="M21 19V5C21 3.9 20.1 3 19 3H5C3.9 3 3 3.9 3 5V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19ZM8.5 13.5L11 16.51L14.5 12L19 18H5L8.5 13.5Z" fill="currentColor" />
                                </svg>
                            </div>
                            <p className="text-sm font-medium text-gray-400 mb-6">Generating preview...</p>
                            <div className="w-32 h-1 bg-[#27272a] rounded-full overflow-hidden">
                                <div className="h-full bg-red-600 w-1/3 animate-[shimmer_1s_infinite_linear] rounded-full" />
                            </div>
                        </div>
                    )}

                    {/* Screen Content */}
                    <div className="absolute inset-0 top-7 bottom-6 overflow-hidden">
                        <div className="w-full h-full overflow-y-auto no-scrollbar">
                            {previewPlatform === "twitter" ? (
                                <div className="min-h-full bg-black text-white">
                                    <TwitterDraftPreview
                                        ticker={draft.ticker}
                                        changePct={5.2}
                                        content={draft.content}
                                        hashtags={hashtags}
                                        imageUrl={draft.imageUrl}
                                        videoUrl={draft.videoUrl}
                                        userName={userName}
                                        userHandle={userHandle}
                                    />
                                </div>
                            ) : (
                                <div className="min-h-full bg-[#f3f2ef] text-black">
                                    <LinkedInDraftPreview
                                        ticker={draft.ticker}
                                        changePct={5.2}
                                        content={draft.content}
                                        hashtags={hashtags}
                                        imageUrl={draft.imageUrl}
                                        videoUrl={draft.videoUrl}
                                        userName={userName}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Image/Video Generation Progress Bar */}
                    {(isGeneratingImage || isGeneratingVideo) && (
                        <div className="absolute bottom-10 inset-x-0 z-40 px-6">
                            <div className="bg-black/70 backdrop-blur-md rounded-lg px-3 py-2 flex flex-col items-center gap-1.5">
                                <p className="text-[10px] font-medium text-white/80">
                                    {isGeneratingVideo ? "Generating Video..." : "Generating Image..."}
                                </p>
                                <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                                    <div className="h-full bg-[var(--primary)] rounded-full animate-[progress_2s_ease-in-out_infinite]" />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Navigation Bar Indicator */}
                    <div className="absolute bottom-2 inset-x-0 flex justify-center z-30 pointer-events-none">
                        <div className="w-32 h-1 bg-white/20 rounded-full backdrop-blur-md" />
                    </div>
                </div>
            </div>

            {/* Footer Action */}
            <div className="p-4 border-t border-[var(--card-border)] bg-[var(--card)] flex justify-end">
                <button
                    onClick={handlePost}
                    disabled={isPosting}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--foreground)] text-[var(--background)] font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                >
                    {isPosting ? (
                        <span>Posting...</span>
                    ) : (
                        <>
                            <span>Post to {previewPlatform === "twitter" ? "X" : "LinkedIn"}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
}
