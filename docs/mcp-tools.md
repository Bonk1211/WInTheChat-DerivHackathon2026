# MCP Tools Reference

WInTheChat exposes 10 tools via a FastMCP server running on `http://localhost:9000/mcp`.
All tools have mock fallbacks for demo and rate-limited scenarios.

---

## 1. `get_price_data`

Fetch OHLC price data with Z-score anomaly detection.

**Source:** [Yahoo Finance](https://finance.yahoo.com/) via `yfinance`

### Input

| Parameter   | Type   | Required | Default | Description                                          |
|-------------|--------|----------|---------|------------------------------------------------------|
| `ticker`    | string | yes      | —       | Stock ticker symbol (e.g. `NVDA`, `AAPL`)            |
| `timeframe` | string | no       | `"5d"`  | yfinance period: `1d`, `5d`, `1mo`, `3mo`, `6mo`, `1y` |

### Output

```json
{
  "ticker": "NVDA",
  "timeframe": "5d",
  "prices": [
    { "date": "2025-01-27", "open": 147.50, "high": 149.20, "low": 142.10, "close": 142.50, "volume": 385000000 }
  ],
  "anomaly": {
    "zscore": -2.85,
    "mean": 148.20,
    "std": 3.10,
    "is_anomaly": true
  },
  "latest_price": 120.30,
  "change_pct": -18.42
}
```

---

## 2. `search_market_moving_news`

Search for market-moving news articles related to a ticker.

**Source:** [NewsData.io](https://newsdata.io/) API (`NEWSDATA_API_KEY`)

### Input

| Parameter   | Type   | Required | Default | Description                       |
|-------------|--------|----------|---------|-----------------------------------|
| `ticker`    | string | yes      | —       | Stock ticker symbol               |
| `timeframe` | string | no       | `"7d"`  | Lookback period: `1d`, `7d`, `30d` |

### Output

```json
{
  "ticker": "NVDA",
  "timeframe": "7d",
  "article_count": 3,
  "articles": [
    {
      "article_id": "abc123",
      "title": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
      "source": "Reuters",
      "published_at": "2025-01-27T14:30:00Z",
      "sentiment": "negative",
      "ai_summary": "Chinese AI startup DeepSeek released an open-source model...",
      "category": "technology"
    }
  ]
}
```

---

## 3. `fetch_article_deep_dive`

Fetch full article content for deep analysis and content generation.

**Source:** [NewsData.io](https://newsdata.io/) Content API (`NEWSDATA_API_KEY`)

### Input

| Parameter    | Type   | Required | Default | Description                                          |
|--------------|--------|----------|---------|------------------------------------------------------|
| `article_id` | string | yes      | —       | Article ID from `search_market_moving_news` results  |

### Output

```json
{
  "article_id": "mock-nvda-001",
  "title": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
  "source": "Reuters",
  "published_at": "2025-01-27T14:30:00Z",
  "full_content": "Chinese AI startup DeepSeek has released an open-source...",
  "key_entities": ["DeepSeek", "NVIDIA", "OpenAI", "GPT-4", "Jensen Huang"],
  "key_figures": { "training_cost": "$5.6M", "nvidia_drop": "-15%", "gpt4_cost": "$100M+" }
}
```

---

## 4. `query_user_patterns`

Fetch a user's trading history and behavioral metrics for coaching.

**Source:** [Supabase](https://supabase.com/) database (tables: `users`, `behavioral_metrics`, `trade_history`)

### Input

| Parameter | Type   | Required | Default | Description   |
|-----------|--------|----------|---------|---------------|
| `user_id` | string | yes      | —       | The user's ID |

### Output

```json
{
  "user_id": "demo-user",
  "user_name": "Demo Trader",
  "balance": 8450.00,
  "behavioral_metrics": {
    "avg_loss_after_news_event": -320.50,
    "revenge_trade_probability": 0.70,
    "panic_sell_threshold": 0.85,
    "drawdown_threshold": 0.15
  },
  "recent_trades": [
    {
      "ticker": "NVDA",
      "action": "buy",
      "amount": 2500,
      "pnl": -480.00,
      "emotional_tag": "fomo_buy",
      "news_context": "Bought after seeing AI hype on Twitter"
    }
  ],
  "pattern_summary": {
    "total_trades": 10,
    "win_rate": 0.30,
    "avg_loss": -357.14,
    "avg_win": 250.00,
    "most_common_emotional_tag": "fomo_buy",
    "worst_ticker": "NVDA"
  }
}
```

---

## 5. `verify_correlation`

Verify correlation between a price anomaly and a news event using a 3-layer scoring system.

**Source:** Internal computation (no external API). Uses temporal proximity, keyword relevance, and sentiment-magnitude alignment.

### Input

| Parameter     | Type   | Required | Default | Description                                                          |
|---------------|--------|----------|---------|----------------------------------------------------------------------|
| `price_event` | object | yes      | —       | `{ ticker, date, change_pct, zscore }`                               |
| `news_event`  | object | yes      | —       | `{ title, published_at, sentiment, ai_summary }`                     |

### Output

```json
{
  "correlation_score": 0.78,
  "strength": "Strong",
  "temporal_score": 1.00,
  "relevance_score": 0.80,
  "magnitude_score": 1.00,
  "justification": "News published within 0.5 hours of price move | High relevance: 3 keyword matches for NVDA | Strong alignment: negative sentiment matches 18.4% down move"
}
```

Scoring weights: temporal 30%, relevance 40%, magnitude 30%. Strength labels: Strong (>=0.6), Moderate (>=0.4), Weak (<0.4).

---

## 6. `get_news_sentiment`

Fetch market news with per-ticker sentiment scores.

**Source:** [Alpha Vantage](https://www.alphavantage.co/) News Sentiment API (`ALPHAADVANTAGE_API_KEY`)

### Input

| Parameter   | Type   | Required | Default    | Description                                                                                  |
|-------------|--------|----------|------------|----------------------------------------------------------------------------------------------|
| `tickers`   | string | yes      | —          | Comma-separated tickers (e.g. `"AAPL"` or `"COIN,CRYPTO:BTC,FOREX:USD"`)                    |
| `topics`    | string | no       | `None`     | Topics filter: `technology`, `earnings`, `ipo`, `blockchain`, `financial_markets`, `economy_macro` |
| `time_from` | string | no       | `None`     | Start time in `YYYYMMDDTHHMM` format (e.g. `"20250101T0000"`)                               |
| `sort`      | string | no       | `"LATEST"` | Sort: `LATEST`, `EARLIEST`, or `RELEVANCE`                                                   |
| `limit`     | int    | no       | `10`       | Max results, 1-1000                                                                          |

### Output

```json
{
  "ticker": "NVDA",
  "sentiment_score_avg": -0.18,
  "sentiment_label": "Somewhat-Bearish",
  "article_count": 3,
  "articles": [
    {
      "title": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
      "source": "Reuters",
      "time_published": "20250127T143000",
      "sentiment_score": -0.45,
      "sentiment_label": "Bearish",
      "summary": "Chinese AI startup DeepSeek released a model rivaling GPT-4...",
      "url": "https://..."
    }
  ]
}
```

Sentiment labels: Bullish (>=0.35), Somewhat-Bullish (>=0.15), Neutral (>=-0.15), Somewhat-Bearish (>=-0.35), Bearish (<-0.35).

---

## 7. `get_alpha_stock_quote`

Fetch a real-time stock quote.

**Source:** [Alpha Vantage](https://www.alphavantage.co/) Global Quote API (`ALPHAADVANTAGE_API_KEY`)

### Input

| Parameter | Type   | Required | Default | Description                            |
|-----------|--------|----------|---------|----------------------------------------|
| `ticker`  | string | yes      | —       | Stock ticker symbol (e.g. `AAPL`, `MSFT`) |

### Output

```json
{
  "ticker": "AAPL",
  "price": 227.10,
  "change": 1.30,
  "change_pct": "0.58%",
  "volume": 39000000,
  "high": 228.00,
  "low": 225.80,
  "previous_close": 225.80,
  "latest_trading_day": "2025-01-31"
}
```

---

## 8. `get_finnhub_quote`

Fetch a real-time stock quote (alternative source).

**Source:** [Finnhub](https://finnhub.io/) Quote API (`FINHNHUB_API_KEY`)

### Input

| Parameter | Type   | Required | Default | Description                             |
|-----------|--------|----------|---------|------------------------------------------|
| `ticker`  | string | yes      | —       | Stock ticker symbol (e.g. `AAPL`, `TSLA`) |

### Output

```json
{
  "ticker": "AAPL",
  "current_price": 227.10,
  "change": 1.30,
  "change_pct": 0.58,
  "high": 228.00,
  "low": 225.80,
  "open": 226.50,
  "previous_close": 225.80,
  "timestamp": 1738281600
}
```

---

## 9. `get_crypto_candles`

Fetch crypto candlestick (OHLCV) data.

**Source:** [Finnhub](https://finnhub.io/) Crypto Candles API (`FINHNHUB_API_KEY`). Symbols are mapped to Binance pairs (e.g. `BTC` -> `BINANCE:BTCUSDT`).

### Input

| Parameter    | Type   | Required | Default | Description                                               |
|--------------|--------|----------|---------|-----------------------------------------------------------|
| `symbol`     | string | yes      | —       | Crypto symbol (e.g. `BTC`, `ETH`, `SOL`)                 |
| `resolution` | string | no       | `"D"`   | Candle resolution: `1`, `5`, `15`, `30`, `60`, `D`, `W`, `M` |
| `days_back`  | int    | no       | `5`     | Number of days of history                                 |

### Output

```json
{
  "symbol": "BINANCE:BTCUSDT",
  "resolution": "D",
  "candle_count": 5,
  "candles": [
    { "timestamp": 1737936000, "open": 101500.0, "high": 103200.0, "low": 100800.0, "close": 102800.0, "volume": 28500.0 }
  ],
  "latest_close": 103500.0
}
```

---

## 10. `search_mediastack_news`

Search for general news articles with keyword, category, and geographic filtering.

**Source:** [MediaStack](https://mediastack.com/) News API (`MEDIASTACK_API_KEY`)

### Input

| Parameter    | Type   | Required | Default            | Description                                                                              |
|--------------|--------|----------|--------------------|------------------------------------------------------------------------------------------|
| `keywords`   | string | yes      | —                  | Search keywords, comma-separated. Prefix with `-` to exclude (e.g. `"stocks,-crypto"`)   |
| `categories` | string | no       | `None`             | Filter: `general`, `business`, `entertainment`, `health`, `science`, `sports`, `technology` |
| `countries`  | string | no       | `"us"`             | Country codes, comma-separated (e.g. `"us,gb,de"`)                                       |
| `languages`  | string | no       | `"en"`             | Language codes, comma-separated (e.g. `"en,fr"`)                                          |
| `sort`       | string | no       | `"published_desc"` | Sort: `published_desc`, `published_asc`, or `popularity`                                  |
| `limit`      | int    | no       | `10`               | Results per page, 1-100                                                                   |

### Output

```json
{
  "keywords": "technology",
  "article_count": 3,
  "articles": [
    {
      "title": "AI Spending Surge: Tech Giants Pour Billions Into Infrastructure",
      "source": "TechCrunch",
      "author": "Sarah Chen",
      "description": "Major tech companies announce record capital expenditure plans...",
      "url": "https://...",
      "category": "technology",
      "published_at": "2025-01-30T14:00:00+00:00",
      "country": "us",
      "language": "en"
    }
  ]
}
```

---

## Environment Variables

| Variable               | Tools                                      |
|------------------------|--------------------------------------------|
| `NEWSDATA_API_KEY`     | `search_market_moving_news`, `fetch_article_deep_dive` |
| `ALPHAADVANTAGE_API_KEY` | `get_news_sentiment`, `get_alpha_stock_quote` |
| `FINHNHUB_API_KEY`     | `get_finnhub_quote`, `get_crypto_candles`  |
| `MEDIASTACK_API_KEY`   | `search_mediastack_news`                   |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | `query_user_patterns`    |

All tools fall back to mock data when API keys are missing or requests fail.





 1. Date Parameters                                                                                                                                                                       
                                                                                                                                                                                           
  Most tools use relative timeframes, not absolute dates. Here's the breakdown:
  ┌───────────────────────────┬────────────────────────┬────────────────────────────────────────┬───────────────────────────────────────────────────┐                                      
  │           Tool            │     Date Parameter     │                 Format                 │                   Backtracking?                   │                                    
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ get_price_data            │ timeframe              │ Relative: 1d, 5d, 1mo, 3mo, 6mo, 1y    │ Limited — windows from today only                 │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ search_market_moving_news │ timeframe              │ Relative: 1d, 7d, 30d                  │ Limited                                           │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ get_news_sentiment        │ time_from              │ Absolute: YYYYMMDDTHHMM                │ Yes — this is the only tool with an absolute date │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ get_crypto_candles        │ days_back              │ Relative: integer (days)               │ Limited                                           │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ fetch_article_deep_dive   │ —                      │ None                                   │ No                                                │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ get_alpha_stock_quote     │ —                      │ None (real-time only)                  │ No                                                │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ get_finnhub_quote         │ —                      │ None (real-time only)                  │ No                                                │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ search_mediastack_news    │ —                      │ None                                   │ No                                                │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ query_user_patterns       │ —                      │ None                                   │ No                                                │
  ├───────────────────────────┼────────────────────────┼────────────────────────────────────────┼───────────────────────────────────────────────────┤
  │ verify_correlation        │ Dates in input objects │ ISO strings, but doesn't query by date │ Indirect                                          │
  └───────────────────────────┴────────────────────────┴────────────────────────────────────────┴───────────────────────────────────────────────────┘
  Bottom line: For true event backtracking (e.g. "what happened to NVDA on Jan 27?"), only get_news_sentiment supports an absolute start date. The price tools only look backwards from
  today with a window size. If backtracking is important to you, I can add date_from/date_to parameters to get_price_data, get_crypto_candles, and search_mediastack_news — all three APIs
  support it natively.



MCP tool status:

  MCP Tools Status — Live vs Mock/Fallback                                                                                                                                                 
  #: 1                                                                                                                                                                                     
  Tool: get_price_data                                                                                                                                                                     
  Status: LIVE                                                                                                                                                                             
  Issue: Working (yfinance, free)                                                                                                                                                          
  ────────────────────────────────────────
  #: 2                                                                                                                                                                                     
  Tool: search_market_moving_news                                                                                                                                                          
  Status: LIVE (degraded)                                                                                                                                                                  
  Issue: NewsData.io free tier: sentiment and ai_summary fields return "ONLY AVAILABLE IN PAID PLANS"                                                                                      
  ────────────────────────────────────────                                                                                                                                                 
  #: 3                                                                                                                                                                                     
  Tool: fetch_article_deep_dive                                                                                                                                                            
  Status: FALLBACK                                                                                                                                                                         
  Issue: NewsData.io content endpoint returns "Article not found" for real IDs — likely requires paid plan. Falls back to mock for mock-* IDs                                              
  ────────────────────────────────────────                                                                                                                                                 
  #: 4                                                                                                                                                                                     
  Tool: query_user_patterns                                                                                                                                                                
  Status: MOCK                                                                                                                                                                             
  Issue: SUPABASE_SERVICE_ROLE_KEY is not set in .env, so it always falls back to hardcoded demo-user data                                                                                 
  ────────────────────────────────────────                                                                                                                                                 
  #: 5                                                                                                                                                                                     
  Tool: verify_correlation
  Status: LIVE
  Issue: Pure computation, no external API — always works
  ────────────────────────────────────────
  #: 6
  Tool: get_news_sentiment
  Status: LIVE
  Issue: Working (Alpha Vantage, free tier)
  ────────────────────────────────────────
  #: 7
  Tool: get_alpha_stock_quote
  Status: LIVE
  Issue: Working (Alpha Vantage, free tier)
  ────────────────────────────────────────
  #: 8
  Tool: get_finnhub_quote
  Status: LIVE
  Issue: Working (Finnhub, free tier)
  ────────────────────────────────────────
  #: 9
  Tool: get_crypto_candles
  Status: LIVE
  Issue: Working (yfinance, free) — just fixed
  ────────────────────────────────────────
  #: 10
  Tool: search_mediastack_news
  Status: LIVE
  Issue: Working (MediaStack, free tier)
  Summary of what needs attention:

  1. query_user_patterns — Always returns mock data. Add SUPABASE_SERVICE_ROLE_KEY to .env to fix
  2. fetch_article_deep_dive — NewsData.io content API doesn't work on free tier. Only works with mock mock-* IDs
  3. search_market_moving_news — Returns real articles but sentiment and ai_summary are paywalled on NewsData.io free tier (articles titles/sources still work)