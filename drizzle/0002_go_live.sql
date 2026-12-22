ALTER TABLE members ADD COLUMN is_test INTEGER NOT NULL DEFAULT 1 CHECK(is_test IN (0,1));
--> statement-breakpoint
ALTER TABLE members ADD COLUMN privacy_version TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN is_test INTEGER NOT NULL DEFAULT 1 CHECK(is_test IN (0,1));
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN terms_version TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN request_key TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN ship_farm TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN ship_phone TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN ship_area TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN ship_address TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE UNIQUE INDEX orders_request_key ON orders(member_id,request_key) WHERE request_key IS NOT NULL;
--> statement-breakpoint
ALTER TABLE oauth_attempts ADD COLUMN is_test INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE otp_challenges ADD COLUMN is_test INTEGER NOT NULL DEFAULT 1;
