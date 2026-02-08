"""Test chatbot endpoint with LLM + MCP tool calling + Mem0 persistent memory."""

import asyncio
import json
import logging
from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel
from fastmcp import Client
from backend.app.services.llm import get_llm_client
from backend.app.services.memory import (
    add_memory,
    search_memory,
    format_memories_for_prompt,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["test-chat"])

MCP_SERVER_URL = "http://localhost:9000/mcp"
MODEL = "gemini-3-pro-preview"
MAX_TOOL_ITERATIONS = 10


def build_system_prompt() -> str:
    today = date.today().isoformat()
    year = date.today().year
    return f"""Today's date is {today}. The current year is {year}.
All dates mentioned by the user are valid. NEVER claim a date is "in the future".
Always use your tools to look up data — do not refuse based on date assumptions.

You are a financial market analyst assistant with access to 8 real-time market tools.
Always use MULTIPLE relevant tools to build a comprehensive answer. Never rely on just one tool.
Cite data from every tool you call. Be concise and precise with numbers.

## Your Tools — use the RIGHT ones for each question:

**Stock prices:**
- get_finnhub_quote(ticker) — real-time quote (price, change, high/low). Use for "what's the price of X?"
- get_alpha_stock_quote(ticker) — alternative real-time quote from Alpha Vantage
- get_price_data(ticker, timeframe) — historical OHLC with anomaly detection. Use for "how has X performed?"

**Crypto:**
- get_crypto_candles(symbol, days_back) — OHLCV candles. symbol is "BTC", "ETH", "SOL" etc.
  Use this for ANY crypto price question. Call with multiple symbols to compare.

**News & sentiment:**
- get_news_sentiment(tickers, topics, time_from) — news with sentiment scores from Alpha Vantage.
  tickers can be "AAPL", "CRYPTO:BTC", "FOREX:USD". Use for "why did X drop?"
- search_mediastack_news(keywords, categories) — broad keyword news search. Good for macro/general topics.

**Analysis:**
- verify_correlation(price_event, news_event) — correlate a price move with a news event
- query_user_patterns(user_id) — user trading history and behavioral metrics

## Strategy per question type:

- "What's the price of X?" → get_finnhub_quote + get_alpha_stock_quote
- "Why did X drop/rise?" → get_price_data + get_news_sentiment + search_mediastack_news
- "Crypto market dropped" → get_crypto_candles(BTC) + get_crypto_candles(ETH) + get_news_sentiment(CRYPTO:BTC) + search_mediastack_news(crypto)
- "Get me news about X" → get_news_sentiment + search_mediastack_news
- "Analyze X" → get_price_data + get_news_sentiment + search_mediastack_news + verify_correlation

IMPORTANT: Always provide all required arguments. Never call a tool with empty arguments.

## Output Formatting:
- **Structure**: Use `##` and `###` headers to organize your analysis sections.
- **Data**: Use bullet points for lists and MUST use markdown tables for periodic price comparisons or complex data.
- **Tickers/Tools**: Wrap tickers and tool names in backticks, e.g., `AAPL` or `get_crypto_candles`.
- **Citations**: 
    - Text citations MUST be standard Markdown links with brackets: `[[1]](url)`, `[[2]](url)`.
    - At the VERY BOTTOM, add a section `### Sources`.
    - You MUST display sources as a numbered list, one per line:
      1. [[1]](url) Article Title - Source
- **Verdict**: Always end with a clearly labeled "### Summary" or "### Recommendation" section.
- **Aesthetics**: Use bold text for emphasis but keep the tone professional and analytical.
"""


class ChatRequest(BaseModel):
    messages: list[dict]
    user_id: str = "demo-user"


class ToolCallLog(BaseModel):
    name: str
    arguments: dict
    result: dict | list | str


class ChatResponse(BaseModel):
    reply: str
    tool_calls: list[ToolCallLog]


