CREATE TABLE payments (
  id CHAR(36) PRIMARY KEY,
  invoice_id CHAR(36) NOT NULL,
  payment_method VARCHAR(20) NOT NULL,
  amount_cents BIGINT NOT NULL,
  payment_date DATETIME(3) NOT NULL,
  reference_number VARCHAR(32) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  -- the same bank transaction cannot be recorded twice
  UNIQUE (payment_method, external_reference),
  INDEX (invoice_id, payment_date),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  CHECK (amount_cents > 0)
);
