import { useEffect, useRef, useState } from "react";
import { Brain, ChevronDown, ChevronUp } from "lucide-react";

interface Props {
    logs: string[];
    isLoading?: boolean;
}

export default function CyclingReasoning({ logs, isLoading = false }: Props) {
    const [expanded, setExpanded] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom when new logs arrive
    useEffect(() => {
        if (scrollRef.current && expanded) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [logs, expanded]);

    // Auto-expand when first log arrives
    useEffect(() => {
        if (logs.length === 1) setExpanded(true);
    }, [logs.length]);

    if (logs.length === 0 && !isLoading) return null;

    const latestLog = logs[logs.length - 1] || "Initializing...";

    return (
        <div className="rounded-2xl bg-[var(--background)] shadow-neu-pressed overflow-hidden transition-all duration-300">
            {/* Header - always visible */}
            <button
                onClick={() => setExpanded(!expanded)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left group"
            >
                {/* Pulsing brain icon */}
                <div className="relative flex-shrink-0">
                    {isLoading && (
                        <div className="absolute inset-0 bg-[var(--primary)]/20 rounded-full animate-ping" />
                    )}
                    <div className={`relative p-1.5 rounded-full transition-colors ${
                        isLoading
                            ? "text-[var(--primary)]"
                            : "text-emerald-500"
                    }`}>
                        <Brain className="w-4 h-4" />
                    </div>
                </div>

                {/* Latest step + status */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            {isLoading ? "AI Reasoning" : "Reasoning Complete"}
                        </span>
                        {isLoading && (
                            <div className="flex gap-0.5">
                                {[0, 1, 2].map((i) => (
                                    <div
                                        key={i}
                                        className="w-1 h-1 rounded-full bg-[var(--primary)] animate-bounce"
                                        style={{ animationDelay: `${i * 150}ms` }}
                                    />
                                ))}
                            </div>
                        )}
                        {!isLoading && (
                            <span className="text-[10px] text-emerald-500 font-bold">Done</span>
                        )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5 font-medium">
                        {latestLog}
                    </p>
                </div>

                {/* Step count + expand toggle */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                        {logs.length} {logs.length === 1 ? "step" : "steps"}
                    </span>
                    <div className="p-1 rounded-lg text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] transition-colors">
                        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </div>
                </div>
            </button>

            {/* Expanded reasoning trace */}
            <div
                className={`transition-all duration-300 ease-in-out overflow-hidden ${
                    expanded ? "max-h-48 opacity-100" : "max-h-0 opacity-0"
                }`}
            >
                <div className="border-t border-[var(--card)]" />
                <div
                    ref={scrollRef}
                    className="px-4 py-3 space-y-1.5 overflow-y-auto max-h-44 scrollbar-thin"
                >
                    {logs.map((log, i) => (
                        <div
                            key={i}
                            className="flex items-start gap-2.5 animate-in fade-in slide-in-from-bottom-1 duration-300"
                            style={{ animationDelay: `${Math.min(i * 50, 200)}ms` }}
                        >
                            {/* Step connector line */}
                            <div className="flex flex-col items-center flex-shrink-0 pt-1">
                                <div className={`w-1.5 h-1.5 rounded-full ${
                                    i === logs.length - 1 && isLoading
                                        ? "bg-[var(--primary)] shadow-[0_0_6px_var(--primary)]"
                                        : "bg-[var(--text-muted)]/40"
                                }`} />
                                {i < logs.length - 1 && (
                                    <div className="w-px h-full min-h-[8px] bg-[var(--text-muted)]/20 mt-0.5" />
                                )}
                            </div>
                            <p className={`text-xs leading-relaxed ${
                                i === logs.length - 1 && isLoading
                                    ? "text-[var(--foreground)] font-medium"
                                    : "text-[var(--text-muted)]"
                            }`}>
                                {log}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
