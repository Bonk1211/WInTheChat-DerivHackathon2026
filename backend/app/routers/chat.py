"""AI coaching chat endpoint."""

from fastapi import APIRouter
from pydantic import BaseModel
from backend.app.services.llm import get_llm_client, MODEL

router = APIRouter(tags=["chat"])


class ChatRequest(BaseModel):
    user_id: str = "demo-user"
    message: str


COACH_SYSTEM_PROMPT = """You are an expert trading psychologist and behavioral finance coach for the WInTheChat platform. Your role is to:

1. Help traders recognize emotional patterns that lead to bad trades
2. Provide actionable advice to improve trading discipline
3. Flag potential revenge trades, FOMO buys, and panic sells
4. Use the trader's behavioral data when provided to give personalized coaching

Be supportive but direct. Use concrete examples and numbers when available. Keep responses concise (2-4 paragraphs max)."""


@router.post("/chat")
async def chat(req: ChatRequest):
    """Stateless AI coaching chat. Fetches user context per request."""

    # Fetch user patterns for context
    user_context = ""
    try:
        from langgraph_agent.graph.mcp_client import call_mcp_tool
        patterns = await call_mcp_tool("query_user_patterns", {"user_id": req.user_id})

        metrics = patterns.get("behavioral_metrics", {})
        summary = patterns.get("pattern_summary", {})

        user_context = f"""
Trader Profile:
- Balance: ${patterns.get('balance', 'unknown')}
- Win Rate: {summary.get('win_rate', 'unknown')}
- Avg Loss: ${summary.get('avg_loss', 'unknown')}
- Most Common Pattern: {summary.get('most_common_emotional_tag', 'unknown')}
- Revenge Trade Probability: {metrics.get('revenge_trade_probability', 'unknown')}
- Panic Sell Threshold: {metrics.get('panic_sell_threshold', 'unknown')}

Recent Trades:
"""
        for trade in patterns.get("recent_trades", [])[:5]:
            user_context += f"  - {trade.get('ticker')} {trade.get('action')} ${trade.get('amount', 0)} | PnL: ${trade.get('pnl', 0)} | {trade.get('emotional_tag', '')}\n"
    except Exception:
        user_context = "No user data available. Provide general trading psychology advice."

    client = get_llm_client()

    response = await client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": COACH_SYSTEM_PROMPT},
            {"role": "system", "content": f"Current trader context:\n{user_context}"},
            {"role": "user", "content": req.message},
        ],
        max_tokens=500,
        temperature=0.5,
    )

    reply = response.choices[0].message.content or "I'm unable to respond right now. Please try again."
    return {"reply": reply}
