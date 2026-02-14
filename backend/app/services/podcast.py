"""Service for generating daily market podcast summaries.

Fetches real-time news from Finnhub, generates a podcast-style script via
Gemini LLM, converts to audio via Gemini TTS, and persists to Supabase.
"""

import base64
import io
import json
import logging
import os
import struct
import wave
from collections.abc import Callable
from datetime import datetime

import httpx
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

FINNHUB_BASE = "https://finnhub.io/api/v1"
DEFAULT_TICKERS = ["NVDA", "AAPL", "TSLA"]

# In-memory audio fallback: {user_id: (date_str, audio_bytes)}
# Used when Supabase save fails — audio stays available for this server session
_audio_cache: dict[str, tuple[str, bytes]] = {}

# In-memory demo newsletter events (same as users.py for fallback)
DEMO_NEWSLETTER_EVENTS = [
    {
        "ticker": "NVDA",
        "headline": "DeepSeek Disruption Triggers NVIDIA Flash Crash",
        "summary": "NVIDIA dropped 18.4% as Chinese AI startup DeepSeek demonstrated competitive AI training at a fraction of the cost.",
        "change_pct": -18.42,
        "sentiment": "negative",
        "coaching_snippet": "Your trading history shows a 70% revenge trade probability after large losses. Avoid impulsive buy-the-dip entries.",
    },
    {
        "ticker": "AAPL",
        "headline": "Apple Beats Q1 Expectations on iPhone 16 Strength",
        "summary": "Apple reported record $124B quarterly revenue, exceeding analyst estimates by 5%, driven by iPhone 16 sales.",
        "change_pct": 1.47,
        "sentiment": "positive",
        "coaching_snippet": "This is a disciplined entry opportunity. Consider a measured approach -- set a target price and stick to your plan.",
    },
    {
        "ticker": "TSLA",
        "headline": "Tesla Deliveries Miss Estimates Amid Competition Concerns",
        "summary": "Tesla delivered 495K vehicles in Q4, falling short of the 510K analyst consensus.",
        "change_pct": -7.30,
        "sentiment": "negative",
        "coaching_snippet": "Warning: Your last two TSLA trades were revenge trades totaling -$810 in losses. Sit this one out.",
    },
]

MOCK_COMPANY_NEWS = {
    "NVDA": [
        {
            "headline": "NVIDIA Reports Record Data Center Revenue Amid AI Boom",
            "source": "Reuters",
            "summary": "NVIDIA's data center segment posted record quarterly revenue as demand for AI training chips continues to surge.",
            "datetime": 1739318400,
            "related": "NVDA",
        },
        {
            "headline": "AI Chip Competition Heats Up as AMD and Intel Challenge NVIDIA",
            "source": "Bloomberg",
            "summary": "AMD's MI300X and Intel's Gaudi 3 processors are gaining traction among enterprise customers.",
            "datetime": 1739232000,
            "related": "NVDA",
        },
    ],
    "AAPL": [
        {
            "headline": "Apple's AI Strategy Takes Shape with New On-Device Features",
            "source": "CNBC",
            "summary": "Apple unveiled new AI-powered features for iPhone and Mac that run entirely on-device.",
            "datetime": 1739318400,
            "related": "AAPL",
        },
    ],
    "TSLA": [
        {
            "headline": "Tesla Expands Robotaxi Program to Three New Cities",
            "source": "Reuters",
            "summary": "Tesla announced plans to launch its autonomous ride-hailing service in Austin, Miami, and San Jose.",
            "datetime": 1739318400,
            "related": "TSLA",
        },
    ],
}

MOCK_MARKET_NEWS = [
    {
        "headline": "Federal Reserve Signals Patience on Rate Cuts Amid Strong Jobs Data",
        "source": "Reuters",
        "summary": "Fed officials indicated they are in no rush to lower interest rates, citing a resilient labor market.",
        "datetime": 1739318400,
    },
    {
        "headline": "S&P 500 Hits New All-Time High on Tech Earnings Optimism",
        "source": "Bloomberg",
        "summary": "The S&P 500 closed at a record high, driven by strong earnings reports from major technology companies.",
        "datetime": 1739232000,
    },
]


