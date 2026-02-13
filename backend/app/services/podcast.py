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

# ---------------------------------------------------------------------------
# Finnhub news fetching
# ---------------------------------------------------------------------------

# Mock data for when API key is not available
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
        logger.warning("[Podcast] ⚠️  FINHNHUB_API_KEY not set — using MOCK news data")
        # Return mock data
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
                    logger.info("[Podcast] ✓ Fetched %d articles for %s from FINNHUB API", min(len(data), 5), ticker.upper())
            except Exception as e:
                logger.error("[Podcast] Failed to fetch company news for %s: %s", ticker, e)
                # Use mock fallback for this ticker
                mock = MOCK_COMPANY_NEWS.get(ticker.upper(), [])
                for article in mock:
                    all_articles.append({**article, "ticker": ticker.upper(), "type": "company"})

        # Fetch general market news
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
                logger.info("[Podcast] ✓ Fetched %d general market news articles from FINNHUB API", min(len(data), 5))
        except Exception as e:
            logger.error("[Podcast] Failed to fetch market news: %s", e)
            for article in MOCK_MARKET_NEWS:
                all_articles.append({**article, "ticker": "MARKET", "type": "general"})

    return all_articles


# ---------------------------------------------------------------------------
# Script generation
# ---------------------------------------------------------------------------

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
stay disciplined, and sign off.

**Rules:**
- Keep the total script under 800 words (target 3-4 minutes of audio)
- Use natural spoken language, not written language
- Say numbers naturally (e.g. "down about eighteen percent" not "-18.42%")
- Reference sources when mentioning specific news ("according to Reuters...")
- Address the listener as "you" and maintain a warm, advisory tone
- The user's name is {user_name}. Greet them by name in the opening.

**Today's News Data:**
{news_data}

**Newsletter Events (with coaching):**
{newsletter_events}

Generate the podcast script now. Output ONLY the script text, nothing else.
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

    # Format news data for the prompt
    news_text = ""
    for article in news:
        ticker_label = article.get("ticker", "MARKET")
        news_text += f"[{ticker_label}] {article.get('headline', '')} "
        news_text += f"(Source: {article.get('source', 'Unknown')}) — "
        news_text += f"{article.get('summary', '')}\n\n"

    # Format newsletter events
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
        max_tokens=2000,
    )

    script = response.choices[0].message.content.strip()
    logger.info("[Podcast] ✍️  Generated script via GEMINI LLM: %d characters, ~%d words", len(script), len(script.split()))
    return script


# ---------------------------------------------------------------------------
# Chapters + Key Takeaways extraction
# ---------------------------------------------------------------------------

ANALYSIS_PROMPT = """\
You are an assistant that analyzes podcast transcripts and produces structured metadata.

Given the following podcast script, produce a JSON object with two keys:

1. "key_takeaways": An array of exactly 3 short bullet-point strings (max 20 words each) \
summarizing the most important actionable insights from the podcast.

2. "chapters": An array of 4-6 objects, each with:
   - "label": A short chapter title (3-6 words)
   - "estimated_pct": An integer (0-100) representing roughly where this chapter starts \
     as a percentage of the total script length.

Example output:
{{
  "key_takeaways": [
    "NVIDIA dropped 18% on DeepSeek AI competition concerns",
    "Apple beat Q1 estimates with record $124B revenue",
    "Avoid revenge trading after large portfolio losses"
  ],
  "chapters": [
    {{"label": "Opening & Market Overview", "estimated_pct": 0}},
    {{"label": "NVIDIA Flash Crash", "estimated_pct": 15}},
    {{"label": "Apple Earnings Beat", "estimated_pct": 40}},
    {{"label": "Tesla Delivery Miss", "estimated_pct": 60}},
    {{"label": "Coaching Corner", "estimated_pct": 78}},
    {{"label": "Closing Remarks", "estimated_pct": 92}}
  ]
}}

Output ONLY the raw JSON object. No markdown fences, no explanation.

**Podcast Script:**
{script}
"""


async def extract_chapters_and_takeaways(script: str) -> dict:
    """Use Gemini to extract chapter markers and key takeaways from a script.

    Returns:
        Dict with 'key_takeaways' (list[str]) and 'chapters' (list[dict])
    """
    from backend.app.services.llm import get_llm_client, MODEL

    client = get_llm_client()

    try:
        response = await client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "user", "content": ANALYSIS_PROMPT.format(script=script)}],
            temperature=0.3,
            max_tokens=800,
        )
        raw = (response.choices[0].message.content or "").strip()
        if not raw:
            logger.warning("[Podcast] LLM returned empty response for chapters extraction")
            return {"key_takeaways": [], "chapters": []}

        # Strip markdown fences if present
        if raw.startswith("```"):
            lines = raw.split("\n")
            raw = "\n".join(lines[1:])  # Remove first line (```json)
        if raw.endswith("```"):
            raw = raw[:-3]
        raw = raw.strip()

        parsed = json.loads(raw)
        takeaways = parsed.get("key_takeaways", [])[:3]
        chapters = parsed.get("chapters", [])

        logger.info("[Podcast] Extracted %d takeaways, %d chapters", len(takeaways), len(chapters))
        return {"key_takeaways": takeaways, "chapters": chapters}
    except Exception as e:
        logger.error("[Podcast] Failed to extract chapters/takeaways: %s", e)
        # Fallback: no chapters/takeaways
        return {"key_takeaways": [], "chapters": []}


