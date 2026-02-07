

from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.mcp_client import call_mcp_tool
from langgraph_agent.graph.llm import get_llm_client, MODEL
from langgraph_agent.graph.prompts.coaching import COACHING_PROMPT


async def _get_coaching_memories(user_id: str, ticker: str) -> str:
    """Retrieve relevant coaching memories for this user from Mem0."""
    try:
        from backend.app.services.memory import search_memory, format_memories_for_prompt
        memories = await search_memory(
            query=f"coaching advice for {ticker} trading behavior emotional patterns",
            user_id=user_id,
            limit=5,
        )
        return format_memories_for_prompt(memories)
    except Exception:
        return ""


async def _store_coaching_memory(user_id: str, ticker: str, coaching_advice: str):
    """Store the coaching advice in Mem0 for future reference."""
    try:
        from backend.app.services.memory import add_memory
        await add_memory(
            messages=[
                {"role": "user", "content": f"Analysis triggered for {ticker}. Requesting coaching."},
                {"role": "assistant", "content": coaching_advice},
            ],
            user_id=user_id,
            metadata={"source": "behavioral_coaching", "ticker": ticker},
        )
    except Exception:
        pass  # Non-fatal


async def behavioral_coaching(state: AnalysisState) -> dict:
    """Query user patterns and generate personalized coaching advice with memory."""
    user_id = state.get("user_id", "demo-user")
    price_data = state.get("price_data", {})
    correlation = state.get("correlation_result", {})
    news_articles = state.get("news_articles", [])

    try:
        # Step 1: Fetch user patterns from Supabase
        user_patterns = await call_mcp_tool("query_user_patterns", {"user_id": user_id})

        metrics = user_patterns.get("behavioral_metrics", {})
        pattern_summary = user_patterns.get("pattern_summary", {})
        recent_trades = user_patterns.get("recent_trades", [])

        # Format recent trades for prompt
        trades_text = "\n".join([
            f"  - {t.get('ticker')} {t.get('action')} ${t.get('amount', 0)} | PnL: ${t.get('pnl', 0)} | Tag: {t.get('emotional_tag', 'unknown')}"
            for t in recent_trades[:5]
        ])

        # Build event summary
        top_article = news_articles[0] if news_articles else {}
        event_summary = top_article.get("title", f"{state['ticker']} price anomaly detected")

        # Step 2: Retrieve past coaching memories from Mem0
        memory_context = state.get("memory_context", "")
        if not memory_context:
            memory_context = await _get_coaching_memories(user_id, state["ticker"])

        # Step 3: Generate coaching with Gemini (now with memory context)
        client = get_llm_client()
        prompt = COACHING_PROMPT.format(
            ticker=state["ticker"],
            change_pct=price_data.get("change_pct", 0),
            correlation_strength=correlation.get("strength", "Unknown"),
            correlation_score=correlation.get("correlation_score", 0),
            event_summary=event_summary,
            revenge_trade_probability=metrics.get("revenge_trade_probability", 0),
            panic_sell_threshold=metrics.get("panic_sell_threshold", 0),
            avg_loss_after_news_event=metrics.get("avg_loss_after_news_event", 0),
            drawdown_threshold=metrics.get("drawdown_threshold", 0),
            recent_trades=trades_text or "  No recent trades",
            win_rate=pattern_summary.get("win_rate", 0),
            avg_loss=pattern_summary.get("avg_loss", 0),
            most_common_emotional_tag=pattern_summary.get("most_common_emotional_tag", "unknown"),
        )

        # Inject memory context into the prompt if available
        messages = [{"role": "user", "content": prompt}]
        if memory_context:
            messages.insert(0, {
                "role": "system",
                "content": f"Past coaching history for this user (use to build on prior advice):\n{memory_context}",
            })

        response = await client.chat.completions.create(
            model=MODEL,
            messages=messages,
            max_tokens=400,
            temperature=0.4,
        )
        coaching_advice = response.choices[0].message.content or "Unable to generate coaching advice."

        # Step 4: Store this coaching session in Mem0 for future reference
        await _store_coaching_memory(user_id, state["ticker"], coaching_advice)

        # Broadcast event
        callback = state.get("event_callback")
        if callback:
            await callback({
                "event_type": "coaching_warning",
                "node": "behavioral_coaching",
                "data": {
                    "ticker": state["ticker"],
                    "change_pct": price_data.get("change_pct", 0),
                    "advice": coaching_advice,
                    "revenge_trade_probability": metrics.get("revenge_trade_probability", 0),
                    "win_rate": pattern_summary.get("win_rate", 0),
                    "has_memory_context": bool(memory_context),
                },
            })

        return {
            "user_patterns": user_patterns,
            "coaching_advice": coaching_advice,
            "memory_context": memory_context,
        }
    except Exception as e:
        return {
            "coaching_advice": f"Coaching unavailable: {str(e)}",
            "error": f"Behavioral coaching failed: {str(e)}",
        }
