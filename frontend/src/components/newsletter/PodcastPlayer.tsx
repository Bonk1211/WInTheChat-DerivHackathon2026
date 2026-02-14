"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { generateDailyPodcast, getDailyPodcastAudio, getDailyPodcastByDate, type PodcastProgress } from "@/lib/api";
import {
  Mic,
  Play,
  Pause,
  Gauge,
  Clock,
  Radio,
  MessageCircle,
  ArrowRight,
  Newspaper,
  Check,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import TickerCards from "@/components/podcast/TickerCard";
import MarketMoodGauge from "@/components/podcast/MarketMoodGauge";
import KeyTakeaways from "@/components/podcast/KeyTakeaways";
import SourcesGrid from "@/components/podcast/SourcesGrid";

interface NewsArticle {
  headline: string;
  source: string;
  summary: string;
  datetime: number;
  url: string;
  ticker: string;
  type: string;
}

interface Chapter {
  label: string;
  estimated_pct: number;
}

interface PodcastData {
  id: string;
  script: string;
  date: string;
  event_count: number;
  duration_estimate: string;
  tickers: string[];
  news_data: NewsArticle[];
  key_takeaways: string[];
  chapters: Chapter[];
  cached: boolean;
}

interface Props {
  userId: string;
  selectedDate?: string | null;
  onDateChange?: (date: string | null) => void;
}

const VOICE_OPTIONS = [
  { value: "Kore", label: "Kore" },
  { value: "Puck", label: "Puck" },
  { value: "Charon", label: "Charon" },
  { value: "Aoede", label: "Aoede" },
  { value: "Fenrir", label: "Fenrir" },
  { value: "Leda", label: "Leda" },
];

const SPEED_OPTIONS = [1, 1.25, 1.5, 2];

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Check if US market is currently open (NYSE hours, rough check) */
function isMarketOpen(): boolean {
  const now = new Date();
  const et = new Date(
    now.toLocaleString("en-US", { timeZone: "America/New_York" })
  );
  const day = et.getDay();
  const hours = et.getHours();
  const minutes = et.getMinutes();
  const totalMin = hours * 60 + minutes;
  return day >= 1 && day <= 5 && totalMin >= 570 && totalMin < 960;
}

export default function PodcastPlayer({ userId, selectedDate, onDateChange }: Props) {
  const [podcast, setPodcast] = useState<PodcastData | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState("Kore");
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [hoveredChapter, setHoveredChapter] = useState<string | null>(null);
  const [progressStep, setProgressStep] = useState("");
  const [progressPctGen, setProgressPctGen] = useState(0);
  const router = useRouter();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const marketOpen = isMarketOpen();

  useEffect(() => {
    return () => {
      // Stop audio and clean up when component unmounts
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  const loadAudio = useCallback(async () => {
    if (!podcast || audioRef.current) return;

    try {
      const blob = await getDailyPodcastAudio(userId, selectedDate || undefined);
      const url = URL.createObjectURL(blob);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = url;

      const audio = new Audio(url);
      audio.addEventListener("loadedmetadata", () => {
        setDuration(audio.duration);
        setAudioLoaded(true);
      });
      audio.addEventListener("play", () => setPlaying(true));
      audio.addEventListener("pause", () => setPlaying(false));
      audio.addEventListener("timeupdate", () =>
        setCurrentTime(audio.currentTime)
      );
      audio.addEventListener("ended", () => {
        setPlaying(false);
        setCurrentTime(0);
      });
      audioRef.current = audio;
    } catch (e) {
      console.error("Failed to load podcast audio:", e);
      setAudioLoaded(false);
      setError(
        "Audio unavailable. Read the market briefing below."
      );
    }
  }, [podcast, userId, selectedDate]);

  useEffect(() => {
    if (podcast && !audioRef.current) loadAudio();
  }, [podcast, loadAudio]);

  // Load podcast for selected date
  useEffect(() => {
    if (!selectedDate) return;

    const loadHistoricalPodcast = async () => {
      setLoading(true);
      setError(null);
      setPodcast(null);
      setAudioLoaded(false);
      
      // Clean up previous audio
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      
      // Reset audio state
      setPlaying(false);
      setCurrentTime(0);
      setDuration(0);

      try {
        const result = await getDailyPodcastByDate(userId, selectedDate);
        setPodcast({
          id: result.id,
          script: result.script,
          date: result.date,
          event_count: result.event_count,
          duration_estimate: result.duration_estimate,
          tickers: result.tickers,
          news_data: result.news_data || [],
          key_takeaways: result.key_takeaways || [],
          chapters: result.chapters || [],
          cached: true,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load podcast");
      } finally {
        setLoading(false);
      }
    };

    loadHistoricalPodcast();
  }, [selectedDate, userId]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setProgressStep("Starting...");
    setProgressPctGen(0);

    // Clean up previous audio if exists
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlaying(false);
      setCurrentTime(0);
      setAudioLoaded(false);
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }

    const onProgress = (p: PodcastProgress) => {
      setProgressStep(p.step);
      setProgressPctGen(Math.max(0, Math.min(100, p.pct)));
    };

    try {
      const result = await generateDailyPodcast(userId, undefined, voice, onProgress);
      setPodcast({
        id: result.id,
        script: result.script,
        date: result.date,
        event_count: result.event_count,
        duration_estimate: result.duration_estimate,
        tickers: result.tickers,
        news_data: result.news_data || [],
        key_takeaways: result.key_takeaways || [],
        chapters: result.chapters || [],
        cached: result.cached,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate podcast");
    } finally {
      setGenerating(false);
      setProgressStep("");
      setProgressPctGen(0);
    }
  };

  const togglePlay = async () => {
    if (!audioRef.current) return;
    try {
      if (playing) {
        audioRef.current.pause();
      } else {
        await audioRef.current.play();
      }
    } catch (e) {
      console.error("Playback error:", e);
      setPlaying(false);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    if (audioRef.current) audioRef.current.playbackRate = speed;
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !progressRef.current || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const newTime = ratio * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const seekToChapter = (pct: number) => {
    if (!audioRef.current || !duration) return;
    const newTime = (pct / 100) * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Check if viewing a historical podcast (not today)
  const todayStr = new Date().toISOString().split('T')[0];
  const isHistoricalView = selectedDate && selectedDate !== todayStr;

  // ---- Loading historical podcast ----
  if (loading) {
    return (
      <div className="space-y-4">
        <MarketMoodGauge />
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)]">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary)]/15">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Loading Podcast...
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Fetching podcast for {selectedDate}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- Not yet generated: show generate card ----
  if (!podcast && !generating && !selectedDate) {
    return (
      <div className="space-y-4">
        <MarketMoodGauge />

        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <div className="mb-1 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary)]/15">
                  <Mic size={16} className="text-[var(--primary)]" />
                </div>
                <h2 className="text-lg font-bold text-[var(--foreground)]">
                  Daily Market Briefing
                </h2>
              </div>
              <p className="text-sm text-[var(--text-muted)]">
                {today} — Generate an AI podcast summarizing today&apos;s
                market news and personalized coaching.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </select>
              <button
                onClick={handleGenerate}
                className="flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)] active:scale-[0.98]"
              >
                <Play size={14} />
                Generate Podcast
              </button>
            </div>
          </div>
          {error && (
            <div className="mt-3 rounded-lg bg-[var(--danger)]/10 px-4 py-2 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (generating) {
    const STEPS = [
      { label: "Checking cache", pct: 5 },
      { label: "Fetching market news", pct: 10 },
      { label: "Writing podcast script", pct: 30 },
      { label: "Analyzing content", pct: 50 },
      { label: "Generating audio", pct: 60 },
      { label: "Saving podcast", pct: 90 },
    ];

    return (
      <div className="space-y-4">
        <MarketMoodGauge />
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)]">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary)]/15">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Generating Your Podcast...
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {progressStep || "Starting..."} &mdash; This may take 30-60 seconds.
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--background-tertiary)]">
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-all duration-700 ease-out"
              style={{ width: `${progressPctGen}%` }}
            />
          </div>

          {/* Step checklist */}
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
            {STEPS.map((s) => {
              const isDone = progressPctGen > s.pct;
              const isActive = progressStep === s.label;
              return (
                <div key={s.label} className="flex items-center gap-2">
                  {isDone ? (
                    <Check size={14} className="text-emerald-400" />
                  ) : isActive ? (
                    <Loader2 size={14} className="animate-spin text-[var(--primary)]" />
                  ) : (
                    <div className="h-3.5 w-3.5 rounded-full border border-[var(--card-border)]" />
                  )}
                  <span
                    className={`text-xs ${
                      isDone
                        ? "text-emerald-400"
                        : isActive
                          ? "font-medium text-[var(--foreground)]"
                          : "text-[var(--text-muted)]"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // No podcast for selected date
  if (!podcast && selectedDate) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => onDateChange?.(null)}
          className="flex items-center gap-2 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm text-[var(--foreground)] transition hover:border-[var(--primary)]/40 hover:bg-[var(--primary)]/5"
        >
          <ArrowLeft size={14} />
          Back to Today
        </button>
        <MarketMoodGauge />
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-s)]">
          <div className="text-center py-8">
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              No Podcast Found
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {error || `No podcast exists for ${selectedDate}`}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Should never reach here without a podcast, but safety check
  if (!podcast) {
    return null;
  }

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden">
      {isHistoricalView && onDateChange && (
        <button
          onClick={() => onDateChange(null)}
          className="flex items-center gap-2 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm text-[var(--foreground)] transition hover:border-[var(--primary)]/40 hover:bg-[var(--primary)]/5"
        >
          <ArrowLeft size={14} />
          Back to Today
        </button>
      )}
      <div className="space-y-4 w-full">
        <MarketMoodGauge />
        <TickerCards tickers={podcast.tickers} />
      </div>
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow-s)] overflow-hidden">
        {error && podcast && (
          <div className="border-b border-[var(--card-border)] bg-[var(--warning)]/10 px-6 py-3">
            <p className="text-xs text-[var(--warning)]">{error}</p>
          </div>
        )}
        <div className="border-b border-[var(--card-border)] px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary)]/15">
                <Mic size={18} className="text-[var(--primary)]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[var(--foreground)]">
                    Daily Market Briefing
                  </h2>
                  <span
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      marketOpen
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-[var(--background-tertiary)] text-[var(--text-muted)]"
                    }`}
                  >
                    {marketOpen && (
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      </span>
                    )}
                    {marketOpen ? "Market Open" : "Market Closed"}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>
                    {today} &middot; {podcast.news_data.length} sources &middot;{" "}
                    {podcast.duration_estimate}
                  </span>
                  <span className="flex items-center gap-1 text-[10px]">
                    <Clock size={10} />
                    Last updated:{" "}
                    {new Date().toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={togglePlay}
              disabled={!audioLoaded}
              className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full transition ${
                audioLoaded
                  ? "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] active:scale-95"
                  : "bg-[var(--background-tertiary)] text-[var(--text-muted)] cursor-not-allowed"
              }`}
            >
              {!audioLoaded ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : playing ? (
                <Pause size={18} />
              ) : (
                <Play size={18} className="ml-0.5" />
              )}
            </button>

            <div className="flex-1">
              <div
                ref={progressRef}
                className="group relative h-2 cursor-pointer rounded-full bg-[var(--background-tertiary)]"
                onClick={handleProgressClick}
              >
                <div
                  className="absolute left-0 top-0 h-full rounded-full bg-[var(--primary)] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
                <div
                  className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-[var(--primary)] opacity-0 shadow-md transition group-hover:opacity-100"
                  style={{ left: `calc(${progressPct}% - 6px)` }}
                />
                {podcast.chapters.map((ch, i) => (
                  <div
                    key={i}
                    className="absolute top-1/2 -translate-y-1/2"
                    style={{ left: `${ch.estimated_pct}%` }}
                    onMouseEnter={() => setHoveredChapter(ch.label)}
                    onMouseLeave={() => setHoveredChapter(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      seekToChapter(ch.estimated_pct);
                    }}
                  >
                    <div className="h-3 w-1 rounded-full bg-[var(--foreground)]/30 transition hover:bg-[var(--foreground)]/60 cursor-pointer" />
                    {hoveredChapter === ch.label && (
                      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--foreground)] px-2 py-1 text-[10px] font-medium text-[var(--background)]">
                        {ch.label}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-1.5 flex justify-between text-[10px] text-[var(--text-muted)]">
                <span>{formatTime(currentTime)}</span>
                <span>
                  {duration > 0
                    ? formatTime(duration)
                    : podcast.duration_estimate || "--:--"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Gauge size={12} className="text-[var(--text-muted)]" />
              {SPEED_OPTIONS.map((speed) => (
                <button
                  key={speed}
                  onClick={() => handleSpeedChange(speed)}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    playbackRate === speed
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>
          {podcast.chapters.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {podcast.chapters.map((ch, i) => {
                const chTimeSec = duration > 0 ? (ch.estimated_pct / 100) * duration : 0;
                return (
                  <button
                    key={i}
                    onClick={() => seekToChapter(ch.estimated_pct)}
                    className="flex items-center gap-1 rounded-md border border-[var(--card-border)] bg-[var(--background)] px-2 py-1 text-[10px] text-[var(--text-muted)] transition hover:border-[var(--primary)]/40 hover:text-[var(--foreground)]"
                  >
                    <Radio size={8} />
                    <span className="font-medium">{ch.label}</span>
                    {duration > 0 && (
                      <span className="text-[var(--text-muted)]">
                        {formatTime(chTimeSec)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <KeyTakeaways takeaways={podcast.key_takeaways} />
      {podcast.script && (
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[var(--card-border)] px-6 py-3">
            <Newspaper size={14} className="text-[var(--primary)]" />
            <span className="text-sm font-semibold text-[var(--foreground)]">
              Market Briefing
            </span>
          </div>
          <div className="px-6 py-5">
            <div className="prose prose-sm prose-invert max-w-none">
              <p className="whitespace-pre-wrap text-sm leading-[1.8] text-[var(--text-secondary)]">
                {podcast.script}
              </p>
            </div>
          </div>
        </div>
      )}
      {podcast.tickers && podcast.tickers.length > 0 && (
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4">
          <div className="mb-3 text-xs font-semibold text-[var(--text-muted)]">
            Mentioned Tickers
          </div>
          <div className="flex flex-wrap gap-2">
            {podcast.tickers.map((ticker) => {
              const count = podcast.news_data.filter(
                (n) => n.ticker === ticker
              ).length;
              return (
                <span
                  key={ticker}
                  className="flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-2.5 py-1.5 text-xs"
                >
                  <span className="font-semibold text-[var(--foreground)]">
                    {ticker}
                  </span>
                  {count > 0 && (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      ({count})
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}
      <SourcesGrid newsData={podcast.news_data} />
      <button
        onClick={() => {
          // Stop audio playback before navigating
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
            setPlaying(false);
          }
          const context = {
            type: "podcast_briefing",
            date: today,
            tickers: podcast.tickers,
            key_takeaways: podcast.key_takeaways,
            script: podcast.script.slice(0, 3000),
            source_count: podcast.news_data.length,
          };
          const encoded = btoa(encodeURIComponent(JSON.stringify(context)));
          router.push(`/portal/user/chat?context=${encoded}`);
        }}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)] active:scale-[0.99]"
      >
        <MessageCircle size={16} />
        Chat with AI about today&apos;s briefing
        <ArrowRight size={16} />
      </button>
    </div>
  );
}
