"""Price simulation endpoints — adjust live price offset + send persona-specific Telegram alerts + newsletter events."""

import asyncio
import os
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Query

from backend.app.services.telegram import send_to_both
from backend.app.routers.users import DEMO_NEWSLETTER
from backend.app.routers.scalper import _sim_offset, _SIM_STEP_PCT, _fetch_live_quote
from backend.app.ws.manager import manager

router = APIRouter(tags=["simulation"])

# ---------------------------------------------------------------------------
# Message templates (2 personas × 2 directions)
# ---------------------------------------------------------------------------

LONG_TERM_UP = (
    "<b>{ticker} — Long-Term Investor Insight</b>\n\n"
    "{ticker} is showing strong upward momentum. This aligns with the long-term "
    "growth thesis. No action needed — stay the course and let your position "
    "compound. Consider this a validation of your strategy."
)

LONG_TERM_DOWN = (
    "<b>{ticker} — Long-Term Investor Insight</b>\n\n"
    "{ticker} has experienced a short-term dip. Fundamentals remain unchanged. "
    "If this fits your DCA plan, consider adding to your position at a discount. "
    "Avoid panic selling — your investment horizon is measured in years, not hours."
)

SHORT_TERM_UP = (
    "<b>{ticker} — Short-Term Scalper Alert</b>\n\n"
    "Breakout detected on {ticker}! Consider taking partial profits on any open "
    "long positions. Set a trailing stop-loss to lock in gains. Watch for "
    "resistance levels and potential pullback entries."
)

SHORT_TERM_DOWN = (
    "<b>{ticker} — Short-Term Scalper Alert</b>\n\n"
    "Sharp drop detected on {ticker}! Watch for support levels and potential "
    "bounce opportunities. This could be a high-probability scalp entry. Use "
    "tight stop-losses and size down — don't try to catch the exact bottom."
)

# Plain-text versions for the newsletter summary (no HTML tags)
LONG_TERM_UP_PLAIN = (
    "{ticker} is showing strong upward momentum. This aligns with the long-term "
    "growth thesis. No action needed — stay the course and let your position "
    "compound. Consider this a validation of your strategy."
)

LONG_TERM_DOWN_PLAIN = (
    "{ticker} has experienced a short-term dip. Fundamentals remain unchanged. "
    "If this fits your DCA plan, consider adding to your position at a discount. "
    "Avoid panic selling — your investment horizon is measured in years, not hours."
)

SHORT_TERM_UP_PLAIN = (
    "Breakout detected on {ticker}! Consider taking partial profits on any open "
    "long positions. Set a trailing stop-loss to lock in gains. Watch for "
    "resistance levels and potential pullback entries."
)