def build_newsletter_events_from_news(news_articles: list[dict]) -> list[dict]:
    """Build newsletter-style events from fetched news articles.

    Groups articles by ticker and creates one event per ticker with
    the top headline. This replaces the hardcoded DEMO_NEWSLETTER_EVENTS
    so that each user gets content tailored to their favourite assets.

    Args:
        news_articles: List of news articles from Finnhub (or mock data)

    Returns:
        List of newsletter event dicts compatible with the podcast script prompt
    """
    # Group company-specific articles by ticker (skip generic market news)
    ticker_articles: dict[str, list[dict]] = {}
    for article in news_articles:
        ticker = article.get("ticker", "MARKET")
        if ticker == "MARKET" or article.get("type") == "general":
            continue
        if ticker not in ticker_articles:
            ticker_articles[ticker] = []
        ticker_articles[ticker].append(article)

    events: list[dict] = []
    for ticker, articles in ticker_articles.items():
        if not articles:
            continue
        # Use the first (most recent/relevant) article as the primary event
        top = articles[0]
        headline = top.get("headline", f"{ticker} Market Update")
        summary = top.get("summary", "")

        # Simple sentiment heuristic from headline keywords
        headline_lower = headline.lower()
        negative_keywords = ["drop", "fall", "crash", "miss", "decline", "loss",
                             "cut", "downgrade", "warn", "slump", "plunge", "sell"]
        positive_keywords = ["beat", "rise", "surge", "gain", "record", "high",
                             "upgrade", "boost", "rally", "growth", "strong"]

        neg_score = sum(1 for w in negative_keywords if w in headline_lower)
        pos_score = sum(1 for w in positive_keywords if w in headline_lower)

        if neg_score > pos_score:
            sentiment = "negative"
            change_pct = -round(2.0 + neg_score * 1.5, 2)
        elif pos_score > neg_score:
            sentiment = "positive"
            change_pct = round(1.0 + pos_score * 1.2, 2)
        else:
            sentiment = "neutral"
            change_pct = 0.0

        # Build a generic coaching snippet based on sentiment
        if sentiment == "negative":
            coaching = (f"Stay disciplined with {ticker}. Avoid impulsive reactions to negative news. "
                        "Review your trading plan before making any moves.")
        elif sentiment == "positive":
            coaching = (f"Good news for {ticker}, but don't let excitement override your strategy. "
                        "Set clear entry and exit targets before trading.")
        else:
            coaching = (f"{ticker} is showing mixed signals. Consider waiting for clearer "
                        "direction before committing to a position.")

        events.append({
            "ticker": ticker,
            "headline": headline,
            "summary": summary or f"Latest market developments for {ticker}.",
            "change_pct": change_pct,
            "sentiment": sentiment,
            "coaching_snippet": coaching,
        })

    return events


