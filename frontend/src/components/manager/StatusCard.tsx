"use client";

import { TrendingUp, TrendingDown, Cpu, Smartphone, Car } from "lucide-react";

interface Props {
    ticker: string;
    name: string;
    changePct: number;
    timeframe: string;
    status: string;
    isPositive: boolean;
    onSelect?: () => void;
    selected?: boolean;
}

export default function StatusCard({
    ticker,
    name,
    changePct,
    timeframe,
    status,
    isPositive,
    onSelect,
    selected
}: Props) {
    return (
        <button
            onClick={onSelect}
            className={`relative group flex flex-col justify-between p-5 rounded-xl border transition-all duration-300 w-full min-h-[140px] overflow-hidden ${selected
                ? "bg-[var(--background-secondary)] border-[var(--primary)] shadow-[0_0_15px_rgba(255,59,48,0.15)]"
                : "bg-[var(--card)] border-[var(--card-border)] hover:border-[var(--primary)]/50"
                }`}
        >
            {/* Background Gradient */}
            <div className={`absolute inset-0 bg-gradient-to-br opacity-5 pointer-events-none ${isPositive ? "from-emerald-500 to-transparent" : "from-red-500 to-transparent"
                }`} />

            {/* Top Row: Icon + Ticker + Change */}
            <div className="flex justify-between items-start w-full relative z-10">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-[var(--background-tertiary)] text-[var(--foreground)]">
                        {ticker === "NVDA" && <Cpu className="w-5 h-5" />}
                        {ticker === "AAPL" && <Smartphone className="w-5 h-5" />}
                        {ticker === "TSLA" && <Car className="w-5 h-5" />}
                    </div>
                    <div className="text-left">
                        <h3 className="text-lg font-black tracking-tight text-[var(--foreground)] leading-none mb-1">
                            {ticker}
                        </h3>
                        <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider opacity-70">
                            {name}
                        </p>
                    </div>
                </div>

                <div className={`px-2 py-1 rounded-md text-xs font-bold ${isPositive
                    ? "bg-emerald-500 text-white"
                    : "bg-red-500 text-white"
                    }`}>
                    {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                </div>
            </div>

            {/* Middle: Sparkline Placeholder */}
            <div className="relative h-12 w-full mt-2 opacity-80">
                {/* Simple SVG sparkline approximation */}
                <svg
                    viewBox="0 0 100 20"
                    className={`w-full h-full stroke-2 fill-none ${isPositive ? "stroke-emerald-500" : "stroke-red-500"
                        }`}
                    preserveAspectRatio="none"
                >
                    {isPositive ? (
                        <path d="M0 18 Q 20 15, 40 10 T 80 5 T 100 2" vectorEffect="non-scaling-stroke" />
                    ) : (
                        <path d="M0 2 Q 20 5, 40 12 T 80 16 T 100 18" vectorEffect="non-scaling-stroke" />
                    )}
                    {/* Fill for gradient effect under line */}
                    <path
                        d={isPositive ? "M0 18 Q 20 15, 40 10 T 80 5 T 100 2 V 20 H 0 Z" : "M0 2 Q 20 5, 40 12 T 80 16 T 100 18 V 20 H 0 Z"}
                        className={`stroke-none opacity-20 ${isPositive ? "fill-emerald-500" : "fill-red-500"}`}
                    />
                </svg>
            </div>

            {/* Bottom Row: Status + Time */}
            <div className="flex justify-between items-center w-full relative z-10 pt-2 border-t border-[var(--card-border)]/50">
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                    {status}
                </span>
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                    {timeframe} ago
                </span>
            </div>
        </button>
    );
}
