import fastmcp
from dotenv import load_dotenv

load_dotenv()

mcp = fastmcp.FastMCP("WInTheChat Tools")

# Import and register tools
from fastmcp_server.tools.price_data import get_price_data
from fastmcp_server.tools.user_patterns import query_user_patterns
from fastmcp_server.tools.correlation import verify_correlation
from fastmcp_server.tools.news_search import search_market_moving_news
from fastmcp_server.tools.alpha_vantage import get_news_sentiment, get_alpha_stock_quote
from fastmcp_server.tools.finnhub_data import get_finnhub_quote, get_crypto_candles
from fastmcp_server.tools.finnhub_news import get_finnhub_company_news, get_finnhub_market_news
from fastmcp_server.tools.mediastack_news import search_mediastack_news
from fastmcp_server.tools.favorite_assets import get_favorite_assets, update_favorite_assets

mcp.tool()(get_price_data)
mcp.tool()(query_user_patterns)
mcp.tool()(verify_correlation)
mcp.tool()(search_market_moving_news)
mcp.tool()(get_news_sentiment)
mcp.tool()(get_alpha_stock_quote)
mcp.tool()(get_finnhub_quote)
mcp.tool()(get_crypto_candles)
mcp.tool()(get_finnhub_company_news)
mcp.tool()(get_finnhub_market_news)
mcp.tool()(search_mediastack_news)
mcp.tool()(get_favorite_assets)
mcp.tool()(update_favorite_assets)

if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=9000)
