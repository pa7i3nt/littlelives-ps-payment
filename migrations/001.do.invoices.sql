CREATE TABLE invoices (
  id CHAR(36) PRIMARY KEY,
  invoice_number VARCHAR(32) NOT NULL UNIQUE,
  invoice_date DATETIME(3) NOT NULL,
  tax_rate DECIMAL(7, 6) NOT NULL,
  total_amount_cents BIGINT NOT NULL,
  total_tax_cents BIGINT NOT NULL,
  outstanding_amount_cents BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CHECK (total_amount_cents >= 0)
);
