"""Node E: Fact-Checker - Validates content claims against real-time data and news sources."""

import os
import json
from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.prompts.fact_check import CLAIM_EXTRACTION_PROMPT, CORRECTION_PROMPT_TEMPLATE
from langgraph_agent.graph.mcp_client import call_mcp_tool
from langgraph_agent.graph.llm import get_llm_client, MODEL

# Tavily Search for news verification
try:
    from tavily import TavilyClient
except ImportError:
    TavilyClient = None


def _get_tavily_client():
    """Return a Tavily client if the SDK and API key are available."""
    api_key = os.getenv("TAVILY_API_KEY", "")
    if TavilyClient and api_key:
        return TavilyClient(api_key=api_key)
    return None


async def _extract_claims(drafts: list[dict]) -> list[dict]:
    """Use Gemini to extract verifiable claims from content drafts.

    Claims are tagged with a 'section' field: 'price_action', 'news_correlation'.
    Coaching claims are excluded by the prompt.
    """
    # Build a text block of all draft content
    posts_text = ""
    for i, draft in enumerate(drafts):
        posts_text += f"\n--- Draft {i+1} ({draft.get('persona', '?')}, {draft.get('platform', '?')}) ---\n"
        posts_text += draft.get("content", "")
        posts_text += "\n"

    prompt = CLAIM_EXTRACTION_PROMPT.format(posts_text=posts_text)

    client = get_llm_client()
    response = await client.chat.completions.create(
        model=MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=800,
        temperature=0.1,  # Low temp for structured extraction
    )

    raw = response.choices[0].message.content or "[]"

    # Strip markdown code blocks if present
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
        cleaned = cleaned.rsplit("```", 1)[0]

    try:
        claims = json.loads(cleaned)
        if not isinstance(claims, list):
            return []
        # Filter out any coaching claims that slipped through
        return [c for c in claims if c.get("section") != "coaching"]
    except json.JSONDecodeError:
        return []


async def _verify_price_claim(claim: dict, ticker: str) -> dict:
    """Verify a price/percentage claim against Finnhub real-time quote."""
    log_entry = {
        "claim": claim,
        "source": "finnhub",
        "passed": False,
        "actual_value": None,
        "discrepancy": None,
    }

    try:
        quote = await call_mcp_tool("get_finnhub_quote", {"ticker": ticker})
        current_price = quote.get("c", 0)  # Finnhub 'c' = current price
        prev_close = quote.get("pc", 0)    # Finnhub 'pc' = previous close
        change_pct = quote.get("dp", 0)    # Finnhub 'dp' = percent change

        claim_type = claim.get("claim_type", "")
        claim_value = claim.get("value", 0)

        if claim_type == "price":
            log_entry["actual_value"] = current_price
            if current_price > 0:
                diff_pct = abs(float(claim_value) - current_price) / current_price * 100
                log_entry["discrepancy"] = round(diff_pct, 4)
                log_entry["passed"] = diff_pct <= 5.0  # 5% tolerance for price (markets move)
            else:
                log_entry["passed"] = False

        elif claim_type == "percentage_change":
            log_entry["actual_value"] = change_pct
            if change_pct != 0:
                diff = abs(float(claim_value) - change_pct)
                log_entry["discrepancy"] = round(diff, 4)
                log_entry["passed"] = diff <= 1.0  # Within 1 percentage point
            else:
                # If we have no change data, give benefit of the doubt
                log_entry["passed"] = True
                log_entry["discrepancy"] = None

        elif claim_type in ("target_price", "market_cap", "earnings"):
            # These are forward-looking or derived; we can't easily verify in real-time
            log_entry["passed"] = True
            log_entry["source"] = "skipped (forward-looking)"

        else:
            log_entry["passed"] = True
            log_entry["source"] = "skipped (unknown type)"

    except Exception as e:
        # If API call fails, don't block the pipeline
        log_entry["passed"] = True
        log_entry["source"] = f"finnhub (error: {str(e)[:100]})"

    return log_entry


