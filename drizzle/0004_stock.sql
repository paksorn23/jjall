CREATE TABLE inventory (
  product_id TEXT NOT NULL,
  is_test INTEGER NOT NULL CHECK (is_test IN (0,1)),
  quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity BETWEEN 0 AND 1000000),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (product_id, is_test)
);
