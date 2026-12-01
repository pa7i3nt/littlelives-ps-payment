CREATE TABLE invoice_items (
  id CHAR(36) PRIMARY KEY,
  invoice_id CHAR(36) NOT NULL,
  position INT NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity INT NOT NULL,
  unit_price_cents BIGINT NOT NULL,
  line_total_cents BIGINT NOT NULL,
  tax_rate DECIMAL(7, 6) NOT NULL,
  tax_amount_cents BIGINT NOT NULL,
  UNIQUE (invoice_id, position),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
  CHECK (quantity > 0),
  CHECK (unit_price_cents >= 0)
);