def _verify_news_claim_sync(claim: dict) -> dict:
    """Verify a news event claim using Tavily Search (synchronous)."""
    log_entry = {
        "claim": claim,
        "source": "tavily",
        "passed": False,
        "sources_found": 0,
        "source_urls": [],
    }

    tavily = _get_tavily_client()
    if not tavily:
        # No Tavily client available; pass with warning
        log_entry["passed"] = True
        log_entry["source"] = "tavily (unavailable, skipped)"
        return log_entry

    try:
        # Search for the exact news event
        search_query = f"{claim.get('ticker', '')} {claim.get('value', '')}"
        results = tavily.search(
            query=search_query,
            search_depth="advanced",
            max_results=5,
            include_answer=False,
        )

        sources = results.get("results", [])
        log_entry["sources_found"] = len(sources)
        log_entry["source_urls"] = [s.get("url", "") for s in sources[:3]]

        # Require at least 2 independent sources to mark as "Firm"
        log_entry["passed"] = len(sources) >= 2

    except Exception as e:
        log_entry["passed"] = True  # Don't block on Tavily errors
        log_entry["source"] = f"tavily (error: {str(e)[:100]})"

    return log_entry


async def fact_checker(state: AnalysisState) -> dict:
    """Validate all claims in content drafts against real-time data and news sources.

    Flow:
        1. Extract verifiable claims from content drafts via LLM (section-aware)
        2. Verify price_action claims against Finnhub
        3. Verify news_correlation claims against Tavily (2-source rule)
        4. Auto-pass coaching claims (filtered out during extraction)
        5. Set is_verified=True if all pass, otherwise build correction prompt
    """
    drafts = state.get("content_drafts", [])
    retry_count = state.get("retry_count", 0)
    ticker = state.get("ticker", "")

    if not drafts:
        return {
            "is_verified": True,
            "validation_logs": [],
            "retry_count": retry_count,
        }

    # Step 1: Extract claims (coaching claims are excluded by the prompt)
    claims = await _extract_claims(drafts)

    if not claims:
        # No verifiable claims found — pass through
        callback = state.get("event_callback")
        if callback:
            await callback({
                "event_type": "node_complete",
                "node": "fact_checker",
                "data": {
                    "claims_found": 0,
                    "all_passed": True,
                    "is_verified": True,
                },
            })
        return {
            "is_verified": True,
            "validation_logs": [],
            "retry_count": retry_count,
        }

    # Step 2 & 3: Verify each claim based on its section
    validation_logs = []
    failed_claims = []

    for claim in claims:
        claim_type = claim.get("claim_type", "")
        section = claim.get("section", "")

        if claim_type in ("price", "percentage_change", "target_price", "market_cap", "earnings"):
            log = await _verify_price_claim(claim, claim.get("ticker", ticker))
        elif claim_type == "news_event":
            log = _verify_news_claim_sync(claim)
        else:
            log = {"claim": claim, "source": "skipped", "passed": True}

        validation_logs.append(log)
        if not log["passed"]:
            failed_claims.append(log)

    # Step 4: Determine result
    all_passed = len(failed_claims) == 0

    # Build section-aware correction prompt if there are failures
    correction_prompt = ""
    if not all_passed:
        error_lines = []
        for fc in failed_claims:
            c = fc["claim"]
            section_label = c.get("section", "unknown")
            if fc.get("actual_value") is not None:
                error_lines.append(
                    f"- [Section: {section_label}] WRONG: \"{c.get('source_sentence', '')}\" — "
                    f"Claimed {c.get('value')}, actual is {fc['actual_value']} "
                    f"(source: {fc['source']}, discrepancy: {fc.get('discrepancy', 'N/A')})"
                )
            elif fc.get("sources_found", -1) >= 0:
                error_lines.append(
                    f"- [Section: {section_label}] UNVERIFIED NEWS: \"{c.get('source_sentence', '')}\" — "
                    f"Only {fc['sources_found']} source(s) found (need at least 2). "
                    f"Either rephrase or remove this claim."
                )

        correction_prompt = CORRECTION_PROMPT_TEMPLATE.format(
            error_details="\n".join(error_lines)
        )

    # Broadcast event
    callback = state.get("event_callback")
    if callback:
        await callback({
            "event_type": "node_complete",
            "node": "fact_checker",
            "data": {
                "claims_found": len(claims),
                "claims_passed": len(claims) - len(failed_claims),
                "claims_failed": len(failed_claims),
                "all_passed": all_passed,
                "is_verified": all_passed,
                "retry_count": retry_count + (0 if all_passed else 1),
            },
        })

    return {
        "is_verified": all_passed,
        "validation_logs": validation_logs,
        "retry_count": retry_count if all_passed else retry_count + 1,
        "correction_prompt": correction_prompt,
    }
