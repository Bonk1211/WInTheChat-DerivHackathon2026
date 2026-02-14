"use client";

import React, { useEffect, useRef, useMemo } from "react";
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  ColorType,
  LineStyle,
  CrosshairMode,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  createSeriesMarkers,
  type Time,
} from "lightweight-charts";

/* ---------- types ---------- */
export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface Overlay {
  t: number;
  ema_9: number | null;
  ema_13: number | null;
  ema_21: number | null;
  ema_50: number | null;
  bb_upper: number | null;
  bb_mid: number | null;
  bb_lower: number | null;
  vwap: number | null;
}

export interface Marker {
  time: number;
  position: "aboveBar" | "belowBar" | "inBar";
  color: string;
  shape: "arrowUp" | "arrowDown" | "circle" | "square";
  text: string;
}

export interface PriceLine {
  price: number;
  color: string;
  label: string;
  style: "solid" | "dashed" | "dotted";
}

export interface VisibleIndicators {
  ema9: boolean;
  ema13: boolean;
  ema21: boolean;
  ema50: boolean;
  bollinger: boolean;
  vwap: boolean;
}

export interface LiveQuote {
  price: number;
  change: number;
  change_pct: number;
  high: number;
  low: number;
  open: number;
  volume: number;
  timestamp: number;
}

interface Props {
  candles: Candle[];
  overlays: Overlay[];
  markers: Marker[];
  lines: PriceLine[];
  visibleIndicators: VisibleIndicators;
  livePrice?: LiveQuote | null;
}

const LINE_STYLE_MAP: Record<string, LineStyle> = {
  solid: LineStyle.Solid,
  dashed: LineStyle.Dashed,
  dotted: LineStyle.Dotted,
};

