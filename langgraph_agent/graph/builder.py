"""LangGraph workflow builder - 5-node analysis pipeline with fact-checking loop."""

from langgraph.graph import StateGraph, END
from langgraph_agent.graph.state import AnalysisState
from langgraph_agent.graph.nodes.anomaly_detection import anomaly_detection
from langgraph_agent.graph.nodes.news_correlation import news_correlation
from langgraph_agent.graph.nodes.behavioral_coaching import behavioral_coaching
from langgraph_agent.graph.nodes.content_generator import content_generator
from langgraph_agent.graph.nodes.fact_checker import fact_checker


def should_continue(state: AnalysisState) -> str:
    """Route: continue pipeline if anomaly detected, otherwise end."""
    if state.get("should_continue", False):
        return "continue"
    return "end"


def should_continue_after_check(state: AnalysisState) -> str:
    """Route after fact-checking: end if verified, retry or escalate if not.

    - is_verified=True  -> "end" (all claims passed, send to user)
    - retry_count > 2   -> "human_intervention" (safety cutoff after 3 total attempts)
    - otherwise         -> "content_generator" (loop back to fix facts)
    """
    if state.get("is_verified", False):
        return "end"
    elif state.get("retry_count", 0) > 2:
        return "human_intervention"
    else:
        return "content_generator"


def build_analysis_graph():
    """Build and compile the 5-node analysis pipeline with fact-checking.

    Pipeline:
        START -> Node A (Anomaly Detection)
                   |-- anomaly? --> Node B (News Correlation)
                   |-- no anomaly --> END
                 Node B -> Node C (Behavioral Coaching)
                 Node C -> Node D (Content Generator)
                 Node D -> Node E (Fact-Checker)
                   |-- verified? --> END
                   |-- retry_count > 3 --> END (flagged for human review)
                   |-- not verified --> Node D (loop back to regenerate)
    """
    graph = StateGraph(AnalysisState)

    # Add nodes
    graph.add_node("anomaly_detection", anomaly_detection)
    graph.add_node("news_correlation", news_correlation)
    graph.add_node("behavioral_coaching", behavioral_coaching)
    graph.add_node("content_generator", content_generator)
    graph.add_node("fact_checker", fact_checker)

    # Set entry point
    graph.set_entry_point("anomaly_detection")

    # Conditional edge: anomaly detected -> continue, else -> end
    graph.add_conditional_edges(
        "anomaly_detection",
        should_continue,
        {"continue": "news_correlation", "end": END},
    )

    # Sequential edges: B -> C -> D -> E
    graph.add_edge("news_correlation", "behavioral_coaching")
    graph.add_edge("behavioral_coaching", "content_generator")
    graph.add_edge("content_generator", "fact_checker")

    # Conditional edge after fact-checking: verified -> END, else -> retry or escalate
    graph.add_conditional_edges(
        "fact_checker",
        should_continue_after_check,
        {
            "end": END,
            "content_generator": "content_generator",
            "human_intervention": END,  # Ends with is_verified=False flag for review
        },
    )

    return graph.compile()


# Pre-compiled graph instance
analysis_graph = build_analysis_graph()
