"""User endpoints - newsletter and profile."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend.app.services.supabase_client import get_supabase

router = APIRouter(tags=["users"])


class OnboardingProfile(BaseModel):
    risk_tolerance: str
    investment_objective: str
    investment_horizon: str
    max_acceptable_loss_pct: float
    investment_experience_years: str
    products_traded: list[str]
    trading_frequency_per_month: str
    annual_income_range: str | None = None
    liquid_net_worth_usd: str | None = None
    total_net_worth_usd: str | None = None
    employment_status: str | None = None
    country_residence: str | None = None
    state_residence: str | None = None
    source_of_funds: str | None = None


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
async def get_newsletter(user_id: str, user_email: str | None = None):
    """Get personalized event-driven newsletter for a user.

    If ``user_email`` is provided, simulation events are filtered to only
    include entries matching that email.  Shared/seed events (no
    ``user_email`` field) are always included.
    """
    if user_email:
        events = [
            e for e in DEMO_NEWSLETTER
            if e.get("user_email") is None or e.get("user_email") == user_email
        ]
    else:
        events = list(DEMO_NEWSLETTER)
    return {"events": events}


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

        # Fetch suitability tier from user_profiles
        suitability_tier = None
        try:
            profile_resp = sb.table("user_profiles").select("suitability_tier").eq("user_id", actual_user_id).single().execute()
            if profile_resp.data:
                suitability_tier = profile_resp.data.get("suitability_tier")
        except Exception:
            pass

        return {
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "balance": float(user["balance"]),
                "created_at": user["created_at"],
                "favorite_assets": user.get("favorite_assets", []) or [],
                "asset_metadata": user.get("asset_metadata", {}) or {},
                "suitability_tier": suitability_tier,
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


@router.get("/users/{user_id}/onboarding")
async def get_onboarding_profile(user_id: str):
    """Get user's saved onboarding profile data for editing."""
    sb = get_supabase()

    # Resolve user_id if it's a string alias
    actual_user_id = user_id
    if user_id == "demo-user":
        user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
        if user_resp.data:
            actual_user_id = user_resp.data["id"]

    try:
        resp = sb.table("user_profiles").select("*").eq("user_id", actual_user_id).single().execute()
        if resp.data:
            profile_data = resp.data
            # Remove internal fields the frontend doesn't need
            profile_data.pop("id", None)
            profile_data.pop("user_id", None)
            profile_data.pop("created_at", None)
            profile_data.pop("updated_at", None)
            return {"profile": profile_data}
        return {"profile": None}
    except Exception:
        return {"profile": None}


@router.post("/users/{user_id}/onboarding")
async def save_onboarding_profile(user_id: str, profile: OnboardingProfile):
    """Save user onboarding profile data."""
    sb = get_supabase()
    
    # Resolve user_id if it's a string alias
    actual_user_id = user_id
    if user_id == "demo-user":
        user_resp = sb.table("users").select("id").eq("email", "demo@winthechat.ai").single().execute()
        if user_resp.data:
            actual_user_id = user_resp.data["id"]

    data = profile.model_dump()
    data["user_id"] = actual_user_id
    # Normalize values to lowercase to match DB CHECK constraints
    if data.get("risk_tolerance"):
        data["risk_tolerance"] = data["risk_tolerance"].lower()
    if data.get("investment_objective"):
        data["investment_objective"] = data["investment_objective"].lower()

    try:
        # Upsert profile
        sb.table("user_profiles").upsert(data, on_conflict="user_id").execute()

        # Run ML model to predict suitability tier
        from backend.app.services.suitability_predictor import predict_suitability
        prediction = predict_suitability(data)
        tier = prediction["suitability_tier"]
        confidence = prediction["confidence"]

        # Store the predicted tier back in user_profiles
        try:
            sb.table("user_profiles").update(
                {"suitability_tier": tier}
            ).eq("user_id", actual_user_id).execute()
        except Exception:
            pass  # Non-critical — don't fail the request if tier storage fails

        return {
            "success": True,
            "message": "Profile saved successfully",
            "suitability_tier": tier,
            "confidence": confidence,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
