CREATE TABLE IF NOT EXISTS web_push_subscriptions (
 endpoint TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 session_hash TEXT NOT NULL,
 p256dh TEXT NOT NULL,
 auth TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS web_push_email ON web_push_subscriptions(email);
CREATE INDEX IF NOT EXISTS web_push_session ON web_push_subscriptions(session_hash);