def _enrich_schema(schema: dict) -> dict:
    """Ensure the schema has 'additionalProperties': false for Gemini compatibility."""
    schema = dict(schema)
    if "additionalProperties" not in schema:
        schema["additionalProperties"] = False
    return schema


async def discover_tools(client: Client) -> list[dict]:
    """List MCP tools and convert to OpenAI function-calling format."""
    tools = await client.list_tools()
    return [
        {
            "type": "function",
            "function": {
                "name": t.name,
                "description": t.description or "",
                "parameters": _enrich_schema(t.inputSchema),
            },
        }
        for t in tools
    ]


async def execute_tool(client: Client, name: str, arguments: dict) -> dict | list | str:
    """Call an MCP tool and return parsed result."""
    result = await client.call_tool(name, arguments)
    # fastmcp 2.x: result is CallToolResult with .content list of ContentBlocks
    if result.content and hasattr(result.content[0], "text"):
        try:
            return json.loads(result.content[0].text)
        except (json.JSONDecodeError, IndexError):
            return result.content[0].text
    return {}


@router.post("/test-chat")
async def test_chat(req: ChatRequest) -> ChatResponse:
    """Chat endpoint that uses LLM with MCP tool access + Mem0 memory."""

    user_id = req.user_id.strip() or "demo-user"
    print(f"[TestChat] user_id='{user_id}', messages={len(req.messages)}")

    # Search Mem0 for relevant memories based on the last user message
    memory_context = ""
    last_user_msg = ""
    for msg in reversed(req.messages):
        if msg.get("role") == "user":
            last_user_msg = msg.get("content", "")
            break
    if last_user_msg:
        try:
            memories = await search_memory(query=last_user_msg, user_id=user_id, limit=5)
            memory_context = format_memories_for_prompt(memories)
            print(f"[TestChat] Found {len(memories)} memories for user '{user_id}'")
        except Exception as e:
            print(f"[TestChat] Memory search error: {e}")

    llm = get_llm_client()
    tool_call_log: list[ToolCallLog] = []

    async def _store_chat_memory(reply_text: str):
        """Fire-and-forget: store the last user message + reply in Mem0."""
        if last_user_msg and reply_text:
            try:
                await add_memory(
                    messages=[
                        {"role": "user", "content": last_user_msg},
                        {"role": "assistant", "content": reply_text[:500]},
                    ],
                    user_id=user_id,
                    metadata={"source": "test-chat"},
                )
                print(f"[TestChat] Memory stored for user '{user_id}'")
            except Exception as e:
                print(f"[TestChat] Memory store error: {e}")

    async with Client(MCP_SERVER_URL) as mcp_client:
        # Discover all available MCP tools
        openai_tools = await discover_tools(mcp_client)

        # Build messages with system prompt + memory context + user context
        system_prompt = build_system_prompt()
        if memory_context:
            system_prompt += f"\n\n## User Memory (from past interactions):\n{memory_context}\nUse these memories to personalize your responses."
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "system", "content": f"The current user's ID is: {req.user_id} — always use this exact value as user_id when calling any tool that requires it (e.g. get_favorite_assets, update_favorite_assets, query_user_patterns). Never ask the user for their ID."},
        ] + req.messages

        for iteration in range(MAX_TOOL_ITERATIONS):
            # Reinforce citation instruction if we have fresh tool outputs
            if messages and messages[-1].get("role") == "tool":
                messages.append({
                    "role": "user",
                    "content": """Based on the tool outputs above, answer the user's question.
CRITICAL FORMATTING RULES:
1. Inline citations MUST be standard markdown links with brackets inside the text: `[[1]](http://url)`. NEVER output plain `[[1]]` without the URL.
2. CITATION NUMBERING MUST BE SEQUENTIAL (1, 2, 3...). The first source used is `[1]`, the second is `[2]`. Do NOT use original source indices (like [7])—renumber them.
3. The `### Sources` section MUST be a strictly numbered list using the format: `1. [[1]](url) Title - Source`:
   1. [[1]](http://url) Article Title - Source Name
   2. [[2]](http://url) Article Title - Source Name
Follow this EXACTLY."""
                })

            response = await llm.chat.completions.create(
                model=MODEL,
                messages=messages,
                tools=openai_tools if openai_tools else None,
            )

            choice = response.choices[0]

            # If no tool calls, we have the final answer
            if not choice.message.tool_calls:
                reply = choice.message.content or ""
                # If reply is empty but we have tool results, ask LLM to summarize
                if not reply and tool_call_log:
                    messages.append({"role": "assistant", "content": ""})
                    messages.append({
                        "role": "user",
                        "content": "Please summarize the tool results above and answer my original question.",
                    })
                    summary = await llm.chat.completions.create(
                        model=MODEL,
                        messages=messages,
                    )
                    reply = summary.choices[0].message.content or "I gathered data but couldn't generate a summary."
                asyncio.create_task(_store_chat_memory(reply))
                return ChatResponse(reply=reply, tool_calls=tool_call_log)

            # Append assistant message with tool calls
            # Clean null values that Gemini API rejects ("Value is not a struct: null")
            msg_dict = choice.message.model_dump(exclude_none=True)
            if "tool_calls" in msg_dict:
                for tc_dict in msg_dict["tool_calls"]:
                    tc_dict.pop("index", None)
                    if "function" in tc_dict:
                        tc_dict["function"] = {
                            k: v for k, v in tc_dict["function"].items() if v is not None
                        }
            messages.append(msg_dict)

            # Execute each tool call
            for tc in choice.message.tool_calls:
                raw_args = tc.function.arguments
                logger.info(f"[iter {iteration}] Tool call: {tc.function.name}({raw_args})")

                try:
                    args = json.loads(raw_args) if raw_args else {}
                except json.JSONDecodeError:
                    args = {}

                # Inject real user_id for tools that need it
                if "user_id" in args:
                    args["user_id"] = req.user_id

                # Skip tool calls with empty args when required params exist
                tool_def = next(
                    (t for t in openai_tools if t["function"]["name"] == tc.function.name),
                    None,
                )
                required = (tool_def or {}).get("function", {}).get("parameters", {}).get("required", [])

                if required and not args:
                    result = {
                        "error": f"Missing required arguments: {required}. "
                        f"You must provide these parameters when calling {tc.function.name}."
                    }
                    logger.warning(f"Skipping {tc.function.name}: empty args, required={required}")
                else:
                    try:
                        result = await execute_tool(mcp_client, tc.function.name, args)
                    except Exception as e:
                        result = {"error": str(e)}

                tool_call_log.append(
                    ToolCallLog(name=tc.function.name, arguments=args, result=result)
                )

                # Append tool result for next LLM call
                result_str = json.dumps(result) if not isinstance(result, str) else result
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "content": result_str,
                    }
                )

            # If we've seen 3+ consecutive errors with the same tool, break early
            recent_errors = tool_call_log[-3:]
            if (
                len(recent_errors) >= 3
                and all("error" in (tc.result if isinstance(tc.result, dict) else {}) for tc in recent_errors)
                and len(set(tc.name for tc in recent_errors)) == 1
            ):
                logger.warning("Breaking: 3 consecutive errors on same tool")
                # Ask the LLM to respond without tools
                messages.append({
                    "role": "user",
                    "content": "The tool calls are failing. Please respond with what you know without using tools.",
                })
                fallback = await llm.chat.completions.create(
                    model=MODEL,
                    messages=messages,
                )
                reply = fallback.choices[0].message.content or "I had trouble using my tools. Please try rephrasing your question."
                asyncio.create_task(_store_chat_memory(reply))
                return ChatResponse(reply=reply, tool_calls=tool_call_log)

    # Safety: if we exhaust iterations, return what we have
    return ChatResponse(
        reply="I used several tools but couldn't finalize an answer. Here's what I found so far.",
        tool_calls=tool_call_log,
    )
