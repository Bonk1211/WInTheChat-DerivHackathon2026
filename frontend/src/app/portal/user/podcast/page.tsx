"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { getDailyPodcastAudio, getDailyPodcastByDate, generateDailyPodcast, type PodcastProgress } from "@/lib/api";
import type { PodcastData } from "@/lib/types"; // Import from types.ts if not exported from api.ts
import { getActiveUserId } from "@/lib/user";
import PodcastGeneratorCard from "@/components/podcast/PodcastGeneratorCard";
import MarketMoodGauge from "@/components/podcast/MarketMoodGauge";
import PodcastHistory from "@/components/podcast/PodcastHistory";
import FeaturedBriefings from "@/components/podcast/FeaturedBriefings";

const DEFAULT_PODCAST_ID = "cc956619-032c-4fae-9300-ece87e1f8fd6"; // Latest podcast ID for faster loading

export default function PodcastPage() {
  const userId = getActiveUserId();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedPodcastId, setSelectedPodcastId] = useState<string | null>(DEFAULT_PODCAST_ID);

  // Podcast Data State
  const [podcast, setPodcast] = useState<PodcastData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Generation State
  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState("");
  const [progressPct, setProgressPct] = useState(0);

  // Audio State
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  // Load Audio function
  const loadAudio = useCallback(async (data: PodcastData) => {
    try {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const blob = await getDailyPodcastAudio(userId, data.date === new Date().toISOString().split('T')[0] ? undefined : data.date, data.id);
      const url = URL.createObjectURL(blob);
      blobUrlRef.current = url;

      const audio = new Audio(url);
      audio.addEventListener("loadedmetadata", () => {
        setDuration(audio.duration);
        setAudioLoaded(true);
      });
      audio.addEventListener("play", () => setPlaying(true));
      audio.addEventListener("pause", () => setPlaying(false));
      audio.addEventListener("timeupdate", () => setCurrentTime(audio.currentTime));
      audio.addEventListener("ended", () => {
        setPlaying(false);
        setCurrentTime(0);
      });

      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = audio;
    } catch (e) {
      console.error("Failed to load audio", e);
      setAudioLoaded(false);
      // Don't show critical error, just audio unavailable
    }
  }, [userId]);

  // Fetch Podcast (Initial or Date Selection)
  useEffect(() => {
    const fetchPodcast = async () => {
      // If no date selected, try to load today's podcast (but don't fail if strictly not found, just show generator)
      // Actually, standard behavior: try to load today's. If 404, show generator.
      // If date selected, load that date.

      const dateToFetch = selectedDate || new Date().toISOString().split('T')[0];
      const isToday = dateToFetch === new Date().toISOString().split('T')[0];

      setLoading(true);
      setError(null);
      setPodcast(null);
      setAudioLoaded(false);
      if (audioRef.current) {
        audioRef.current.pause();
        setPlaying(false);
      }

      try {
        // If we have a specific ID selected, use it. Otherwise fall back to date logic.
        // Note: getDailyPodcastByDate now supports podcastId as 3rd arg
        // If we have a specific ID selected, use it. Otherwise fall back to date logic.
        // Note: getDailyPodcastByDate now supports podcastId as 3rd arg
        const result = await getDailyPodcastByDate(userId, dateToFetch, selectedPodcastId || undefined);
        // Transform result to match PodcastData if needed (api returns compatible shape)
        setPodcast(result);
        loadAudio(result);
      } catch (e) {
        // If it's today and not found, that's normal -> Ready to Generate
        if (!isToday && !selectedPodcastId) {
          setError(e instanceof Error ? e.message : "Failed to load podcast");
        }
        // If today and not found, podcast remains null, UI shows Generator
      } finally {
        setLoading(false);
      }
    };

    fetchPodcast();
  }, [userId, selectedDate, selectedPodcastId, loadAudio]);

  const handleGenerate = async (voice: string) => {
    setGenerating(true);
    setError(null);
    setProgressStep("Initializing...");
    setProgressPct(0);

    const onProgress = (p: PodcastProgress) => {
      setProgressStep(p.step);
      setProgressPct(p.pct);
    };

    try {
      const result = await generateDailyPodcast(userId, undefined, voice, onProgress);
      setPodcast(result);
      loadAudio(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateNew = useCallback(() => {
    setSelectedPodcastId(null);
    setSelectedDate(null);
    setPodcast(null);
    setAudioLoaded(false);
    setPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []); // Empty deps as setters are stable

  const handleSelectPodcast = useCallback((id: string, date: string) => {
    setSelectedPodcastId(id);
    setSelectedDate(date);
  }, []);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(console.error);
    }
  };

  const seekTo = (time: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = time;
    setCurrentTime(time);
  };

  const handleChapterPlay = (pct: number) => {
    if (!audioRef.current || !duration) return;
    const time = (pct / 100) * duration;
    audioRef.current.currentTime = time;
    setCurrentTime(time);
    if (!playing) audioRef.current.play().catch(console.error);
  };

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-6rem)] w-full mx-auto overflow-hidden p-1">
      {/* Top Row: 3 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 flex-grow min-h-0">
        {/* Main Player / Generator (Left) */}
        <div className="lg:col-span-3 h-full">
          <PodcastGeneratorCard
            podcast={podcast}
            generating={generating}
            onGenerate={handleGenerate}
            progressStep={progressStep}
            progressPct={progressPct}
            audioLoaded={audioLoaded}
            playing={playing}
            currentTime={currentTime}
            duration={duration}
            onTogglePlay={togglePlay}
            onSeek={seekTo}
            error={error}
          />
        </div>

        {/* Market Mood (Center) */}
        <div className="lg:col-span-3 h-full">
          <MarketMoodGauge />
        </div>

        {/* History (Right) */}
        <div className="lg:col-span-4 h-full">
          <PodcastHistory
            // Pass undefined userId to fetch ALL podcasts
            // userId={userId} 
            selectedDate={selectedDate}
            selectedPodcastId={selectedPodcastId}
            onSelectPodcast={handleSelectPodcast}
            onGenerateNew={handleGenerateNew}
          />
        </div>
      </div>

      {/* Bottom Row: Featured Briefings */}
      <div className="flex-shrink-0">
        <FeaturedBriefings
          chapters={podcast?.chapters || []}
          duration={duration}
          onPlayChapter={handleChapterPlay}
        />
      </div>
    </div>
  );
}
