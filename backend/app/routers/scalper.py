"""Scalper analysis endpoints — EMA ribbon, Bollinger Bands, VWAP, pattern detection, signals."""

import asyncio
import logging
import math
import os
import time
from typing import Any

import httpx
import yfinance as yf
from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse

router = APIRouter(tags=["scalper"])
logger = logging.getLogger(__name__)

FINNHUB_BASE = "https://finnhub.io/api/v1"

# ---------------------------------------------------------------------------
# Price simulation — in-memory offset per ticker
# ---------------------------------------------------------------------------
_sim_offset: dict[str, float] = {}          # ticker -> cumulative $ offset
_SIM_STEP_PCT = 0.10                         # default 10% step


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _ema(values: list[float], period: int) -> list[float | None]:
    """Compute Exponential Moving Average."""
    result: list[float | None] = [None] * len(values)
    if len(values) < period:
        return result
    k = 2 / (period + 1)
    # seed with SMA
    sma = sum(values[:period]) / period
    result[period - 1] = sma
    prev = sma
    for i in range(period, len(values)):
        val = values[i] * k + prev * (1 - k)
        result[i] = round(val, 4)
        prev = val
    return result


def _sma(values: list[float], period: int) -> list[float | None]:
    result: list[float | None] = [None] * len(values)
    for i in range(period - 1, len(values)):
        result[i] = round(sum(values[i - period + 1 : i + 1]) / period, 4)
    return result


def _std(values: list[float], period: int) -> list[float | None]:
    result: list[float | None] = [None] * len(values)
    for i in range(period - 1, len(values)):
        window = values[i - period + 1 : i + 1]
        mean = sum(window) / period
        variance = sum((x - mean) ** 2 for x in window) / period
        result[i] = round(math.sqrt(variance), 4)
    return result


def _bollinger(closes: list[float], period: int = 20, num_std: float = 2.0):
    mid = _sma(closes, period)
    sd = _std(closes, period)
    upper = [None] * len(closes)
    lower = [None] * len(closes)
    bandwidth = [None] * len(closes)
    for i in range(len(closes)):
        if mid[i] is not None and sd[i] is not None:
            upper[i] = round(mid[i] + num_std * sd[i], 4)
            lower[i] = round(mid[i] - num_std * sd[i], 4)
            bandwidth[i] = round(upper[i] - lower[i], 4)
    return mid, upper, lower, bandwidth


def _vwap(highs: list[float], lows: list[float], closes: list[float], volumes: list[int], timestamps: list[int]):
    """Cumulative intraday VWAP — resets at each market open (new trading day)."""
    from datetime import datetime, timezone
    result: list[float | None] = [None] * len(closes)
    cum_tp_vol = 0.0
    cum_vol = 0
    prev_date = None
    for i in range(len(closes)):
        # Reset cumulative totals at each new trading day
        cur_date = datetime.fromtimestamp(timestamps[i], tz=timezone.utc).date()
        if prev_date is not None and cur_date != prev_date:
            cum_tp_vol = 0.0
            cum_vol = 0
        prev_date = cur_date

        tp = (highs[i] + lows[i] + closes[i]) / 3
        cum_tp_vol += tp * volumes[i]
        cum_vol += volumes[i]
        if cum_vol > 0:
            result[i] = round(cum_tp_vol / cum_vol, 4)
    return result


# ---------------------------------------------------------------------------
# Pattern detection
# ---------------------------------------------------------------------------

