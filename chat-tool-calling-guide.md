# Chat Tool Calling Implementation Guide

## What Was Updated

### 1. Chat System Prompt (`backend/app/routers/chat.py`)
**Added:**
- Information about favorite_assets tools in system prompt
- Guidelines for when to use the tools
- Tool definitions in OpenAI format

**New capabilities:**
- Agent can track assets when user mentions them
- Agent can fetch user's favorite assets
- Agent can add/remove assets from favorites

### 2. Tool Calling Loop
**Implemented:**
- Full tool calling support with 3-iteration loop
- Automatic MCP tool execution
- Default `source: "chat_mention"` for assets added via chat
- User ID resolution for ambiguous references

## System Prompt Updates

The agent now knows to:
- **Add to favorites** when user asks about a ticker: "What do you think about NVDA?"
- **Add to favorites** when user expresses concern: "I'm worried about my TSLA position"
- **Get favorites** when user asks: "What are my favorite stocks?"
- **Add to favorites** when user wants to track: "Add AAPL to my watchlist"
- **Remove from favorites** when user requests: "Remove MSFT from my watchlist"

## How It Works

### Flow Diagram
```
User: "What do you think about UBER?"
    ↓
Chat Agent detects ticker mention
    ↓
Calls update_favorite_assets(user_id, action="add", ticker="UBER", source="chat_mention")
    ↓
MCP Tool updates Supabase
    ↓
Agent responds with trading advice
    ↓
User can check /portal/user/profile to see UBER in favorites
```

## Testing

### Step 1: Restart Backend
**IMPORTANT:** You must restart the backend to load the changes:
```bash
# Stop the current backend (Ctrl+C)
# Then restart:
uv run uvicorn backend.app.main:app --reload --port 8000
```

### Step 2: Test via Frontend
1. Go to http://localhost:3000
2. Login as HAO WEN TAN
3. Navigate to **User Portal → Coach**
4. Try these messages:

**Test 1: Ask about a ticker**
```
You: "What do you think about UBER stock?"
Expected: Agent adds UBER to favorites and provides advice
```

**Test 2: Express concern**
```
You: "I'm worried about my TSLA position, should I sell?"
Expected: Agent acknowledges TSLA is already in favorites and provides coaching
```

**Test 3: Check watchlist**
```
You: "What stocks am I tracking?"
Expected: Agent fetches and lists your favorite assets
```

**Test 4: Explicit add**
```
You: "Add COIN to my watchlist"
Expected: Agent adds COIN to favorites and confirms
```

**Test 5: Remove asset**
```
You: "Remove AMZN from my watchlist"
Expected: Agent removes AMZN and confirms
```

### Step 3: Verify in Profile
After each chat interaction:
1. Go to **User Portal → Profile**
2. Check the **Favorite Assets** section
3. Verify the ticker was added/removed
4. Check the source badge shows "Chat" for chat-mentioned assets
5. Verify the "mentions" count incremented

### Step 4: Test via API (Optional)
```bash
# Test chat endpoint
curl -X POST "http://localhost:8000/api/chat" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "28ccec92-6473-4af6-9e24-6d1f9768700b",
    "message": "What do you think about UBER?"
  }'

# Check profile to see if UBER was added
curl "http://localhost:8000/api/users/28ccec92-6473-4af6-9e24-6d1f9768700b/profile" | grep -A 5 favorite_assets
```

## Tool Behavior

### get_favorite_assets
**When called:**
- User asks: "What are my favorites?" or "Show my watchlist"

**Returns:**
```json
{
  "user_id": "...",
  "favorite_assets": ["NVDA", "TSLA", "AAPL"],
  "asset_metadata": {
    "NVDA": {
      "source": "trade",
      "added_at": "2025-02-07T15:00:00Z",
      "mentions": 3,
      "trades": 6
    }
  }
}
```

### update_favorite_assets
**When called:**
- User mentions a ticker in conversation
- User explicitly asks to add/remove

**Parameters:**
- `action`: "add" or "remove"
- `ticker`: Stock symbol (auto-uppercased)
- `source`: "chat_mention" (auto-set by agent)

**Behavior on "add":**
- If ticker is new → adds to favorites with mentions=0
- If ticker exists → increments mentions counter
- Updates timestamp

## Integration with mem0

When you integrate mem0, the tool calling is already set up. mem0 can:
- Use the same tools via the chat endpoint
- Track long-term asset preferences
- Build user interest profiles over time

The MCP tools are ready for mem0 to use directly:
```python
# mem0 can call MCP tools
await call_mcp_tool("update_favorite_assets", {
    "user_id": user_id,
    "action": "add",
    "ticker": "NVDA",
    "source": "chat_mention"
})
```

## Metadata Tracking

The agent automatically tracks:
- **mentions**: Number of times ticker mentioned in chat (incremented each time)
- **trades**: Number of trades executed (from trade history)
- **source**: How asset was added ("chat_mention", "trade", "manual")
- **added_at**: ISO timestamp of first addition

## Frontend Display

The Profile page will show:
- **Source badge**: "Chat" for chat_mention, "Trade" for trade, "Manual" for manual
- **Mention count**: "5 mentions" if user has talked about it 5 times
- **Trade count**: "3 trades" if user has traded it 3 times

## Troubleshooting

**Agent doesn't call tools:**
- Check system prompt is loaded correctly
- Verify MCP_TOOLS is defined before endpoint
- Ensure backend was restarted

**Tools fail with error:**
- Check MCP server is running on port 9000
- Verify `call_mcp_tool` is working for other tools
- Check user_id is valid

**Favorites don't persist:**
- Verify database migration was applied
- Check Supabase connection
- Look at `users` table to see if `favorite_assets` column exists

**Mentions count doesn't increment:**
- Tool behavior: adding existing ticker increments mentions
- Check `asset_metadata` in database to see current count

## Code Structure

```python
# System prompt with tool instructions
COACH_SYSTEM_PROMPT = """..."""

# Tool definitions in OpenAI format
MCP_TOOLS = [...]

# Endpoint with tool calling loop
@router.post("/chat")
async def chat(req: ChatRequest):
    # 1. Fetch user context
    # 2. Build messages
    # 3. Tool calling loop (max 3 iterations)
    #    - Call LLM with tools
    #    - If tool calls exist, execute via call_mcp_tool
    #    - Add results to messages
    #    - Continue loop
    # 4. Return final response
```

## Next Steps

After testing:
1. ✅ Verify tool calling works in chat
2. ✅ Confirm favorites update in profile
3. ✅ Test mention counting
4. 🔄 Integrate with mem0 for long-term memory
5. 🔄 Add more sophisticated asset tracking logic

## Notes

- Tool calling has a 3-iteration limit to prevent infinite loops
- Agent defaults to `source: "chat_mention"` for chat-added assets
- User ID is auto-resolved from request context
- The agent can handle both explicit ("Add X") and implicit ("What about X?") mentions
