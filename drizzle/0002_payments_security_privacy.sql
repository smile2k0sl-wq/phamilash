-- Migration 0002: Unified Payments (PayPal, Stripe, OnePAY, Inquiry), Settlement FX,
-- Consent Audit & Webhook Idempotency Log
-- Safe, strictly additive migration compatible with existing Cloudflare D1 production data.

ALTER TABLE orders ADD COLUMN gateway_order_ref TEXT;
ALTER TABLE orders ADD COLUMN settlement_currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE orders ADD COLUMN settlement_amount_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN settlement_fx_rate REAL NOT NULL DEFAULT 1.0;
ALTER TABLE orders ADD COLUMN consent_accepted_at TEXT;
ALTER TABLE orders ADD COLUMN marketing_opt_in INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN pii_anonymized_at TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_gateway_ref ON orders(gateway_order_ref);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);

-- Server-side Webhook / IPN idempotency log (NEVER stores raw card data, secrets, or raw PII)
CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id TEXT PRIMARY KEY NOT NULL,
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  order_id TEXT,
  status TEXT NOT NULL DEFAULT 'processed',
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_webhook_provider_event
  ON payment_webhook_events(provider, event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_created_at
  ON payment_webhook_events(created_at);
