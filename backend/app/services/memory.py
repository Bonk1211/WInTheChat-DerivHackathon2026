from mem0 import MemoryClient
from functools import lru_cache
from backend.app.config import get_settings

# Custom instructions for the Mem0 project — controls what gets extracted
TRADING_MEMORY_INSTRUCTIONS = """
Extract trading-relevant information for a behavioral trading coach:

1. Trading Preferences:
   - Preferred asset classes (stocks, crypto, commodities)
   - Favorite tickers and sectors
   - Risk tolerance and position sizing habits
   - Trading style (day trading, swing, long-term)

2. Behavioral Patterns:
   - Emotional trading triggers (FOMO, revenge trading, panic selling)
   - Past coaching advice and whether the user followed it
   - Reactions to market events (did they stay calm or act impulsively?)
   - Self-reported goals and commitments

3. Coaching History:
   - Warnings given and outcomes (did the user listen?)
   - Recurring mistakes and improvements over time
   - Personalized strategies that worked for this user

4. Content Preferences (for managers):
   - Preferred content personas (Buffett, Trump, Burry)
   - Past content approval/rejection patterns
   - Custom reprompt instructions and style notes

Guidelines:
- Focus on actionable behavioral insights, not raw trade data (Supabase handles that)
- Track evolution over time — how the user's behavior changes
- Be specific about emotional tags and patterns

Exclude:
- Exact account balances or PnL numbers (stored in Supabase)
- Personal identifiers beyond user_id
- Raw price data or news articles
"""

_client: MemoryClient | None = None
_instructions_set = False


@lru_cache()
def get_memory_client() -> MemoryClient:
    settings = get_settings()
    if not settings.mem0_api_key:
        raise ValueError("MEM0_API_KEY not set. Get one from https://app.mem0.ai/dashboard/settings")
    return MemoryClient(api_key=settings.mem0_api_key)


async def ensure_custom_instructions():
    global _instructions_set
    if _instructions_set:
        return
    try:
        client = get_memory_client()
        client.project.update(custom_instructions=TRADING_MEMORY_INSTRUCTIONS)
        _instructions_set = True
    except Exception:
        # Non-fatal — memories still work without custom instructions
        pass


async def add_memory(
    messages: list[dict[str, str]],
    user_id: str,
    metadata: dict | None = None,
) -> dict:
    await ensure_custom_instructions()
    client = get_memory_client()
    kwargs = {"user_id": user_id}
    if metadata:
        kwargs["metadata"] = metadata
    return client.add(messages, **kwargs)


async def search_memory(
    query: str,
    user_id: str,
    limit: int = 5,
) -> list[dict]:
    await ensure_custom_instructions()
    client = get_memory_client()
    results = client.search(
        query,
        filters={"user_id": user_id},
        limit=limit,
    )
    # Normalize: Platform returns {"results": [...]} or a list directly
    if isinstance(results, dict) and "results" in results:
        return results["results"]
    if isinstance(results, list):
        return results
    return []


async def get_all_memories(user_id: str) -> list[dict]:
    client = get_memory_client()
    results = client.get_all(filters={"user_id": user_id})
    if isinstance(results, dict) and "results" in results:
        return results["results"]
    if isinstance(results, list):
        return results
    return []


async def update_memory(memory_id: str, text: str, metadata: dict | None = None) -> dict:
    """Update a specific memory by ID."""
    client = get_memory_client()
    kwargs = {"memory_id": memory_id, "text": text}
    if metadata:
        kwargs["metadata"] = metadata
    return client.update(**kwargs)


async def delete_memory(memory_id: str) -> dict:
    """Delete a specific memory by ID."""
    client = get_memory_client()
    return client.delete(memory_id)


async def delete_all_memories(user_id: str) -> dict:
    """Delete all memories for a user."""
    client = get_memory_client()
    return client.delete_all(filters={"user_id": user_id})


def format_memories_for_prompt(memories: list[dict], max_memories: int = 5) -> str:
    if not memories:
        return "No prior memories found for this user."

    lines = ["Relevant memories from past interactions:"]
    for i, mem in enumerate(memories[:max_memories], 1):
        memory_text = mem.get("memory", "")
        if memory_text:
            lines.append(f"  {i}. {memory_text}")

    return "\n".join(lines) if len(lines) > 1 else "No prior memories found for this user."
