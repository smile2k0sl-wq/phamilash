/// <reference types="@cloudflare/workers-types" />
import { drizzle } from 'drizzle-orm/d1';
import {
  categories,
  coupons,
  orderItems,
  orders,
  products,
  reviews,
  siteSettings,
} from './schema';
import {
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from './seed';
import { DEFAULT_FEATURE_FLAGS } from '../lib/feature-flags';
import {
  DEFAULT_BRAND_THEME,
  DEFAULT_HERO_SLIDES,
} from '../lib/site-settings';
import { SHIPPING_ZONES } from '../lib/utils/currency';

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    parent_id TEXT,
    image_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    sibling_group_id TEXT,
    sibling_label TEXT,
    sibling_fan_type TEXT,
    sibling_color TEXT,
    sibling_color_hex TEXT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    specs_json TEXT NOT NULL DEFAULT '{}',
    badges_json TEXT NOT NULL DEFAULT '[]',
    images_json TEXT NOT NULL DEFAULT '[]',
    collection_slugs_json TEXT NOT NULL DEFAULT '["all"]',
    category_id TEXT NOT NULL REFERENCES categories(id),
    status TEXT NOT NULL DEFAULT 'active',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_best_seller INTEGER NOT NULL DEFAULT 0,
    sales_rank INTEGER NOT NULL DEFAULT 100,
    seo_meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_sibling_group ON products(sibling_group_id)`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_products_status ON products(status)`,
  `CREATE TABLE IF NOT EXISTS product_variants (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku TEXT NOT NULL UNIQUE,
    dimension TEXT,
    curl TEXT,
    thickness TEXT,
    length TEXT,
    length_type TEXT NOT NULL DEFAULT 'single',
    option_label TEXT,
    price_usd_cents INTEGER NOT NULL,
    compare_at_price_cents INTEGER,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    weight_grams INTEGER NOT NULL DEFAULT 45,
    image_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id)`,
  `CREATE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku)`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_role TEXT NOT NULL DEFAULT 'Verified Lash Artist',
    rating INTEGER NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    images_json TEXT NOT NULL DEFAULT '[]',
    is_verified_purchase INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'approved',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    shipping_address_json TEXT NOT NULL,
    shipping_zone TEXT NOT NULL,
    order_note TEXT NOT NULL DEFAULT '',
    display_currency TEXT NOT NULL DEFAULT 'USD',
    charged_currency TEXT NOT NULL DEFAULT 'USD',
    subtotal_cents INTEGER NOT NULL,
    shipping_cents INTEGER NOT NULL,
    discount_cents INTEGER NOT NULL DEFAULT 0,
    total_cents INTEGER NOT NULL,
    payment_provider TEXT NOT NULL,
    payment_intent_id TEXT,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled',
    sapo_order_id TEXT,
    tracking_number TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number)`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    variant_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    title_snapshot TEXT NOT NULL,
    variant_snapshot TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price_cents INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)`,
  `CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL,
    discount_value INTEGER NOT NULL,
    min_order_cents INTEGER NOT NULL DEFAULT 0,
    max_uses INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT,
    is_active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS back_in_stock_subscriptions (
    id TEXT PRIMARY KEY,
    variant_id TEXT NOT NULL,
    sku TEXT NOT NULL,
    email TEXT NOT NULL,
    notified_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_bis_variant ON back_in_stock_subscriptions(variant_id)`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  )`,
];

let initPromise: Promise<void> | null = null;

/**
 * Ensures Cloudflare D1 schema tables exist and seeds initial catalog/settings
 * once if the database is empty. Works seamlessly in local Miniflare dev & production D1.
 */
export async function ensureD1Initialized(d1: D1Database): Promise<void> {
  if (!initPromise) {
    initPromise = runBootstrap(d1).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function runBootstrap(d1: D1Database): Promise<void> {
  // Fast-path: on an already-initialized production D1 database, verify in 1 single row read
  // and skip all 16 CREATE TABLE / CREATE INDEX DDL statements on every Worker cold start.
  try {
    const probe = await d1
      .prepare('SELECT 1 AS ok FROM categories LIMIT 1')
      .first<{ ok: number }>();
    if (probe && probe.ok === 1) {
      return;
    }
  } catch {
    // Table does not exist yet — fall through to schema creation & initial seed
  }

  await d1.batch(SCHEMA_STATEMENTS.map((sql) => d1.prepare(sql)));

  const existing = await d1
    .prepare('SELECT COUNT(*) as cnt FROM categories')
    .first<{ cnt: number }>();

  if (existing && existing.cnt > 0) {
    return;
  }

  const db = drizzle(d1);

  // 1. Seed categories
  for (const cat of SEED_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        parentId: cat.parentId,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
      })
      .onConflictDoNothing();
  }

  // 2. Seed products & variants in clean chunks (D1 SQLite variable limit safety)
  for (const p of SEED_PRODUCTS) {
    await db
      .insert(products)
      .values({
        id: p.id,
        slug: p.slug,
        siblingGroupId: p.siblingGroupId,
        siblingLabel: p.siblingLabel,
        siblingFanType: p.siblingFanType,
        siblingColor: p.siblingColor,
        siblingColorHex: p.siblingColorHex,
        title: p.title,
        subtitle: p.subtitle,
        description: p.description,
        specsJson: JSON.stringify(p.specs),
        badgesJson: JSON.stringify(p.badges),
        imagesJson: JSON.stringify(p.images),
        collectionSlugsJson: JSON.stringify(p.collectionSlugs),
        categoryId: p.categoryId,
        status: p.status,
        isFeatured: p.isFeatured,
        isBestSeller: p.isBestSeller,
        salesRank: p.salesRank,
        seoMetaJson: JSON.stringify(p.seoMeta),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })
      .onConflictDoNothing();

    // Batch variants per product
    const stmtList = p.variants.map((v) =>
      d1
        .prepare(
          `INSERT OR IGNORE INTO product_variants
          (id, product_id, sku, dimension, curl, thickness, length, length_type, option_label, price_usd_cents, compare_at_price_cents, stock_quantity, weight_grams, image_url, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          v.id,
          v.productId,
          v.sku,
          v.dimension,
          v.curl,
          v.thickness,
          v.length,
          v.lengthType,
          v.optionLabel,
          v.priceUsdCents,
          v.compareAtPriceCents,
          v.stockQuantity,
          v.weightGrams,
          v.imageUrl,
          v.isActive ? 1 : 0,
        ),
    );
    if (stmtList.length > 0) {
      await d1.batch(stmtList);
    }
  }

  // 3. Seed reviews
  for (const rev of SEED_REVIEWS) {
    await db
      .insert(reviews)
      .values({
        id: rev.id,
        productId: rev.productId,
        authorName: rev.authorName,
        authorRole: rev.authorRole,
        rating: rev.rating,
        title: rev.title,
        body: rev.body,
        imagesJson: JSON.stringify(rev.images),
        isVerifiedPurchase: rev.isVerifiedPurchase,
        status: rev.status,
        createdAt: rev.createdAt,
      })
      .onConflictDoNothing();
  }

  // 4. Seed coupons
  for (const c of SEED_COUPONS) {
    await db
      .insert(coupons)
      .values({
        id: c.id,
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrderCents: c.minOrderCents,
        maxUses: c.maxUses,
        usedCount: c.usedCount,
        expiresAt: c.expiresAt,
        isActive: c.isActive,
      })
      .onConflictDoNothing();
  }

  // 5. Seed 1 demo order so /admin Orders & /pages/track-order work immediately
  await db
    .insert(orders)
    .values({
      id: 'ord-demo-8842',
      orderNumber: 'PHM-2026-8842',
      customerEmail: 'artist@demo.com',
      customerName: 'Hannah Miller · Luxe Lash Studio',
      shippingAddressJson: JSON.stringify({
        address: '1200 Congress Ave, Suite 4B',
        city: 'Austin',
        postalCode: '78701',
        country: 'United States',
      }),
      shippingZone: 'north_america',
      orderNote: 'Please include printed curl mapping chart.',
      displayCurrency: 'USD',
      chargedCurrency: 'USD',
      subtotalCents: 11300,
      shippingCents: 1200,
      discountCents: 565,
      totalCents: 11935,
      paymentProvider: 'mock',
      paymentIntentId: 'mock_pi_8842',
      paymentStatus: 'paid',
      fulfillmentStatus: 'shipped',
      sapoOrderId: null,
      trackingNumber: 'DHL-8924-5519-02',
      createdAt: '2026-12-15T10:30:00Z',
    })
    .onConflictDoNothing();

  await db
    .insert(orderItems)
    .values([
      {
        id: 'oi-demo-1',
        orderId: 'ord-demo-8842',
        variantId: 'prod-pm-short-black-v1',
        sku: 'PM-SS-BLK-3D-C-9MM',
        titleSnapshot: 'Pro Premade Volume Fans — Short Stem (Matte Black)',
        variantSnapshot: '3D / C Curl / 9mm',
        quantity: 2,
        unitPriceCents: 4200,
      },
      {
        id: 'oi-demo-2',
        orderId: 'ord-demo-8842',
        variantId: 'prod-tweezer-lboot-v1',
        sku: 'TWZ-LBOOT-90',
        titleSnapshot: 'Signature 90° L-Boot Fiber-Tip Volume Tweezer',
        variantSnapshot: 'Standard 90° L-Boot',
        quantity: 1,
        unitPriceCents: 2900,
      },
    ])
    .onConflictDoNothing();

  // 6. Seed default site_settings
  const defaultSettings: Array<[string, unknown]> = [
    ['feature_flags', DEFAULT_FEATURE_FLAGS],
    ['brand_theme', DEFAULT_BRAND_THEME],
    ['shipping_zones', SHIPPING_ZONES],
    ['hero_slides', DEFAULT_HERO_SLIDES],
  ];

  for (const [key, value] of defaultSettings) {
    await db
      .insert(siteSettings)
      .values({ key, valueJson: JSON.stringify(value) })
      .onConflictDoNothing();
  }
}