/* ========================================================================= */
export default function ScalperChart({
  candles,
  overlays,
  markers,
  lines,
  visibleIndicators,
  livePrice,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  /* refs for series so we can .update() without re-creating the chart */
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const lastCandleRef = useRef<Candle | null>(null);

  /* helper: filter null values for lightweight-charts */
  const filterNull = (
    arr: { time: number; value: number | null }[]
  ): { time: number; value: number }[] =>
    arr.filter((d): d is { time: number; value: number } => d.value !== null);

  /*
   * Stable fingerprint for the analysis data.
   * Only changes on full re-analysis (new candle set), NOT on live price ticks.
   */
  const analysisId = useMemo(() => {
    if (candles.length === 0) return "";
    return `${candles[0].t}-${candles.length}-${markers.length}-${lines.length}`;
  }, [candles, markers, lines]);

  /* ---------- create / rebuild chart on full analysis or indicator toggle ---------- */
  useEffect(() => {
    if (!containerRef.current || candles.length === 0) return;

    /* tear down previous */
    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    }

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: 520,
      layout: {
        background: { type: ColorType.Solid, color: "#0E0E0E" },
        textColor: "#C0C0C0",
        fontFamily: "'Ubuntu', sans-serif",
      },
      grid: {
        vertLines: { color: "#1A1A1A" },
        horzLines: { color: "#1A1A1A" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#2A2A2A" },
      timeScale: {
        borderColor: "#2A2A2A",
        timeVisible: true,
        secondsVisible: false,
      },
    });
    chartRef.current = chart;

    /* --- candlestick --- */
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#4BB543",
      downColor: "#EF4444",
      borderDownColor: "#EF4444",
      borderUpColor: "#4BB543",
      wickDownColor: "#EF4444",
      wickUpColor: "#4BB543",
    });
    candleSeries.setData(
      candles.map((c) => ({
        time: c.t as unknown as Time,
        open: c.o,
        high: c.h,
        low: c.l,
        close: c.c,
      }))
    );
    candleSeriesRef.current = candleSeries as any;
    lastCandleRef.current = candles[candles.length - 1];

    /* --- markers (B / S labels) --- */
    if (markers.length) {
      createSeriesMarkers(
        candleSeries,
        markers.map((m) => ({
          time: m.time as unknown as Time,
          position: m.position,
          color: m.color,
          shape: m.shape,
          text: m.text,
        }))
      );
    }

    /* --- horizontal price lines (entry, target, stop) --- */
    for (const line of lines) {
      candleSeries.createPriceLine({
        price: line.price,
        color: line.color,
        lineWidth: 1,
        lineStyle: LINE_STYLE_MAP[line.style] ?? LineStyle.Solid,
        axisLabelVisible: true,
        title: line.label,
      });
    }

    /* --- EMA ribbon --- */
    const emaConfigs: {
      key: keyof VisibleIndicators;
      field: keyof Overlay;
      color: string;
      width: number;
    }[] = [
        { key: "ema9", field: "ema_9", color: "#00FF88", width: 1 },
        { key: "ema13", field: "ema_13", color: "#00CCFF", width: 1 },
        { key: "ema21", field: "ema_21", color: "#FF9900", width: 1 },
        { key: "ema50", field: "ema_50", color: "#FF4466", width: 1 },
      ];

    for (const ema of emaConfigs) {
      if (!visibleIndicators[ema.key]) continue;
      const series = chart.addSeries(LineSeries, {
        color: ema.color,
        lineWidth: ema.width as any,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      series.setData(
        filterNull(
          overlays.map((o) => ({ time: o.t, value: o[ema.field] as number | null }))
        ) as any
      );
    }

    /* --- Bollinger Bands --- */
    if (visibleIndicators.bollinger) {
      const bbUpper = chart.addSeries(LineSeries, {
        color: "rgba(136, 136, 136, 0.6)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      bbUpper.setData(
        filterNull(overlays.map((o) => ({ time: o.t, value: o.bb_upper }))) as any
      );

      const bbMid = chart.addSeries(LineSeries, {
        color: "rgba(136, 136, 136, 0.3)",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      bbMid.setData(
        filterNull(overlays.map((o) => ({ time: o.t, value: o.bb_mid }))) as any
      );

      const bbLower = chart.addSeries(LineSeries, {
        color: "rgba(136, 136, 136, 0.6)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      bbLower.setData(
        filterNull(overlays.map((o) => ({ time: o.t, value: o.bb_lower }))) as any
      );
    }

    /* --- VWAP --- */
    if (visibleIndicators.vwap) {
      const vwapSeries = chart.addSeries(LineSeries, {
        color: "#FFD700",
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      vwapSeries.setData(
        filterNull(overlays.map((o) => ({ time: o.t, value: o.vwap }))) as any
      );
    }

    /* --- Volume histogram --- */
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    });
    chart.priceScale("volume").applyOptions({
      scaleMargins: { top: 0.85, bottom: 0 },
    });
    volumeSeries.setData(
      candles.map((c) => ({
        time: c.t as unknown as Time,
        value: c.v,
        color: c.c >= c.o ? "rgba(75, 181, 67, 0.3)" : "rgba(239, 68, 68, 0.3)",
      }))
    );
    volumeSeriesRef.current = volumeSeries as any;

    /* --- resize handler --- */
    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", handleResize);

    /* fit content */
    chart.timeScale().fitContent();

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, [analysisId, visibleIndicators]);

  /* ---------- LIVE PRICE: smooth update of last candle (NO chart rebuild) ---------- */
  useEffect(() => {
    if (
      !livePrice ||
      livePrice.price <= 0 ||
      !candleSeriesRef.current ||
      !volumeSeriesRef.current ||
      !lastCandleRef.current
    )
      return;

    const last = lastCandleRef.current;
    const price = livePrice.price;

    /* Update the last candle in-place via series.update() — smooth, no flicker */
    candleSeriesRef.current.update({
      time: last.t as unknown as Time,
      open: last.o,
      high: Math.max(last.h, price),
      low: Math.min(last.l, price),
      close: price,
    });

    /* Update volume bar color based on new close vs open */
    const vol = livePrice.volume > 0 ? livePrice.volume : last.v;
    volumeSeriesRef.current.update({
      time: last.t as unknown as Time,
      value: vol,
      color: price >= last.o ? "rgba(75, 181, 67, 0.3)" : "rgba(239, 68, 68, 0.3)",
    } as any);

    /* Keep the ref in sync so next tick has correct high/low */
    lastCandleRef.current = {
      ...last,
      c: price,
      h: Math.max(last.h, price),
      l: Math.min(last.l, price),
      v: vol,
    };
  }, [livePrice]);

  return (
    <>
      <style jsx>{`
        div :global(a[href*="tradingview.com"]) {
          display: none !important;
        }
      `}</style>
      <div
        ref={containerRef}
        className="w-full rounded-lg overflow-hidden border border-[var(--card-border)]"
      />
    </>
  );
}
