"""Shared Gemini LLM client via OpenAI-compatible API."""

import os
from dotenv import load_dotenv
from openai import AsyncOpenAI

load_dotenv()

GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
MODEL = "gemini-3-flash-preview"


def get_llm_client() -> AsyncOpenAI:
    """Return an AsyncOpenAI client configured for Google Gemini."""
    return AsyncOpenAI(
        api_key=os.getenv("GEMINI_API_KEY", ""),
        base_url=GEMINI_BASE_URL,
    )
