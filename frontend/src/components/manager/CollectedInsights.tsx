"use client";

interface Insight {
    source: string;
    sourceType: "logo" | "badge";
    sentiment: "Bullish" | "Positive" | "Neutral" | "Bearish" | "Negative";
    quote: string;
}

interface Props {
    insights: Insight[];
}

const sentimentColors: Record<string, string> = {
    Bullish: "text-[var(--success)]",
    Positive: "text-[var(--success)]",
    Neutral: "text-[var(--text-muted)]",
    Bearish: "text-[var(--danger)]",
    Negative: "text-[var(--danger)]",
};

export default function CollectedInsights({ insights }: Props) {
    if (insights.length === 0) return null;

    return (
        <div className="mb-8">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3 flex items-center gap-2">
                <span className="text-sm">✨</span>
                Collected Insights
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {insights.map((insight, i) => (
                    <div
                        key={i}
                        className="bg-[var(--background)] border border-[var(--card-border)] p-4 rounded-lg"
                    >
                        <div className="flex items-center gap-2 mb-2">
                            {insight.sourceType === "badge" ? (
                                <span className="text-xs font-bold bg-[var(--info)]/20 text-[var(--info)] px-1.5 py-0.5 rounded">
                                    {insight.source}
                                </span>
                            ) : (
                                <span className="text-xs font-medium text-[var(--text-muted)]">
                                    {insight.source}
                                </span>
                            )}
                            <span className="text-xs text-[var(--text-muted)] ml-auto">
                                Sentiment:{" "}
                                <span className={sentimentColors[insight.sentiment] || "text-[var(--text-muted)]"}>
                                    {insight.sentiment}
                                </span>
                            </span>
                        </div>
                        <p className="text-sm text-[var(--text-secondary)] italic">
                            "{insight.quote}"
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}
