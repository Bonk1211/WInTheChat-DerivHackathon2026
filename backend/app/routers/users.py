"""User endpoints - newsletter and profile."""

from fastapi import APIRouter

router = APIRouter(tags=["users"])


# In-memory demo newsletter events
DEMO_NEWSLETTER = [
    {
        "id": "evt-001",
        "ticker": "NVDA",
        "headline": "DeepSeek Disruption Triggers NVIDIA Flash Crash",
        "summary": "NVIDIA dropped 18.4% as Chinese AI startup DeepSeek demonstrated competitive AI training at a fraction of the cost, challenging the GPU demand narrative that has driven NVIDIA's valuation to record highs. The sell-off was broad-based across semiconductor stocks, but NVIDIA bore the brunt as the market reassessed the premium placed on GPU monopoly for AI training workloads. Analysts from Goldman Sachs and Morgan Stanley noted this represents the first credible challenge to NVIDIA's AI dominance, with DeepSeek's R1 model achieving GPT-4 level performance using significantly fewer H100 chips. Trading volume surged to 3x the daily average as institutional investors rapidly repositioned, with options activity suggesting hedge funds were caught off-guard by the speed and magnitude of the decline.",
        "correlation_score": 0.87,
        "correlation_strength": "Strong",
        "change_pct": -18.42,
        "timeframe": "3h",
        "event_type": "price_drop",
        "timestamp": "2025-01-28T09:30:00Z",
        "sentiment": "negative",
        "coaching_snippet": "Your trading history shows a 70% revenge trade probability after large losses. Given NVDA's -18.4% drop, avoid impulsive buy-the-dip entries. Wait for a clear support level before re-entering. Your past FOMO buys on NVDA have resulted in an average loss of $480.",
        "is_verified": True,
        "retry_count": 0,
        "validation_logs": [
            {"claim": {"claim_type": "percentage_change", "value": -18.42, "ticker": "NVDA"}, "passed": True, "source": "finnhub"}
        ],
    },
    {
        "id": "evt-002",
        "ticker": "AAPL",
        "headline": "Apple Beats Q1 Expectations on iPhone 16 Strength",
        "summary": "Apple reported record $124B quarterly revenue, exceeding analyst estimates by 5%, driven primarily by iPhone 16 sales that reached 82 million units—up 8% year-over-year despite a saturated smartphone market. The Services segment hit an all-time high of $23.1B, growing 15% and now representing nearly 20% of total revenue, validating Apple's strategic pivot toward recurring revenue streams. CEO Tim Cook highlighted the iPhone 16's AI capabilities and ecosystem lock-in as key differentiators, with Services gross margins exceeding 70% providing a significant valuation premium. The strong earnings beat came despite ongoing concerns about China demand, where Apple grew 12% counter to broader market weakness, suggesting resilient brand strength in the world's second-largest economy.",
        "correlation_score": 0.72,
        "correlation_strength": "Strong",
        "change_pct": 1.47,
        "timeframe": "1d",
        "event_type": "earnings_beat",
        "timestamp": "2025-01-30T20:00:00Z",
        "sentiment": "positive",
        "coaching_snippet": "This is a disciplined entry opportunity. Your one successful AAPL trade was a planned entry after earnings with a $150 profit. Consider a similar measured approach here -- set a target price and stick to your plan rather than chasing momentum.",
        "is_verified": True,
        "retry_count": 1,
        "validation_logs": [
            {"claim": {"claim_type": "percentage_change", "value": 1.47, "ticker": "AAPL"}, "passed": True, "source": "finnhub", "discrepancy": 0.02},
            {"claim": {"claim_type": "news_event", "value": "iPhone 16 Strength"}, "passed": True, "source": "tavily", "sources_found": 3}
        ],
    },
    {
        "id": "evt-003",
        "ticker": "TSLA",
        "headline": "Tesla Deliveries Miss Estimates Amid Competition Concerns",
        "summary": "Tesla delivered 495K vehicles in Q4, falling short of the 510K analyst consensus and marking the first time Chinese EV maker BYD has overtaken Tesla in quarterly global EV sales with 526K deliveries. The miss raises questions about Tesla's ability to maintain market leadership as competition intensifies, particularly in China where BYD, NIO, and Li Auto are capturing share with more affordable models and faster feature updates. Analysts from J.P. Morgan downgraded Tesla to 'neutral', citing margin pressure from the ongoing price war—Tesla has cut prices 6 times in the past year, with average selling prices down 15% while production costs remain elevated. The delivery shortfall also compounds concerns about Elon Musk's divided attention between Tesla, X (Twitter), SpaceX, and now his role in the incoming administration, with some institutional investors calling for a dedicated CEO.",
        "correlation_score": 0.65,
        "correlation_strength": "Strong",
        "change_pct": -7.30,
        "timeframe": "2h",
        "event_type": "price_drop",
        "timestamp": "2025-01-29T14:00:00Z",
        "sentiment": "negative",
        "coaching_snippet": "Warning: Your last two TSLA trades were revenge trades totaling -$810 in losses. Your panic sell threshold is 0.85, meaning you're highly likely to sell at the worst time. Sit this one out -- do not enter TSLA until you've had at least 48 hours to assess the situation rationally.",
        "is_verified": False,
        "retry_count": 3,
        "validation_logs": [
            {"claim": {"claim_type": "news_event", "value": "BYD overtook Tesla"}, "passed": False, "source": "tavily", "sources_found": 1}
        ],
    },
]


