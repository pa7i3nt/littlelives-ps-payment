CREATE TABLE receipt_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  receipt_id CHAR(36) NOT NULL,
  position INT NOT NULL,
  invoice_item_id CHAR(36),
  description VARCHAR(255) NOT NULL,
  amount_applied_cents BIGINT NOT NULL,
  remaining_on_item_cents BIGINT NOT NULL,
  UNIQUE (receipt_id, position),
  FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE,
  FOREIGN KEY (invoice_item_id) REFERENCES invoice_items(id)
);
