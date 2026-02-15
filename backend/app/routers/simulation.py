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
    "<b>🚨 {ticker} Event Triggered Alert</b>\n\n"
    "💰 Current Price: $438.31 (+5.0%) in 1 minute\n"
    "<i>Last updated: 2 mins ago | NYSE real-time</i>\n\n"
    "<b>📊 Metrics Check</b>\n\n"
    "🔴 P/E: 68.4 (Sector avg: 12.3)\n"
    "🔴 Price vs Fair Value: +34% above\n"
    "🔴 RSI: 73 (Overbought territory)\n"
    "❌ Q4 Deliveries: -2.3% (vs Q3)\n"
    "⚠️ Gross Margin: 18.2% (unchanged)\n\n"
    "<b>📰 Market Sentiment Analysis</b>\n\n"
    "News Score: 8.5/10 - Hype Zone 🔥\n"
    "• Buzz: AI/Robotaxi speculation\n"
    "• Reality: Core auto sales declining\n\n"
    "CNN Fear &amp; Greed Index: 82/100 🔴\n"
    "Status: Extreme Greed (Caution zone)\n\n"
    "<b>🎯 Personalized Strategy</b>\n\n"
    "Your Profile: Long-term holder, moderate risk\n"
    "Pattern Alert: Based on your GME entry (bought at +240% rally), "
    "you historically enter during hype peaks.\n\n"
    "Current Risk Level: HIGH ⚠️\n\n"
    "<b>Recommended Actions:</b>\n"
    "🛑 DO NOT BUY - Wait for correction\n"
    "✅ HOLD current shares\n"
    "📊 Monitor - Set alert at $350-$375\n\n"
    "<i>Powered by WIntheChat | DYOR</i>"
)

LONG_TERM_DOWN = (
    "<b>🚨 {ticker} Event Triggered Alert</b>\n\n"
    "💰 Current Price: $396.57 (-5.0%) in 1 minute\n"
    "<i>Last updated: 2 mins ago | NYSE real-time</i>\n\n"
    "<b>📊 Metrics Check</b>\n\n"
    "🔴 P/E: 65.1 (Sector avg: 12.3)\n"
    "🟡 Price vs Fair Value: +26% above\n"
    "🟢 RSI: 32 (Oversold territory)\n"
    "❌ Q4 Deliveries: -2.3% (vs Q3)\n"
    "⚠️ Gross Margin: 18.2% (unchanged)\n\n"
    "<b>📰 Market Sentiment Analysis</b>\n\n"
    "News Score: 3.2/10 - Panic Zone 🔴\n"
    "• Concern: DOJ antitrust probe rumors\n"
    "• Reality: Unconfirmed report, market overreacting\n\n"
    "CNN Fear &amp; Greed Index: 38/100 🟢\n"
    "Status: Fear (Potential opportunity zone)\n\n"
    "<b>🎯 Personalized Strategy</b>\n\n"
    "Your Profile: Long-term holder, moderate risk\n"
    "Pattern Alert: Based on your GME exit (sold at -40% dip, "
    "missed recovery), you tend to panic sell during sharp drops.\n\n"
    "Current Risk Level: MEDIUM ⚠️\n\n"
    "<b>Recommended Actions:</b>\n"
    "✅ HOLD current shares - Don't panic sell\n"
    "🟢 CONSIDER DCA buy if drops to $370-$380\n"
    "📊 Monitor - Fear creates opportunity for long-term\n\n"
    "⚠️ Important: This is likely short-term noise. "
    "Your 5-year thesis hasn't changed. Don't repeat the GME mistake.\n\n"
    "<i>Powered by WIntheChat | DYOR</i>"
)

SHORT_TERM_UP = (
    "<b>🔥 {ticker} Scalp Alert - Momentum Surge</b>\n\n"
    "💰 Current Price: $438.31 (+5.2%) in 15 min\n"
    "<i>Last updated: 30 sec ago | NYSE real-time</i>\n\n"
    "<b>📊 Technical Check</b>\n\n"
    "✅ EMA 9 Slope: 52° (&gt;45° required)\n"
    "✅ Power Gap: 3.8% (&gt;3% required)\n"
    "✅ RVOL: 2.5x (250% of avg volume)\n"
    "🔴 RSI: 81 (Super-Trend, not exhaustion)\n"
    "📈 Support: $428 | Resistance: $455\n\n"
    "<b>📰 Market Catalyst</b>\n\n"
    "News Score: 8.5/10 - Hype Zone 🔥\n"
    "• Trigger: Musk FSD v13 announcement (2hrs ago)\n"
    "• Reality: No fundamental change, pure sentiment\n\n"
    "CNN Fear &amp; Greed Index: 82/100 🔴\n"
    "Status: Extreme Greed (High volatility expected)\n\n"
    "<b>🎯 Personalized Setup</b>\n\n"
    "Your Profile: Active scalper, quick exits\n"
    "Pattern Alert: You have 68% win rate on momentum plays, "
    "but tend to hold winners too long (turned 12 scalps into "
    "losing swing trades last month).\n\n"
    "Current Setup: HIGH PROBABILITY ⚡\n\n"
    "<b>Recommended Actions:</b>\n\n"
    "💵 Entry: Limit $428.45 (EMA 9 pullback)\n"
    "🎯 Take Profit: $434.87 (+1.5%)\n"
    "🛑 Stop Loss: $426.31 (-0.5%)\n"
    "⏰ Max Hold: 2-4 hours (HARD STOP)\n\n"
    "⚠️ For You Specifically: DO NOT hold past 4 hours. "
    "This is hype-driven—take your profit and move on.\n\n"
    "<i>Powered by WIntheChat | DYOR</i>\n\n"
    "<i>⏰ Setup expires: 15 min</i>"
)

