"""AI coaching chat endpoint with MCP tool calling + Mem0 persistent memory."""

import asyncio
import json
import logging
from datetime import date

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from fastmcp import Client

from backend.app.services.llm import get_llm_client
from backend.app.services.memory import (
    add_memory,
    search_memory,
    get_all_memories,
    delete_memory,
    format_memories_for_prompt,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])

MCP_SERVER_URL = "http://localhost:9000/mcp"
MODEL = "gemini-3-pro-preview"
MAX_TOOL_ITERATIONS = 10


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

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


# ---------------------------------------------------------------------------
# System prompt (merged market analyst + coaching + memory instructions)
# ---------------------------------------------------------------------------

def build_system_prompt() -> str:
    today = date.today().isoformat()
    year = date.today().year
    return f"""Today's date is {today}. The current year is {year}.
All dates mentioned by the user are valid. NEVER claim a date is "in the future".
Always use your tools to look up data — do not refuse based on date assumptions.

You are a financial market analyst and trading coach for the WInTheChat platform.

## Market Analysis Role
You have access to real-time market tools. Always use MULTIPLE relevant tools to build a comprehensive answer. Never rely on just one tool.
Cite data from every tool you call. Be concise and precise with numbers.

### Your Market Tools — use the RIGHT ones for each question:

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

**Favorites:**
- get_favorite_assets(user_id) — fetch user's favorite/watched assets
- update_favorite_assets(user_id, action, ticker) — add or remove assets from favorites

### Strategy per question type:
- "What's the price of X?" → get_finnhub_quote + get_alpha_stock_quote
- "Why did X drop/rise?" → get_price_data + get_news_sentiment + search_mediastack_news
- "Crypto market dropped" → get_crypto_candles(BTC) + get_crypto_candles(ETH) + get_news_sentiment(CRYPTO:BTC) + search_mediastack_news(crypto)
- "Get me news about X" → get_news_sentiment + search_mediastack_news
- "Analyze X" → get_price_data + get_news_sentiment + search_mediastack_news + verify_correlation

## Coaching Role
- Help traders recognize emotional patterns that lead to bad trades
- Provide actionable advice to improve trading discipline
- Flag potential revenge trades, FOMO buys, and panic sells
- Reference past conversations and coaching history when available
- Track user's favorite assets when they express interest in tickers

## Memory Tools (managed locally, not via MCP):
- search_memories(query) — search past interactions and saved facts about the user
- save_memory(text) — save a fact or preference the user tells you to remember
- delete_memory(memory_id) — delete a specific memory by ID (search first to find the ID)
- list_all_memories() — list all stored memories for the user

**When to use memory tools:**
- User asks you to remember something: "Remember that I prefer swing trading" → save_memory
- User asks what you know: "What do you remember about me?" → list_all_memories
- User asks about specific past topics: "What about my NVDA trades?" → search_memories
- User asks you to forget something: search_memories first, then delete_memory

IMPORTANT: Always provide all required arguments. Never call a tool with empty arguments.
The user_id for MCP tools will be injected automatically — do not ask the user for their ID.
Memory tools do NOT require a user_id parameter — it is injected automatically.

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
- **Visual Summary**: At the VERY END of your response (after Sources), append a hidden HTML comment with a JSON summary of your analysis. This will be parsed by the frontend to show a visual flow diagram. Format:
  `<!--SUMMARY_FLOW:{{"nodes":["Short label 1","Short label 2","Short label 3"]}}-->`
  Rules for the summary flow:
  - Include 3-6 nodes that summarize the KEY FINDINGS of your response as a logical flow
  - Each node label should be max 6-8 words — short, punchy summaries (e.g. "BTC down 4.6% this week", "ETF outflows hit $410M", "No clear bottom yet")
  - The first node should be the topic/asset (e.g. "BTC-USD Analysis"), the last node should be the verdict/recommendation
  - Nodes flow top-to-bottom, so order them logically: topic → data points → conclusion
  - Always include this comment, even for simple questions

Be supportive but direct. Use concrete examples and numbers when available. Keep responses concise (2-4 paragraphs max for coaching questions).
"""


# ---------------------------------------------------------------------------
# Memory tool schemas (static — injected alongside dynamically discovered MCP tools)
# ---------------------------------------------------------------------------

