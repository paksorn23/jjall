CREATE TABLE family_accounts (email TEXT PRIMARY KEY, google_sub TEXT UNIQUE, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE google_admin_attempts (state_hash TEXT PRIMARY KEY, nonce TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE google_admin_sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, google_sub TEXT NOT NULL, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE admin_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL, is_test INTEGER NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN changed_by TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE inventory ADD COLUMN changed_by TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TRIGGER audit_order_status AFTER UPDATE OF status ON orders WHEN NEW.status<>OLD.status AND NEW.changed_by<>'' BEGIN INSERT INTO admin_activity(actor,action,target,detail,is_test,created_at) VALUES(NEW.changed_by,'order_status',NEW.id,NEW.status,NEW.is_test,CAST(strftime('%s','now') AS INTEGER)*1000); END;
--> statement-breakpoint
CREATE TRIGGER audit_stock_update AFTER UPDATE OF quantity ON inventory WHEN NEW.changed_by<>'' BEGIN INSERT INTO admin_activity(actor,action,target,detail,is_test,created_at) VALUES(NEW.changed_by,'stock',NEW.product_id,CAST(NEW.quantity AS TEXT),NEW.is_test,NEW.updated_at); END;
--> statement-breakpoint
CREATE TRIGGER audit_stock_insert AFTER INSERT ON inventory WHEN NEW.changed_by<>'' BEGIN INSERT INTO admin_activity(actor,action,target,detail,is_test,created_at) VALUES(NEW.changed_by,'stock',NEW.product_id,CAST(NEW.quantity AS TEXT),NEW.is_test,NEW.updated_at); END;