async def fetch_finnhub_news(tickers: list[str], date: str | None = None) -> list[dict]:
    """Fetch company news from Finnhub for given tickers + general market news.

    Args:
        tickers: List of ticker symbols to fetch news for
        date: Date in YYYY-MM-DD format (defaults to today)

    Returns:
        List of news article dicts with headline, summary, source, ticker, etc.
    """
    api_key = os.getenv("FINHNHUB_API_KEY", "")
    today = date or datetime.now().strftime("%Y-%m-%d")
    all_articles: list[dict] = []

    if not api_key:
        logger.warning("[Podcast] FINHNHUB_API_KEY not set — using mock news data")
        for ticker in tickers:
            mock = MOCK_COMPANY_NEWS.get(ticker.upper(), [])
            for article in mock:
                all_articles.append({**article, "ticker": ticker.upper(), "type": "company"})
        for article in MOCK_MARKET_NEWS:
            all_articles.append({**article, "ticker": "MARKET", "type": "general"})
        return all_articles

    # Fetch company news for each ticker
    async with httpx.AsyncClient(timeout=15) as client:
        for ticker in tickers:
            try:
                params = {
                    "symbol": ticker.upper(),
                    "from": today,
                    "to": today,
                    "token": api_key,
                }
                resp = await client.get(f"{FINNHUB_BASE}/company-news", params=params)
                resp.raise_for_status()
                data = resp.json()

                if isinstance(data, list):
                    for item in data[:5]:  # Top 5 per ticker
                        all_articles.append({
                            "headline": item.get("headline", ""),
                            "source": item.get("source", ""),
                            "summary": item.get("summary", ""),
                            "datetime": item.get("datetime", 0),
                            "url": item.get("url", ""),
                            "related": item.get("related", ticker.upper()),
                            "ticker": ticker.upper(),
                            "type": "company",
                        })
                    logger.info("[Podcast] Fetched %d articles for %s from Finnhub", min(len(data), 5), ticker.upper())
            except Exception as e:
                logger.error("[Podcast] Failed to fetch company news for %s: %s", ticker, e)
                mock = MOCK_COMPANY_NEWS.get(ticker.upper(), [])
                for article in mock:
                    all_articles.append({**article, "ticker": ticker.upper(), "type": "company"})

        try:
            resp = await client.get(
                f"{FINNHUB_BASE}/news",
                params={"category": "general", "token": api_key},
            )
            resp.raise_for_status()
            data = resp.json()
            if isinstance(data, list):
                for item in data[:5]:
                    all_articles.append({
                        "headline": item.get("headline", ""),
                        "source": item.get("source", ""),
                        "summary": item.get("summary", ""),
                        "datetime": item.get("datetime", 0),
                        "url": item.get("url", ""),
                        "ticker": "MARKET",
                        "type": "general",
                    })
                logger.info("[Podcast] Fetched %d general market news articles from Finnhub", min(len(data), 5))
        except Exception as e:
            logger.error("[Podcast] Failed to fetch market news: %s", e)
            for article in MOCK_MARKET_NEWS:
                all_articles.append({**article, "ticker": "MARKET", "type": "general"})

    return all_articles


PODCAST_SCRIPT_PROMPT = """\
You are a professional yet approachable market analyst hosting a daily podcast called \
"WInTheChat Market Briefing". Your style is conversational like a morning market briefing \
(think CNBC Daily or Bloomberg Surveillance).

Generate a podcast script from the following market news and newsletter events. \
The script should be natural spoken text -- NO markdown, NO bullet points, NO headers, \
NO asterisks. Just flowing, conversational narration as if you're speaking to a listener.

**Structure your script as follows:**

1. **Opening** (2-3 sentences): Greet the listener, mention today's date ({date}), \
and give a quick teaser of what's coming.

2. **Market Overview** (2-3 sentences): Summarize the general market mood based on \
the broad market news.

3. **Ticker Deep Dives** (1-2 paragraphs per ticker): For each major ticker, discuss \
what's happening, why it matters, and what the news means for traders. Be specific \
about numbers when available.

4. **Coaching Corner** (1-2 paragraphs): Share trading advice based on the coaching \
snippets. Frame these as practical tips from your experience.

5. **Closing** (2-3 sentences): Wrap up with a brief outlook, remind the listener to \
stay disciplined, and sign off with "This has been the WInTheChat Market Briefing" \
or similar.

**Rules:**
- Keep the total script under 800 words (target 3-4 minutes of audio)
- Use natural spoken language, not written language
- Say numbers naturally (e.g. "down about eighteen percent" not "-18.42%")
- Reference sources when mentioning specific news ("according to Reuters...")
- Address the listener as "you" and maintain a warm, advisory tone
- The user's name is {user_name}. Greet them by name in the opening.
- IMPORTANT: Always complete the closing statement. Do not end mid-sentence.

**Today's News Data:**
{news_data}

**Newsletter Events (with coaching):**
{newsletter_events}

Generate the complete podcast script now. Output ONLY the script text, nothing else. \
Make sure to finish the closing statement completely.
"""


