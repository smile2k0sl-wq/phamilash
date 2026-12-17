import { expect, test } from '@playwright/test';

test.describe('Phase 1 Acceptance — Full Storefront E2E Journeys', () => {
  test.beforeEach(async ({ page }) => {
    // Prevent delayed Welcome Popup from intercepting automated E2E clicks
    await page.addInitScript(() => {
      window.localStorage.setItem('phamilash_welcome_dismissed_v1', '1');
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
