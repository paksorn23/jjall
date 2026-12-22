-- Inventory and historical audit rows stay intact; order transitions no longer change them.
DROP TRIGGER IF EXISTS deduct_stock_on_confirmation;
--> statement-breakpoint
DROP TRIGGER IF EXISTS restore_stock_on_cancellation;
