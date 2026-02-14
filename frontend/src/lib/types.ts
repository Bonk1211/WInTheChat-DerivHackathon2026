// Shared TypeScript interfaces

export interface User {
  id: string;
  name: string;
  email: string;
  balance: number;
}

export interface Trade {
  id: string;
  user_id: string;
  ticker: string;
  action: "buy" | "sell";
  amount: number;
  entry_price: number;
  exit_price?: number;
  pnl?: number;
  emotional_tag?: "revenge_trade" | "panic_sell" | "fomo_buy" | "disciplined";
  news_context?: string;
  created_at: string;
}

export interface PricePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface AnomalyResult {
  zscore: number;
  mean: number;
  std: number;
  is_anomaly: boolean;
}

export interface PriceData {
  ticker: string;
  timeframe: string;
  prices: PricePoint[];
  anomaly: AnomalyResult;
  latest_price: number;
  change_pct: number;
}

export interface NewsArticle {
  article_id: string;
  title: string;
  source: string;
  published_at: string;
  sentiment: "positive" | "negative" | "neutral";
  ai_summary: string;
  category: string;
}

export interface CorrelationResult {
  correlation_score: number;
  strength: "Strong" | "Moderate" | "Weak";
  temporal_score: number;
  relevance_score: number;
  magnitude_score: number;
  justification: string;
}

export interface ContentDraft {
  id: string;
  ticker: string;
  event_summary: string;
  correlation_score: number;
  correlation_justification: string;
  platform: "x" | "linkedin";
  persona: "calm_analyst" | "data_nerd" | "trading_coach";
  content: string;
  status: "pending" | "approved" | "declined";
  analysis_context?: Record<string, unknown>;
  created_at: string;
}

export interface BehavioralMetrics {
  avg_loss_after_news_event: number;
  revenge_trade_probability: number;
  panic_sell_threshold: number;
  drawdown_threshold: number;
}

export interface WSEvent {
  task_id: string;
  event_type: "node_complete" | "coaching_warning" | "content_ready" | "analysis_started" | "analysis_complete" | "error";
  node?: string;
  data: Record<string, unknown>;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface ValidationLog {
  claim: {
    claim_type: string;
    value: string | number;
    ticker?: string;
    source_sentence?: string;
  };
  passed: boolean;
  source: string;
  actual_value?: number;
  discrepancy?: number;
  sources_found?: number;
  source_urls?: string[];
}

export interface NewsEvent {
  id: string;
  ticker: string;
  headline: string;
  summary: string;
  correlation_score: number;
  correlation_strength: string;
  change_pct: number;
  timeframe?: string;
  event_type?: string;
  timestamp: string;
  sentiment: string;
  coaching_snippet?: string;
  is_verified?: boolean;
  retry_count?: number;
  validation_logs?: ValidationLog[];
}

export interface Chapter {
  label: string;
  estimated_pct: number;
}

export interface PodcastNewsArticle {
  headline: string;
  source: string;
  summary: string;
  datetime: number;
  url: string;
  ticker: string;
  type: string;
}

export interface PodcastData {
  id: string;
  script: string;
  date: string;
  event_count: number;
  duration_estimate: string;
  tickers: string[];
  news_data: PodcastNewsArticle[];
  key_takeaways: string[];
  chapters: Chapter[];
  cached: boolean;
}

export interface PodcastProgress {
  step: string;
  pct: number;
  result?: PodcastData;
  error?: string;
}
