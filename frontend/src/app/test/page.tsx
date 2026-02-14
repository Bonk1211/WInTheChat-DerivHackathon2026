"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import ScalperMetricsPanel from "@/components/scalper/ScalperMetricsPanel";
import ScalperScenarios from "@/components/scalper/ScalperScenarios";
import InvestorDashboard from "@/components/investor/InvestorDashboard";

/* SSR-unsafe (canvas), so dynamic import with no SSR */
const ScalperChart = dynamic(
  () => import("@/components/scalper/ScalperChart"),
  { ssr: false }
);

/* ---------- types ---------- */
interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }
interface Overlay { t: number; ema_9: number | null; ema_13: number | null; ema_21: number | null; ema_50: number | null; bb_upper: number | null; bb_mid: number | null; bb_lower: number | null; vwap: number | null }
interface Marker { time: number; position: "aboveBar" | "belowBar" | "inBar"; color: string; shape: "arrowUp" | "arrowDown" | "circle" | "square"; text: string }
interface PriceLine { price: number; color: string; label: string; style: "solid" | "dashed" | "dotted" }
interface Pattern { type: string; desc: string }
interface Signal { action: "LONG" | "SHORT" | "WAIT"; confidence: string; entry: number | null; target: number | null; stop_loss: number | null; risk_reward: number | null; time_horizon_minutes: number | null; reasons: string[]; bull_score?: number; bear_score?: number }

interface LiveQuote { price: number; change: number; change_pct: number; high: number; low: number; open: number; volume: number; timestamp: number }

interface ScalperData {
  ticker: string;
  resolution: string;
  candles: Candle[];
  overlays: Overlay[];
  patterns: Pattern[];
  signal: Signal;
  markers: Marker[];
  lines: PriceLine[];
  timestamp: number;
}

