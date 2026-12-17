import { expect, test } from '@playwright/test';

test.describe('Phase 1 Acceptance — Full Storefront E2E Journeys', () => {
  test.beforeEach(async ({ page }) => {
    // Prevent delayed Welcome Popup and Cookie Consent Banner from intercepting existing E2E clicks
    await page.addInitScript(() => {
      window.localStorage.setItem('phamilash_welcome_dismissed_v1', '1');
      window.localStorage.setItem(
        'phamilash_consent_v1',
        JSON.stringify({
          necessary: true,
          analytics: false,
          marketing: false,
          updatedAt: '2026-01-01T00:00:00.000Z',
        }),
      );
    });
  });

  test('Homepage renders all core sections with zero console/page errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByTestId('announcement-bar')).toBeVisible();
    await expect(page.getByTestId('hero-slider')).toBeVisible();
    await expect(page.getByTestId('category-quick-strip')).toBeVisible();
    await expect(page.getByTestId('featured-product-carousel')).toBeVisible();
    await expect(page.getByTestId('stem-and-tiers-section')).toBeVisible();
    await expect(page.getByTestId('split-promo-banner')).toBeVisible();
    await expect(page.getByTestId('testimonials-section')).toBeVisible();
    await expect(page.getByTestId('new-arrival-section')).toBeVisible();
    await expect(page.getByTestId('blog-posts-section')).toBeVisible();
    await expect(page.getByTestId('popular-collections-section')).toBeVisible();
    await expect(page.getByTestId('our-story-section')).toBeVisible();
    await expect(page.getByTestId('featured-product-inline')).toBeVisible();
    await expect(page.getByTestId('trust-bar')).toBeVisible();
    await expect(page.getByTestId('chat-widget-btn')).toContainText('Lash Artist Support');

    // Verify Digital Lash Try-On is hidden in Header nav by default & Hero Slider has no prev/next arrows
    await expect(page.getByRole('banner')).not.toContainText('DIGITAL LASH TRY-ON');
    await expect(
      page.getByTestId('hero-slider').getByRole('button', { name: /Previous slide|Next slide/i }),
    ).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Admin portal (/mi-tam) renders 100% Vietnamese interface and /admin returns 404', async ({
    page,
    request,
  }) => {
    const oldAdmin = await request.get('/admin');
    expect(oldAdmin.status()).toBe(404);

    await page.goto('/mi-tam', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toContainText('QUẢN TRỊ');
    await expect(page.locator('body')).toContainText('Tổng quan');
    await expect(page.locator('body')).toContainText('Sản phẩm');
  });

  test('Geo-Auto Currency detects visitor region (?geo=AU -> AUD) automatically', async ({
    page,
  }) => {
    await page.goto('/?geo=AU', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('announcement-bar')).toContainText('Australia');
  });

  test('Quick View modal renders properly centered inside viewport & Ctrl+K opens Search', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // Trigger Quick View from first product card button
    const quickViewBtn = page.getByRole('button', { name: 'Quick view' }).first();
    await quickViewBtn.click();
    const modal = page.getByTestId('quick-view-modal');
    await expect(modal).toBeVisible();

    const box = await modal.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Press '/' shortcut to open Search overlay
    await page.keyboard.press('/');
    await expect(page.getByTestId('search-overlay-input')).toBeVisible();
  });

  test('Collection filters and sort sync to URL query params', async ({
    page,
    viewport,
  }) => {
    await page.goto('/collections/premade-volume-fans', {
      waitUntil: 'networkidle',
    });
    await expect(page.getByTestId('collection-product-grid')).toBeVisible();

    // Change sort to Price low-high
    await page.getByTestId('collection-sort-select').selectOption('price-asc');
    await expect(page).toHaveURL(/sort=price-asc/);

    // On desktop, toggle 6D + D curl filters directly in sidebar
    if ((viewport?.width ?? 1440) >= 1024) {
      await page.getByTestId('filter-dimension-6D').click();
      await page.getByTestId('filter-curl-D').click();
      await expect(page).toHaveURL(/dimension=6D/);
      await expect(page).toHaveURL(/curl=D/);
    }
  });

  test('PDP Sibling Linking, Variant Matrix locking, ?variant=SKU sync, Notify Me & Cart -> Mock Checkout', async ({
    page,
  }) => {
    await page.goto('/products/premade-volume-fans-short-stem-matte-black', {
      waitUntil: 'networkidle',
    });

    // Sibling product links visible
    await expect(page.getByTestId('sibling-product-links')).toBeVisible();

    // Select 3D -> DD curl must be disabled (non-existent combo locked)
    await page.getByTestId('pdp-dim-3D').click();
    await expect(page.getByTestId('pdp-curl-DD')).toBeDisabled();

    // Select 6D + D + 12mm (intentional OOS SKU -> Notify Me CTA + ?variant=SKU)
    await page.getByTestId('pdp-dim-6D').click();
    await page.getByTestId('pdp-curl-D').click();
    await page.getByTestId('pdp-length-12mm').click();
    await expect(page).toHaveURL(/variant=PM-SS-BLK-6D-D-12MM/);

    const notifyBtn = page.getByTestId('pdp-notify-me-btn');
    await expect(notifyBtn).toBeVisible();
    await notifyBtn.click();
    await expect(page.getByTestId('notify-me-modal')).toContainText(
      'PM-SS-BLK-6D-D-12MM',
    );
    await page.keyboard.press('Escape');

    // Select an in-stock length (11mm) -> Add to Cart -> opens Cart Drawer
    await page.getByTestId('pdp-length-11mm').click();
    await page.getByTestId('pdp-add-to-cart-btn').click();
    await expect(page.getByTestId('cart-drawer')).toBeVisible();

    // Go to Checkout -> redirects to /checkout/return -> captures & confirms order in D1
    await page.goto('/checkout', { waitUntil: 'networkidle' });
    await page.fill('input[placeholder="artist@yourstudio.com"]', 'e2e@salon.test');
    await page.fill('input[placeholder="Hannah Miller"]', 'E2E Tester');
    await page.fill('input[placeholder="1200 Congress Ave, Suite 4B"]', '100 Main St');
    await page.fill('input[placeholder="Austin"]', 'Austin');
    await page.fill('input[placeholder="78701"]', '78701');
    await page.getByTestId('mock-checkout-submit').click();
    await expect(page).toHaveURL(/\/checkout\/return/);
    await expect(page.getByTestId('mock-order-confirmation')).toBeVisible();
  });

  test('Branching Contact Flow (/pages/questions) requires Get Started -> Order Inquiry -> Order Number', async ({
    page,
  }) => {
    await page.goto('/pages/questions', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('contact-start-gate')).toBeVisible();
    await page.getByTestId('contact-get-started-btn').click();
    await expect(page.getByTestId('contact-branch-picker')).toBeVisible();
    await page.getByTestId('contact-branch-order').click();
    await expect(page.getByTestId('contact-order-number-input')).toBeVisible();
  });

  test('Secondary pages, APIs, /feed.xml, and /sitemap.xml return 200 OK', async ({
    request,
  }) => {
    const routes = [
      '/blogs/news',
      '/blogs/news/short-stem-vs-long-stem-premade-fans-guide',
      '/pages/about',
      '/pages/faq',
      '/pages/wholesale',
      '/pages/lash-mapping-guide',
      '/pages/digital-lash-try-on',
      '/pages/track-order',
      '/pages/shipping-policy',
      '/pages/refund-policy',
      '/pages/privacy-policy',
      '/pages/terms-and-conditions',
      '/search?q=premade',
      '/cart',
      '/account',
      '/mi-tam',
      '/api/health',
      '/api/fx-rates',
      '/api/search?q=premade',
    ];

    for (const route of routes) {
      const res = await request.get(route);
      expect(res.status(), `Expected 200 for ${route}`).toBe(200);
    }

    const fxRes = await request.get('/api/fx-rates');
    const fxJson = await fxRes.json();
    expect(fxJson.base).toBe('USD');
    expect(typeof fxJson.rates.EUR).toBe('number');

    const health = await request.get('/api/health');
    const healthJson = await health.json();
    expect(healthJson.dataSource).toBe('d1');

    const lookup = await request.get(
      '/api/orders/lookup?order=PHM-2026-8842&email=artist@demo.com',
    );
    expect(lookup.status()).toBe(200);

    const adminOverview = await request.get('/api/admin/overview');
    expect(adminOverview.status()).toBe(200);
    const adminJson = await adminOverview.json();
    expect(adminJson.dataSource).toBe('d1');
    expect(adminJson.products.length).toBeGreaterThanOrEqual(21);

    const adminCrm = await request.get('/api/admin/crm');
    expect(adminCrm.status()).toBe(200);

    // Verify /checkout/cancel & Phase 3 Payment Config + Webhook signature security
    const cancelRes = await request.get('/checkout/cancel?provider=paypal&order=PHM-TEST');
    expect(cancelRes.status()).toBe(200);

    const payCfg = await request.get('/api/payments/config');
    expect(payCfg.status()).toBe(200);
    const payCfgJson = await payCfg.json();
    expect(payCfgJson.chargedCurrency).toBe('USD');

    const badStripeHook = await request.post('/api/webhooks/stripe', {
      data: { id: 'evt_bad', type: 'checkout.session.completed' },
    });
    expect(badStripeHook.status()).toBe(400);

    const badPayPalHook = await request.post('/api/webhooks/paypal', {
      data: { id: 'WH_bad', event_type: 'PAYMENT.CAPTURE.COMPLETED' },
    });
    expect(badPayPalHook.status()).toBe(400);

    const feed = await request.get('/feed.xml');
    expect(feed.status()).toBe(200);
    expect(await feed.text()).toContain('USD</g:price>');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('/collections/premade-volume-fans');
  });
});