SHORT_TERM_DOWN = (
    "<b>🔥 {ticker} Scalp Alert - Sharp Decline</b>\n\n"
    "💰 Current Price: $396.57 (-5.0%) in 15 min\n"
    "Last updated: 30 sec ago | NYSE real-time\n\n"
    "<b>📊 Technical Check</b>\n\n"
    "✅ EMA 9 Slope: -48° (&lt;-45° confirmed)\n"
    "✅ Power Gap: -4.1% (&gt;3% gap met)\n"
    "✅ RVOL: 3.2x (320% of avg volume - panic)\n"
    "🟢 RSI: 29 (Oversold, bounce potential)\n"
    "📉 Support: $410 | Resistance: $425\n\n"
    "<b>📰 Market Catalyst</b>\n\n"
    "News Score: 2.5/10 - Panic Zone 🔴\n"
    "• Trigger: DOJ antitrust investigation leaked (1hr ago)\n"
    "• Reality: Unconfirmed rumor, no official statement\n\n"
    "CNN Fear &amp; Greed Index: 38/100 🟢\n"
    "Status: Fear (Contrarian opportunity)\n\n"
    "<b>🎯 Personalized Setup</b>\n\n"
    "Your Profile: Active scalper, quick exits\n"
    "Pattern Alert: You have 72% win rate on oversold bounces, "
    "and you're disciplined on cutting losers fast "
    "(good risk management last 30 days).\n\n"
    "Current Setup: BOUNCE PLAY ⚡\n\n"
    "<b>Recommended Actions:</b>\n\n"
    "💵 Entry: Limit $393.07 (near support/EMA 9)\n"
    "🎯 Take Profit: $398.97 (+1.5%)\n"
    "🛑 Stop Loss: $391.10 (-0.5%)\n"
    "⏰ Max Hold: 60-90 minutes (High volatility zone)\n\n"
    "⚠️ For You Specifically: This is a dead-cat bounce, "
    "NOT a reversal. Take your scalp and exit. Don't get greedy.\n\n"
    "<i>Powered by WIntheChat | DYOR</i>\n"
    "<i>*⏰ Setup expires: 15 min*</i>"
)

# Plain-text versions for the newsletter summary (no HTML tags)
LONG_TERM_UP_PLAIN = (
    "🚨 {ticker} Event Triggered Alert\n\n"
    "💰 Current Price: $438.31 (+5.0%) in 1 minute\n"
    "Last updated: 2 mins ago | NYSE real-time\n\n"
    "📊 Metrics Check\n\n"
    "🔴 P/E: 68.4 (Sector avg: 12.3)\n"
    "🔴 Price vs Fair Value: +34% above\n"
    "🔴 RSI: 73 (Overbought territory)\n"
    "❌ Q4 Deliveries: -2.3% (vs Q3)\n"
    "⚠️ Gross Margin: 18.2% (unchanged)\n\n"
    "📰 Market Sentiment Analysis\n\n"
    "News Score: 8.5/10 - Hype Zone 🔥\n"
    "• Buzz: AI/Robotaxi speculation\n"
    "• Reality: Core auto sales declining\n\n"
    "CNN Fear & Greed Index: 82/100 🔴\n"
    "Status: Extreme Greed (Caution zone)\n\n"
    "🎯 Personalized Strategy\n\n"
    "Your Profile: Long-term holder, moderate risk\n"
    "Pattern Alert: Based on your GME entry (bought at +240% rally), "
    "you historically enter during hype peaks.\n\n"
    "Current Risk Level: HIGH ⚠️\n\n"
    "Recommended Actions:\n"
    "🛑 DO NOT BUY - Wait for correction\n"
    "✅ HOLD current shares\n"
    "📊 Monitor - Set alert at $350-$375\n\n"
    "Powered by WIntheChat | DYOR"
)

