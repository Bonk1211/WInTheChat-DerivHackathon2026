"""Seed Supabase with demo data for hackathon presentation."""

import os
import sys
from dotenv import load_dotenv

load_dotenv()

from supabase import create_client


def seed():
    url = os.getenv("SUPABASE_URL", "")
    key = os.getenv("SUPABASE_KEY", "")

    if not url or not key:
        print("ERROR: SUPABASE_URL and SUPABASE_KEY must be set in .env")
        sys.exit(1)

    sb = create_client(url, key)
    print("Connected to Supabase")

    # 1. Create demo user
    print("Seeding users...")
    user_resp = sb.table("users").upsert({
        "id": "demo-user",
        "name": "Demo Trader",
        "email": "demo@winthechat.ai",
        "balance": 8450.00,
    }).execute()
    print(f"  Created user: {user_resp.data}")

    # 2. Seed behavioral metrics
    print("Seeding behavioral metrics...")
    metrics_resp = sb.table("behavioral_metrics").upsert({
        "user_id": "demo-user",
        "avg_loss_after_news_event": -320.50,
        "revenge_trade_probability": 0.70,
        "panic_sell_threshold": 0.85,
        "drawdown_threshold": 0.15,
    }).execute()
    print(f"  Created metrics: {metrics_resp.data}")

    # 3. Seed trade history (15-20 trades with mix of emotional tags)
    print("Seeding trade history...")
    trades = [
        {"user_id": "demo-user", "ticker": "NVDA", "action": "buy", "amount": 2500.00, "entry_price": 148.50, "exit_price": 142.50, "pnl": -480.00, "emotional_tag": "fomo_buy", "news_context": "Bought after seeing AI hype on Twitter"},
        {"user_id": "demo-user", "ticker": "NVDA", "action": "sell", "amount": 2020.00, "entry_price": 142.50, "exit_price": 120.30, "pnl": -180.00, "emotional_tag": "panic_sell", "news_context": "Sold during DeepSeek selloff"},
        {"user_id": "demo-user", "ticker": "TSLA", "action": "buy", "amount": 1800.00, "entry_price": 245.00, "exit_price": 232.00, "pnl": -290.00, "emotional_tag": "revenge_trade", "news_context": "Tried to recover NVDA losses"},
        {"user_id": "demo-user", "ticker": "AAPL", "action": "buy", "amount": 3000.00, "entry_price": 223.80, "exit_price": 226.50, "pnl": 150.00, "emotional_tag": "disciplined", "news_context": "Planned entry after earnings"},
        {"user_id": "demo-user", "ticker": "NVDA", "action": "buy", "amount": 2200.00, "entry_price": 142.50, "exit_price": 129.80, "pnl": -350.00, "emotional_tag": "fomo_buy", "news_context": "Re-entered after bounce"},
        {"user_id": "demo-user", "ticker": "MSFT", "action": "sell", "amount": 1500.00, "entry_price": 415.00, "exit_price": 422.00, "pnl": 220.00, "emotional_tag": "disciplined", "news_context": "Took profit at target"},
        {"user_id": "demo-user", "ticker": "TSLA", "action": "buy", "amount": 2000.00, "entry_price": 232.00, "exit_price": 218.00, "pnl": -520.00, "emotional_tag": "revenge_trade", "news_context": "Doubled down after TSLA loss"},
        {"user_id": "demo-user", "ticker": "NVDA", "action": "sell", "amount": 1850.00, "entry_price": 129.80, "exit_price": 124.80, "pnl": -110.00, "emotional_tag": "panic_sell", "news_context": "Sold on rumor of export restrictions"},
        {"user_id": "demo-user", "ticker": "GOOGL", "action": "buy", "amount": 2800.00, "entry_price": 178.50, "exit_price": 185.00, "pnl": 380.00, "emotional_tag": "disciplined", "news_context": "Bought on Gemini launch dip"},
        {"user_id": "demo-user", "ticker": "NVDA", "action": "buy", "amount": 3500.00, "entry_price": 149.00, "exit_price": 135.50, "pnl": -620.00, "emotional_tag": "fomo_buy", "news_context": "Bought top before earnings"},
        {"user_id": "demo-user", "ticker": "META", "action": "buy", "amount": 1200.00, "entry_price": 585.00, "exit_price": 598.00, "pnl": 85.00, "emotional_tag": "disciplined", "news_context": "Bought after Llama launch"},
        {"user_id": "demo-user", "ticker": "AMZN", "action": "sell", "amount": 900.00, "entry_price": 198.00, "exit_price": 192.00, "pnl": -45.00, "emotional_tag": "panic_sell", "news_context": "Sold on AWS slowdown fears"},
        {"user_id": "demo-user", "ticker": "TSLA", "action": "sell", "amount": 1600.00, "entry_price": 218.00, "exit_price": 225.00, "pnl": 120.00, "emotional_tag": "disciplined", "news_context": "Cut position after analysis"},
        {"user_id": "demo-user", "ticker": "NVDA", "action": "buy", "amount": 4000.00, "entry_price": 120.30, "exit_price": 127.50, "pnl": 240.00, "emotional_tag": "disciplined", "news_context": "Bought the dip with stop-loss"},
        {"user_id": "demo-user", "ticker": "MSFT", "action": "buy", "amount": 2100.00, "entry_price": 422.00, "exit_price": 418.00, "pnl": -75.00, "emotional_tag": "fomo_buy", "news_context": "Chased after Copilot announcement"},
        {"user_id": "demo-user", "ticker": "AAPL", "action": "sell", "amount": 1000.00, "entry_price": 226.50, "exit_price": 224.00, "pnl": -40.00, "emotional_tag": "panic_sell", "news_context": "Sold on China tariff headlines"},
        {"user_id": "demo-user", "ticker": "GOOGL", "action": "sell", "amount": 3200.00, "entry_price": 185.00, "exit_price": 190.00, "pnl": 280.00, "emotional_tag": "disciplined", "news_context": "Profit target reached"},
    ]

    for trade in trades:
        resp = sb.table("trade_history").insert(trade).execute()
        print(f"  Trade: {trade['ticker']} {trade['action']} ${trade['amount']} | PnL: ${trade['pnl']} | {trade['emotional_tag']}")

    print(f"\nSeeded {len(trades)} trades")

    # 4. Seed some content drafts
    print("Seeding content drafts...")
    content_drafts = [
        {
            "ticker": "NVDA",
            "event_summary": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
            "correlation_score": 0.87,
            "correlation_justification": "DeepSeek's release of a competitive AI model trained at $5.6M vs $100M+ for GPT-4 directly challenged the GPU demand narrative driving NVIDIA's valuation.",
            "platform": "x",
            "persona": "buffett",
            "content": "When the tide goes out, you see who's been swimming naked. NVIDIA's 18% drop reminds us that paying 60x earnings for any company assumes perfection. DeepSeek just proved the moat isn't as wide as Wall Street thought. $NVDA",
            "status": "pending",
            "analysis_context": {"price_change": -18.42, "zscore": -2.85},
        },
        {
            "ticker": "NVDA",
            "event_summary": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
            "correlation_score": 0.87,
            "correlation_justification": "DeepSeek's release of a competitive AI model trained at $5.6M vs $100M+ for GPT-4 directly challenged the GPU demand narrative driving NVIDIA's valuation.",
            "platform": "x",
            "persona": "trump",
            "content": "NVIDIA just took a MASSIVE hit - down 18%! Everyone said AI stocks were a sure thing. I told you these tech stocks were OVERPRICED! China's DeepSeek just showed you don't need EXPENSIVE chips. SMART money saw this coming! $NVDA",
            "status": "pending",
            "analysis_context": {"price_change": -18.42, "zscore": -2.85},
        },
        {
            "ticker": "NVDA",
            "event_summary": "DeepSeek's New AI Model Threatens NVIDIA's GPU Dominance",
            "correlation_score": 0.87,
            "correlation_justification": "DeepSeek's release of a competitive AI model trained at $5.6M vs $100M+ for GPT-4 directly challenged the GPU demand narrative driving NVIDIA's valuation.",
            "platform": "linkedin",
            "persona": "burry",
            "content": "2000: \"You need massive server farms\"\n2008: \"You need complex derivatives\"\n2025: \"You need $100M in GPU training\"\n\nDeepSeek just proved otherwise. $5.6M. History doesn't repeat but it rhymes. The capex bubble has a pin. $NVDA -18%.",
            "status": "pending",
            "analysis_context": {"price_change": -18.42, "zscore": -2.85},
        },
    ]

    for draft in content_drafts:
        resp = sb.table("content_drafts").insert(draft).execute()
        print(f"  Draft: {draft['platform']}/{draft['persona']} - {draft['ticker']}")

    print(f"\nSeeded {len(content_drafts)} content drafts")
    print("\nDone! Demo data is ready.")


if __name__ == "__main__":
    seed()
