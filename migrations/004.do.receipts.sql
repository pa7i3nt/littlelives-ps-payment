CREATE TABLE receipts (
  id CHAR(36) PRIMARY KEY,
  payment_id CHAR(36) NOT NULL UNIQUE,
  receipt_number VARCHAR(32) NOT NULL UNIQUE,
  receipt_date DATETIME(3) NOT NULL,
  total_paid_cents BIGINT NOT NULL,
  remaining_balance_cents BIGINT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (payment_id) REFERENCES payments(id),
);
