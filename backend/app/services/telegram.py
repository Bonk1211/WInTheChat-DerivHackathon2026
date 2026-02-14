"""Telegram Bot API service for sending messages."""

import os
import asyncio
import httpx


TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_LONG_TERM_CHAT_ID = os.getenv("TELEGRAM_LONG_TERM_CHAT_ID", "")
TELEGRAM_SHORT_TERM_CHAT_ID = os.getenv("TELEGRAM_SHORT_TERM_CHAT_ID", "")


async def send_message(chat_id: str, text: str, parse_mode: str = "HTML") -> dict:
    """Send a message to a Telegram chat via Bot API."""
    if not TELEGRAM_BOT_TOKEN:
        return {"ok": False, "error": "TELEGRAM_BOT_TOKEN not set"}

    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {"chat_id": chat_id, "text": text, "parse_mode": parse_mode}

    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.post(url, json=payload)
        return resp.json()


async def send_to_both(long_term_msg: str, short_term_msg: str) -> dict:
    """Send persona-specific messages to both Telegram users in parallel."""
    long_task = send_message(TELEGRAM_LONG_TERM_CHAT_ID, long_term_msg)
    short_task = send_message(TELEGRAM_SHORT_TERM_CHAT_ID, short_term_msg)
    long_result, short_result = await asyncio.gather(long_task, short_task)
    return {"long_term": long_result, "short_term": short_result}
