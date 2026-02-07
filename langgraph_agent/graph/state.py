"""LangGraph state definition."""

from typing import TypedDict, Any


class AnalysisState(TypedDict, total=False):
    # Input
    ticker: str
    user_id: str
    persona: str  # "buffett" | "trump" | "burry"

    # Node A: Anomaly Detection
    price_data: dict[str, Any]
    is_anomaly: bool

    # Node B: News Correlation
    news_articles: list[dict[str, Any]]
    correlation_result: dict[str, Any]

    # Node C: Behavioral Coaching
    user_patterns: dict[str, Any]
    coaching_advice: str

    # Node D: Content Generation
    content_drafts: list[dict[str, Any]]

    # Node E: Fact-Checking
    validation_logs: list[dict[str, Any]]
    is_verified: bool
    retry_count: int
    correction_prompt: str  # Instructions for content_generator on retry

    # Control
    should_continue: bool
    error: str | None
    task_id: str
    force_anomaly: bool  # Force anomaly detection for manual event triggers

    # Event callback for WebSocket broadcasting
    event_callback: Any
    manual_change_pct: float  # Manual override for event triggers

    # Mem0 memory context (injected from persistent memory)
    memory_context: str
