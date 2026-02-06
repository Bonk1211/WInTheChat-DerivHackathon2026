"""Prompts for news correlation analysis."""

CORRELATION_JUSTIFICATION_PROMPT = """You are a financial analyst explaining the correlation between a price anomaly and a news event.

Price Event:
- Ticker: {ticker}
- Price Change: {change_pct}%
- Z-Score: {zscore}
- Date: {price_date}

News Event:
- Title: {news_title}
- Source: {news_source}
- Published: {news_date}
- Sentiment: {sentiment}
- Summary: {ai_summary}

Correlation Metrics:
- Overall Score: {correlation_score} ({strength})
- Temporal Score: {temporal_score}
- Relevance Score: {relevance_score}
- Magnitude Score: {magnitude_score}

Write a 2-3 sentence justification explaining WHY this news event likely caused (or didn't cause) the price anomaly. Be specific about the causal mechanism. Reference actual numbers and facts."""