def _detect_patterns(candles: list[dict], emas: dict, bb: dict, vwap_vals: list) -> list[dict]:
    """Detect scalper-relevant patterns on the most recent candles."""
    patterns: list[dict] = []
    if len(candles) < 5:
        return patterns

    last = candles[-1]
    prev = candles[-2]
    body = abs(last["c"] - last["o"])
    upper_wick = last["h"] - max(last["c"], last["o"])
    lower_wick = min(last["c"], last["o"]) - last["l"]

    # Pin bar
    if body > 0 and lower_wick > body * 2:
        patterns.append({"type": "bullish_pin_bar", "desc": "Long lower wick — buyers rejected sellers at support"})
    if body > 0 and upper_wick > body * 2:
        patterns.append({"type": "bearish_pin_bar", "desc": "Long upper wick — sellers rejected buyers at resistance"})

    # EMA ribbon alignment
    e9 = emas["9"][-1] if emas["9"][-1] else None
    e13 = emas["13"][-1] if emas["13"][-1] else None
    e21 = emas["21"][-1] if emas["21"][-1] else None
    e50 = emas["50"][-1] if emas["50"][-1] else None
    price = last["c"]
    if all(v is not None for v in [e9, e13, e21, e50]):
        if price > e9 > e13 > e21 > e50:
            patterns.append({"type": "bullish_ribbon", "desc": "EMAs stacked bullish — strong uptrend"})
        elif price < e9 < e13 < e21 < e50:
            patterns.append({"type": "bearish_ribbon", "desc": "EMAs stacked bearish — strong downtrend"})
        else:
            patterns.append({"type": "ema_tangled", "desc": "EMAs converging — no clear trend, WAIT"})

    # Bollinger squeeze
    bw = bb["bandwidth"][-1]
    if bw is not None and price > 0 and bw / price < 0.02:
        patterns.append({"type": "bollinger_squeeze", "desc": "Tight Bollinger Bands — volatility coiling, breakout imminent"})
    if bb["upper"][-1] and last["c"] > bb["upper"][-1]:
        patterns.append({"type": "bb_upper_break", "desc": "Price broke above upper Bollinger Band — bullish breakout"})
    if bb["lower"][-1] and last["c"] < bb["lower"][-1]:
        patterns.append({"type": "bb_lower_break", "desc": "Price broke below lower Bollinger Band — bearish breakout"})

    # VWAP position
    vw = vwap_vals[-1]
    if vw is not None:
        if price > vw:
            patterns.append({"type": "above_vwap", "desc": "Price above VWAP — buyers in control"})
        else:
            patterns.append({"type": "below_vwap", "desc": "Price below VWAP — sellers in control"})

    # Volume spike (last candle vs average of prior 20)
    recent_vols = [c["v"] for c in candles[-21:-1]]
    if recent_vols:
        avg_vol = sum(recent_vols) / len(recent_vols)
        if avg_vol > 0 and last["v"] > avg_vol * 2:
            patterns.append({"type": "volume_spike", "desc": f"Volume {last['v']/avg_vol:.0f}x above average — institutional activity"})

    # Bull / Bear flag (simple heuristic: big move then tight range)
    if len(candles) >= 15:
        pole_candles = candles[-15:-5]
        flag_candles = candles[-5:]
        pole_move = pole_candles[-1]["c"] - pole_candles[0]["o"]
        flag_range = max(c["h"] for c in flag_candles) - min(c["l"] for c in flag_candles)
        pole_range = max(c["h"] for c in pole_candles) - min(c["l"] for c in pole_candles)
        if pole_range > 0 and flag_range / pole_range < 0.35:
            if pole_move > 0:
                patterns.append({"type": "bull_flag", "desc": "Bull flag forming — breakout likely upward"})
            else:
                patterns.append({"type": "bear_flag", "desc": "Bear flag forming — breakdown likely downward"})

    return patterns


# ---------------------------------------------------------------------------
# Signal generation
# ---------------------------------------------------------------------------