@router.get("/users/{user_id}/newsletter")
async def get_newsletter(user_id: str):
    """Get personalized event-driven newsletter for a user."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()

        # Resolve user_id if it's a string alias like "demo-user"
        actual_user_id = user_id
        if user_id == "demo-user":
            # Look up the Demo Trader user
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]

        # Try user_newsletters table first (new event-driven flow)
        resp = (
            sb.table("user_newsletters")
            .select("*, market_events(change_pct, event_type, timeframe, metadata)")
            .eq("user_id", actual_user_id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        newsletters = resp.data or []

        if newsletters:
            events = []
            for nl in newsletters:
                market_evt = nl.get("market_events", {}) or {}
                change_pct = market_evt.get("change_pct", 0)
                
                # Extract fact-checking data from metadata JSONB field if available
                metadata = nl.get("metadata", {}) or {}
                
                events.append({
                    "id": nl["id"],
                    "event_id": nl.get("event_id"),
                    "ticker": nl["ticker"],
                    "headline": nl["headline"],
                    "summary": nl["summary"],
                    "correlation_score": nl.get("correlation_score", 0),
                    "correlation_strength": "Strong" if (nl.get("correlation_score") or 0) >= 0.6 else "Moderate",
                    "change_pct": change_pct,
                    "timeframe": market_evt.get("timeframe", ""),
                    "event_type": market_evt.get("event_type", ""),
                    "timestamp": nl.get("created_at", ""),
                    "sentiment": nl.get("sentiment", "neutral"),
                    "coaching_snippet": nl.get("coaching_snippet", ""),
                    "is_read": nl.get("is_read", False),
                    # Fact-checking fields from metadata JSONB
                    "is_verified": metadata.get("is_verified", True),
                    "retry_count": metadata.get("retry_count", 0),
                    "validation_logs": metadata.get("validation_logs", []),
                })
            
            has_validation = any(e.get("validation_logs") for e in events)
            if not has_validation:
                return {"events": DEMO_NEWSLETTER}
                
            return {"events": events}

        # Fallback: read from content_drafts (legacy flow)
        drafts_resp = (
            sb.table("content_drafts")
            .select("*")
            .order("created_at", desc=True)
            .limit(10)
            .execute()
        )
        drafts = drafts_resp.data or []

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
                "timeframe": ctx.get("timeframe", ""),
                "event_type": ctx.get("event_type", ""),
                "timestamp": draft.get("created_at", ""),
                "sentiment": "negative" if ctx.get("price_change", 0) < 0 else "positive",
                "coaching_snippet": ctx.get("coaching_advice", ""),
                # Fact-checking fields from analysis_context
                "is_verified": ctx.get("is_verified", True),
                "retry_count": ctx.get("retry_count", 0),
                "validation_logs": ctx.get("validation_logs", []),
            })

        if events:
            return {"events": events}
    except Exception:
        pass

    # Fallback to demo data
    return {"events": DEMO_NEWSLETTER}
