"""Trade execution endpoints."""

from fastapi import APIRouter, Query
from pydantic import BaseModel
from typing import Optional

router = APIRouter(tags=["trades"])

# In-memory trade store (fallback when Supabase unavailable)
_trades: list[dict] = []
_user_balance: float = 10000.00


class TradeRequest(BaseModel):
    user_id: str = "demo-user"
    ticker: str
    action: str  # "buy" or "sell"
    amount: float
    entry_price: float


class TradeResponse(BaseModel):
    id: str
    balance: float


@router.post("/trades")
async def execute_trade(trade: TradeRequest):
    """Execute a buy/sell trade."""
    global _user_balance
    import uuid

    trade_id = str(uuid.uuid4())

    # Update balance
    if trade.action == "buy":
        _user_balance -= trade.amount
    else:
        _user_balance += trade.amount

    trade_record = {
        "id": trade_id,
        "user_id": trade.user_id,
        "ticker": trade.ticker,
        "action": trade.action,
        "amount": trade.amount,
        "entry_price": trade.entry_price,
        "pnl": None,
        "emotional_tag": None,
        "news_context": None,
    }

    # Try Supabase first
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        resp = sb.table("trade_history").insert({
            "user_id": trade.user_id,
            "ticker": trade.ticker,
            "action": trade.action,
            "amount": trade.amount,
            "entry_price": trade.entry_price,
        }).execute()
        if resp.data:
            trade_record = resp.data[0]
            trade_id = trade_record["id"]

        # Update user balance
        sb.table("users").update({"balance": _user_balance}).eq("id", trade.user_id).execute()
    except Exception:
        _trades.append(trade_record)

    return {"id": trade_id, "balance": round(_user_balance, 2)}


@router.get("/trades")
async def get_trades(user_id: str = Query("demo-user")):
    """Get trade history for a user."""
    try:
        from backend.app.services.supabase_client import get_supabase
        sb = get_supabase()
        resp = (
            sb.table("trade_history")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(50)
            .execute()
        )
        return {"trades": resp.data or []}
    except Exception:
        user_trades = [t for t in _trades if t.get("user_id") == user_id]
        return {"trades": user_trades}
