# Payments Setup & Activation Runbook (`phamilash.com`)

> **Current Production State:** All live payment gateways are **OFF by default** (`PAYPAL_ENABLED=false`, `STRIPE_ENABLED=false`, `ONEPAY_ENABLED=false`), while `CHECKOUT_INQUIRY_FALLBACK=true` allows shoppers to submit verified USD pro-forma invoice requests (`pending_inquiry`) cleanly with zero errors.

---

## 1. Fixed URLs for Merchant Account Applications

Copy these exact production URLs when applying for **PayPal Business**, **OnePAY**, or **Stripe**:

| Gateway | Field to Fill During Application | Exact Production URL |
|---|---|---|
| **PayPal** | Webhook URL | `https://phamilash.com/api/webhooks/paypal` |
| **PayPal** | Required Webhook Events (tick all) | `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.DENIED`, `PAYMENT.CAPTURE.REFUNDED`, `CHECKOUT.ORDER.COMPLETED` |
| **OnePAY** | Return URL (Browser Redirect — Read-Only) | `https://phamilash.com/checkout/onepay/return` |
| **OnePAY** | IPN URL (Server-to-Server Verification) | `https://phamilash.com/api/webhooks/onepay` |
| **Stripe** | Webhook Endpoint URL | `https://phamilash.com/api/webhooks/stripe` |
| **Stripe** | Required Webhook Events | `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed` |

**Compliance Policy URLs (already live & linked in footer):**
- Shipping Policy: `https://phamilash.com/pages/shipping-policy`
- Return & Refund Policy: `https://phamilash.com/pages/refund-policy`
- Terms of Service: `https://phamilash.com/pages/terms-and-conditions`
- Privacy Policy: `https://phamilash.com/pages/privacy-policy`
- Contact Us: `https://phamilash.com/pages/contact` (and guided help at `https://phamilash.com/pages/questions`)

> **Owner Note:** All legal business registration details (HKD name, tax ID, address, emails) live in ONE single file: [`src/lib/data/legal.ts`](../src/lib/data/legal.ts). Edit that single file if any registration detail changes.

---

## 2. Exact `wrangler secret put` Commands (Never Commit Secrets to Git!)

Run these commands inside `d:\phamilash` in PowerShell once credentials are approved:

### Group A — PayPal Business (Orders API v2)
```powershell
npx.cmd wrangler secret put PAYPAL_CLIENT_ID --config wrangler.toml
npx.cmd wrangler secret put PAYPAL_CLIENT_SECRET --config wrangler.toml
npx.cmd wrangler secret put PAYPAL_WEBHOOK_ID --config wrangler.toml
```
*(Set `PAYPAL_ENV = "sandbox"` during testing, then `"live"` for production in `wrangler.toml`.)*

### Group B — OnePAY (Wait for Official Sandbox Docs Before Enabling)
```powershell
npx.cmd wrangler secret put ONEPAY_MERCHANT_ID --config wrangler.toml
npx.cmd wrangler secret put ONEPAY_ACCESS_CODE --config wrangler.toml
npx.cmd wrangler secret put ONEPAY_HASH_SECRET --config wrangler.toml
npx.cmd wrangler secret put ONEPAY_BASE_URL --config wrangler.toml
```
*(Before setting `ONEPAY_ENABLED = "true"`, update the `TODO(ONEPAY-SPEC)` field names & signing algorithm in `src/lib/payments/onepay-crypto.ts` to match OnePAY's official Sandbox Guide, and verify `ONEPAY_SETTLEMENT_CURRENCY` = `"USD"` or `"VND"` + `ONEPAY_USD_TO_VND_RATE`.)*

### Group C — Stripe
```powershell
npx.cmd wrangler secret put STRIPE_SECRET_KEY --config wrangler.toml
npx.cmd wrangler secret put STRIPE_WEBHOOK_SECRET --config wrangler.toml
```

---

## 3. PayPal Guest Checkout (Debit / Credit Card Without PayPal Account)

Enabling smooth Guest Card Checkout requires **both** a PayPal Dashboard setting AND our codebase configuration:

### A. Merchant Action (PayPal Business Dashboard — Required After Verification)
1. Confirm your PayPal Business email address and complete identity/bank verification.
2. In PayPal Business Dashboard, go to:
   **Account Settings → Website payments → Website preferences → Update**
3. Turn **`PayPal account optional`** to **`On`** and save.

### B. Codebase Configuration (Already Implemented)
- `src/lib/payments/paypal.ts` configures Orders v2 `payment_source.paypal.experience_context` with `landing_page: 'GUEST_CHECKOUT'` and `user_action: 'PAY_NOW'`.
- `buildPayPalJsSdkUrl()` sets `enable-funding=card,paylater` and **never** includes `card` in `disable-funding`.
- **Important UX Caveat:** Even with both settings active, PayPal dynamically decides whether to display the Guest Debit/Credit Card button for each buyer based on browser cookies, buyer country, transaction currency, and PayPal's fraud/risk engine. The checkout UI clearly states this without hard-coding a guarantee that the guest card button appears on every single session.
- **Server-Only Finalization:** Orders are marked `paid` **only** after server-side `POST /v2/checkout/orders/{id}/capture` returns `COMPLETED` OR a cryptographically verified PayPal webhook (`PAYMENT.CAPTURE.COMPLETED`) passes `verify-webhook-signature` and D1 `payment_webhook_events` deduplication. Browser redirects alone never mark an order `paid`.

### C. Mandatory Incognito Testing Checklist
- **ALWAYS test PayPal Guest Checkout in a fresh Incognito / Private browser window** (or clean Chrome profile with zero PayPal cookies). Existing PayPal login cookies on your normal browser cause PayPal to force account login and hide the Debit/Credit Card guest option!

---

## 4. Activation Workflow (Per Gateway)

1. **Upload Secrets:** Run the `wrangler secret put` commands for the approved gateway (Section 2).
2. **Verify Webhook Endpoint:** Register the fixed webhook URL (Section 1) in the gateway dashboard and confirm the webhook signing secret matches.
3. **Flip Feature Flag:** In `wrangler.toml`, change the target flag from `"false"` to `"true"` (e.g., `PAYPAL_ENABLED = "true"`). Once at least one live online gateway is active, optionally set `CHECKOUT_INQUIRY_FALLBACK = "false"`.
4. **Build & Deploy:**
   ```powershell
   npm.cmd run build
   # Stage dist\worker, then:
   npx.cmd wrangler deploy --config wrangler.toml
   ```
5. **End-to-End Verification:**
   - Open `/mi-tam` → **Hệ thống & Go-Live** to verify the gateway shows green (read-only flag status; no secret values ever shown).
   - Open `https://phamilash.com/checkout` in an **Incognito** window and complete a real `$1–$2` test order, verifying: redirect to official hosted gateway → server capture/webhook → order marked `paid` in `/mi-tam` → Sapo 2-way stock deduction → email receipt.
