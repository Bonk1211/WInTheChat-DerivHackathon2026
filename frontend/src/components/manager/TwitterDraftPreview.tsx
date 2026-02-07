"use client";

interface Props {
    ticker: string;
    changePct: number;
    content: string;
    hashtags?: string[];
    imageUrl?: string; // Optional generated image URL
}

export default function TwitterDraftPreview({ ticker, changePct, content, hashtags = [], imageUrl }: Props) {
    const isPositive = changePct >= 0;

    return (
        <div className="bg-[var(--background)] border border-[var(--card-border)] rounded-xl p-6 max-w-2xl mx-auto shadow-[var(--shadow-s)]">
            <div className="flex gap-3">
                {/* Avatar */}
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-gray-700 to-gray-900 flex-shrink-0" />

                <div className="flex-1">
                    {/* Handle */}
                    <div className="flex items-center gap-1 mb-1">
                        <span className="font-bold text-sm text-[var(--foreground)]">Deriv Trading</span>
                        <span className="text-[var(--info)] text-sm">✓</span>
                        <span className="text-[var(--text-muted)] text-sm">@deriv_official</span>
                    </div>

                    {/* Content */}
                    <p className="text-[var(--text-secondary)] text-base leading-relaxed whitespace-pre-line mb-3">
                        {content}
                        {hashtags.length > 0 && (
                            <>
                                {"\n"}
                                <span className="text-[var(--info)]">{hashtags.map(h => `#${h}`).join(" ")}</span>
                            </>
                        )}
                    </p>

                    {/* Stock Card or Generated Image */}
                    <div className="w-full h-48 rounded-lg bg-[var(--background-tertiary)] border border-[var(--card-border)] flex items-center justify-center mb-3 overflow-hidden relative">
                        {imageUrl ? (
                            // Display generated Nano Banana image
                            <img
                                src={imageUrl}
                                alt={`AI generated image for ${ticker}`}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            // Default stock card placeholder
                            <>
                                <div
                                    className={`absolute inset-0 ${isPositive ? "bg-[var(--success)]/10" : "bg-[var(--danger)]/10"}`}
                                    style={{
                                        background: isPositive
                                            ? "linear-gradient(to right, rgba(75, 181, 67, 0.1), transparent)"
                                            : "linear-gradient(to right, rgba(239, 68, 68, 0.1), transparent)",
                                    }}
                                />
                                <div className="text-center relative z-10">
                                    <p className={`text-2xl font-bold ${isPositive ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                                        {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                                    </p>
                                    <p className="text-sm text-[var(--text-muted)]">{ticker} Intraday</p>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Social Icons */}
                    <div className="flex justify-between items-center text-[var(--text-muted)] max-w-sm mt-4">
                        <span className="hover:text-[var(--info)] cursor-pointer transition-colors">💬</span>
                        <span className="hover:text-[var(--success)] cursor-pointer transition-colors">🔁</span>
                        <span className="hover:text-[var(--danger)] cursor-pointer transition-colors">❤️</span>
                        <span className="hover:text-[var(--info)] cursor-pointer transition-colors">📊</span>
                        <span className="hover:text-[var(--info)] cursor-pointer transition-colors">📤</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
