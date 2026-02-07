-- Add favorite assets tracking to users table
-- Migration: add_favorite_assets
-- Created: 2025-02-07

-- Add favorite_assets array to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS favorite_assets TEXT[] DEFAULT '{}';

-- Add metadata for tracking asset interest sources
ALTER TABLE users ADD COLUMN IF NOT EXISTS asset_metadata JSONB DEFAULT '{}';

-- Create GIN index for efficient array queries
CREATE INDEX IF NOT EXISTS idx_users_favorite_assets ON users USING GIN(favorite_assets);

-- Update existing users to have empty arrays
UPDATE users SET favorite_assets = '{}' WHERE favorite_assets IS NULL;
UPDATE users SET asset_metadata = '{}' WHERE asset_metadata IS NULL;

-- Add comment
COMMENT ON COLUMN users.favorite_assets IS 'Array of ticker symbols the user is interested in';
COMMENT ON COLUMN users.asset_metadata IS 'JSON metadata tracking how each asset was added (source, timestamp, mentions, trades)';
