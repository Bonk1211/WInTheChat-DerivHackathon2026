-- Add daily_podcasts table for storing generated podcast summaries
-- Migration: add_daily_podcasts
-- Created: 2026-02-12

CREATE TABLE IF NOT EXISTS daily_podcasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    podcast_date DATE NOT NULL DEFAULT CURRENT_DATE,
    script TEXT NOT NULL,
    tickers TEXT[] NOT NULL DEFAULT '{}',
    voice TEXT NOT NULL DEFAULT 'Kore',
    news_data JSONB DEFAULT '[]',
    event_count INTEGER NOT NULL DEFAULT 0,
    duration_estimate TEXT,
    audio_base64 TEXT,
    key_takeaways JSONB DEFAULT '[]',
    chapters JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique constraint: one podcast per user per day
CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_podcasts_user_date ON daily_podcasts(user_id, podcast_date);

-- Index for quick lookups by date
CREATE INDEX IF NOT EXISTS idx_daily_podcasts_date ON daily_podcasts(podcast_date DESC);

-- Comments
COMMENT ON TABLE daily_podcasts IS 'Stores daily AI-generated podcast summaries of market news per user';
COMMENT ON COLUMN daily_podcasts.user_id IS 'FK to users - who generated this podcast';
COMMENT ON COLUMN daily_podcasts.podcast_date IS 'The date this podcast covers (one per user per day)';
COMMENT ON COLUMN daily_podcasts.script IS 'Full generated podcast transcript text';
COMMENT ON COLUMN daily_podcasts.tickers IS 'Array of ticker symbols covered in this episode';
COMMENT ON COLUMN daily_podcasts.voice IS 'TTS voice used (e.g. Kore, Puck, Charon)';
COMMENT ON COLUMN daily_podcasts.news_data IS 'Raw Finnhub news articles used as source material (JSONB array)';
COMMENT ON COLUMN daily_podcasts.event_count IS 'Number of news items summarized';
COMMENT ON COLUMN daily_podcasts.duration_estimate IS 'Human-readable duration estimate (e.g. 3 min 20 sec)';
COMMENT ON COLUMN daily_podcasts.audio_base64 IS 'Base64-encoded WAV audio of the podcast';
COMMENT ON COLUMN daily_podcasts.key_takeaways IS 'AI-extracted key takeaways from the podcast (JSONB array)';
COMMENT ON COLUMN daily_podcasts.chapters IS 'AI-extracted chapter markers for the podcast (JSONB array)';
