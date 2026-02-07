"""Node A: Anomaly Detection - Fetches price data and checks for Z-score anomalies."""

from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.mcp_client import call_mcp_tool


async def anomaly_detection(state: AnalysisState) -> dict:
    """Fetch price data and detect anomalies using Z-score analysis."""
    ticker = state["ticker"]

    # Check if this is a manually triggered event (for hackathon demo)
    # In production, you'd remove this and rely purely on MCP data
    force_anomaly = state.get("force_anomaly", False)

    try:
        price_data = await call_mcp_tool("get_price_data", {
            "ticker": ticker,
            "timeframe": "5d",
        })

        is_anomaly = price_data.get("anomaly", {}).get("is_anomaly", False)

        # Override: if manually triggered, always treat as anomaly for demo purposes
        if force_anomaly:
            is_anomaly = True
        
        # Override price data if manually provided
        manual_change_pct = state.get("manual_change_pct")
        if manual_change_pct is not None:
            price_data["change_pct"] = manual_change_pct

        # Broadcast event if callback available
        callback = state.get("event_callback")
        if callback:
            await callback({
                "event_type": "node_complete",
                "node": "anomaly_detection",
                "data": {
                    "ticker": ticker,
                    "is_anomaly": is_anomaly,
                    "zscore": price_data.get("anomaly", {}).get("zscore", 0),
                    "change_pct": price_data.get("change_pct", 0),
                    "latest_price": price_data.get("latest_price", 0),
                },
            })

        return {
            "price_data": price_data,
            "is_anomaly": is_anomaly,
            "should_continue": is_anomaly,
        }
    except Exception as e:
        return {
            "error": f"Anomaly detection failed: {str(e)}",
            "should_continue": False,
        }
