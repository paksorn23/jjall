ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT '' CHECK(payment_method IN ('','เงินสด','โอนเงิน','ชำระปลายทาง'));
