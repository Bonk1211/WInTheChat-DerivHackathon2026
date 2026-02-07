# Intelligent Trading Analyst (WInTheChat)

> **"The market just dropped 5% - do you know why, or are you just panicking?"**

## 🚀 The Mission

**WInTheChat** is an AI-powered trading analyst designed to bridge the gap between professional institutional tools and the retail trader's experience. We solve the core problem of **disconnected intelligence**: trading platforms provide execution, but they don't provide the *why*, the *how*, or the *what next*.

We combine **Real-time Market Intelligence**, **Behavioral Coaching**, and **Automated Content Generation** into a single, cohesive experience.

---

## 🧠 The Problem & Opportunity

Retail traders face a "triple threat":
1.  **Information Overload:** "I see the move, but I don't know the cause until it's too late."
2.  **Behavioral Blindspots:** "I didn't realize I was revenge trading until I lost 50% of my account."
3.  **Isolation:** "I want to share insights, but I don't have the time to write professional analysis."

**Our Solution:** An AI agent that doesn't just predict price (which is often a fool's errand), but *explains* market dynamics, *monitors* your trading behavior for emotional patterns, and *helps* you communicate with your network.

---

## 🏗️ System Architecture

Our architecture is built on a modern, event-driven microservices pattern, leveraging the **Model Context Protocol (MCP)** for tool interoperability and **LangGraph** for sophisticated agentic reasoning.

```mermaid
graph TD
    User[User / Trader] -->|Interacts| Frontend[Next.js Frontend]
    Frontend -->|API Requests| Backend[FastAPI Gateway]
    Frontend -->|WebSocket| Backend
    
    Backend -->|Orchestrates| Agent[LangGraph Agent]
    
    subgraph "Agentic Core"
        Agent -->|State Management| Graph[StateGraph]
        Graph --> NodeA[Anomaly Detection]
        NodeA -->|Trigger| NodeB[News Correlation]
        NodeB -->|Context| NodeC[Behavioral Coaching]
        NodeC -->|Insight| NodeD[Content Generator]
    end
    
    subgraph "Tooling Layer (FastMCP)"
        Agent -->|MCP Protocol| MCPServer[FastMCP Server]
        MCPServer -->|Stock Data| AlphaVantage[Alpha Vantage API]
        MCPServer -->|News| Mediastack[Mediastack API]
        MCPServer -->|Crypto| Finnhub[Finnhub API]
        MCPServer -->|History| YFinance[Yahoo Finance]
    end
    
    subgraph "Data & State"
        Backend -->|Persist| Supabase[Supabase DB]
        Agent -->|User Patterns| Supabase
    end
```

### Key Components

1.  **Orchestrator (FastAPI Backend)**: The central nervous system. Handles WebSocket connections for real-time updates, user management via Supabase, and routes requests to the AI agent.
2.  **Cognitive Engine (LangGraph Agent)**: A stateful, multi-step reasoning machine.
    *   **Anomaly Detection Node**:  Scans for statistically significant price deviations.
    *   **News Correlation Node**: Fetches and filters real-time news to explain *why* the anomaly happened.
    *   **Behavioral Coaching Node**:  Analyzes the trader's recent history to check for emotional biases (e.g., revenge trading, euphoria).
    *   **Content Generator Node**: Synthesizes the analysis into platform-specific social posts (LinkedIn/X).
3.  **Tooling Server (FastMCP)**: A dedicated server implementing the Model Context Protocol. It abstracts external APIs (Alpha Vantage, Finnhub, etc.) into standardised tools that the LLM can call safely.
4.  **Frontend (Next.js)**: A high-performance, responsive UI built with Tailwind CSS. Visualizes market data, displays AI insights, and allows for seamless social sharing.

---

## 🛠️ Tech Stack

### Core AI & Logic
*   **LangGraph**: For building cyclical, stateful agent workflows.
*   **FastMCP**: To create a modular, scalable tool server.
*   **Google GenAI**: The underlying LLM for reasoning and generation.

### Backend Infrastructure
*   **FastAPI**: High-performance Python web framework.
*   **Uvicorn**: ASGI server for asynchronous request handling.
*   **Supabase**:  PostgreSQL database for user data and pattern storage.
*   **WebSockets**: For real-time "push" of market alerts.

### Frontend Experience
*   **Next.js**:  React framework with App Router for server-side rendering.
*   **TypeScript**: For type-safe, maintainable code.
*   **Tailwind CSS**: Utility-first styling for a bespoke, premium design.
*   **Recharts**:  For interactive financial charting.
*   **Lucide React**:  Beautiful, consistent iconography.

### External Data Providers
*   **Alpha Vantage**: Stock market data and sentiment.
*   **Finnhub**: Crypto data and alternative metrics.
*   **Mediastack**: Real-time global news search.
*   **Yahoo Finance**: Historical data for pattern recognition.

---

## ✨ Key Features

### 1. 🕵️‍♂️ Smart Anomaly Detection
The system constantly monitors your watchlist. When a price moves beyond a standard deviation threshold, it triggers the analysis pipeline—automatically answering "Why is this moving?"

### 2. 📰 Contextual News Correlation
We don't just dump headlines. The AI reads thousands of news items, filters for relevance, and correlates them with the specific price action, giving you the *signal* amidst the *noise*.

### 3. 🧘 Behavioral Nudges
"You typically lose 70% of trades taken after a 5% drawdown."
The AI detects your specific trading patterns and intervenes *before* you make a mistake, acting as a calm, rational coach.

### 4. ✍️ Automated Analyst Personas
Turn insights into influence. usage triggers generation of:
*   **The Professional Brief (LinkedIn)**: Deep dive, structural analysis.
*   **The Rapid Update (X/Twitter)**: Concise, actionable, chart-focused.

---

## 🚀 Getting Started

### Prerequisites
*   Python 3.11+
*   Node.js 18+
*   Supabase Account
*   External API Keys (OpenAI, Alpha Vantage, etc.)

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/johnnytan5/WInTheChat.git
    cd WInTheChat
    ```

2.  **Set up the Environment:**
    Create a `.env` file in the root directory and populate it with your keys:
    ```bash
    OPENAI_API_KEY=sk-...
    SUPABASE_URL=...
    SUPABASE_KEY=...
    ALPHA_VANTAGE_KEY=...
    # ... (see .env.example)
    ```

3.  **Install Application Dependencies:**
    We use `make` for convenience.
    ```bash
    # Install backend, server, and agent dependencies
    make install
    ```

4.  **Run the System:**
    ```bash
    # Starts Backend, FastMCP Server, and Frontend concurrently
    make run
    ```

---

## 👨‍💻 Team

- Chee Yao Sern Shawn
- Tan Hao Wen
- Somendran Sunder
- Lim Zhe Yu
- Lim Jia Le

---

*Built for the Deriv AI Hackathon 2026*
