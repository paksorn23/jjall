CREATE TABLE IF NOT EXISTS line_order_notification_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  group_id TEXT,
  pair_hash TEXT,
  pair_expires INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN line_notice TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN line_retry_key TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN line_attempted_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN line_lease_at INTEGER NOT NULL DEFAULT 0;