async def generate_podcast_script(
    news: list[dict],
    newsletter_events: list[dict],
    user_name: str = "trader",
) -> str:
    """Use Gemini to turn aggregated news + events into a podcast script.

    Args:
        news: List of news articles from Finnhub
        newsletter_events: List of newsletter events with coaching snippets
        user_name: User's name for personalization

    Returns:
        The generated podcast script text
    """
    from backend.app.services.llm import get_llm_client, MODEL

    client = get_llm_client()
    today = datetime.now().strftime("%B %d, %Y")

    news_text = ""
    for article in news:
        ticker_label = article.get("ticker", "MARKET")
        news_text += f"[{ticker_label}] {article.get('headline', '')} "
        news_text += f"(Source: {article.get('source', 'Unknown')}) — "
        news_text += f"{article.get('summary', '')}\n\n"

    events_text = ""
    for event in newsletter_events:
        events_text += f"[{event.get('ticker', '')}] {event.get('headline', '')} "
        events_text += f"({event.get('change_pct', 0):+.1f}%, {event.get('sentiment', 'neutral')})\n"
        events_text += f"Summary: {event.get('summary', '')}\n"
        if event.get("coaching_snippet"):
            events_text += f"Coaching: {event['coaching_snippet']}\n"
        events_text += "\n"

    prompt = PODCAST_SCRIPT_PROMPT.format(
        date=today,
        user_name=user_name,
        news_data=news_text.strip() or "No real-time news available today.",
        newsletter_events=events_text.strip() or "No newsletter events today.",
    )

    response = await client.chat.completions.create(
        model=MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7,
        max_tokens=4000,  
    )

    script = response.choices[0].message.content.strip()
    finish_reason = response.choices[0].finish_reason
    
    # Log warning if script was truncated
    if finish_reason == "length":
        logger.warning("[Podcast] Script generation hit max_tokens limit - script may be incomplete!")
    
    logger.info("[Podcast] Generated script: %d characters, finish_reason=%s", len(script), finish_reason)
    return script


ANALYSIS_PROMPT = """\
Return JSON with key_takeaways (3 strings, max 10 words each) and chapters (4-5 objects with label and estimated_pct).
No apostrophes in strings. Example:
{{"key_takeaways":["NVIDIA dropped 18 percent on competition","Apple beat Q1 estimates","Avoid revenge trading after losses"],"chapters":[{{"label":"Market Overview","estimated_pct":0}},{{"label":"NVIDIA Analysis","estimated_pct":20}},{{"label":"Coaching Corner","estimated_pct":75}},{{"label":"Closing","estimated_pct":92}}]}}

Script:
{script}
"""


def _clean_json_response(raw: str) -> str:
    """Clean common JSON formatting issues from LLM responses.
    
    Args:
        raw: Raw response string that may contain markdown or formatting issues
        
    Returns:
        Cleaned JSON string ready for parsing
    """
    # Remove markdown code fences
    if raw.startswith("```"):
        lines = raw.split("\n")
        # Remove first line (```json or ```)
        raw = "\n".join(lines[1:])
    if raw.endswith("```"):
        raw = raw[:-3]
    
    raw = raw.strip()
    
    # Try to extract JSON object if there's extra text
    if "{" in raw and "}" in raw:
        start = raw.find("{")
        end = raw.rfind("}") + 1
        raw = raw[start:end]
    
    return raw


async def extract_chapters_and_takeaways(script: str) -> dict:
    """Use Gemini to extract chapter markers and key takeaways from a script.

    Returns:
        Dict with 'key_takeaways' (list[str]) and 'chapters' (list[dict])
    """
    import asyncio
    from backend.app.services.llm import get_llm_client, MODEL

    client = get_llm_client()

    # Keep script short so the LLM has room for the JSON output.
    # Use first 1500 chars - enough to capture themes without overwhelming the context
    truncated_script = script[:1500] if len(script) > 1500 else script

    try:
        # Single attempt with optimized settings for speed + 10s timeout
        response = await asyncio.wait_for(
            client.chat.completions.create(
                model=MODEL,
                messages=[{"role": "user", "content": ANALYSIS_PROMPT.format(script=truncated_script)}],
                temperature=0.5,  # Higher temp = faster generation
                max_tokens=400,   # Tight limit forces concise output
                response_format={"type": "json_object"},
            ),
            timeout=10.0,
        )
        raw = (response.choices[0].message.content or "").strip()
        finish_reason = response.choices[0].finish_reason

        if not raw or finish_reason == "length":
            logger.warning("[Podcast] Chapter extraction incomplete (finish_reason=%s) - returning empty", finish_reason)
            return {"key_takeaways": [], "chapters": []}

        cleaned = _clean_json_response(raw)
        parsed = json.loads(cleaned)
        takeaways = parsed.get("key_takeaways", [])[:3]
        chapters = parsed.get("chapters", [])

        logger.info("[Podcast] Extracted %d takeaways, %d chapters", len(takeaways), len(chapters))
        return {"key_takeaways": takeaways, "chapters": chapters}
    except asyncio.TimeoutError:
        logger.warning("[Podcast] Chapter extraction timed out after 10s - returning empty")
        return {"key_takeaways": [], "chapters": []}
    except json.JSONDecodeError as e:
        logger.error("[Podcast] JSON parsing failed: %s. Raw: %s", e, raw[:200] if raw else "empty")
        return {"key_takeaways": [], "chapters": []}
    except Exception as e:
        logger.error("[Podcast] Failed to extract chapters/takeaways: %s", e)
        return {"key_takeaways": [], "chapters": []}


