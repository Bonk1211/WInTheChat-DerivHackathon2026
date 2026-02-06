# MCP Tools Reference

WInTheChat exposes 8 tools via a FastMCP server running on `http://localhost:9000/mcp`.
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

## 2. `query_user_patterns`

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

## 3. `verify_correlation`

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

## 4. `get_news_sentiment`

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

## 5. `get_alpha_stock_quote`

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

## 6. `get_finnhub_quote`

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

## 7. `get_crypto_candles`

Fetch crypto candlestick (OHLCV) data.

**Source:** [Yahoo Finance](https://finance.yahoo.com/) via `yfinance`. Symbols are mapped to USD pairs (e.g. `BTC` -> `BTC-USD`).

### Input

| Parameter    | Type   | Required | Default | Description                                 |
|--------------|--------|----------|---------|---------------------------------------------|
| `symbol`     | string | yes      | —       | Crypto symbol (e.g. `BTC`, `ETH`, `SOL`)    |
| `days_back`  | int    | no       | `5`     | Number of days of history (max: 365)         |

### Output

```json
{
  "symbol": "BTC-USD",
  "candle_count": 5,
  "candles": [
    { "date": "2026-02-02", "open": 76968.88, "high": 79258.61, "low": 74551.34, "close": 78688.77, "volume": 75140589684.0 }
  ],
  "latest_close": 70574.24
}
```

---

## 8. `search_mediastack_news`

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
| `ALPHAADVANTAGE_API_KEY` | `get_news_sentiment`, `get_alpha_stock_quote` |
| `FINHNHUB_API_KEY`     | `get_finnhub_quote`                        |
| `MEDIASTACK_API_KEY`   | `search_mediastack_news`                   |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | `query_user_patterns`    |

Tools using `yfinance` (`get_price_data`, `get_crypto_candles`) require no API keys.
All tools fall back to mock data when API keys are missing or requests fail.

---

## Tool Status

| # | Tool | Status | Notes |
|---|---|---|---|
| 1 | `get_price_data` | LIVE | yfinance, free |
| 2 | `query_user_patterns` | MOCK | Needs `SUPABASE_SERVICE_ROLE_KEY` in `.env` |
| 3 | `verify_correlation` | LIVE | Pure computation, no API needed |
| 4 | `get_news_sentiment` | LIVE | Alpha Vantage free tier |
| 5 | `get_alpha_stock_quote` | LIVE | Alpha Vantage free tier |
| 6 | `get_finnhub_quote` | LIVE | Finnhub free tier |
| 7 | `get_crypto_candles` | LIVE | yfinance, free |
| 8 | `search_mediastack_news` | LIVE | MediaStack free tier |

### Removed Tools

- **`search_market_moving_news`** — Removed. NewsData.io free tier paywalls `sentiment` and `ai_summary` fields. Replaced by `get_news_sentiment` (Alpha Vantage, has real sentiment scores) and `search_mediastack_news` (has full article descriptions).
- **`fetch_article_deep_dive`** — Removed. NewsData.io content endpoint doesn't work on free tier (returns "Article not found" for real article IDs).