def _generate_signal(patterns: list[dict], candles: list[dict], emas: dict, vwap_vals: list, bb: dict) -> dict:
    """Generate BUY / SELL / WAIT signal with weighted scoring."""
    BULLISH_TYPES = {"bullish_pin_bar", "bullish_ribbon", "above_vwap", "bull_flag", "bb_upper_break"}
    BEARISH_TYPES = {"bearish_pin_bar", "bearish_ribbon", "below_vwap", "bear_flag", "bb_lower_break"}
    NEUTRAL_TYPES = {"ema_tangled", "bollinger_squeeze"}

    # Weighted scoring — some signals matter more
    WEIGHTS: dict[str, float] = {
        "bullish_ribbon": 2.0, "bearish_ribbon": 2.0,      # EMA alignment is strong
        "bullish_pin_bar": 1.5, "bearish_pin_bar": 1.5,    # Pin bars are reliable
        "above_vwap": 1.0, "below_vwap": 1.0,
        "bull_flag": 1.5, "bear_flag": 1.5,
        "bb_upper_break": 1.2, "bb_lower_break": 1.2,
        "volume_spike": 0.8,                                # Confirms but doesn't decide
        "ema_tangled": -1.0, "bollinger_squeeze": -0.5,
    }

    bull_score = 0.0
    bear_score = 0.0
    neutral_score = 0.0

    for p in patterns:
        t = p["type"]
        w = WEIGHTS.get(t, 1.0)
        if t in BULLISH_TYPES:
            bull_score += w
        elif t in BEARISH_TYPES:
            bear_score += w
        elif t in NEUTRAL_TYPES:
            neutral_score += abs(w)
        # volume_spike adds to whichever side is winning
        if t == "volume_spike":
            if bull_score > bear_score:
                bull_score += w
            elif bear_score > bull_score:
                bear_score += w

    # EMA proximity bonus: price near EMA 9 with bounce = extra signal
    price = candles[-1]["c"]
    e9 = emas["9"][-1]
    if e9 is not None and price > 0:
        proximity = abs(price - e9) / price
        if proximity < 0.002:  # Within 0.2% of EMA 9
            last = candles[-1]
            prev = candles[-2] if len(candles) >= 2 else last
            if last["c"] > e9 and prev["c"] <= e9:
                bull_score += 1.0  # Bouncing off EMA 9 from below
            elif last["c"] < e9 and prev["c"] >= e9:
                bear_score += 1.0  # Rejected at EMA 9 from above

    atr_proxy = sum(c["h"] - c["l"] for c in candles[-14:]) / 14 if len(candles) >= 14 else price * 0.005

    # Thresholds: 2.0 for action (was effectively 3.0 before)
    THRESHOLD = 2.0

    if bull_score >= THRESHOLD and bull_score > bear_score * 1.5:
        confidence = "HIGH" if bull_score >= 4.0 else "MEDIUM" if bull_score >= 3.0 else "LOW"
        return {
            "action": "LONG",
            "confidence": confidence,
            "entry": round(price, 2),
            "target": round(price + atr_proxy * 1.5, 2),
            "stop_loss": round(price - atr_proxy * 0.75, 2),
            "risk_reward": round(1.5 / 0.75, 2),
            "time_horizon_minutes": 10,
            "bull_score": round(bull_score, 1),
            "bear_score": round(bear_score, 1),
            "reasons": [p["desc"] for p in patterns if p["type"] in BULLISH_TYPES | {"volume_spike"}],
        }
    elif bear_score >= THRESHOLD and bear_score > bull_score * 1.5:
        confidence = "HIGH" if bear_score >= 4.0 else "MEDIUM" if bear_score >= 3.0 else "LOW"
        return {
            "action": "SHORT",
            "confidence": confidence,
            "entry": round(price, 2),
            "target": round(price - atr_proxy * 1.5, 2),
            "stop_loss": round(price + atr_proxy * 0.75, 2),
            "risk_reward": round(1.5 / 0.75, 2),
            "time_horizon_minutes": 10,
            "bull_score": round(bull_score, 1),
            "bear_score": round(bear_score, 1),
            "reasons": [p["desc"] for p in patterns if p["type"] in BEARISH_TYPES | {"volume_spike"}],
        }
    else:
        # Still provide a lean direction even in WAIT
        lean = "Leaning LONG" if bull_score > bear_score else "Leaning SHORT" if bear_score > bull_score else "Neutral"
        return {
            "action": "WAIT",
            "confidence": lean,
            "entry": None,
            "target": None,
            "stop_loss": None,
            "risk_reward": None,
            "time_horizon_minutes": None,
            "bull_score": round(bull_score, 1),
            "bear_score": round(bear_score, 1),
            "reasons": [f"Bull score: {bull_score:.1f} | Bear score: {bear_score:.1f} — need {THRESHOLD}+ with 1.5x dominance"] + [p["desc"] for p in patterns],
        }


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------

