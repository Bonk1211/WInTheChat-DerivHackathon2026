"""Tool 5: Verify correlation between price events and news events."""

from datetime import datetime, timedelta


async def verify_correlation(price_event: dict, news_event: dict) -> dict:
    """Verify correlation between a price anomaly and a news event using 3-layer check.

    Layer 1: Temporal proximity (within 120 minutes)
    Layer 2: Relevance scoring (keyword overlap)
    Layer 3: Magnitude vs sentiment matching

    Args:
        price_event: Dict with keys: ticker, date, change_pct, zscore
        news_event: Dict with keys: title, published_at, sentiment, ai_summary

    Returns:
        Dict with correlation score 0-1, strength label, and justification
    """
    scores = []
    justifications = []

    # Layer 1: Temporal proximity
    try:
        price_date = price_event.get("date", "")
        news_date = news_event.get("published_at", "")

        if price_date and news_date:
            # Parse dates - handle various formats
            for fmt in ["%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"]:
                try:
                    p_dt = datetime.strptime(price_date[:19], fmt.replace("Z", ""))
                    break
                except ValueError:
                    p_dt = None
            for fmt in ["%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"]:
                try:
                    n_dt = datetime.strptime(news_date[:19], fmt.replace("Z", ""))
                    break
                except ValueError:
                    n_dt = None

            if p_dt and n_dt:
                diff_hours = abs((p_dt - n_dt).total_seconds()) / 3600
                if diff_hours <= 2:
                    temporal_score = 1.0
                    justifications.append(f"News published within {diff_hours:.1f} hours of price move")
                elif diff_hours <= 24:
                    temporal_score = max(0.3, 1.0 - (diff_hours / 24))
                    justifications.append(f"News published within {diff_hours:.1f} hours of price move")
                elif diff_hours <= 72:
                    temporal_score = 0.2
                    justifications.append(f"News published {diff_hours:.0f} hours before price move (weak temporal)")
                else:
                    temporal_score = 0.0
                    justifications.append("News too far from price event temporally")
                scores.append(temporal_score)
            else:
                scores.append(0.5)
                justifications.append("Could not parse dates; assuming moderate temporal proximity")
        else:
            scores.append(0.5)
            justifications.append("Missing date information")
    except Exception:
        scores.append(0.5)
        justifications.append("Date parsing error; assuming moderate temporal proximity")

    # Layer 2: Relevance scoring (keyword overlap)
    ticker = price_event.get("ticker", "").upper()
    title = news_event.get("title", "").upper()
    summary = news_event.get("ai_summary", "").upper()
    news_text = f"{title} {summary}"

    # Company name mapping
    company_keywords = {
        "NVDA": ["NVIDIA", "NVDA", "GPU", "JENSEN", "BLACKWELL", "CUDA"],
        "AAPL": ["APPLE", "AAPL", "IPHONE", "TIM COOK", "IOS"],
        "TSLA": ["TESLA", "TSLA", "ELON", "MUSK", "EV"],
        "MSFT": ["MICROSOFT", "MSFT", "AZURE", "SATYA"],
        "GOOGL": ["GOOGLE", "ALPHABET", "GOOGL", "GEMINI", "SUNDAR"],
        "AMZN": ["AMAZON", "AMZN", "AWS", "BEZOS"],
        "META": ["META", "FACEBOOK", "ZUCKERBERG", "INSTAGRAM"],
    }

    keywords = company_keywords.get(ticker, [ticker])
    matches = sum(1 for kw in keywords if kw in news_text)
    relevance_score = min(1.0, matches / max(2, len(keywords) * 0.5))

    if relevance_score > 0.5:
        justifications.append(f"High relevance: {matches} keyword matches for {ticker}")
    elif relevance_score > 0:
        justifications.append(f"Moderate relevance: {matches} keyword matches for {ticker}")
    else:
        justifications.append(f"Low relevance: no keyword matches for {ticker}")
    scores.append(relevance_score)

    # Layer 3: Magnitude vs sentiment matching
    change_pct = abs(float(price_event.get("change_pct", 0)))
    sentiment = news_event.get("sentiment", "neutral")

    price_direction = "down" if float(price_event.get("change_pct", 0)) < 0 else "up"

    sentiment_direction_map = {"negative": "down", "positive": "up", "neutral": None}
    expected_direction = sentiment_direction_map.get(sentiment)

    if expected_direction and expected_direction == price_direction:
        # Sentiment aligns with price direction
        if change_pct > 10:
            magnitude_score = 1.0
            justifications.append(f"Strong alignment: {sentiment} sentiment matches {change_pct:.1f}% {price_direction} move")
        elif change_pct > 5:
            magnitude_score = 0.8
            justifications.append(f"Good alignment: {sentiment} sentiment matches {change_pct:.1f}% {price_direction} move")
        else:
            magnitude_score = 0.6
            justifications.append(f"Moderate alignment: {sentiment} sentiment matches {change_pct:.1f}% move")
    elif expected_direction is None:
        magnitude_score = 0.3
        justifications.append("Neutral sentiment — unclear directional signal")
    else:
        magnitude_score = 0.1
        justifications.append(f"Misaligned: {sentiment} sentiment vs {price_direction} price move")

    scores.append(magnitude_score)

    # Final weighted score: temporal 30%, relevance 40%, magnitude 30%
    weights = [0.3, 0.4, 0.3]
    final_score = round(sum(s * w for s, w in zip(scores, weights)), 2)

    if final_score >= 0.6:
        strength = "Strong"
    elif final_score >= 0.4:
        strength = "Moderate"
    else:
        strength = "Weak"

    return {
        "correlation_score": final_score,
        "strength": strength,
        "temporal_score": round(scores[0], 2),
        "relevance_score": round(scores[1], 2),
        "magnitude_score": round(scores[2], 2),
        "justification": " | ".join(justifications),
    }
