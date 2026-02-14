"use client";

import { useState } from "react";
import TwitterDraftPreview from "./TwitterDraftPreview";
import LinkedInDraftPreview from "./LinkedInDraftPreview";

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
}

export default function LivePreview({
    draft,
    hashtags = [],
    loading,
    userName = "WInTheChat",
    userHandle = "@winthechat",
    onPostTwitter,
    onPostLinkedIn,
    isPosting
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
                    <div className="text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--background-tertiary)] mx-auto mb-4">
                            <span className="text-2xl text-[var(--text-muted)]">📱</span>
                        </div>
                        <p className="text-sm text-[var(--text-muted)]">
                            No content to preview
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="rounded-xl bg-[var(--card)] border border-[var(--card-border)] h-full flex flex-col overflow-hidden min-h-[600px]">
            {/* Header */}
            <div className="p-6 border-b border-[var(--card-border)] bg-[var(--card)] rounded-t-xl flex items-center justify-between">
                {/* Platform Toggle (Left) */}
                <div className="flex bg-[var(--background)] rounded-xl p-1 border border-[var(--card-border)]">
                    <button
                        onClick={() => setPreviewPlatform("twitter")}
                        className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 ${previewPlatform === "twitter"
                            ? "bg-[var(--background-tertiary)] text-[var(--foreground)]"
                            : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                            }`}
                    >
                        <span>X</span>
                        Twitter
                    </button>
                    <button
                        onClick={() => setPreviewPlatform("linkedin")}
                        className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 ${previewPlatform === "linkedin"
                            ? "bg-[var(--background-tertiary)] text-[var(--foreground)]"
                            : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                            }`}
                    >
                        <span>in</span>
                        LinkedIn
                    </button>
                </div>

                {/* Post Button (Right) */}
                <button
                    onClick={handlePost}
                    disabled={isPosting}
                    className="flex items-center gap-2 px-6 py-2 rounded-lg bg-[var(--background)] border border-[var(--card-border)] text-[var(--text-secondary)] font-bold text-xs uppercase tracking-wider hover:border-[var(--primary)] transition-all duration-200 hover:text-[var(--primary)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isPosting ? (
                        <span>Posting...</span>
                    ) : (
                        <>
                            <span>Post</span>
                            {previewPlatform === "twitter" ? (
                                <svg viewBox="0 0 24 24" className="w-3 h-3" fill="currentColor">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" className="w-3 h-3" fill="currentColor">
                                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                                </svg>
                            )}
                        </>
                    )}
                </button>
            </div>

            {/* Preview Content */}
            <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center min-h-0 scrollbar-thin scrollbar-thumb-[var(--card-border)] scrollbar-track-transparent">
                <div className="w-full max-w-[400px] border border-[var(--card-border)] rounded-xl overflow-hidden bg-[var(--card)] shrink-0">
                    {previewPlatform === "twitter" ? (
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
                    ) : (
                        <LinkedInDraftPreview
                            ticker={draft.ticker}
                            changePct={5.2}
                            content={draft.content}
                            hashtags={hashtags}
                            imageUrl={draft.imageUrl}
                            videoUrl={draft.videoUrl}
                            userName={userName}
                        />
                    )}
                </div>
            </div>

            {/* Footer info */}
            <div className="p-4 border-t border-[var(--card-border)] bg-[var(--card)]">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                    <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse shadow-[0_0_8px_var(--primary)]" />
                        Preview updates live
                    </span>
                    <span className="uppercase tracking-wider">
                        {previewPlatform === "twitter" ? "Twitter / X" : "LinkedIn"}
                    </span>
                </div>
            </div>
        </div>
    );
}
