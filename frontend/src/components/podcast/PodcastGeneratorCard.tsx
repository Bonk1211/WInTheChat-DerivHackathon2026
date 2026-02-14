"use client";

import { useState, useRef, useEffect } from "react";
import { Mic, Play, Pause, Loader2, BarChart2 } from "lucide-react";
import type { PodcastData } from "@/lib/types"; // We need to ensure types are shared or defined here

interface Props {
    podcast: PodcastData | null;
    generating: boolean;
    onGenerate: (voice: string) => void;
    progressStep: string;
    progressPct: number; // generation progress
    audioLoaded: boolean;
    playing: boolean;
    currentTime: number;
    duration: number;
    onTogglePlay: () => void;
    onSeek: (time: number) => void;
    error?: string | null;
}

const VOICE_OPTIONS = [
    { value: "Kore", label: "Pro Anchor (Female)" },
    { value: "Puck", label: "Energetic Host (Male)" },
    { value: "Charon", label: "Deep Analyst (Male)" },
    { value: "Aoede", label: "Warm Narrator (Female)" },
    { value: "Fenrir", label: "Bold Reporter (Male)" },
    { value: "Leda", label: "Calm & Polished (Female)" },
];

export default function PodcastGeneratorCard({
    podcast,
    generating,
    onGenerate,
    progressStep,
    progressPct, // generation progress
    audioLoaded,
    playing,
    currentTime,
    duration,
    onTogglePlay,
    onSeek,
    error
}: Props) {
    const [voice, setVoice] = useState("Kore");
    const progressRef = useRef<HTMLDivElement>(null);

    const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!duration || !progressRef.current) return;
        const rect = progressRef.current.getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / rect.width;
        onSeek(ratio * duration);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    const todayDate = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    });

    // ─── EMPTY / READY STATE ───
    if (!podcast && !generating) {
        return (
            <div className="flex h-full flex-col justify-between rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-sm">
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-red-400">Ready to Generate</span>
                    </div>

                    <h2 className="text-2xl font-bold text-white mb-1">Daily Market Briefing</h2>
                    <p className="text-xs text-[var(--text-muted)] mb-6">{todayDate}</p>

                    {/* Visual Placeholder */}
                    <div className="flex items-center justify-center gap-1 h-12 mb-6 opacity-30">
                        {[...Array(10)].map((_, i) => (
                            <div
                                key={i}
                                className="w-1 bg-red-500 rounded-full animate-pulse"
                                style={{
                                    height: `${Math.random() * 100}%`,
                                    animationDelay: `${i * 0.1}s`
                                }}
                            />
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    <select
                        value={voice}
                        onChange={(e) => setVoice(e.target.value)}
                        className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--background-tertiary)] px-3 py-2.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--primary)] transition-colors"
                    >
                        {VOICE_OPTIONS.map((v) => (
                            <option key={v.value} value={v.value}>
                                {v.label}
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={() => onGenerate(voice)}
                        className="w-full rounded-lg bg-[var(--primary)] py-3 text-sm font-bold text-white shadow-lg shadow-red-500/20 transition-transform active:scale-[0.98] hover:bg-red-500"
                    >
                        Generate Podcast
                    </button>
                </div>
            </div>
        );
    }

    // ─── GENERATING STATE ───
    if (generating) {
        return (
            <div className="flex h-full flex-col justify-center items-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-sm text-center">
                <div className="relative mb-6">
                    <div className="absolute inset-0 rounded-full border-4 border-[var(--primary)]/20"></div>
                    <div className="absolute inset-0 rounded-full border-4 border-t-[var(--primary)] border-r-[var(--primary)] border-b-transparent border-l-transparent animate-spin"></div>
                    <div className="h-16 w-16 rounded-full bg-[var(--background-tertiary)] flex items-center justify-center relative z-10">
                        <Mic size={24} className="text-[var(--primary)]" />
                    </div>
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Generating...</h3>
                <p className="text-xs text-[var(--text-muted)] mb-4 h-4">{progressStep}</p>

                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-[var(--background-tertiary)] rounded-full overflow-hidden mb-2">
                    <div
                        className="h-full bg-[var(--primary)] transition-all duration-300 ease-out"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>
                <p className="text-[10px] text-[var(--text-muted)]">{Math.round(progressPct)}%</p>
            </div>
        );
    }

    // ─── PLAYING STATE ───
    return (
        <div className="flex h-full flex-col justify-between rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-sm relative overflow-hidden">
            {/* Ambient background glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--primary)]/5 blur-[80px] rounded-full pointer-events-none -translate-y-1/2 translate-x-1/2"></div>

            {/* Header */}
            <div>
                <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                        <span className={`flex h-2 w-2 rounded-full ${playing ? 'bg-green-500 animate-pulse' : 'bg-[var(--text-muted)]'}`}></span>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                            {playing ? "Now Playing" : "Paused"}
                        </span>
                    </div>
                </div>
                <h2 className="text-xl font-bold text-white mb-1 leading-tight">Daily Market Briefing</h2>
                <p className="text-xs text-[var(--text-muted)]">{todayDate}</p>
            </div>

            {/* Visualizer (Fake) */}
            <div className="flex items-end justify-center gap-[3px] h-16 my-6 opacity-80">
                {[...Array(20)].map((_, i) => (
                    <div
                        key={i}
                        className={`w-1.5 rounded-full transition-all duration-300 ${playing ? 'bg-[var(--primary)]' : 'bg-[var(--text-muted)]/20'}`}
                        style={{
                            height: playing ? `${20 + Math.random() * 80}%` : '20%',
                            animation: playing ? `bounce 1s infinite ${i * 0.05}s` : 'none'
                        }}
                    />
                ))}
            </div>

            {/* Controls */}
            <div className="space-y-4">
                {/* Main Play Button */}
                <div className="flex justify-center">
                    <button
                        onClick={onTogglePlay}
                        disabled={!audioLoaded}
                        className="h-14 w-14 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-lg shadow-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {!audioLoaded ? (
                            <Loader2 size={20} className="animate-spin text-black" />
                        ) : playing ? (
                            <Pause size={24} fill="currentColor" />
                        ) : (
                            <Play size={24} fill="currentColor" className="ml-1" />
                        )}
                    </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                    <div
                        ref={progressRef}
                        className="h-1.5 w-full bg-[var(--background-tertiary)] rounded-full cursor-pointer group relative"
                        onClick={handleProgressClick}
                    >
                        <div
                            className="h-full bg-white rounded-full relative"
                            style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                        >
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 h-3 w-3 bg-white rounded-full shadow opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        </div>
                    </div>
                    <div className="flex justify-between text-[10px] text-[var(--text-muted)] font-mono">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(duration)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
