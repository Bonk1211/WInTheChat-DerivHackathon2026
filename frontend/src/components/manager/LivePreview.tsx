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
}

export default function LivePreview({ draft, hashtags = [], loading, userName = "WInTheChat", userHandle = "@winthechat" }: Props) {
    const [previewPlatform, setPreviewPlatform] = useState<"twitter" | "linkedin">("twitter");

    if (loading) {
        return (
            <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)]">
                    <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                        Live Preview
                    </h2>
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
                <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)]">
                    <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                        Live Preview
                    </h2>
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
        <div className="bg-[var(--card)] border border-[var(--card-border)] rounded-xl flex-1 flex flex-col shadow-[var(--shadow-m)] overflow-hidden h-full">
            {/* Header */}
            <div className="p-4 border-b border-[var(--card-border)] bg-[var(--background-secondary)]">
                <div className="flex items-center justify-between">
                    <h2 className="font-medium text-[var(--foreground)] flex items-center gap-2">
                        Live Preview
                    </h2>

                    {/* Platform Toggle */}
                    <div className="flex bg-[var(--background)] rounded-lg p-0.5 border border-[var(--card-border)]">
                        <button
                            onClick={() => setPreviewPlatform("twitter")}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${previewPlatform === "twitter"
                                ? "bg-[var(--card)] shadow-sm text-[var(--foreground)]"
                                : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                                }`}
                        >
                            <span>𝕏</span>
                            Twitter
                        </button>
                        <button
                            onClick={() => setPreviewPlatform("linkedin")}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${previewPlatform === "linkedin"
                                ? "bg-[var(--card)] shadow-sm text-[var(--foreground)]"
                                : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                                }`}
                        >
                            <span>in</span>
                            LinkedIn
                        </button>
                    </div>
                </div>
            </div>

            {/* Preview Content */}
            <div className="flex-1 overflow-y-auto p-4">
                <div className="flex justify-center">
                    <div className="w-full max-w-[360px]">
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
                                userName={userName}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Footer info */}
            <div className="p-3 border-t border-[var(--card-border)] bg-[var(--background-secondary)]">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" />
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
