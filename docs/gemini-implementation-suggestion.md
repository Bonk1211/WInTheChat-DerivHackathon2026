This master plan is designed for an LLM Coding Agent (such as Claude, GPT-4o, or a dedicated software engineer agent) to implement the "Intelligent Trading Analyst" system for the Deriv AI Hackathon.

1. System Architecture
The system follows a decoupled "Brain-Hands-Face" architecture.

Face (Next.js): React-based frontend with two distinct portal routes.

Gateway (FastAPI): Handles Auth, WebSockets for real-time updates, and triggers for LangGraph.

Hands (FastMCP): A tool server that manages the "dirty work" of calling external APIs and querying Supabase.

Brain (LangGraph): A stateful workflow engine that orchestrates analysis and decides when to alert the user or the manager.

2. Database Schema (Supabase)
To support Behavioral Awareness, the coding agent must set up these tables:

users: Profile info and current balance.

trade_history: Past trades, entry/exit prices, and emotional_tag (e.g., "revenge_trade", "panic_sell").

behavioral_metrics: Aggregated data like avg_loss_after_news_event or drawdown_threshold_triggering_emotions.

content_drafts: Stores generated social media posts, status (Pending/Approved), and the analysis context.

3. FastMCP: The Tool Layer
The coding agent should implement a FastMCP server to expose the following tools to LangGraph:

get_price_data(ticker, timeframe): Uses yfinance or Polygon.io to fetch OHLC data and calculate Z-scores for surge detection.

get_news_context(ticker, hours_back): Fetches news from NewsData.io or Mediastack.

query_user_patterns(user_id): Fetches the last 10 "bad trades" from Supabase to check for behavioral trends.

verify_correlation(price_event, news_event): (The "Justifier") Compares timestamps.

Logic: if abs(news_time - price_drop_time) < 120 mins AND sentiment == "Negative": correlation = High.

Recommended Tool Structure: The "Two-Step" Pattern
You should avoid a single "Get News" tool. Instead, expose these two distinct tools to your LangGraph agent:

Tool 1: search_market_moving_news(ticker, timeframe)

Purpose: Fetches metadata only (Title, ID, Sentiment Score, AI Summary).

Why: NewsData.io provides a pre-calculated sentiment field and an ai_summary in their API response. This allows your agent to perform the Correlation Justification (Step 3.0 in your plan) without ever reading the full article body.

Efficiency: Titles and 1-sentence summaries are enough for the agent to decide if a story is a "Strong Correlation" or just noise.

Tool 2: fetch_article_deep_dive(article_id)

Purpose: Retrieves the full content for a specific news item.

Why: Your agent should only call this tool when the Social Media Manager POV is triggered. To write a post in the style of "Michael Burry" or "Warren Buffett," the agent needs the specific nuances found in the full text, not just the headline.


4. LangGraph Workflow: The Analysis Pipeline
The core logic resides in a state graph. The coding agent should build nodes for:

Node A: Anomaly Detection (The Trigger)
Input: Live price stream or manual endpoint trigger.

Action: Detects if price move > 2 standard deviations. If yes, transition to Node B.

Node B: Contextual News Correlation
Action: Calls news tools. Performs the Relevance Scoring.

Requirement: It must justify the move. Example: "NVDA dropped 4% at 10:15 AM; US Trade Dept announced chip export bans at 10:05 AM. Correlation: Strong."

Node C: Behavioral "Coaching" Reflection
Action: Cross-references the event with query_user_patterns.

Prompt Logic: "User [ID] has a 70% probability of revenge trading when a 'Macro/Trade' news event causes a >3% drop. Prepare 'Calm Analyst' warning."

Node D: Persona Content Generator
Styles: Michael Burry (Doom/Hyper-Technical), Warren Buffett (Patient/Value-Driven), Donald Trump (Hyperbolic/Bullish).

Action: Generates X/LinkedIn drafts and saves them to content_drafts.

5. Frontend Specification (Next.js)
Route: /portal/user
Terminal Component: A sleek dark-mode UI with "Buy/Sell" buttons.

Coaching Sidebar: A chat window that interrupts the user if they try to trade during a high-risk behavioral window.

Newsletter Tab: A personalized feed: "The Fed just spoke. Last time this happened, you lost $200. Here is why this time is different/same."

Route: /portal/manager
Event Feed: A list of detected price surges and their "Justified Causes."

Social Content Queue: Cards showing generated posts.

Features: Buttons for "Approve to X," "Edit Draft," and "Change Style (to Michael Burry)."

Reprompt Box: "Make it sound more aggressive" or "Focus on the inflation data."

6. Implementation Roadmap for Coding Agent
Phase 1: Setup FastAPI + FastMCP. Connect yfinance and NewsData.io.

Phase 2: Define Supabase schema and mock user behavioral data (e.g., "User loses money 80% of the time after a 2 PM price drop").

Phase 3: Build the LangGraph workflow. Specifically, code the Correlation Justifier tool.

Phase 4: Create the content generation node with the specific persona prompts.

Phase 5: Build Next.js UI with two layouts. Integrate WebSockets for the "Manual Trigger" updates.

7. Core Prompting Logic for "Strong Correlation"
The agent's "Correlation Verification" tool should use a prompt like this:

"Analyze the proximity of Event A (Price Action: [X]) and Event B (News Headline: [Y]).

Is the news directly related to the ticker?

Does the sentiment (Positive/Negative) explain the price direction?

Is the news magnitude (Major/Minor) proportional to the price move? Return a 'Correlation Score' (0-1) and a 'Justification String'."

The video below explains the core concepts of the Model Context Protocol (MCP) and how it enables LLM agents to use tools like the ones required for your trading analyst stack.



