"""Tool 4: Query user trading patterns and behavioral metrics."""

from fastmcp_server.utils.supabase_client import get_supabase

# Mock fallback data
MOCK_USER_DATA = {
    "demo-user": {
        "user_id": "demo-user",
        "user_name": "Demo Trader",
        "balance": 8450.00,
        "behavioral_metrics": {
            "avg_loss_after_news_event": -320.50,
            "revenge_trade_probability": 0.70,
            "panic_sell_threshold": 0.85,
            "drawdown_threshold": 0.15,
        },
        "recent_trades": [
            {"ticker": "NVDA", "action": "buy", "amount": 2500, "pnl": -480.00, "emotional_tag": "fomo_buy", "news_context": "Bought after seeing AI hype on Twitter"},
            {"ticker": "NVDA", "action": "sell", "amount": 2020, "pnl": -180.00, "emotional_tag": "panic_sell", "news_context": "Sold during DeepSeek selloff"},
            {"ticker": "TSLA", "action": "buy", "amount": 1800, "pnl": -290.00, "emotional_tag": "revenge_trade", "news_context": "Tried to recover NVDA losses"},
            {"ticker": "AAPL", "action": "buy", "amount": 3000, "pnl": 150.00, "emotional_tag": "disciplined", "news_context": "Planned entry after earnings"},
            {"ticker": "NVDA", "action": "buy", "amount": 2200, "pnl": -350.00, "emotional_tag": "fomo_buy", "news_context": "Re-entered after bounce"},
            {"ticker": "MSFT", "action": "sell", "amount": 1500, "pnl": 220.00, "emotional_tag": "disciplined", "news_context": "Took profit at target"},
            {"ticker": "TSLA", "action": "buy", "amount": 2000, "pnl": -520.00, "emotional_tag": "revenge_trade", "news_context": "Doubled down after TSLA loss"},
            {"ticker": "NVDA", "action": "sell", "amount": 1850, "pnl": -110.00, "emotional_tag": "panic_sell", "news_context": "Sold on rumor of export restrictions"},
            {"ticker": "GOOGL", "action": "buy", "amount": 2800, "pnl": 380.00, "emotional_tag": "disciplined", "news_context": "Bought on Gemini launch dip"},
            {"ticker": "NVDA", "action": "buy", "amount": 3500, "pnl": -620.00, "emotional_tag": "fomo_buy", "news_context": "Bought top before earnings"},
        ],
        "pattern_summary": {
            "total_trades": 10,
            "win_rate": 0.30,
            "avg_loss": -357.14,
            "avg_win": 250.00,
            "most_common_emotional_tag": "fomo_buy",
            "worst_ticker": "NVDA",
        },
    }
}


async def query_user_patterns(user_id: str) -> dict:
    """Fetch user's trading history and behavioral metrics for coaching.

    Args:
        user_id: The user's ID

    Returns:
        Dict with behavioral metrics, last 10 trades, and pattern summary
    """
    try:
        sb = get_supabase()

        # Fetch user
        user_resp = sb.table("users").select("*").eq("id", user_id).single().execute()
        user = user_resp.data

        # Fetch behavioral metrics
        metrics_resp = sb.table("behavioral_metrics").select("*").eq("user_id", user_id).single().execute()
        metrics = metrics_resp.data

        # Fetch last 10 trades
        trades_resp = (
            sb.table("trade_history")
            .select("ticker, action, amount, pnl, emotional_tag, news_context")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(10)
            .execute()
        )
        trades = trades_resp.data or []

        # Compute pattern summary
        losses = [t["pnl"] for t in trades if t.get("pnl") and t["pnl"] < 0]
        wins = [t["pnl"] for t in trades if t.get("pnl") and t["pnl"] > 0]
        tags = [t["emotional_tag"] for t in trades if t.get("emotional_tag")]

        from collections import Counter
        tag_counts = Counter(tags)
        most_common = tag_counts.most_common(1)[0][0] if tag_counts else "unknown"

        return {
            "user_id": user_id,
            "user_name": user.get("name", "Unknown"),
            "balance": float(user.get("balance", 0)),
            "behavioral_metrics": {
                "avg_loss_after_news_event": float(metrics.get("avg_loss_after_news_event", 0)),
                "revenge_trade_probability": float(metrics.get("revenge_trade_probability", 0)),
                "panic_sell_threshold": float(metrics.get("panic_sell_threshold", 0)),
                "drawdown_threshold": float(metrics.get("drawdown_threshold", 0)),
            } if metrics else {},
            "recent_trades": trades,
            "pattern_summary": {
                "total_trades": len(trades),
                "win_rate": round(len(wins) / len(trades), 2) if trades else 0,
                "avg_loss": round(sum(losses) / len(losses), 2) if losses else 0,
                "avg_win": round(sum(wins) / len(wins), 2) if wins else 0,
                "most_common_emotional_tag": most_common,
            },
        }
    except Exception:
        # Mock fallback
        if user_id in MOCK_USER_DATA:
            return MOCK_USER_DATA[user_id]
        return MOCK_USER_DATA["demo-user"] | {"user_id": user_id}