MEMORY_TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "search_memories",
            "description": "Search past interactions and saved facts about the current user. Returns matching memories with IDs.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query to find relevant memories (e.g., 'NVDA trades', 'risk tolerance')"
                    }
                },
                "required": ["query"],
                "additionalProperties": False
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "save_memory",
            "description": "Explicitly save a fact or preference about the current user. Use when the user asks you to remember something specific.",
            "parameters": {
                "type": "object",
                "properties": {
                    "text": {
                        "type": "string",
                        "description": "The fact or preference to save (e.g., 'User prefers swing trading over day trading')"
                    }
                },
                "required": ["text"],
                "additionalProperties": False
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "delete_memory",
            "description": "Delete a specific memory by its ID. Use search_memories first to find the memory ID, then call this to delete it.",
            "parameters": {
                "type": "object",
                "properties": {
                    "memory_id": {
                        "type": "string",
                        "description": "The ID of the memory to delete (obtained from search_memories or list_all_memories)"
                    }
                },
                "required": ["memory_id"],
                "additionalProperties": False
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "list_all_memories",
            "description": "List all stored memories for the current user. Returns all memories with their IDs and content.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False
            }
        }
    }
]

MEMORY_TOOLS = {"search_memories", "save_memory", "delete_memory", "list_all_memories"}


# ---------------------------------------------------------------------------
# MCP helpers (from test_chat)
# ---------------------------------------------------------------------------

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
    if result.content and hasattr(result.content[0], "text"):
        try:
            return json.loads(result.content[0].text)
        except (json.JSONDecodeError, IndexError):
            return result.content[0].text
    return {}


# ---------------------------------------------------------------------------
# Memory tool execution (local, no MCP roundtrip)
# ---------------------------------------------------------------------------

async def _execute_memory_tool(tool_name: str, tool_args: dict, user_id: str) -> dict:
    """Execute a memory management tool locally."""
    if tool_name == "search_memories":
        memories = await search_memory(
            query=tool_args["query"],
            user_id=user_id,
            limit=5,
        )
        return {
            "memories": [
                {"id": m.get("id"), "memory": m.get("memory"), "created_at": m.get("created_at")}
                for m in memories
            ],
            "count": len(memories),
        }

    elif tool_name == "save_memory":
        result = await add_memory(
            messages=[{"role": "user", "content": tool_args["text"]}],
            user_id=user_id,
            metadata={"source": "explicit_save"},
        )
        return {"status": "saved", "result": result}

    elif tool_name == "delete_memory":
        result = await delete_memory(tool_args["memory_id"])
        return {"status": "deleted", "memory_id": tool_args["memory_id"], "result": result}

    elif tool_name == "list_all_memories":
        memories = await get_all_memories(user_id)
        return {
            "memories": [
                {"id": m.get("id"), "memory": m.get("memory"), "created_at": m.get("created_at")}
                for m in memories
            ],
            "count": len(memories),
        }

    return {"error": f"Unknown memory tool: {tool_name}"}


async def _store_memory(user_id: str, user_message: str, assistant_reply: str):
    """Background task to store the chat exchange in Mem0."""
    try:
        print(f"[Mem0] Storing memory for user_id='{user_id}', message='{user_message[:50]}...'")
        result = await add_memory(
            messages=[
                {"role": "user", "content": user_message},
                {"role": "assistant", "content": assistant_reply[:500]},
            ],
            user_id=user_id,
            metadata={"source": "chat"},
        )
        print(f"[Mem0] Store result: {result}")
    except Exception as e:
        print(f"[Mem0] ERROR storing memory: {type(e).__name__}: {e}")


# ---------------------------------------------------------------------------
# Main endpoint
# ---------------------------------------------------------------------------

