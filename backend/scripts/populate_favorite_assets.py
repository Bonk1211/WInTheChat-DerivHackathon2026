"""Populate favorite_assets for all users based on their trade history."""

import asyncio
from datetime import datetime
from collections import Counter
from backend.app.services.supabase_client import get_supabase


async def populate_favorite_assets():
    """Populate favorite_assets for all users from their trade history."""
    sb = get_supabase()

    print("Fetching all users...")
    users_resp = sb.table("users").select("id, name, email").execute()
    users = users_resp.data or []

    print(f"Found {len(users)} users\n")

    for user in users:
        user_id = user["id"]
        user_name = user["name"]

        print(f"Processing {user_name} ({user_id})...")

        # Fetch all trades for this user
        trades_resp = sb.table("trade_history").select("ticker, action").eq("user_id", user_id).execute()
        trades = trades_resp.data or []

        if not trades:
            print(f"  No trades found, skipping.\n")
            continue

        # Count trades per ticker
        ticker_counts = Counter([trade["ticker"] for trade in trades])
        tickers = list(ticker_counts.keys())

        print(f"  Found {len(trades)} trades across {len(tickers)} tickers: {', '.join(tickers)}")

        # Build asset_metadata
        timestamp = datetime.utcnow().isoformat()
        asset_metadata = {}

        for ticker, trade_count in ticker_counts.items():
            asset_metadata[ticker] = {
                "source": "trade",
                "added_at": timestamp,
                "mentions": 0,
                "trades": trade_count,
            }

        # Update user record
        try:
            sb.table("users").update({
                "favorite_assets": tickers,
                "asset_metadata": asset_metadata,
            }).eq("id", user_id).execute()

            print(f"  ✓ Updated favorite_assets: {tickers}")
            print(f"  ✓ Asset metadata: {asset_metadata}\n")
        except Exception as e:
            print(f"  ✗ Error updating user: {str(e)}\n")

    print("Done! All users updated.")


if __name__ == "__main__":
    asyncio.run(populate_favorite_assets())