# ---------------------------------------------------------------------------
# Audio generation
# ---------------------------------------------------------------------------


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

    # Write combined PCM to a single WAV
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

    # Generate WAV for each chunk with delay between calls
    wav_parts: list[bytes] = []
    for i, chunk in enumerate(chunks):
        logger.info("[Podcast] Generating audio chunk %d/%d (%d chars)", i + 1, len(chunks), len(chunk))
        wav_bytes = _tts_with_retry(chunk)
        wav_parts.append(wav_bytes)
        if i < len(chunks) - 1:
            await asyncio.sleep(1)  # Small delay between chunks to avoid rate limits

    # Concatenate all WAV chunks
    combined = _concatenate_wav_chunks(wav_parts)
    logger.info("[Podcast] Combined audio: %d bytes", len(combined))
    return combined


# ---------------------------------------------------------------------------
# Supabase persistence
# ---------------------------------------------------------------------------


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

    # Estimate duration: ~150 words/min for natural speech
    word_count = len(script.split())
    minutes = word_count / 150
    mins = int(minutes)
    secs = int((minutes - mins) * 60)
    duration_estimate = f"{mins} min {secs} sec"

    # Base64 encode the audio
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
        # Retry without the new columns (they may not exist in the DB yet)
        try:
            fallback_row = {k: v for k, v in row.items() if k not in ("key_takeaways", "chapters")}
            sb = get_supabase()
            resp = sb.table("daily_podcasts").insert(fallback_row).execute()
            if resp.data:
                logger.info("[Podcast] Saved podcast to Supabase (without chapters/takeaways): id=%s", resp.data[0].get("id"))
                return resp.data[0]
        except Exception as e2:
            logger.error("[Podcast] Fallback save also failed: %s", e2)

    # Return a synthetic response if Supabase fails entirely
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


async def load_podcast_from_supabase(user_id: str, date: str | None = None) -> dict | None:
    """Load existing podcast from Supabase for given user+date.

    Args:
        user_id: User ID
        date: Date in YYYY-MM-DD format (defaults to today)

    Returns:
        The podcast row dict, or None if not found
    """
    from backend.app.services.supabase_client import get_supabase

    target_date = date or datetime.now().strftime("%Y-%m-%d")

    try:
        sb = get_supabase()
        resp = (
            sb.table("daily_podcasts")
            .select("*")
            .eq("user_id", user_id)
            .eq("podcast_date", target_date)
            .limit(1)
            .execute()
        )
        if resp.data and len(resp.data) > 0:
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
) -> dict:
    """Main entry point: check Supabase cache, or generate fresh podcast.

    Args:
        user_id: User ID
        tickers: Optional list of tickers (defaults to DEFAULT_TICKERS)
        voice: TTS voice name
        user_name: User name for personalized greeting

    Returns:
        Dict with podcast metadata: id, script, date, event_count,
        duration_estimate, tickers, news_data (without audio_base64 for size)
    """
    today = datetime.now().strftime("%Y-%m-%d")
    effective_tickers = tickers or DEFAULT_TICKERS

    # 1. Check Supabase cache
    cached = await load_podcast_from_supabase(user_id, today)
    if cached:
        logger.info("[Podcast] ⚡ Returning CACHED podcast for %s (date: %s)", user_id, today)
        # Parse JSONB fields
        news_data_raw = cached.get("news_data", "[]")
        news_data = json.loads(news_data_raw) if isinstance(news_data_raw, str) else news_data_raw
        kt_raw = cached.get("key_takeaways", "[]")
        key_takeaways = json.loads(kt_raw) if isinstance(kt_raw, str) else (kt_raw or [])
        ch_raw = cached.get("chapters", "[]")
        chapters = json.loads(ch_raw) if isinstance(ch_raw, str) else (ch_raw or [])
        # Don't return audio_base64 in metadata response (too large)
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

    # 2. Fetch news from Finnhub
    logger.info("[Podcast] 🎙️  Generating FRESH podcast for %s with tickers=%s", user_id, effective_tickers)
    news_articles = await fetch_finnhub_news(effective_tickers, today)

    # 3. Get newsletter events (demo fallback)
    newsletter_events = DEMO_NEWSLETTER_EVENTS

    # 4. Generate script
    script = await generate_podcast_script(
        news=news_articles,
        newsletter_events=newsletter_events,
        user_name=user_name,
    )

    # 5. Extract chapters + key takeaways
    analysis = await extract_chapters_and_takeaways(script)
    key_takeaways = analysis.get("key_takeaways", [])
    chapters = analysis.get("chapters", [])

    # Small delay to avoid rate-limiting between LLM and TTS calls
    import asyncio
    await asyncio.sleep(2)

    # 6. Generate audio
    audio_bytes = await generate_podcast_audio(script, voice=voice)

    # 7. Count events
    event_count = len(news_articles) + len(newsletter_events)

    # 8. Cache audio in memory (fallback for when Supabase save fails)
    _audio_cache[user_id] = (today, audio_bytes)
    logger.info("[Podcast] Cached %d bytes of audio in memory for %s", len(audio_bytes), user_id)

    # 9. Save to Supabase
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

    # Estimate duration
    word_count = len(script.split())
    minutes = word_count / 150
    mins = int(minutes)
    secs = int((minutes - mins) * 60)
    duration_estimate = f"{mins} min {secs} sec"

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
