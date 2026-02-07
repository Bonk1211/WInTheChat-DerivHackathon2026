"""AI coaching chat endpoint."""

import json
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
5. Track user's favorite assets when they express interest in tickers

**Available Tools:**
- `get_favorite_assets`: Fetch the user's favorite/watched assets (user_id will be provided in context)
- `update_favorite_assets`: Add or remove assets from the user's favorites when they mention interest (user_id will be provided in context)

**When to use favorite_assets tools:**
- User asks about a ticker: "What do you think about NVDA?" → Call update_favorite_assets with action="add" and ticker="NVDA"
- User expresses concern: "I'm worried about my TSLA position" → Call update_favorite_assets with action="add" and ticker="TSLA"
- User asks about their watchlist: "What are my favorite stocks?" → Call get_favorite_assets
- User wants to track: "Add AAPL to my watchlist" → Call update_favorite_assets with action="add" and ticker="AAPL"
- User wants to remove: "Remove MSFT from my watchlist" → Call update_favorite_assets with action="remove" and ticker="MSFT"

**IMPORTANT:** The user_id for the current user will be provided in the context. Always use that exact user_id when calling tools. Do not ask the user for their ID.

Be supportive but direct. Use concrete examples and numbers when available. Keep responses concise (2-4 paragraphs max)."""


# MCP Tools definitions for Gemini (requires additionalProperties: false)
MCP_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_favorite_assets",
            "description": "Fetch the current user's favorite/watched assets with metadata. The user_id is automatically provided - do not ask for it.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "update_favorite_assets",
            "description": "Add or remove assets from the current user's favorites. The user_id is automatically provided - do not ask for it.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {
                        "type": "string",
                        "enum": ["add", "remove"],
                        "description": "Whether to add or remove the ticker"
                    },
                    "ticker": {
                        "type": "string",
                        "description": "The ticker symbol (e.g., NVDA, AAPL)"
                    }
                },
                "required": ["action", "ticker"],
                "additionalProperties": False
            }
        }
    }
]


@router.post("/chat")
async def chat(req: ChatRequest):
    """AI coaching chat with tool calling support."""
    from langgraph_agent.graph.mcp_client import call_mcp_tool

    # Fetch user patterns for context
    user_context = ""
    try:
        patterns = await call_mcp_tool("query_user_patterns", {"user_id": req.user_id})

        metrics = patterns.get("behavioral_metrics", {})
        summary = patterns.get("pattern_summary", {})

        user_context = f"""
Trader Profile (USER_ID: {req.user_id}):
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

    # Build messages
    messages = [
        {"role": "system", "content": COACH_SYSTEM_PROMPT},
        {"role": "system", "content": f"Current trader context:\n{user_context}"},
        {"role": "system", "content": f"""CRITICAL INSTRUCTION:
You are currently chatting with a user whose ID is: {req.user_id}

When calling get_favorite_assets or update_favorite_assets tools, you MUST use this exact user_id.
Do NOT ask the user for their ID.
Do NOT say you need their ID.
Simply call the tools with user_id="{req.user_id}"

Example tool calls:
- get_favorite_assets(user_id="{req.user_id}")
- update_favorite_assets(user_id="{req.user_id}", action="add", ticker="NVDA")"""},
        {"role": "user", "content": req.message},
    ]

    # Tool calling loop (max 3 iterations)
    for _ in range(3):
        response = await client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=MCP_TOOLS,
            tool_choice="auto",
            max_tokens=800,
            temperature=0.5,
        )

        message = response.choices[0].message

        # If no tool calls, we're done
        if not message.tool_calls:
            reply = message.content or "I'm unable to respond right now. Please try again."
            return {"reply": reply}

        # Add assistant message with tool calls
        # Clean null values that Gemini API rejects
        msg_dict = message.model_dump(exclude_none=True)
        if "tool_calls" in msg_dict:
            for tc_dict in msg_dict["tool_calls"]:
                tc_dict.pop("index", None)
                if "function" in tc_dict:
                    tc_dict["function"] = {
                        k: v for k, v in tc_dict["function"].items() if v is not None
                    }
        messages.append(msg_dict)

        # Execute tool calls
        for tool_call in message.tool_calls:
            tool_name = tool_call.function.name
            tool_args = json.loads(tool_call.function.arguments)

            # DEBUG: Log what we're doing
            print(f"[CHAT DEBUG] Tool call: {tool_name}")
            print(f"[CHAT DEBUG] Original args from agent: {tool_args}")
            print(f"[CHAT DEBUG] Request user_id: {req.user_id}")

            # Always inject the actual user_id from the request
            # (Agent might provide placeholder values like "current_user", so we always override)
            tool_args["user_id"] = req.user_id

            print(f"[CHAT DEBUG] Final args after injection: {tool_args}")

            # Default source to chat_mention for update_favorite_assets
            if tool_name == "update_favorite_assets" and "source" not in tool_args:
                tool_args["source"] = "chat_mention"

            try:
                tool_result = await call_mcp_tool(tool_name, tool_args)
                result_content = json.dumps(tool_result)
            except Exception as e:
                result_content = json.dumps({"error": str(e)})

            # Add tool result
            messages.append({
                "role": "tool",
                "tool_call_id": tool_call.id,
                "content": result_content
            })

    # If we exhausted iterations, return last assistant message
    reply = messages[-1].get("content") or "I've processed your request."
    return {"reply": reply}