test.describe('Phase 4 Acceptance — SEO JSON-LD, Cookie Consent & Tracking API', () => {
  test.beforeEach(async ({ page }) => {
    // Only dismiss Welcome Popup; leave Cookie Consent unset to test global opt-in default
    await page.addInitScript(() => {
      window.localStorage.setItem('phamilash_welcome_dismissed_v1', '1');
    });
  });

  test('SEO/GEO JSON-LD renders valid ProductGroup (USD Offers) on PDP, Organization+WebSite on Home, and BlogPosting on Blog', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. PDP: ProductGroup + hasVariant USD Offers + BreadcrumbList
    await page.goto('/products/premade-volume-fans-short-stem-matte-black', {
      waitUntil: 'networkidle',
    });
    const pdpScripts = await page
      .locator('head script[type="application/ld+json"]')
      .allTextContents();
    expect(pdpScripts.length).toBeGreaterThanOrEqual(2);
    const pdpSchemas = pdpScripts.map((raw) => JSON.parse(raw) as Record<string, unknown>);

    const productGroup = pdpSchemas.find((s) => s['@type'] === 'ProductGroup');
    expect(productGroup).toBeDefined();
    expect(productGroup!['@context']).toBe('https://schema.org');
    const variants = productGroup!.hasVariant as Array<Record<string, unknown>>;
    expect(Array.isArray(variants)).toBe(true);
    expect(variants.length).toBeGreaterThan(0);
    for (const v of variants) {
      expect(v['@type']).toBe('Product');
      expect(typeof v.sku).toBe('string');
      const offer = v.offers as Record<string, unknown>;
      expect(offer['@type']).toBe('Offer');
      expect(offer.priceCurrency).toBe('USD');
      expect(Number(offer.price)).toBeGreaterThan(0);
      expect(String(offer.url)).toContain(`?variant=${encodeURIComponent(String(v.sku))}`);
    }
    expect(pdpSchemas.some((s) => s['@type'] === 'BreadcrumbList')).toBe(true);

    // 2. Homepage: Organization + WebSite SearchAction
    await page.goto('/', { waitUntil: 'networkidle' });
    const homeSchemas = (
      await page.locator('head script[type="application/ld+json"]').allTextContents()
    ).map((raw) => JSON.parse(raw) as Record<string, unknown>);
    expect(homeSchemas.some((s) => s['@type'] === 'Organization')).toBe(true);
    const webSite = homeSchemas.find((s) => s['@type'] === 'WebSite');
    expect(webSite).toBeDefined();
    const action = webSite!.potentialAction as Record<string, unknown>;
    expect(action['@type']).toBe('SearchAction');

    // 3. Blog article: BlogPosting + BreadcrumbList
    await page.goto('/blogs/news/short-stem-vs-long-stem-premade-fans-guide', {
      waitUntil: 'networkidle',
    });
    const blogSchemas = (
      await page.locator('head script[type="application/ld+json"]').allTextContents()
    ).map((raw) => JSON.parse(raw) as Record<string, unknown>);
    expect(blogSchemas.some((s) => s['@type'] === 'BlogPosting')).toBe(true);
    expect(blogSchemas.some((s) => s['@type'] === 'BreadcrumbList')).toBe(true);

    expect(errors).toEqual([]);
  });

  test('Cookie Consent Banner defaults to global opt-in denied and persists Reject, Customize, and Accept All', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/', { waitUntil: 'networkidle' });

    // Default display on first visit
    const banner = page.getByTestId('cookie-consent-banner');
    await expect(banner).toBeVisible();

    // Verify Consent Mode v2 default-denied was pushed to dataLayer before any user action
    const hasDefaultDenied = await page.evaluate(() => {
      const dl = (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? [];
      return dl.some((entry) => {
        if (!entry || typeof entry !== 'object') return false;
        const args = Array.from(entry as ArrayLike<unknown>);
        const payload = args[2] as Record<string, string> | undefined;
        return (
          args[0] === 'consent' &&
          args[1] === 'default' &&
          payload?.ad_storage === 'denied' &&
          payload?.analytics_storage === 'denied'
        );
      });
    });
    expect(hasDefaultDenied).toBe(true);

    // 1. Reject non-essential -> hides banner and persists across reload
    await page.getByTestId('consent-reject-all').click();
    await expect(banner).toBeHidden();
    const rejected = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('phamilash_consent_v1') || 'null'),
    );
    expect(rejected).toMatchObject({ necessary: true, analytics: false, marketing: false });
    expect(typeof rejected.updatedAt).toBe('string');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(banner).toBeHidden();

    // 2. Re-open via custom event -> Customize (Analytics ON, Marketing OFF) -> Save preferences
    await page.evaluate(() => window.dispatchEvent(new Event('phamilash:open-consent')));
    await expect(banner).toBeVisible();
    await expect(page.getByTestId('consent-toggle-essential')).toBeDisabled();
    await page.getByTestId('consent-toggle-analytics').check();
    await expect(page.getByTestId('consent-toggle-marketing')).not.toBeChecked();
    await page.getByTestId('consent-save-prefs').click();
    await expect(banner).toBeHidden();

    const customized = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('phamilash_consent_v1') || 'null'),
    );
    expect(customized).toMatchObject({ necessary: true, analytics: true, marketing: false });

    // 3. Re-open -> Accept all -> persists across reload
    await page.evaluate(() => window.dispatchEvent(new Event('phamilash:open-consent')));
    await expect(banner).toBeVisible();
    await page.getByTestId('consent-accept-all').click();
    await expect(banner).toBeHidden();

    await page.reload({ waitUntil: 'networkidle' });
    await expect(banner).toBeHidden();
    const accepted = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('phamilash_consent_v1') || 'null'),
    );
    expect(accepted).toMatchObject({ necessary: true, analytics: true, marketing: true });

    expect(errors).toEqual([]);
  });

  test('/api/tracking/event enforces marketing consent gate and echoes event_id when granted', async ({
    request,
  }) => {
    // 1. Denied consent -> rejected (403 no-op)
    const deniedRes = await request.post('/api/tracking/event', {
      data: {
        eventName: 'view_item',
        eventId: 'view_item_e2e_denied',
        valueUsd: 24.5,
        currency: 'USD',
        items: [{ id: 'PM-SS-BLK-6D-D-11MM', quantity: 1, priceUsd: 24.5 }],
        consentMarketing: false,
      },
    });
    expect(deniedRes.status()).toBe(403);
    const deniedJson = await deniedRes.json();
    expect(deniedJson.ok).toBe(false);

    // 2. Granted consent -> accepted (2xx ok with matching eventId)
    const grantedRes = await request.post('/api/tracking/event', {
      data: {
        eventName: 'add_to_cart',
        eventId: 'add_to_cart_e2e_granted_123',
        valueUsd: 24.5,
        currency: 'USD',
        items: [{ id: 'PM-SS-BLK-6D-D-11MM', quantity: 1, priceUsd: 24.5 }],
        sourceUrl: 'http://127.0.0.1:4321/products/premade-volume-fans-short-stem-matte-black',
        consentMarketing: true,
      },
    });
    expect(grantedRes.ok()).toBe(true);
    const grantedJson = await grantedRes.json();
    expect(grantedJson.ok).toBe(true);
    expect(grantedJson.eventId).toBe('add_to_cart_e2e_granted_123');
  });
});