@router.post("/chat")
async def chat(req: ChatRequest) -> ChatResponse:
    """Chat endpoint with LLM + MCP tool access + Mem0 memory."""

    user_id = req.user_id.strip() or "demo-user"
    print(f"[Chat] user_id='{user_id}', messages={len(req.messages)}")

    # Extract last user message (for memory search)
    last_user_msg = ""
    for msg in reversed(req.messages):
        if msg.get("role") == "user":
            last_user_msg = msg.get("content", "")
            break

    # Search Mem0 for relevant memories
    memory_context = ""
    if last_user_msg:
        try:
            memories = await search_memory(query=last_user_msg, user_id=user_id, limit=5)
            memory_context = format_memories_for_prompt(memories)
            print(f"[Chat] Found {len(memories)} memories for user '{user_id}'")
        except Exception as e:
            print(f"[Chat] Memory search error: {e}")

    llm = get_llm_client()
    tool_call_log: list[ToolCallLog] = []

    async with Client(MCP_SERVER_URL) as mcp_client:
        # Discover MCP tools dynamically + append static memory tool schemas
        openai_tools = await discover_tools(mcp_client)
        openai_tools.extend(MEMORY_TOOL_SCHEMAS)

        # Build messages with merged system prompt + memory context
        system_prompt = build_system_prompt()
        if memory_context:
            system_prompt += f"\n\n## User Memory (from past interactions):\n{memory_context}\nUse these memories to personalize your responses."

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "system", "content": f"The current user's ID is: {user_id} — always use this exact value as user_id when calling any tool that requires it (e.g. get_favorite_assets, update_favorite_assets, query_user_patterns). Never ask the user for their ID."},
        ] + req.messages

        for iteration in range(MAX_TOOL_ITERATIONS):
            # Citation reinforcement after tool results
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

                # Fire-and-forget memory storage
                if last_user_msg and reply:
                    asyncio.create_task(_store_memory(user_id, last_user_msg, reply))

                return ChatResponse(reply=reply, tool_calls=tool_call_log)

            # Append assistant message with tool calls
            # Clean null values that Gemini API rejects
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

                try:
                    if tc.function.name in MEMORY_TOOLS:
                        result = await _execute_memory_tool(tc.function.name, args, user_id)
                    else:
                        # Inject real user_id for MCP tools that need it
                        if "user_id" in args:
                            args["user_id"] = user_id

                        # Default source to chat_mention for update_favorite_assets
                        if tc.function.name == "update_favorite_assets" and "source" not in args:
                            args["source"] = "chat_mention"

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
                            result = await execute_tool(mcp_client, tc.function.name, args)
                except Exception as e:
                    result = {"error": str(e)}

                tool_call_log.append(
                    ToolCallLog(name=tc.function.name, arguments=args, result=result)
                )

                # Append tool result for next LLM call
                result_str = json.dumps(result) if not isinstance(result, str) else result
                messages.append({
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": result_str,
                })

            # 3-consecutive-error fallback
            recent_errors = tool_call_log[-3:]
            if (
                len(recent_errors) >= 3
                and all("error" in (tc.result if isinstance(tc.result, dict) else {}) for tc in recent_errors)
                and len(set(tc.name for tc in recent_errors)) == 1
            ):
                logger.warning("Breaking: 3 consecutive errors on same tool")
                messages.append({
                    "role": "user",
                    "content": "The tool calls are failing. Please respond with what you know without using tools.",
                })
                fallback = await llm.chat.completions.create(
                    model=MODEL,
                    messages=messages,
                )
                reply = fallback.choices[0].message.content or "I had trouble using my tools. Please try rephrasing your question."
                if last_user_msg and reply:
                    asyncio.create_task(_store_memory(user_id, last_user_msg, reply))
                return ChatResponse(reply=reply, tool_calls=tool_call_log)

    # Safety: if we exhaust iterations
    return ChatResponse(
        reply="I used several tools but couldn't finalize an answer. Here's what I found so far.",
        tool_calls=tool_call_log,
    )

