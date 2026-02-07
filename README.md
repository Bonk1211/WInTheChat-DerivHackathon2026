# Intelligent Trading Analyst (WInTheChat)

> **"Precision in every trade. Intelligence in every decision."**

## 🚀 The Mission

**WInTheChat** is an institutional-grade AI trading assistant architected to bridge the information asymmetry gap between retail and professional traders. We address the **disconnected intelligence** problem: while execution platforms are abundant, actionable intelligence remains fragmented.

We synthesize **Real-time Market Data**, **Behavioral Analytics**, and **Automated Fact-Checking** into a unified, agentic experience. This isn't just a chatbot; it's a tireless, unbiased analyst that monitors market structure, cross-references news, and audits your psychological state.

---

## 🧠 The Core Problem

Retail traders operate under a "Triple Threat" disadvantage:
1.  **Information Asymmetry:** Breaking news is often priced in before a retail trader reads the headline.
2.  **Cognitive Bias:** Emotional decision-making (FOMO, revenge trading) erodes edges that technical analysis creates.
3.  **Verification Gap:** In an era of AI-generated content, verifying the veracity of "market-moving" news is computationally expensive for a human.

**Our Solution:** An **Agentic AI System** that doesn't just predict price, but *validates* causality. It explains market dynamics with cited sources, monitors your behavioral patterns, and helps you communicate sophisticated insights to your network.

---

## 🏗️ System Architecture

Our platform utilizes an event-driven microservices architecture, leveraging the **Model Context Protocol (MCP)** for standardized tool orchestration and **LangGraph** for cyclical, stateful agentic reasoning.

```mermaid
graph TD
    User[User / Trader] -->|Secure Auth| Frontend[Next.js Frontend]
    Frontend -->|REST / WebSocket| Gateway[FastAPI Backend]
    
    subgraph "Infrastructure & Persistence"
        Gateway -->|Auth & User Data| Supabase[Supabase Auth/DB]
    end

    Gateway -->|Orchestrates| Agent[LangGraph Agent]
    
    subgraph "Cognitive Engine (LangGraph)"
        Agent -->|State Management| Graph[StateGraph]
        Graph --> NodeA[Market Scanner]
        NodeA -->|Trigger| NodeB[News Correlation]
        NodeB -->|Context| NodeC[Fact Checker]
        NodeC -->|Validation| NodeD[Behavioral Coach]
        NodeD -->|Insight| NodeE[Response Generator]
    end
    
    subgraph "Tooling Layer (FastMCP)"
        Agent -->|MCP Protocol| MCPServer[FastMCP Server]
        MCPServer -->|Equities| AlphaVantage[Alpha Vantage API]
        MCPServer -->|Global News| Mediastack[Mediastack API]
        MCPServer -->|Crypto/Forex| Finnhub[Finnhub API]
        MCPServer -->|Historical Data| YFinance[Yahoo Finance]
    end
```

### Key Architectural Components

1.  **Orchestrator (FastAPI Backend)**: The central nervous system handling high-throughput requests. Features include:
    *   **JWT Authentication**: Secure user session management via Supabase.
    *   **WebSocket Streaming**: Real-time push notifications for market alerts.
    *   **Asynchronous Processing**: Python `asyncio` for non-blocking I/O operations.

2.  **Cognitive Engine (LangGraph)**: A sophisticated, cyclic agent workflow.
    *   **Fact Checker Node**: A dedicated step that cross-references hallucinations against live data sources. Uses **Tavily** to validate news claims (requiring 2+ sources) and Finnhub for real-time price verification.
    *   **News Correlation Node**: Filters noise to find the specific catalytic events driving price action.
    *   **Behavioral Coach**: Analyzes user-specific trading patterns to detect deviation from baseline performance (e.g., tilt detection).

3.  **Tooling Server (FastMCP)**: A modular implementation of the Model Context Protocol.
    *   **Safety First**: Tools are sandboxed and typed, preventing the LLM from executing arbitrary code.
    *   **Standardized Interfaces**: External APIs (Alpha Vantage, Finnhub) are abstracted into uniform tools.

