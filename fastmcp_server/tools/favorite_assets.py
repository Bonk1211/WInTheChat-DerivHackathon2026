"""Tools for managing user favorite assets."""

from typing import Literal
from datetime import datetime
from fastmcp_server.utils.supabase_client import get_supabase


async def get_favorite_assets(user_id: str) -> dict:
    """Fetch user's favorite assets with metadata.

    Args:
        user_id: The user's ID

    Returns:
        Dict with favorite_assets array and asset_metadata
    """
    try:
        sb = get_supabase()

        user_resp = sb.table("users").select("favorite_assets, asset_metadata").eq("id", user_id).single().execute()
        user = user_resp.data

        return {
            "user_id": user_id,
            "favorite_assets": user.get("favorite_assets", []) or [],
            "asset_metadata": user.get("asset_metadata", {}) or {},
        }
    except Exception as e:
        return {
            "user_id": user_id,
            "favorite_assets": [],
            "asset_metadata": {},
            "error": str(e),
        }


async def update_favorite_assets(
    user_id: str,
    action: Literal["add", "remove", "set"],
    ticker: str | list[str] = "",
    source: Literal["chat_mention", "trade", "manual"] = "manual"
) -> dict:
    """Update user's favorite assets.

    Args:
        user_id: The user's ID
        action: "add" to append, "remove" to delete, "set" to replace all
        ticker: Single ticker or list of tickers (for "add"/"remove"/"set")
        source: How the asset was added (chat_mention, trade, manual)

    Returns:
        Updated favorite_assets array and metadata
    """
    try:
        sb = get_supabase()

        # Fetch current data
        user_resp = sb.table("users").select("favorite_assets, asset_metadata").eq("id", user_id).single().execute()
        current_favorites = user_resp.data.get("favorite_assets", []) or []
        current_metadata = user_resp.data.get("asset_metadata", {}) or {}

        # Normalize ticker to list
        tickers = [ticker] if isinstance(ticker, str) else ticker
        tickers = [t.upper().strip() for t in tickers if t]  # Uppercase and filter empty

        # Perform action
        new_favorites = current_favorites.copy()
        new_metadata = current_metadata.copy()
        timestamp = datetime.utcnow().isoformat()

        if action == "add":
            for t in tickers:
                if t not in new_favorites:
                    new_favorites.append(t)
                    new_metadata[t] = {
                        "source": source,
                        "added_at": timestamp,
                        "mentions": 0,
                        "trades": 0,
                    }
                else:
                    # Update existing metadata
                    if source == "chat_mention":
                        new_metadata[t]["mentions"] = new_metadata[t].get("mentions", 0) + 1
                    elif source == "trade":
                        new_metadata[t]["trades"] = new_metadata[t].get("trades", 0) + 1

        elif action == "remove":
            for t in tickers:
                if t in new_favorites:
                    new_favorites.remove(t)
                if t in new_metadata:
                    del new_metadata[t]

        elif action == "set":
            new_favorites = tickers
            # Keep existing metadata for tickers that remain
            new_metadata = {
                t: new_metadata.get(t, {
                    "source": source,
                    "added_at": timestamp,
                    "mentions": 0,
                    "trades": 0,
                })
                for t in tickers
            }

        # Update database
        sb.table("users").update({
            "favorite_assets": new_favorites,
            "asset_metadata": new_metadata,
        }).eq("id", user_id).execute()

        return {
            "user_id": user_id,
            "action": action,
            "favorite_assets": new_favorites,
            "asset_metadata": new_metadata,
            "success": True,
        }

    except Exception as e:
        return {
            "user_id": user_id,
            "action": action,
            "success": False,
            "error": str(e),
        }