@router.get("/scalper/analysis")
async def scalper_analysis(
    ticker: str = Query(..., description="Stock ticker symbol"),
    resolution: str = Query("5", description="Candle resolution: 1, 5, 15"),
    count: int = Query(100, description="Number of candles"),
) -> dict[str, Any]:
    """Full scalper analysis: candles + EMA ribbon + Bollinger + VWAP + patterns + signal."""
    symbol = ticker.strip().upper()

    # --- Fetch candles via yfinance ---
    try:
        interval_map = {"1": "1m", "5": "5m", "15": "15m"}
        yf_interval = interval_map.get(resolution, "5m")
        yf_period = "5d"  # Fetch 5 days to ensure we get the latest available data

        tk = yf.Ticker(symbol)
        hist = tk.history(period=yf_period, interval=yf_interval)

        if hist.empty:
            raise ValueError(f"No yfinance data for {symbol}")

        candles = []
        for date, row in hist.iterrows():
            candles.append({
                "t": int(date.timestamp()),
                "o": round(float(row["Open"]), 2),
                "h": round(float(row["High"]), 2),
                "l": round(float(row["Low"]), 2),
                "c": round(float(row["Close"]), 2),
                "v": int(row["Volume"]),
            })
        candles = candles[-count:]
        logger.info("[Scalper] Fetched %d candles for %s", len(candles), symbol)
    except Exception as e:
        logger.warning("[Scalper] yfinance failed for %s: %s — mock data", symbol, e)
        from backend.app.routers.finnhub import _mock_candles
        candles = _mock_candles(symbol, count)

    # --- Compute indicators ---
    closes = [c["c"] for c in candles]
    highs = [c["h"] for c in candles]
    lows = [c["l"] for c in candles]
    volumes = [c["v"] for c in candles]
    timestamps = [c["t"] for c in candles]

    ema_9 = _ema(closes, 9)
    ema_13 = _ema(closes, 13)
    ema_21 = _ema(closes, 21)
    ema_50 = _ema(closes, 50)
    emas = {"9": ema_9, "13": ema_13, "21": ema_21, "50": ema_50}

    bb_mid, bb_upper, bb_lower, bb_bandwidth = _bollinger(closes)
    bb = {"mid": bb_mid, "upper": bb_upper, "lower": bb_lower, "bandwidth": bb_bandwidth}

    vwap_vals = _vwap(highs, lows, closes, volumes, timestamps)

    # --- Detect patterns + signal ---
    patterns = _detect_patterns(candles, emas, bb, vwap_vals)
    signal = _generate_signal(patterns, candles, emas, vwap_vals, bb)

    # --- Build chart overlay data (per-candle indicator values) ---
    overlays = []
    for i in range(len(candles)):
        overlays.append({
            "t": candles[i]["t"],
            "ema_9": ema_9[i],
            "ema_13": ema_13[i],
            "ema_21": ema_21[i],
            "ema_50": ema_50[i],
            "bb_upper": bb_upper[i],
            "bb_mid": bb_mid[i],
            "bb_lower": bb_lower[i],
            "vwap": vwap_vals[i],
        })

    # --- Markers (Buy/Sell on chart) ---
    markers: list[dict] = []
    if signal["action"] == "LONG":
        markers.append({
            "time": candles[-1]["t"],
            "position": "belowBar",
            "color": "#4BB543",
            "shape": "arrowUp",
            "text": "B",
        })
        if signal["target"]:
            markers.append({
                "time": candles[-1]["t"],
                "position": "aboveBar",
                "color": "#4BB543",
                "shape": "circle",
                "text": f"TP {signal['target']}",
            })
    elif signal["action"] == "SHORT":
        markers.append({
            "time": candles[-1]["t"],
            "position": "aboveBar",
            "color": "#EF4444",
            "shape": "arrowDown",
            "text": "S",
        })
        if signal["target"]:
            markers.append({
                "time": candles[-1]["t"],
                "position": "belowBar",
                "color": "#EF4444",
                "shape": "circle",
                "text": f"TP {signal['target']}",
            })

    # --- Horizontal lines (entry / target / stop loss) ---
    lines: list[dict] = []
    if signal["entry"]:
        lines.append({"price": signal["entry"], "color": "#FFFFFF", "label": "Entry", "style": "solid"})
    if signal["target"]:
        lines.append({"price": signal["target"], "color": "#4BB543", "label": "Target", "style": "dashed"})
    if signal["stop_loss"]:
        lines.append({"price": signal["stop_loss"], "color": "#EF4444", "label": "Stop Loss", "style": "dashed"})

    return {
        "ticker": symbol,
        "resolution": resolution,
        "candles": candles,
        "overlays": overlays,
        "patterns": patterns,
        "signal": signal,
        "markers": markers,
        "lines": lines,
        "timestamp": int(time.time()),
    }