LONG_TERM_DOWN_PLAIN = (
    "🚨 {ticker} Event Triggered Alert\n\n"
    "💰 Current Price: $416.48 (-5.0%) in 1 minute\n"
    "Last updated: 2 mins ago | NYSE real-time\n\n"
    "📊 Metrics Check\n\n"
    "🔴 P/E: 65.1 (Sector avg: 12.3)\n"
    "🟡 Price vs Fair Value: +26% above\n"
    "🟢 RSI: 32 (Oversold territory)\n"
    "❌ Q4 Deliveries: -2.3% (vs Q3)\n"
    "⚠️ Gross Margin: 18.2% (unchanged)\n\n"
    "📰 Market Sentiment Analysis\n\n"
    "News Score: 3.2/10 - Panic Zone 🔴\n"
    "• Concern: DOJ antitrust probe rumors\n"
    "• Reality: Unconfirmed report, market overreacting\n\n"
    "CNN Fear & Greed Index: 38/100 🟢\n"
    "Status: Fear (Potential opportunity zone)\n\n"
    "🎯 Personalized Strategy\n\n"
    "Your Profile: Long-term holder, moderate risk\n"
    "Pattern Alert: Based on your GME exit (sold at -40% dip, "
    "missed recovery), you tend to panic sell during sharp drops.\n\n"
    "Current Risk Level: MEDIUM ⚠️\n\n"
    "Recommended Actions:\n"
    "✅ HOLD current shares - Don't panic sell\n"
    "🟢 CONSIDER DCA buy if drops to $400-$410\n"
    "📊 Monitor - Fear creates opportunity for long-term\n\n"
    "⚠️ Important: This is likely short-term noise. "
    "Your 5-year thesis hasn't changed. Don't repeat the GME mistake.\n\n"
    "Powered by WIntheChat | DYOR"
)

SHORT_TERM_UP_PLAIN = (
    "🔥 {ticker} Scalp Alert - Momentum Surge\n\n"
    "💰 Current Price: $438.31 (+10.2%) in 15 min\n"
    "Last updated: 30 sec ago | NYSE real-time\n\n"
    "📊 Technical Check\n\n"
    "✅ EMA 9 Slope: 52° (>45° required)\n"
    "✅ Power Gap: 3.8% (>3% required)\n"
    "✅ RVOL: 2.5x (250% of avg volume)\n"
    "🔴 RSI: 81 (Super-Trend, not exhaustion)\n"
    "📈 Support: $428 | Resistance: $455\n\n"
    "📰 Market Catalyst\n\n"
    "News Score: 8.5/10 - Hype Zone 🔥\n"
    "• Trigger: Musk FSD v13 announcement (2hrs ago)\n"
    "• Reality: No fundamental change, pure sentiment\n\n"
    "CNN Fear & Greed Index: 82/100 🔴\n"
    "Status: Extreme Greed (High volatility expected)\n\n"
    "🎯 Personalized Setup\n\n"
    "Your Profile: Active scalper, quick exits\n"
    "Pattern Alert: You have 68% win rate on momentum plays, "
    "but tend to hold winners too long (turned 12 scalps into "
    "losing swing trades last month).\n\n"
    "Current Setup: HIGH PROBABILITY ⚡\n\n"
    "Recommended Actions:\n\n"
    "💵 Entry: Limit $428.45 (EMA 9 pullback)\n"
    "🎯 Take Profit: $434.87 (+1.5%)\n"
    "🛑 Stop Loss: $426.31 (-0.5%)\n"
    "⏰ Max Hold: 2-4 hours (HARD STOP)\n\n"
    "⚠️ For You Specifically: DO NOT hold past 4 hours. "
    "This is hype-driven—take your profit and move on.\n\n"
    "Powered by WIntheChat | DYOR\n\n"
    "⏰ Setup expires: 15 min"
)

SHORT_TERM_DOWN_PLAIN = (
    "🔥 {ticker} Scalp Alert - Sharp Decline\n\n"
    "💰 Current Price: $416.48 (-5.0%) in 15 min\n"
    "Last updated: 30 sec ago | NYSE real-time\n\n"
    "📊 Technical Check\n\n"
    "✅ EMA 9 Slope: -48° (<-45° confirmed)\n"
    "✅ Power Gap: -4.1% (>3% gap met)\n"
    "✅ RVOL: 3.2x (320% of avg volume - panic)\n"
    "🟢 RSI: 29 (Oversold, bounce potential)\n"
    "📉 Support: $410 | Resistance: $425\n\n"
    "📰 Market Catalyst\n\n"
    "News Score: 2.5/10 - Panic Zone 🔴\n"
    "• Trigger: DOJ antitrust investigation leaked (1hr ago)\n"
    "• Reality: Unconfirmed rumor, no official statement\n\n"
    "CNN Fear & Greed Index: 38/100 🟢\n"
    "Status: Fear (Contrarian opportunity)\n\n"
    "🎯 Personalized Setup\n\n"
    "Your Profile: Active scalper, quick exits\n"
    "Pattern Alert: You have 72% win rate on oversold bounces, "
    "and you're disciplined on cutting losers fast "
    "(good risk management last 30 days).\n\n"
    "Current Setup: BOUNCE PLAY ⚡\n\n"
    "Recommended Actions:\n\n"
    "💵 Entry: Limit $412.80 (near support/EMA 9)\n"
    "🎯 Take Profit: $418.95 (+1.5%)\n"
    "🛑 Stop Loss: $410.75 (-0.5%)\n"
    "⏰ Max Hold: 1-3 hours (HARD STOP)\n\n"
    "⚠️ For You Specifically: This is a dead-cat bounce, "
    "NOT a reversal. Take your scalp and exit. Don't get greedy.\n\n"
    "Powered by WIntheChat | DYOR\n"
    "*⏰ Setup expires: 15 min*"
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
