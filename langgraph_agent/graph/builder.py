"""LangGraph workflow builder - 4-node analysis pipeline."""

from langgraph.graph import StateGraph, END
from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.nodes.anomaly_detection import anomaly_detection
from langgraph_agent.graph.nodes.news_correlation import news_correlation
from langgraph_agent.graph.nodes.behavioral_coaching import behavioral_coaching
from langgraph_agent.graph.nodes.content_generator import content_generator


def should_continue(state: AnalysisState) -> str:
    """Route: continue pipeline if anomaly detected, otherwise end."""
    if state.get("should_continue", False):
        return "continue"
    return "end"


def build_analysis_graph():
    """Build and compile the 4-node analysis pipeline.

    Pipeline:
        START -> Node A (Anomaly Detection)
                   |-- anomaly? --> Node B (News Correlation)
                   |-- no anomaly --> END
                 Node B -> Node C (Behavioral Coaching)
                 Node C -> Node D (Content Generator)
                 Node D -> END
    """
    graph = StateGraph(AnalysisState)

    # Add nodes
    graph.add_node("anomaly_detection", anomaly_detection)
    graph.add_node("news_correlation", news_correlation)
    graph.add_node("behavioral_coaching", behavioral_coaching)
    graph.add_node("content_generator", content_generator)

    # Set entry point
    graph.set_entry_point("anomaly_detection")

    # Conditional edge: anomaly detected -> continue, else -> end
    graph.add_conditional_edges(
        "anomaly_detection",
        should_continue,
        {"continue": "news_correlation", "end": END},
    )

    # Sequential edges: B -> C -> D -> END
    graph.add_edge("news_correlation", "behavioral_coaching")
    graph.add_edge("behavioral_coaching", "content_generator")
    graph.add_edge("content_generator", END)

    return graph.compile()


# Pre-compiled graph instance
analysis_graph = build_analysis_graph()
