"""Prompts for the Fact-Checker node (Node E)."""

CLAIM_EXTRACTION_PROMPT = """You are a financial fact-checker. Extract every verifiable numerical claim from the social media posts below.

Posts to analyze:
{posts_text}

For EACH verifiable claim, extract:
- "claim_type": one of "price", "percentage_change", "market_cap", "target_price", "earnings", "news_event"
- "ticker": the stock ticker involved (e.g. "NVDA")
- "value": the numerical value stated (e.g. 145.50, -3.2, "upgraded")
- "unit": "$", "%", or "event"
- "source_sentence": the exact sentence the claim appears in

Return ONLY a JSON array. If no verifiable claims exist, return [].
Example:
[
  {{"claim_type": "percentage_change", "ticker": "NVDA", "value": -3.2, "unit": "%", "source_sentence": "NVDA dropped 3.2% today"}},
  {{"claim_type": "news_event", "ticker": "NVDA", "value": "TD Cowen upgraded", "unit": "event", "source_sentence": "Following TD Cowen's upgrade of NVDA..."}}
]
"""

CORRECTION_PROMPT_TEMPLATE = """IMPORTANT CORRECTIONS REQUIRED:
The previous content draft contained factual errors that must be fixed.

The following claims were INCORRECT:
{error_details}

Please regenerate the content with the CORRECT data above. Do NOT repeat the incorrect claims.
Ensure all numbers, percentages, and price figures match the verified data exactly.
"""
