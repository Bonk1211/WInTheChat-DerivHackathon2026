"""User endpoints - newsletter and profile."""

from fastapi import APIRouter

router = APIRouter(tags=["users"])


# In-memory demo newsletter events
DEMO_NEWSLETTER = [
    {
        "id": "evt-001",
        "ticker": "NVDA",
        "headline": "DeepSeek Disruption Triggers NVIDIA Flash Crash",
        "summary": "NVIDIA dropped 18.4% as Chinese AI startup DeepSeek demonstrated competitive AI training at a fraction of the cost, challenging the GPU demand narrative.",
        "correlation_score": 0.87,
        "correlation_strength": "Strong",
        "change_pct": -18.42,
        "zscore": -2.85,
        "timestamp": "2025-01-28T09:30:00Z",
        "sentiment": "negative",
    },
    {
        "id": "evt-002",
        "ticker": "AAPL",
        "headline": "Apple Beats Q1 Expectations on iPhone 16 Strength",
        "summary": "Apple reported record $124B quarterly revenue, exceeding analyst estimates by 5%. Services segment hit all-time high.",
        "correlation_score": 0.72,
        "correlation_strength": "Strong",
        "change_pct": 1.47,
        "zscore": 0.45,
        "timestamp": "2025-01-30T20:00:00Z",
        "sentiment": "positive",
    },
    {
        "id": "evt-003",
        "ticker": "TSLA",
        "headline": "Tesla Deliveries Miss Estimates Amid Competition Concerns",
        "summary": "Tesla delivered 495K vehicles in Q4, below the 510K analyst consensus. BYD overtook Tesla in global EV sales for the first time.",
        "correlation_score": 0.65,
        "correlation_strength": "Strong",
        "change_pct": -7.30,
        "zscore": -1.95,
        "timestamp": "2025-01-29T14:00:00Z",
        "sentiment": "negative",
    },
]


@router.get("/users/{user_id}/newsletter")
async def get_newsletter(user_id: str):
    """Get personalized event-driven newsletter for a user."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()

        # Fetch recent content drafts with analysis context
        resp = (
            sb.table("content_drafts")
            .select("*")
            .order("created_at", desc=True)
            .limit(10)
            .execute()
        )
        drafts = resp.data or []

        events = []
        seen_tickers = set()
        for draft in drafts:
            ticker = draft.get("ticker", "")
            if ticker in seen_tickers:
                continue
            seen_tickers.add(ticker)

            ctx = draft.get("analysis_context", {}) or {}
            events.append({
                "id": draft["id"],
                "ticker": ticker,
                "headline": draft.get("event_summary", ""),
                "summary": draft.get("correlation_justification", ""),
                "correlation_score": draft.get("correlation_score", 0),
                "correlation_strength": "Strong" if (draft.get("correlation_score") or 0) >= 0.6 else "Moderate",
                "change_pct": ctx.get("price_change", 0),
                "zscore": ctx.get("zscore", 0),
                "timestamp": draft.get("created_at", ""),
                "sentiment": "negative" if ctx.get("price_change", 0) < 0 else "positive",
            })

        if events:
            return {"events": events}
    except Exception:
        pass

    # Fallback to demo data
    return {"events": DEMO_NEWSLETTER}