# ---------------------------------------------------------------------------
# Live price endpoint (fast poll — no heavy recalculation)
# ---------------------------------------------------------------------------

async def _fetch_live_quote(symbol: str) -> dict:
    """Get real-time quote from Finnhub, fallback to yfinance fast_info."""
    offset = _sim_offset.get(symbol, 0.0)

    api_key = os.getenv("FINHNHUB_API_KEY", "")
    if api_key:
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                resp = await client.get(
                    f"{FINNHUB_BASE}/quote",
                    params={"symbol": symbol, "token": api_key},
                )
                resp.raise_for_status()
                d = resp.json()
                if d.get("c", 0) != 0:
                    raw = round(d["c"], 2)
                    price = round(raw + offset, 2)
                    return {
                        "price": price,
                        "change": round((d.get("d", 0) or 0) + offset, 2),
                        "change_pct": round(((price - d.get("o", raw)) / d.get("o", raw)) * 100, 2) if d.get("o", 0) else round(d.get("dp", 0) or 0, 2),
                        "high": round(max(d.get("h", 0), price), 2),
                        "low": round(min(d.get("l", 0), price), 2),
                        "open": round(d.get("o", 0), 2),
                        "volume": 0,
                        "timestamp": int(time.time()),
                    }
        except Exception as e:
            logger.debug("Finnhub live quote failed: %s", e)

    # Fallback: yfinance (slightly delayed but works)
    try:
        tk = yf.Ticker(symbol)
        info = tk.fast_info
        raw = round(float(info.last_price), 2)
        price = round(raw + offset, 2)
        prev_close = float(info.previous_close)
        return {
            "price": price,
            "change": round(price - prev_close, 2),
            "change_pct": round((price - prev_close) / prev_close * 100, 2),
            "high": round(max(float(getattr(info, "day_high", raw)), price), 2),
            "low": round(min(float(getattr(info, "day_low", raw)), price), 2),
            "open": round(float(getattr(info, "open", raw)), 2),
            "volume": int(getattr(info, "last_volume", 0)),
            "timestamp": int(time.time()),
        }
    except Exception as e:
        logger.warning("yfinance live quote also failed: %s", e)
        return {"price": 0, "change": 0, "change_pct": 0, "high": 0, "low": 0, "open": 0, "volume": 0, "timestamp": int(time.time())}


@router.get("/scalper/quote")
async def scalper_quote(ticker: str = Query(...)):
    """Fast live price quote for the ticker (no indicator recalculation)."""
    symbol = ticker.strip().upper()
    return await _fetch_live_quote(symbol)


@router.get("/scalper/stream")
async def scalper_stream(
    ticker: str = Query(...),
    interval: int = Query(3, description="Seconds between updates"),
):
    """Server-Sent Events stream of live price for real-time chart updates."""
    symbol = ticker.strip().upper()
    sec = max(1, min(interval, 30))

    async def event_generator():
        while True:
            try:
                quote = await _fetch_live_quote(symbol)
                import json
                yield f"data: {json.dumps(quote)}\n\n"
            except Exception as e:
                yield f"data: {{\"error\": \"{str(e)}\"}}\n\n"
            await asyncio.sleep(sec)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )

