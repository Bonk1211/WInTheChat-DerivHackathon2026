"""FastMCP client wrapper for direct tool calls from LangGraph nodes."""

import json
from fastmcp import Client


MCP_SERVER_URL = "http://localhost:9000/mcp"


async def call_mcp_tool(tool_name: str, arguments: dict) -> dict:
    """Call a FastMCP tool directly and return the parsed result."""
    async with Client(MCP_SERVER_URL) as client:
        result = await client.call_tool(tool_name, arguments)
        # Result is a list of content blocks; extract text
        if result and hasattr(result[0], "text"):
            return json.loads(result[0].text)
        return {}
