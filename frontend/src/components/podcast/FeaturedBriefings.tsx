"use client";

import { Play, LineChart, PieChart, Zap, Globe, TrendingUp } from "lucide-react";

interface Chapter {
    label: string;
    estimated_pct: number;
}

interface Props {
    chapters: Chapter[];
    duration: number; // total duration to calc chapter time
    onPlayChapter: (pct: number) => void;
}

const getIconForChapter = (label: string) => {
    const l = label.toLowerCase();
    if (l.includes("tech") || l.includes("sector")) return <PieChart size={20} className="text-purple-400" />;
    if (l.includes("macro") || l.includes("fed") || l.includes("economy")) return <Globe size={20} className="text-blue-400" />;
    if (l.includes("strategy") || l.includes("risk")) return <Zap size={20} className="text-yellow-400" />;
    if (l.includes("market") || l.includes("movers")) return <TrendingUp size={20} className="text-green-400" />;
    return <LineChart size={20} className="text-blue-500" />;
};

const getDescriptionForChapter = (label: string) => {
    // Placeholder descriptions based on likely content
    const l = label.toLowerCase();
    if (l.includes("intro")) return "Opening remarks and market overview.";
    if (l.includes("macro")) return "Analysis of broader economic trends.";
    if (l.includes("sector")) return "Deep dive into specific market sectors.";
    if (l.includes("crypto")) return "Updates on digital assets and blockchain.";
    if (l.includes("closing")) return "Summary of the day's key takeaways.";
    return "Detailed analysis of this segment.";
};

export default function FeaturedBriefings({ chapters, duration, onPlayChapter }: Props) {
    if (!chapters || chapters.length === 0) return null;

    return (
        <div className="mt-8">
            <div className="flex items-center gap-2 mb-4">
                <div className="h-5 w-5 rounded-full bg-red-500/20 flex items-center justify-center">
                    <span className="text-red-500 text-xs">✦</span>
                </div>
                <h3 className="text-lg font-bold text-white">Featured Briefings</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {chapters.map((chapter, i) => {
                    // Calculate duration of this chapter roughly? 
                    // We only have start percentage. 
                    // We can estimate duration by checking next chapter or end.
                    const startPct = chapter.estimated_pct;
                    const nextChapter = chapters[i + 1];
                    const endPct = nextChapter ? nextChapter.estimated_pct : 100;
                    const pctDuration = endPct - startPct;
                    const seconds = (pctDuration / 100) * (duration || 300); // fallback 5 min
                    const timeStr = `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

                    return (
                        <div
                            key={i}
                            className="group relative rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 transition-all hover:bg-[var(--card)]/80 hover:border-[var(--primary)]/30"
                        >
                            <div className="absolute top-4 right-4 rounded-md bg-[var(--background-tertiary)] px-2 py-1 text-[10px] font-mono text-[var(--text-muted)]">
                                {timeStr}
                            </div>

                            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--background-tertiary)] group-hover:bg-[var(--primary)]/10 transition-colors">
                                {getIconForChapter(chapter.label)}
                            </div>

                            <h4 className="text-sm font-bold text-white mb-2 line-clamp-1">{chapter.label}</h4>
                            <p className="text-xs text-[var(--text-muted)] line-clamp-2 mb-6 h-8">
                                {getDescriptionForChapter(chapter.label)}
                            </p>

                            <button
                                onClick={() => onPlayChapter(chapter.estimated_pct)}
                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--background-tertiary)] py-2 text-xs font-semibold text-[var(--foreground)] transition-colors group-hover:bg-[var(--primary)] group-hover:text-white"
                            >
                                <Play size={12} fill="currentColor" />
                                Play Segment
                            </button>

                            {/* Decorative side accent */}
                            <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-gradient-to-b from-[var(--primary)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
