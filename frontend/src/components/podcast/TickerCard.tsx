"use client";

import { useEffect, useRef, memo } from "react";

const TradingViewWidget = memo(function TradingViewWidget({
  symbol,
}: {
  symbol: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = "";
    const widgetDiv = document.createElement("div");
    widgetDiv.className = "tradingview-widget-container__widget";
    container.appendChild(widgetDiv);
    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbol: symbol,
      width: "100%",
      height: "100%",
      locale: "en",
      dateRange: "1D",
      colorTheme: "dark",
      isTransparent: true,
      autosize: true,
      largeChartUrl: "",
    });
    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [symbol]);

  return (
    <div
      ref={containerRef}
      className="tradingview-widget-container"
      style={{ height: "100%", width: "100%" }}
    />
  );
});

interface Props {
  tickers: string[];
}

export default function TickerCards({ tickers }: Props) {
  if (!tickers.length) return null;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 h-full w-full">
      {tickers.map((ticker) => (
        <div
          key={ticker}
          className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden min-w-0"
          style={{ minHeight: "178px" }}
        >
          <TradingViewWidget symbol={ticker} />
        </div>
      ))}
    </div>
  );
}
