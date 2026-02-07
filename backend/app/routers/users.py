"""User endpoints - newsletter and profile."""

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["users"])


class UpdateFavoritesRequest(BaseModel):
    action: str  # "add", "remove", or "set"
    ticker: str | list[str]
    source: str = "manual"  # "manual", "chat_mention", or "trade"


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
        "summary": "Apple reported record $124B quarterly revenue, exceeding analyst estimates by 5%. Services segment hit all-time high.",
        "correlation_score": 0.72,
        "correlation_strength": "Strong",
        "change_pct": 1.47,
        "zscore": 0.45,
        "timestamp": "2025-01-30T20:00:00Z",
        "sentiment": "positive",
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
        "summary": "Tesla delivered 495K vehicles in Q4, below the 510K analyst consensus. BYD overtook Tesla in global EV sales for the first time.",
        "correlation_score": 0.65,
        "correlation_strength": "Strong",
        "change_pct": -7.30,
        "zscore": -1.95,
        "timestamp": "2025-01-29T14:00:00Z",
        "sentiment": "negative",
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
                    "zscore": (market_evt.get("metadata") or {}).get("zscore", 0),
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
                "zscore": ctx.get("zscore", 0),
                "timestamp": draft.get("created_at", ""),
                "sentiment": "negative" if ctx.get("price_change", 0) < 0 else "positive",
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


@router.get("/users/{user_id}/profile")
async def get_user_profile(user_id: str):
    """Get user profile with favorite assets, holdings, and stats."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()

        # Resolve user_id if it's a string alias like "demo-user"
        actual_user_id = user_id
        if user_id == "demo-user":
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]

        # Fetch user with favorite assets
        user_resp = sb.table("users").select("*").eq("id", actual_user_id).single().execute()
        user = user_resp.data

        # Calculate holdings from trade_history
        trades_resp = sb.table("trade_history").select("ticker, action, amount, entry_price").eq("user_id", actual_user_id).execute()
        trades = trades_resp.data or []

        holdings = {}
        for trade in trades:
            ticker = trade["ticker"]
            if ticker not in holdings:
                holdings[ticker] = {"ticker": ticker, "quantity": 0, "total_cost": 0}

            if trade["action"] == "buy":
                holdings[ticker]["quantity"] += 1
                holdings[ticker]["total_cost"] += float(trade["amount"])
            elif trade["action"] == "sell":
                holdings[ticker]["quantity"] -= 1
                holdings[ticker]["total_cost"] -= float(trade["amount"])

        # Filter out zero positions
        active_holdings = [
            {
                **h,
                "avg_entry_price": h["total_cost"] / h["quantity"] if h["quantity"] > 0 else 0
            }
            for h in holdings.values()
            if h["quantity"] > 0
        ]

        # Fetch behavioral metrics
        try:
            metrics_resp = sb.table("behavioral_metrics").select("*").eq("user_id", actual_user_id).single().execute()
            metrics = metrics_resp.data if metrics_resp.data else {}
        except Exception:
            metrics = {}

        return {
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "balance": float(user["balance"]),
                "created_at": user["created_at"],
                "favorite_assets": user.get("favorite_assets", []) or [],
                "asset_metadata": user.get("asset_metadata", {}) or {},
            },
            "holdings": active_holdings,
            "behavioral_metrics": metrics,
        }

    except Exception as e:
        return {"error": str(e)}


@router.put("/users/{user_id}/favorites")
async def update_favorites(user_id: str, body: UpdateFavoritesRequest):
    """Update user's favorite assets via MCP tool.

    Body: {
        "action": "add" | "remove" | "set",
        "ticker": "NVDA" | ["NVDA", "AAPL"],
        "source": "manual" (optional)
    }
    """
    try:
        from langgraph_agent.graph.mcp_client import call_mcp_tool

        # Resolve user_id if it's a string alias like "demo-user"
        actual_user_id = user_id
        if user_id == "demo-user":
            from backend.app.services.supabase_client import get_supabase
            sb = get_supabase()
            user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
            if user_resp.data:
                actual_user_id = user_resp.data["id"]

        result = await call_mcp_tool("update_favorite_assets", {
            "user_id": actual_user_id,
            "action": body.action,
            "ticker": body.ticker,
            "source": body.source,
        })

        return result
    except Exception as e:
        return {"success": False, "error": str(e)}
