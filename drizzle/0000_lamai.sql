CREATE TABLE members (id TEXT PRIMARY KEY, display_name TEXT NOT NULL, farm TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', customer_code TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE staff (email TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('staff','driver')), vehicle TEXT NOT NULL DEFAULT '');
--> statement-breakpoint
CREATE TABLE oauth_attempts (state_hash TEXT PRIMARY KEY, nonce TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id), expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE orders (id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id), items TEXT NOT NULL, total INTEGER NOT NULL, weight REAL NOT NULL, delivery TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','assigned','delivered','cancelled')), vehicle TEXT NOT NULL DEFAULT '', staff_note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX idx_member_orders ON orders(member_id,created_at);
--> statement-breakpoint
CREATE INDEX idx_vehicle_orders ON orders(vehicle,status);