4.  **Frontend (Next.js)**: A high-fidelity, responsive dashboard.
    *   **Server-Side Rendering (SSR)**: Optimized for SEO and initial load performance.
    *   **Real-time Citations**: AI responses include inline, clickable citations `[[1]]` linking directly to source material, fostering trust.

---

## 🛠️ Technology Stack

### Core AI & Logic
*   **LangGraph**: For constructing stateful, multi-actor agent applications.
*   **FastMCP**: For building scalable, type-safe MCP servers.
*   **Google Gemini 3 Pro**: The underlying Large Language Model for reasoning and synthesis.
*   **Tavily**: Specialized search API for AI agents to verify news claims

### Backend Infrastructure
*   **FastAPI**: High-performance, easy-to-learn, fast-to-code, ready-for-production web framework.
*   **UV**: An extremely fast Python package and project manager, written in Rust.
*   **Supabase**: The open source Firebase alternative. Provides Postgres, Authentication, and Realtime subscriptions.

### External Data Providers
*   **Mediastack & Alpha Vantage**: Real-time global news search.
*   **Tavily**: Specialized search API for AI agents to verify news claims.
*   **Yahoo Finance**: Historical data for pattern recognition.

### Frontend Experience
*   **Next.js**: The React framework for the web.
*   **TypeScript**: Statically typed JavaScript for robust application development.
*   **Tailwind CSS**: A utility-first CSS framework for rapid UI development.
*   **React Markdown & GFM**: For rendering rich text, tables, and citations in chat interfaces.

---

## ✨ Key Capabilities

### 1. 🛡️ Trust-First Analysis (Citations)
Unlike "black box" AI models, WInTheChat is transparent. Every claim about a price movement or news event is backed by a **cited source**. Our system parses tool outputs and appends a structured "References" section with clickable links, ensuring you can verify the data yourself.

### 2. 🕵️‍♂️ Smart Anomaly Detection
The system continuously monitors your watchlist for statistical anomalies (e.g., >2σ moves). It doesn't just alert you; it instigates a research workflow to answer "Why?" before you even open the app.

### 3. 🧘 Behavioral Nudges
"You typically lose 70% of trades taken after a 5% drawdown."
By analyzing your trade history stored in Supabase, the AI detects your specific psychological pitfalls and intervenes with personalized coaching.

### 4. ✍️ Automated "Analyst-in-a-Box"
Turn insights into influence. Usage triggers generation of content tailored for specific platforms:
*   **The Professional Brief (LinkedIn)**: Deep dive, structural analysis.
*   **The Rapid Update (X/Twitter)**: Concise, actionable, chart-focused.

---

## 🚀 Getting Started

### Prerequisites
*   Python 3.11+
*   Node.js 18+
*   Supabase
*   API Keys (Gemini, Alpha Vantage, Mediastack, Finnhub, Tavily etc)

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/johnnytan5/WInTheChat.git
    cd WInTheChat
    ```

2.  **Environment Setup:**
    Create a `.env` file in the root directory:
    ```bash
    cp .env.example .env
    # Populate your API keys in .env
    ```

3.  **Install Dependencies:**
    We leverage `make` for unified commands across the monorepo.
    ```bash
    # Installs frontend (npm) and backend (uv) dependencies
    make install
    ```

4.  **Launch Development Environment:**
    ```bash
    # Starts Backend, FastMCP Server, and Frontend concurrently
    make dev
    ```
    *   **Frontend**: http://localhost:3000
    *   **Backend API**: http://localhost:8000
    *   **FastMCP**: http://localhost:9000

---

## 👨‍💻 Team

- **Shawn Chee** 
- **Tan Hao Wen** 
- **Somendran Sunder**
- **Lim Zhe Yu**
- **Lim Jia Le**

---

*Built for the **Deriv AI Hackathon 2026***