def _concatenate_wav_chunks(chunks: list[bytes]) -> bytes:
    """Concatenate multiple WAV byte arrays into a single WAV file.

    Each chunk is expected to be a complete WAV file (with header).
    We extract raw PCM from each and write a single combined WAV.
    """
    all_pcm = b""
    sample_rate = 24000
    sample_width = 2
    channels = 1

    for chunk in chunks:
        try:
            buf = io.BytesIO(chunk)
            with wave.open(buf, "rb") as wf:
                sample_rate = wf.getframerate()
                sample_width = wf.getsampwidth()
                channels = wf.getnchannels()
                all_pcm += wf.readframes(wf.getnframes())
        except Exception as e:
            logger.warning("[Podcast] Failed to read WAV chunk: %s", e)
            continue

    out = io.BytesIO()
    with wave.open(out, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(sample_width)
        wf.setframerate(sample_rate)
        wf.writeframes(all_pcm)

    return out.getvalue()


def _chunk_script(script: str, max_chars: int = 4500) -> list[str]:
    """Split a script into chunks at paragraph boundaries, each under max_chars.

    Tries to split at double newlines first, then single newlines, then sentences.
    """
    if len(script) <= max_chars:
        return [script]

    chunks: list[str] = []
    current = ""

    # Split by paragraphs first
    paragraphs = script.split("\n\n")
    for para in paragraphs:
        if len(current) + len(para) + 2 <= max_chars:
            current = current + "\n\n" + para if current else para
        else:
            if current:
                chunks.append(current.strip())
            # If a single paragraph exceeds max_chars, split by sentences
            if len(para) > max_chars:
                sentences = para.replace(". ", ".\n").split("\n")
                current = ""
                for sentence in sentences:
                    if len(current) + len(sentence) + 1 <= max_chars:
                        current = current + " " + sentence if current else sentence
                    else:
                        if current:
                            chunks.append(current.strip())
                        current = sentence
            else:
                current = para

    if current.strip():
        chunks.append(current.strip())

    return chunks


async def generate_podcast_audio(script: str, voice: str = "Kore") -> bytes:
    """Convert script to WAV audio, chunking if needed.

    For scripts longer than ~4500 characters, splits into chunks,
    generates WAV for each via Gemini TTS, then concatenates.
    Includes retry logic for transient API errors.

    Args:
        script: The podcast script text
        voice: TTS voice name (default: Kore)

    Returns:
        Complete WAV audio bytes
    """
    import asyncio
    from backend.app.services.speech import text_to_speech

    chunks = _chunk_script(script)
    logger.info("[Podcast] Generating audio: %d chunk(s), voice=%s", len(chunks), voice)

    def _tts_with_retry(text: str, max_retries: int = 3) -> bytes:
        for attempt in range(max_retries):
            try:
                return text_to_speech(text, voice=voice)
            except Exception as e:
                if attempt < max_retries - 1:
                    wait = 2 ** attempt  # 1s, 2s, 4s
                    logger.warning("[Podcast] TTS attempt %d failed: %s — retrying in %ds", attempt + 1, e, wait)
                    import time
                    time.sleep(wait)
                else:
                    raise

    if len(chunks) == 1:
        return _tts_with_retry(chunks[0])

    wav_parts: list[bytes] = []
    for i, chunk in enumerate(chunks):
        logger.info("[Podcast] Generating audio chunk %d/%d (%d chars)", i + 1, len(chunks), len(chunk))
        wav_bytes = _tts_with_retry(chunk)
        wav_parts.append(wav_bytes)
        if i < len(chunks) - 1:
            await asyncio.sleep(1)

    combined = _concatenate_wav_chunks(wav_parts)
    logger.info("[Podcast] Combined audio: %d bytes", len(combined))
    return combined


async def save_podcast_to_supabase(
    user_id: str,
    script: str,
    tickers: list[str],
    news_data: list[dict],
    voice: str,
    audio_bytes: bytes,
    event_count: int,
    key_takeaways: list[str] | None = None,
    chapters: list[dict] | None = None,
) -> dict:
    """Save generated podcast to daily_podcasts table.

    Args:
        user_id: The user who generated this podcast
        script: The full transcript text
        tickers: List of ticker symbols covered
        news_data: Raw news articles (stored as JSONB)
        voice: TTS voice used
        audio_bytes: WAV audio bytes
        event_count: Number of news items summarized
        key_takeaways: Top 3 bullet-point takeaways
        chapters: Chapter markers with labels and estimated_pct

    Returns:
        The saved row from Supabase
    """
    from backend.app.services.supabase_client import get_supabase

    word_count = len(script.split())
    minutes = word_count / 150
    mins = int(minutes)
    secs = int((minutes - mins) * 60)
    duration_estimate = f"{mins} min {secs} sec"

    audio_b64 = base64.b64encode(audio_bytes).decode("utf-8")

    row = {
        "user_id": user_id,
        "podcast_date": datetime.now().strftime("%Y-%m-%d"),
        "script": script,
        "tickers": tickers,
        "voice": voice,
        "news_data": json.dumps(news_data),
        "event_count": event_count,
        "duration_estimate": duration_estimate,
        "audio_base64": audio_b64,
        "key_takeaways": json.dumps(key_takeaways or []),
        "chapters": json.dumps(chapters or []),
    }

    try:
        sb = get_supabase()
        resp = sb.table("daily_podcasts").insert(row).execute()
        if resp.data:
            logger.info("[Podcast] Saved podcast to Supabase: id=%s", resp.data[0].get("id"))
            return resp.data[0]
    except Exception as e:
        logger.warning("[Podcast] Insert with new columns failed: %s — retrying without key_takeaways/chapters", e)
        try:
            fallback_row = {k: v for k, v in row.items() if k not in ("key_takeaways", "chapters")}
            sb = get_supabase()
            resp = sb.table("daily_podcasts").insert(fallback_row).execute()
            if resp.data:
                logger.info("[Podcast] Saved podcast to Supabase (without chapters/takeaways): id=%s", resp.data[0].get("id"))
                return resp.data[0]
        except Exception as e2:
            logger.error("[Podcast] Fallback save also failed: %s", e2)

    return {**row, "id": "local", "created_at": datetime.now().isoformat()}


def get_cached_audio(user_id: str, date: str | None = None) -> bytes | None:
    """Retrieve in-memory cached audio for a user+date.

    This is the fallback when Supabase doesn't have the podcast record
    (e.g., when the save failed due to missing columns).
    """
    target_date = date or datetime.now().strftime("%Y-%m-%d")
    entry = _audio_cache.get(user_id)
    if entry and entry[0] == target_date:
        logger.info("[Podcast] Serving audio from in-memory cache for %s", user_id)
        return entry[1]
    return None


async def load_podcast_from_supabase(user_id: str | None = None, date: str | None = None, podcast_id: str | None = None) -> dict | None:
    """Load existing podcast from Supabase.

    Args:
        user_id: User ID (optional if podcast_id is provided)
        date: Date in YYYY-MM-DD format (defaults to today if looking up by user_id)
        podcast_id: Specific podcast ID to load (overrides user_id/date logic)

    Returns:
        The podcast row dict, or None if not found
    """
    from backend.app.services.supabase_client import get_supabase

    try:
        sb = get_supabase()
        query = sb.table("daily_podcasts").select("*")

        if podcast_id:
            # Lookup by ID
            query = query.eq("id", podcast_id)
        elif user_id:
            # Lookup by user + date
            target_date = date or datetime.now().strftime("%Y-%m-%d")
            query = query.eq("user_id", user_id).eq("podcast_date", target_date)
        else:
            return None

        resp = query.limit(1).execute()
        if resp.data and len(resp.data) > 0:
            if podcast_id:
                logger.info("[Podcast] Loaded podcast %s from Supabase", podcast_id)
            else:
                target_date = date or datetime.now().strftime("%Y-%m-%d")
                logger.info("[Podcast] Loaded cached podcast from Supabase for %s on %s", user_id, target_date)
            return resp.data[0]
    except Exception as e:
        logger.error("[Podcast] Failed to load podcast from Supabase: %s", e)

    return None


# ---------------------------------------------------------------------------
# Main orchestration
# ---------------------------------------------------------------------------


async def get_or_generate_daily_podcast(
    user_id: str,
    tickers: list[str] | None = None,
    voice: str = "Kore",
    user_name: str = "trader",
    on_progress: Callable[[str, int], None] | None = None,
) -> dict:
    """Main entry point: check Supabase cache, or generate fresh podcast.

    Args:
        user_id: User ID
        tickers: Optional list of tickers (defaults to DEFAULT_TICKERS)
        voice: TTS voice name
        user_name: User name for personalized greeting
        on_progress: Optional callback(step_label, percent) for progress updates

    Returns:
        Dict with podcast metadata: id, script, date, event_count,
        duration_estimate, tickers, news_data (without audio_base64 for size)
    """
    def _progress(label: str, pct: int) -> None:
        if on_progress:
            on_progress(label, pct)

    today = datetime.now().strftime("%Y-%m-%d")
    effective_tickers = tickers or DEFAULT_TICKERS

    _progress("Checking cache", 5)
    cached = await load_podcast_from_supabase(user_id, today)
    if cached:
        logger.info("[Podcast] Returning cached podcast for %s (date: %s)", user_id, today)
        news_data_raw = cached.get("news_data", "[]")
        news_data = json.loads(news_data_raw) if isinstance(news_data_raw, str) else news_data_raw
        kt_raw = cached.get("key_takeaways", "[]")
        key_takeaways = json.loads(kt_raw) if isinstance(kt_raw, str) else (kt_raw or [])
        ch_raw = cached.get("chapters", "[]")
        chapters = json.loads(ch_raw) if isinstance(ch_raw, str) else (ch_raw or [])
        _progress("Complete", 100)
        return {
            "id": cached.get("id", ""),
            "script": cached.get("script", ""),
            "date": cached.get("podcast_date", today),
            "event_count": cached.get("event_count", 0),
            "duration_estimate": cached.get("duration_estimate", ""),
            "tickers": cached.get("tickers", []),
            "news_data": news_data,
            "key_takeaways": key_takeaways,
            "chapters": chapters,
            "cached": True,
        }

    _progress("Fetching market news", 10)
    logger.info("[Podcast] Generating podcast for %s with tickers=%s", user_id, effective_tickers)
    news_articles = await fetch_finnhub_news(effective_tickers, today)

    _progress("Writing podcast script", 30)
    newsletter_events = build_newsletter_events_from_news(news_articles)
    script = await generate_podcast_script(
        news=news_articles,
        newsletter_events=newsletter_events,
        user_name=user_name,
    )

    _progress("Analyzing content", 50)
    analysis = await extract_chapters_and_takeaways(script)
    key_takeaways = analysis.get("key_takeaways", [])
    chapters = analysis.get("chapters", [])

    _progress("Generating audio", 60)
    audio_bytes = await generate_podcast_audio(script, voice=voice)
    event_count = len(news_articles)
    _audio_cache[user_id] = (today, audio_bytes)
    logger.info("[Podcast] Cached %d bytes of audio in memory for %s", len(audio_bytes), user_id)

    _progress("Saving podcast", 90)
    saved = await save_podcast_to_supabase(
        user_id=user_id,
        script=script,
        tickers=effective_tickers,
        news_data=news_articles,
        voice=voice,
        audio_bytes=audio_bytes,
        event_count=event_count,
        key_takeaways=key_takeaways,
        chapters=chapters,
    )
    word_count = len(script.split())
    minutes = word_count / 150
    mins = int(minutes)
    secs = int((minutes - mins) * 60)
    duration_estimate = f"{mins} min {secs} sec"

    _progress("Complete", 100)
    return {
        "id": saved.get("id", ""),
        "script": script,
        "date": today,
        "event_count": event_count,
        "duration_estimate": duration_estimate,
        "tickers": effective_tickers,
        "news_data": news_articles,
        "key_takeaways": key_takeaways,
        "chapters": chapters,
        "cached": False,
    }
