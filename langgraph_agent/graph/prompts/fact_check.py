"""Prompts for the Fact-Checker node (Node E)."""

CLAIM_EXTRACTION_PROMPT = """You are a financial fact-checker. The content below is structured into sections. Extract every verifiable claim, tagging each with its source section.

Content to analyze:
{posts_text}

RULES:
- **Section "price_action"**: Extract price and percentage claims. These are highest priority for verification.
- **Section "news_correlation"**: Extract news event claims (e.g. earnings beats, company announcements, competitor actions).
- **Section "coaching"**: DO NOT extract claims from coaching/advice sections. Coaching advice is personalized and opinion-based (e.g. "avoid revenge trading", "wait 48 hours") -- these are NOT verifiable facts.

For EACH verifiable claim, extract:
- "section": one of "price_action", "news_correlation" (NEVER "coaching")
- "claim_type": one of "price", "percentage_change", "market_cap", "target_price", "earnings", "news_event"
- "ticker": the stock ticker involved (e.g. "NVDA")
- "value": the numerical value stated (e.g. 145.50, -3.2, "upgraded")
- "unit": "$", "%", or "event"
- "source_sentence": the exact sentence the claim appears in

Return ONLY a JSON array. If no verifiable claims exist, return [].
Example:
[
  {{"section": "price_action", "claim_type": "percentage_change", "ticker": "NVDA", "value": -3.2, "unit": "%", "source_sentence": "NVDA dropped 3.2% today"}},
  {{"section": "news_correlation", "claim_type": "news_event", "ticker": "NVDA", "value": "TD Cowen upgraded", "unit": "event", "source_sentence": "Following TD Cowen's upgrade of NVDA..."}}
]
"""

CORRECTION_PROMPT_TEMPLATE = """IMPORTANT CORRECTIONS REQUIRED:
The previous content draft contained factual errors that must be fixed.

The following claims were INCORRECT:
{error_details}

Please regenerate the content with the CORRECT data above. Do NOT repeat the incorrect claims.
Ensure all numbers, percentages, and price figures match the verified data exactly.
Only fix the sections mentioned above — leave other sections unchanged.
"""