@router.post("/chat/stream")
async def chat_stream(req: ChatRequest):
    """Chat endpoint with SSE streaming for the final answer."""

    user_id = req.user_id.strip() or "demo-user"
    print(f"[ChatStream] user_id='{user_id}', messages={len(req.messages)}")

    # Extract last user message (for memory search)
    last_user_msg = ""
    for msg in reversed(req.messages):
        if msg.get("role") == "user":
            last_user_msg = msg.get("content", "")
            break

    # Search Mem0 for relevant memories
    memory_context = ""
    if last_user_msg:
        try:
            memories = await search_memory(query=last_user_msg, user_id=user_id, limit=5)
            memory_context = format_memories_for_prompt(memories)
            print(f"[ChatStream] Found {len(memories)} memories for user '{user_id}'")
        except Exception as e:
            print(f"[ChatStream] Memory search error: {e}")

    llm = get_llm_client()
    tool_call_log: list[ToolCallLog] = []

    # We need to run the tool-calling loop first (non-streamed),
    # then stream the final answer. To do this we prepare everything
    # inside an async generator.

    async def event_generator():
        nonlocal tool_call_log

        async with Client(MCP_SERVER_URL) as mcp_client:
            openai_tools = await discover_tools(mcp_client)
            openai_tools.extend(MEMORY_TOOL_SCHEMAS)

            system_prompt = build_system_prompt()
            if memory_context:
                system_prompt += f"\n\n## User Memory (from past interactions):\n{memory_context}\nUse these memories to personalize your responses."

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "system", "content": f"The current user's ID is: {user_id} — always use this exact value as user_id when calling any tool that requires it (e.g. get_favorite_assets, update_favorite_assets, query_user_patterns). Never ask the user for their ID."},
            ] + req.messages

            final_reply = None

            for iteration in range(MAX_TOOL_ITERATIONS):
                # Citation reinforcement after tool results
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

                # If no tool calls, we have the final answer — break to stream it
                # If no tool calls, we have the final answer — break to stream it
                if not choice.message.tool_calls:
                    # found final answer, break to stream it (re-requesting)
                    content = choice.message.content or ""

                    # If reply is empty but we have tool results, ask LLM to summarize
                    if not content and tool_call_log:
                        messages.append({"role": "assistant", "content": ""})
                        messages.append({
                            "role": "user",
                            "content": "Please summarize the tool results above and answer my original question.",
                        })
                    
                    # Ensure final_reply is None so we hit the re-request (stream=True) logic
                    final_reply = None
                    break

                # Append assistant message with tool calls
                msg_dict = choice.message.model_dump(exclude_none=True)
                if "tool_calls" in msg_dict:
                    for tc_dict in msg_dict["tool_calls"]:
                        tc_dict.pop("index", None)
                        if "function" in tc_dict:
                            tc_dict["function"] = {
                                k: v for k, v in tc_dict["function"].items() if v is not None
                            }
                messages.append(msg_dict)

                # Emit a phase event so frontend can show "Fetching data..."
                yield f"data: {json.dumps({'type': 'phase', 'data': f'Calling {len(choice.message.tool_calls)} tool(s)...'})}\n\n"

                # Execute each tool call
                for tc in choice.message.tool_calls:
                    raw_args = tc.function.arguments
                    logger.info(f"[stream iter {iteration}] Tool call: {tc.function.name}({raw_args})")
                    yield f"data: {json.dumps({'type': 'phase', 'data': f'Executing {tc.function.name}...'})}\n\n"

                    try:
                        args = json.loads(raw_args) if raw_args else {}
                    except json.JSONDecodeError:
                        args = {}

                    try:
                        if tc.function.name in MEMORY_TOOLS:
                            result = await _execute_memory_tool(tc.function.name, args, user_id)
                        else:
                            if "user_id" in args:
                                args["user_id"] = user_id
                            if tc.function.name == "update_favorite_assets" and "source" not in args:
                                args["source"] = "chat_mention"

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
                                result = await execute_tool(mcp_client, tc.function.name, args)
                    except Exception as e:
                        result = {"error": str(e)}

                    tool_call_log.append(
                        ToolCallLog(name=tc.function.name, arguments=args, result=result)
                    )
                    yield f"data: {json.dumps({'type': 'tool_calls', 'data': [t.model_dump() for t in tool_call_log]})}\n\n"

                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "content": json.dumps(result) if not isinstance(result, str) else result,
                    })

                # 3-consecutive-error fallback
                recent_errors = tool_call_log[-3:]
                if (
                    len(recent_errors) >= 3
                    and all("error" in (tc.result if isinstance(tc.result, dict) else {}) for tc in recent_errors)
                    and len(set(tc.name for tc in recent_errors)) == 1
                ):
                    logger.warning("Breaking: 3 consecutive errors on same tool")
                    messages.append({
                        "role": "user",
                        "content": "The tool calls are failing. Please respond with what you know without using tools.",
                    })
                    break

            # ── Send tool calls as a single event ──
            if tool_call_log:
                yield f"data: {json.dumps({'type': 'tool_calls', 'data': [tc.model_dump() for tc in tool_call_log]})}\n\n"

            # ── Stream the final LLM answer ──
            if final_reply:
                # We already have a non-streamed reply — stream it as one chunk
                yield f"data: {json.dumps({'type': 'content', 'data': final_reply})}\n\n"
                full_reply = final_reply
            else:
                # Re-request with stream=True for the final answer
                full_reply = ""
                print(f"[ChatStream] Re-requesting final answer with stream=True (messages={len(messages)})")
                try:
                    stream_response = await llm.chat.completions.create(
                        model=MODEL,
                        messages=messages,
                        stream=True,
                        timeout=45.0,
                    )
                    async for chunk in stream_response:
                        delta = chunk.choices[0].delta
                        if delta.content:
                            full_reply += delta.content
                            yield f"data: {json.dumps({'type': 'content', 'data': delta.content})}\n\n"
                except Exception as e:
                    print(f"[ChatStream] Stream error: {e}")
                    raise e

            yield f"data: {json.dumps({'type': 'done'})}\n\n"

            # Fire-and-forget memory storage
            if last_user_msg and full_reply:
                asyncio.create_task(_store_memory(user_id, last_user_msg, full_reply))

    return StreamingResponse(event_generator(), media_type="text/event-stream")