SHORT_TERM_DOWN_PLAIN = (
    "Sharp drop detected on {ticker}! Watch for support levels and potential "
    "bounce opportunities. This could be a high-probability scalp entry. Use "
    "tight stop-losses and size down — don't try to catch the exact bottom."
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

SIMULATION_DELAY_SECONDS = float(os.getenv("SIMULATION_DELAY_SECONDS", "10"))


def _make_newsletter_event(
    *,
    ticker: str,
    direction: str,
    user_email: str,
    summary: str,
    coaching: str,
    change_pct: float,
) -> dict:
    """Build a newsletter event dict matching the existing NewsEvent shape."""
    evt_id = f"sim-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    sentiment = "positive" if direction == "up" else "negative"
    headline = (
        f"{ticker} Price {'Surge' if direction == 'up' else 'Drop'} Detected — "
        f"Personalized Insight"
    )
    return {
        "id": evt_id,
        "ticker": ticker,
        "headline": headline,
        "summary": summary,
        "correlation_score": 0.90,
        "correlation_strength": "Strong",
        "change_pct": change_pct,
        "timeframe": "1h",
        "event_type": f"price_{'surge' if direction == 'up' else 'drop'}",
        "timestamp": now,
        "sentiment": sentiment,
        "coaching_snippet": coaching,
        "is_verified": True,
        "retry_count": 0,
        "validation_logs": [],
        "user_email": user_email,
    }


async def _run_simulation(direction: str, ticker: str, step_pct: float) -> dict:
    """Core logic: adjust price offset → delay → Telegram alerts → newsletter → WS."""
    symbol = ticker.strip().upper()

    # 1. Adjust price offset on the scalper live feed
    quote = await _fetch_live_quote(symbol)
    real_price = quote["price"] - _sim_offset.get(symbol, 0.0)
    step_dollars = real_price * step_pct

    if direction == "up":
        _sim_offset[symbol] = _sim_offset.get(symbol, 0.0) + step_dollars
    else:
        _sim_offset[symbol] = _sim_offset.get(symbol, 0.0) - step_dollars

    total_offset = round(_sim_offset[symbol], 2)
    change_pct_display = round(step_pct * 100, 1)
    if direction == "down":
        change_pct_display = -change_pct_display

    # 2. Pick persona messages
    if direction == "up":
        long_msg = LONG_TERM_UP.format(ticker=symbol)
        short_msg = SHORT_TERM_UP.format(ticker=symbol)
        long_plain = LONG_TERM_UP_PLAIN.format(ticker=symbol)
        short_plain = SHORT_TERM_UP_PLAIN.format(ticker=symbol)
    else:
        long_msg = LONG_TERM_DOWN.format(ticker=symbol)
        short_msg = SHORT_TERM_DOWN.format(ticker=symbol)
        long_plain = LONG_TERM_DOWN_PLAIN.format(ticker=symbol)
        short_plain = SHORT_TERM_DOWN_PLAIN.format(ticker=symbol)

    # 3. Simulate processing delay
    if SIMULATION_DELAY_SECONDS > 0:
        await asyncio.sleep(SIMULATION_DELAY_SECONDS)

    # 4. Send Telegram messages to both personas
    telegram_result = await send_to_both(long_msg, short_msg)

    # 5. Append newsletter events (one per persona)
    long_event = _make_newsletter_event(
        ticker=symbol,
        direction=direction,
        user_email="longterm@gmail.com",
        summary=long_plain,
        coaching=long_plain,
        change_pct=change_pct_display,
    )
    short_event = _make_newsletter_event(
        ticker=symbol,
        direction=direction,
        user_email="shortterm@gmail.com",
        summary=short_plain,
        coaching=short_plain,
        change_pct=change_pct_display,
    )
    DEMO_NEWSLETTER.append(long_event)
    DEMO_NEWSLETTER.append(short_event)

    # 6. Broadcast WebSocket event so the frontend refreshes
    await manager.broadcast({
        "type": "simulation",
        "direction": direction,
        "ticker": symbol,
        "events": [long_event, short_event],
    })

    return {
        "status": "sent",
        "ticker": symbol,
        "direction": direction,
        "step_pct": step_pct,
        "step_dollars": round(step_dollars, 2),
        "total_offset": total_offset,
        "telegram": telegram_result,
        "newsletter_event_ids": [long_event["id"], short_event["id"]],
    }


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/simulation/price-up")
async def simulate_price_up(
    ticker: str = Query("AAPL", description="Ticker symbol"),
    step_pct: float = Query(_SIM_STEP_PCT, description="% step (0.10 = 10%)"),
):
    """Simulate a price-up event — adjusts live price, sends Telegram + newsletter alerts."""
    return await _run_simulation("up", ticker, step_pct)


@router.post("/simulation/price-down")
async def simulate_price_down(
    ticker: str = Query("AAPL", description="Ticker symbol"),
    step_pct: float = Query(_SIM_STEP_PCT, description="% step (0.10 = 10%)"),
):
    """Simulate a price-down event — adjusts live price, sends Telegram + newsletter alerts."""
    return await _run_simulation("down", ticker, step_pct)


@router.post("/simulation/reset")
async def simulation_reset(
    ticker: str = Query("AAPL", description="Ticker to reset"),
):
    """Reset simulation offset back to 0."""
    symbol = ticker.strip().upper()
    _sim_offset[symbol] = 0.0
    return {"ticker": symbol, "total_offset": 0.0}
