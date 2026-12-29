CREATE TABLE IF NOT EXISTS customer_request_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_customer_request_rate_limits_window ON customer_request_rate_limits(window_start);
