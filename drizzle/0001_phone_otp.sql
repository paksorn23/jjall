CREATE TABLE otp_challenges (token_hash TEXT PRIMARY KEY, phone TEXT NOT NULL, verify_sid TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE otp_rate_limits (bucket TEXT PRIMARY KEY, used INTEGER NOT NULL, expires_at INTEGER NOT NULL);