/* ---------- constants ---------- */
const POPULAR_TICKERS = ["AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "GOOGL", "META", "AMD"];
const RESOLUTIONS = [
  { value: "1", label: "1 min" },
  { value: "5", label: "5 min" },
  { value: "15", label: "15 min" },
];

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/* ========================================================================= */
export default function ScalperTestPage() {
  const [ticker, setTicker] = useState("AAPL");
  const [resolution, setResolution] = useState("5");
  const [data, setData] = useState<ScalperData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* live price state */
  const [livePrice, setLivePrice] = useState<LiveQuote | null>(null);
  const [streaming, setStreaming] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /* indicator toggles */
  const [visibleIndicators, setVisibleIndicators] = useState({
    ema9: true,
    ema13: true,
    ema21: true,
    ema50: true,
    bollinger: true,
    vwap: true,
  });

  /* ---------- fetch full analysis ---------- */
  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/scalper/analysis?ticker=${ticker.toUpperCase()}&resolution=${resolution}&count=100`
      );
      if (!res.ok) throw new Error(`API ${res.status}: ${res.statusText}`);
      const json: ScalperData = await res.json();
      setData(json);
    } catch (e: any) {
      setError(e.message ?? "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [ticker, resolution]);

  /* ---------- SSE live price stream ---------- */
  const startStream = useCallback(() => {
    stopStream();

    // SSE for live price
    const es = new EventSource(
      `${API_BASE}/api/scalper/stream?ticker=${ticker.toUpperCase()}&interval=3`
    );
    es.onmessage = (event) => {
      try {
        const quote: LiveQuote = JSON.parse(event.data);
        if (quote.price > 0) {
          setLivePrice(quote); // Chart uses this via livePrice prop — no candle mutation
        }
      } catch { }
    };
    es.onerror = () => {
      // SSE failed — fall back to polling
      es.close();
      eventSourceRef.current = null;
      startPolling();
    };
    eventSourceRef.current = es;
    setStreaming(true);

    // Also re-run full analysis every 60s for updated indicators/signals
    refreshTimerRef.current = setInterval(fetchAnalysis, 60_000);
  }, [ticker, fetchAnalysis]);

  const startPolling = useCallback(() => {
    // Fallback: poll /scalper/quote every 3s
    const id = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/scalper/quote?ticker=${ticker.toUpperCase()}`);
        if (!res.ok) return;
        const quote: LiveQuote = await res.json();
        if (quote.price > 0) {
          setLivePrice(quote); // Chart uses this via livePrice prop — no candle mutation
        }
      } catch { }
    }, 3000);
    refreshTimerRef.current = id;
    setStreaming(true);
  }, [ticker]);

  const stopStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    setStreaming(false);
  }, []);

  /* cleanup on unmount */
  useEffect(() => () => stopStream(), [stopStream]);

  /* ---------- analyze + start streaming ---------- */
  const handleAnalyze = async () => {
    stopStream();
    setLivePrice(null); // Clear stale live price for previous ticker
    await fetchAnalysis();
  };

  /* start stream after data is loaded */
  useEffect(() => {
    if (data && !streaming && !loading) {
      startStream();
    }
  }, [data, loading]);

  const toggleStream = () => {
    if (streaming) {
      stopStream();
    } else if (data) {
      startStream();
    }
  };

  /* ---------- toggle indicator ---------- */
  const toggleIndicator = (key: keyof typeof visibleIndicators) => {
    setVisibleIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  /* ---------- simulation controls ---------- */
  const [simOffset, setSimOffset] = useState(0);
  const [simLoading, setSimLoading] = useState(false);

  const simAction = async (direction: "up" | "down" | "reset") => {
    setSimLoading(true);
    try {
      const endpoint = direction === "reset" ? "reset" : `price-${direction}`;
      const res = await fetch(
        `${API_BASE}/api/simulation/${endpoint}?ticker=${ticker.toUpperCase()}`,
        { method: "POST" }
      );
      if (res.ok) {
        const json = await res.json();
        setSimOffset(json.total_offset ?? 0);
      }
    } catch (e) {
      console.error("Simulation error:", e);
    } finally {
      setSimLoading(false);
    }
  };

  /* ---------- render ---------- */
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] font-[var(--font-primary)]">
      {/* --- Header --- */}
      <header className="border-b border-[var(--card-border)] bg-[var(--background-secondary)] px-6 py-4">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span className="text-[var(--primary)]">⚡</span>
              Scalper Terminal
            </h1>
            <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
              Short-term trading analysis • 1-15 minute trades
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Simulation controls */}
            <div className="flex items-center gap-1.5 bg-[var(--background)] rounded-lg px-2.5 py-1.5 border border-[var(--card-border)]">
              <span className="text-[10px] text-[var(--text-tertiary)] uppercase tracking-wider mr-1">Sim</span>
              <button
                onClick={() => simAction("up")}
                disabled={simLoading}
                className="px-2.5 py-1 rounded-md text-xs font-bold bg-green-600/20 border border-green-500/40 text-green-400 hover:bg-green-600/40 transition-colors disabled:opacity-50"
                title="Simulate price increase (+10%)"
              >
                ▲ Up
              </button>
              <button
                onClick={() => simAction("down")}
                disabled={simLoading}
                className="px-2.5 py-1 rounded-md text-xs font-bold bg-red-600/20 border border-red-500/40 text-red-400 hover:bg-red-600/40 transition-colors disabled:opacity-50"
                title="Simulate price decrease (-10%)"
              >
                ▼ Down
              </button>
              <button
                onClick={() => simAction("reset")}
                disabled={simLoading}
                className="px-2 py-1 rounded-md text-xs bg-[var(--background-tertiary)] text-[var(--text-muted)] hover:text-white transition-colors disabled:opacity-50"
                title="Reset simulation to real price"
              >
                ↺
              </button>
              {simOffset !== 0 && (
                <span className={`text-xs font-bold ml-1 ${simOffset > 0 ? "text-green-400" : "text-red-400"}`}>
                  {simOffset > 0 ? "+" : ""}{simOffset.toFixed(2)}
                </span>
              )}
            </div>

            {/* Live price ticker */}
            {livePrice && livePrice.price > 0 && (
              <div className="flex items-center gap-2 bg-[var(--background)] rounded-lg px-3 py-1.5 border border-[var(--card-border)]">
                <span className={`text-sm font-bold ${livePrice.change >= 0 ? "text-green-400" : "text-red-400"}`}>
                  ${livePrice.price.toFixed(2)}
                </span>
                <span className={`text-xs ${livePrice.change >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {livePrice.change >= 0 ? "+" : ""}{livePrice.change.toFixed(2)} ({livePrice.change_pct.toFixed(2)}%)
                </span>
                {streaming && (
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" title="Live" />
                )}
              </div>
            )}
            {data && (
              <div className="text-xs text-[var(--text-muted)]">
                Last analysis: {new Date(data.timestamp * 1000).toLocaleTimeString()}
              </div>
            )}
            <button
              onClick={toggleStream}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${streaming
                ? "bg-green-600/20 border-green-500 text-green-400"
                : "bg-[var(--card)] border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--text-tertiary)]"
                }`}
            >
              {streaming ? "● Live (3s)" : "○ Start Live"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-6 space-y-5">
        {/* --- Controls bar --- */}
        <div className="flex flex-wrap items-center gap-4 bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
          {/* Ticker input */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-[var(--text-tertiary)] uppercase tracking-wider">
              Ticker
            </label>
            <input
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && fetchAnalysis()}
              className="w-24 px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--card-border)] text-white text-sm font-bold text-center focus:outline-none focus:border-[var(--primary)]"
              placeholder="AAPL"
            />
          </div>

          {/* Quick tickers */}
          <div className="flex items-center gap-1.5">
            {POPULAR_TICKERS.map((t) => (
              <button
                key={t}
                onClick={() => { setTicker(t); }}
                className={`text-xs px-2.5 py-1.5 rounded-md transition-colors ${ticker === t
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--background)] text-[var(--text-tertiary)] hover:text-white hover:bg-[var(--background-tertiary)]"
                  }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Separator */}
          <div className="h-8 w-px bg-[var(--card-border)]" />

          {/* Resolution */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-[var(--text-tertiary)] uppercase tracking-wider">
              Interval
            </label>
            {RESOLUTIONS.map((r) => (
              <button
                key={r.value}
                onClick={() => setResolution(r.value)}
                className={`text-xs px-3 py-1.5 rounded-md transition-colors ${resolution === r.value
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--background)] text-[var(--text-tertiary)] hover:text-white"
                  }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Separator */}
          <div className="h-8 w-px bg-[var(--card-border)]" />

          {/* Analyze button */}
          <button
            onClick={handleAnalyze}
            disabled={loading || !ticker}
            className="px-5 py-2 rounded-lg bg-[var(--primary)] text-white text-sm font-bold hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-colors"
          >
            {loading ? "Analyzing..." : "Analyze"}
          </button>
        </div>

        {/* --- Indicator toggles --- */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--text-tertiary)] uppercase tracking-wider mr-2">
            Overlays:
          </span>
          {([
            { key: "ema9" as const, label: "EMA 9", color: "#00FF88" },
            { key: "ema13" as const, label: "EMA 13", color: "#00CCFF" },
            { key: "ema21" as const, label: "EMA 21", color: "#FF9900" },
            { key: "ema50" as const, label: "EMA 50", color: "#FF4466" },
            { key: "bollinger" as const, label: "Bollinger Bands", color: "#888888" },
            { key: "vwap" as const, label: "VWAP", color: "#FFD700" },
          ]).map(({ key, label, color }) => (
            <button
              key={key}
              onClick={() => toggleIndicator(key)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-all flex items-center gap-1.5 ${visibleIndicators[key]
                ? "border-white/20 bg-white/5"
                : "border-transparent bg-[var(--background-secondary)] opacity-40"
                }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: color }}
              />
              {label}
            </button>
          ))}
        </div>

        {/* --- Error --- */}
        {error && (
          <div className="bg-red-900/30 border border-red-500/50 text-red-300 rounded-lg p-4 text-sm">
            ❌ {error}
          </div>
        )}

        {/* --- Main layout: chart + panel --- */}
        {!data && !loading && !error && (
          <div className="text-center py-24">
            <div className="text-6xl mb-4">📈</div>
            <h2 className="text-xl font-bold text-[var(--text-secondary)] mb-2">
              Select a ticker and click Analyze
            </h2>
            <p className="text-sm text-[var(--text-tertiary)] max-w-md mx-auto">
              The system will calculate EMA ribbon, Bollinger Bands, VWAP, detect
              patterns, and generate a BUY / SELL / WAIT signal with entry, target,
              and stop loss levels drawn on the chart.
            </p>
          </div>
        )}

        {(data || loading) && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5">
            {/* Chart */}
            <div>
              {loading && !data ? (
                <div className="h-[520px] bg-[var(--card)] rounded-lg animate-pulse flex items-center justify-center">
                  <span className="text-[var(--text-tertiary)]">Loading chart…</span>
                </div>
              ) : data ? (
                <div>
                  {/* Chart title bar */}
                  <div className="flex items-center justify-between mb-2 px-1">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-white">
                        {data.ticker}
                      </span>
                      <span className="text-sm text-[var(--text-tertiary)]">
                        {data.resolution === "1" ? "1-Minute" : data.resolution === "5" ? "5-Minute" : "15-Minute"} Chart
                      </span>
                      {data.candles.length > 0 && (
                        <span className={`text-sm font-bold ${(livePrice?.change ?? (data.candles[data.candles.length - 1].c - data.candles[data.candles.length - 1].o)) >= 0
                          ? "text-green-400"
                          : "text-red-400"
                          }`}>
                          ${(livePrice?.price ?? data.candles[data.candles.length - 1].c).toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{data.candles.length} candles</span>
                    </div>
                  </div>

                  <ScalperChart
                    candles={data.candles}
                    overlays={data.overlays}
                    markers={data.markers}
                    lines={data.lines}
                    visibleIndicators={visibleIndicators}
                    livePrice={livePrice}
                  />

                  {/* Legend */}
                  <div className="flex flex-wrap items-center gap-4 mt-3 px-1 text-[10px] text-[var(--text-muted)]">
                    {data.lines.map((l, i) => (
                      <span key={i} className="flex items-center gap-1">
                        <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: l.color, borderBottom: l.style === "dashed" ? "1px dashed" : undefined }} />
                        {l.label}: ${l.price.toFixed(2)}
                      </span>
                    ))}
                    {data.markers.map((m, i) => (
                      <span key={`m${i}`} className="flex items-center gap-1">
                        <span style={{ color: m.color }} className="text-sm">{m.shape === "arrowUp" ? "▲" : m.shape === "arrowDown" ? "▼" : "●"}</span>
                        {m.text}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Metrics panel */}
            <div>
              <ScalperMetricsPanel
                signal={data?.signal ?? null}
                patterns={data?.patterns ?? []}
                currentPrice={
                  data && data.candles.length > 0
                    ? data.candles[data.candles.length - 1].c
                    : null
                }
                loading={loading}
              />
            </div>
          </div>
        )}

        {/* --- Strategy guide (collapsible) --- */}
        <details className="bg-[var(--card)] rounded-lg border border-[var(--card-border)] p-4">
          <summary className="text-sm font-bold text-[var(--text-secondary)] cursor-pointer hover:text-white transition-colors">
            📖 Scalper Strategy Quick Reference
          </summary>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              {
                title: "🟢 EMA Ribbon Bounce",
                when: "Price pulls back to EMA 9 and bounces with green candle",
                signal: "LONG",
                timeframe: "1-5 min",
              },
              {
                title: "📍 Bullish Pin Bar",
                when: "Long lower wick (2x body) at support level",
                signal: "LONG",
                timeframe: "1-5 min",
              },
              {
                title: "🔋 BB Squeeze Breakout",
                when: "Tight bands → price breaks above upper band with volume",
                signal: "LONG",
                timeframe: "5-15 min",
              },
              {
                title: "🏁 Bull Flag",
                when: "Sharp move up → tight consolidation → breakout above flag",
                signal: "LONG",
                timeframe: "5-15 min",
              },
              {
                title: "🔴 Bearish Ribbon",
                when: "Price below all EMAs, EMAs stacked downward",
                signal: "SHORT",
                timeframe: "1-5 min",
              },
              {
                title: "📍 Bearish Pin Bar",
                when: "Long upper wick (2x body) at resistance level",
                signal: "SHORT",
                timeframe: "1-5 min",
              },
              {
                title: "⬇ Below VWAP",
                when: "Price rejected at VWAP from below, sellers dominate",
                signal: "SHORT",
                timeframe: "1-5 min",
              },
              {
                title: "🔀 EMAs Tangled",
                when: "All EMA lines crossing — no clear trend direction",
                signal: "WAIT",
                timeframe: "—",
              },
              {
                title: "📊 Volume Spike",
                when: "Current volume > 200% average. Confirms direction.",
                signal: "CONFIRM",
                timeframe: "Any",
              },
            ].map((s, i) => (
              <div
                key={i}
                className="bg-[var(--background)] rounded-lg p-3 border border-[var(--card-border)]"
              >
                <div className="font-bold text-white mb-1">{s.title}</div>
                <div className="text-[var(--text-tertiary)] mb-2">{s.when}</div>
                <div className="flex items-center justify-between">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.signal === "LONG"
                      ? "bg-green-600/30 text-green-400"
                      : s.signal === "SHORT"
                        ? "bg-red-600/30 text-red-400"
                        : s.signal === "WAIT"
                          ? "bg-yellow-600/30 text-yellow-400"
                          : "bg-blue-600/30 text-blue-400"
                      }`}
                  >
                    {s.signal}
                  </span>
                  <span className="text-[var(--text-muted)]">{s.timeframe}</span>
                </div>
              </div>
            ))}
          </div>
        </details>

        {/* --- AI Scenario Recommendations (Scalper) --- */}
        {data && (
          <ScalperScenarios
            candles={data.candles}
            overlays={data.overlays}
            signal={data.signal}
            patterns={data.patterns}
            ticker={data.ticker}
          />
        )}

        {/* ================================================================= */}
        {/* Long-Term Investor Section                                        */}
        {/* ================================================================= */}
        <div className="border-t border-[var(--card-border)] pt-8 mt-4">
          <InvestorDashboard ticker={ticker} />
        </div>
      </main>
    </div>
  );
}
