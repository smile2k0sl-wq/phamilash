# Security, PCI Minimization & Privacy Checklist (`phamilash.com`)

> **Disclaimer:** Storefront policies (`Privacy Policy`, `Terms of Service`, `Refund Policy`, `Shipping Policy`) and DSAR tools implemented in code provide a technical compliance framework aligned with Vietnamese personal data protection principles and international e-commerce standards. Have qualified legal and accounting counsel review the final wording before accepting live production payments.

---

## 1. Implemented in Code & Cloudflare Workers

### Payment Security & Minimum PCI DSS Scope (SAQ A)
- **Zero Card Data Handling:** No credit/debit card number, expiry, or CVV inputs exist anywhere on `phamilash.com`. Card entry occurs strictly on official hosted/SDK pages of PayPal, OnePAY, or Stripe. Card data never touches Cloudflare Workers, D1, R2, or logs.
- **Authoritative Server-Side Pricing:** `/api/checkout` recalculates product prices, volume discounts, promo codes, shipping zones, and USD→VND settlement amounts strictly from Cloudflare D1 on the server. Client-supplied totals or payment statuses are never trusted.
- **Disabled-by-Default Feature Flags:** `PAYPAL_ENABLED=false`, `STRIPE_ENABLED=false`, `ONEPAY_ENABLED=false`. Calling any disabled gateway endpoint directly returns `HTTP 503` (`code: "GATEWAY_DISABLED"`) without crashing or mutating order status.
- **Zero Production Payment Simulation:** Local mock simulation is strictly locked to `localhost`/`127.0.0.1` AND `ALLOW_LOCAL_PAYMENT_SIMULATOR=true` (`isLocalPaymentSimulatorAllowed`); it is completely blocked on `phamilash.com` and `*.workers.dev`.
- **Cryptographic Webhook Verification & Replay Protection:**
  - PayPal: official `/v1/notifications/verify-webhook-signature` API.
  - Stripe: Web Crypto HMAC-SHA256 with 300s timestamp tolerance.
  - OnePAY: isolated Web Crypto HMAC-SHA256 module (`src/lib/payments/onepay-crypto.ts`), fail-closed until official Sandbox spec is applied; Return URL (`/checkout/onepay/return`) is strictly read-only from D1.
  - DB-Level Deduplication: `payment_webhook_events` (`UNIQUE(provider, event_id)`) + atomic `WHERE payment_status != 'paid'` guard.

### Application & Infrastructure Hardening
- **Security Headers & Dynamic CSP (`src/lib/security/headers.ts`, `src/middleware.ts`):**
  - Enforces `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, and `Content-Security-Policy` (`frame-ancestors 'none'`, `object-src 'none'`).
  - External payment & tracking domains are added to CSP **only** when their corresponding flags/IDs are active.
- **CSRF Origin Verification:** All state-changing `/api/*` requests (`POST`/`PUT`/`PATCH`/`DELETE`) verify same-origin `Origin`/`Referer` headers (server-to-server `/api/webhooks/*` and `/api/cron/*` are exempt and protected by cryptographic signatures/secrets).
- **Rate Limiting & Payload Size Limits (`src/lib/security/rate-limit.ts`):** Enforces request-rate caps and strict JSON byte limits on `/api/checkout`, `/api/payments/capture`, `/api/admin/auth`, `/api/account/orders`, and webhook endpoints.
- **SQL Injection & XSS Protection:** 100% parameterized Drizzle/D1 queries (`?` bindings), HTML escaping on invoices/emails/blog markdown renderer.
- **Admin `/mi-tam` Protection:** Server-side middleware guards every `/mi-tam` and `/api/admin/*` route via Cloudflare Access identity OR Web Crypto HMAC-SHA256 `HttpOnly; Secure; SameSite=Lax` session cookie. `/admin` stays `404`.
- **Log Redaction (`src/lib/security/redact.ts`):** Masks emails, tokens, cookies, Authorization headers, secrets, and card-like digits from error outputs and server logs.
- **Domain & Data Isolation:** Dedicated Cloudflare Worker, D1 (`phamilash-db`), R2 (`phamilash-media`), cookies, and legal config — 100% separated from `dungcunoimi.vn` and iNET hosting.

### Privacy & Data Minimization
- **Minimal Collection:** Checkout collects only delivery/contact essentials (no national ID / CCCD / DOB).
- **Explicit Un-Ticked Consent:** Checkout requires an explicit un-ticked Privacy Policy & Terms checkbox; marketing email opt-in is strictly separate and NEVER pre-checked.
- **Cookie Opt-In Banner:** Non-essential analytics/ad scripts remain blocked by default until explicit user consent (`CookieConsentBanner.tsx`).
- **Automated Data Retention (`src/lib/maintenance/cleanup.ts`):** Prunes unpaid `pending` orders (>30 days), stale `pending_inquiry` rows (>45 days), notified restock rows (>90 days), and `payment_webhook_events` (>90 days).
- **DSAR Export & PII Anonymization (`/api/admin/privacy` + `/mi-tam` System Tab):** 1-click JSON export of a customer's records and 1-click PII anonymization on past orders (preserves USD financial totals for accounting while erasing name/email/address and deleting marketing subscriptions).

---

## 2. Owner Dashboard & Operational Actions (Required Before Go-Live)

Complete these items manually in your Cloudflare, Email, and Payment dashboards:

- [ ] **Cloudflare Account Security:** Enable hardware/authenticator **2FA** on `smile.2k0.sl@gmail.com`.
- [ ] **Cloudflare Zero Trust Access (Free):** Create a Self-Hosted Access Application protecting `phamilash.com/mi-tam*` and `phamilash.com/api/admin/*` restricted to your admin email + OTP/2FA. Once active, consider removing temporary `ADMIN_ACCESS_PASSCODE`.
- [ ] **Cloudflare WAF & Rate Limiting (Free Tier):** In Cloudflare Dashboard → `phamilash.com` → **Security → WAF**, enable Bot Fight Mode and add a free Rate Limiting Rule on `/api/checkout`, `/api/admin/auth`, and `/api/webhooks/*`.
- [ ] **Cloudflare Turnstile (Free):** Create a Managed Turnstile widget for `phamilash.com` and upload `PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`.
- [ ] **R2 Media Separation:** Keep `phamilash-media` strictly for public storefront images (product photos, banners, blog covers). Never upload private ID scans, tax certificates, or raw order CSV exports into the public R2 bucket.
- [ ] **Email & Payment Account 2FA:** Enable 2FA on your Gmail/forwarding inbox, Resend account, PayPal Business account, and OnePAY merchant portal.
- [ ] **PayPal Guest Checkout Setting:** Once PayPal Business is verified, enable **Account Settings → Website payments → Website preferences → PayPal account optional: On**.
- [ ] **Legal & Tax Review:** Review `src/lib/data/legal.ts` and the rendered text on `/pages/privacy-policy`, `/pages/terms-and-conditions`, `/pages/refund-policy`, and `/pages/shipping-policy` with legal/accounting counsel.
- [ ] **DSAR Procedure:** Monitor `privacy@phamilash.com`; when a customer requests data export or deletion, use **`/mi-tam` → Hệ thống & Go-Live → Xử lý Yêu cầu Quyền Riêng Tư (DSAR)** within 5 business days.
