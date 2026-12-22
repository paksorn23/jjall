-- 0: no automatic deduction (including legacy orders), 1: deducted, 2: returned.
ALTER TABLE orders ADD COLUMN stock_state INTEGER NOT NULL DEFAULT 0 CHECK(stock_state IN (0,1,2));
--> statement-breakpoint
CREATE TRIGGER deduct_stock_on_confirmation
AFTER UPDATE OF status ON orders
WHEN OLD.status='pending' AND NEW.status='confirmed' AND OLD.stock_state=0
BEGIN
  SELECT RAISE(ABORT,'JJALL_STOCK_INSUFFICIENT')
  WHERE NOT EXISTS(SELECT 1 FROM json_each(NEW.items))
    OR EXISTS (
      SELECT 1 FROM (
        SELECT json_extract(value,'$.id') AS product_id, SUM(json_extract(value,'$.qty')) AS qty
        FROM json_each(NEW.items) GROUP BY 1
      ) wanted LEFT JOIN inventory i
      ON i.product_id=wanted.product_id AND i.is_test=NEW.is_test
      WHERE i.quantity IS NULL OR wanted.qty IS NULL OR wanted.qty<=0 OR i.quantity<wanted.qty
    );
  UPDATE inventory
  SET quantity=quantity-(SELECT SUM(json_extract(value,'$.qty')) FROM json_each(NEW.items) WHERE json_extract(value,'$.id')=inventory.product_id),
      updated_at=CAST(strftime('%s','now') AS INTEGER)*1000,changed_by=NEW.changed_by
  WHERE is_test=NEW.is_test AND product_id IN(SELECT json_extract(value,'$.id') FROM json_each(NEW.items));
  UPDATE orders SET stock_state=1 WHERE id=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER restore_stock_on_cancellation
AFTER UPDATE OF status ON orders
WHEN OLD.status IN('confirmed','assigned') AND NEW.status='cancelled' AND OLD.stock_state=1
BEGIN
  SELECT RAISE(ABORT,'JJALL_STOCK_RESTORE_LIMIT')
  WHERE EXISTS (
    SELECT 1 FROM (
      SELECT json_extract(value,'$.id') AS product_id, SUM(json_extract(value,'$.qty')) AS qty
      FROM json_each(NEW.items) GROUP BY 1
    ) wanted LEFT JOIN inventory i
    ON i.product_id=wanted.product_id AND i.is_test=NEW.is_test
    WHERE i.quantity IS NULL OR wanted.qty IS NULL OR wanted.qty<=0 OR i.quantity+wanted.qty>1000000
  );
  UPDATE inventory
  SET quantity=quantity+(SELECT SUM(json_extract(value,'$.qty')) FROM json_each(NEW.items) WHERE json_extract(value,'$.id')=inventory.product_id),
      updated_at=CAST(strftime('%s','now') AS INTEGER)*1000,changed_by=NEW.changed_by
  WHERE is_test=NEW.is_test AND product_id IN(SELECT json_extract(value,'$.id') FROM json_each(NEW.items));
  UPDATE orders SET stock_state=2 WHERE id=NEW.id;
END;
